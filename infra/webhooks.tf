data "aws_caller_identity" "current" {}

# --- Raw Webhook Events S3 Bucket ---

resource "aws_s3_bucket" "webhook_raw_events" {
  bucket = "${var.project_name}-raw-events-${data.aws_caller_identity.current.account_id}"
}

resource "aws_s3_bucket_public_access_block" "webhook_raw_events" {
  bucket = aws_s3_bucket.webhook_raw_events.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "webhook_raw_events" {
  bucket = aws_s3_bucket.webhook_raw_events.id

  rule {
    bucket_key_enabled       = true
    blocked_encryption_types = ["SSE-C"]

    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# --- SQS Queues (Main + DLQ) ---

resource "aws_sqs_queue" "webhook_dlq" {
  name                       = "${var.project_name}-webhooks-dlq"
  visibility_timeout_seconds = 30
  message_retention_seconds  = 1209600
  max_message_size           = 1048576
  sqs_managed_sse_enabled    = true

  tags = {
    type = "DLQ"
  }
}

resource "aws_sqs_queue" "webhooks" {
  name                       = "${var.project_name}-webhooks"
  visibility_timeout_seconds = 180
  message_retention_seconds  = 345600
  max_message_size           = 1048576
  sqs_managed_sse_enabled    = true

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.webhook_dlq.arn
    maxReceiveCount     = 3
  })
}

# --- Lambda Security Group ---

resource "aws_security_group" "lambda_worker" {
  name        = "${var.project_name}-lambda-sg"
  description = "Security group for webhook worker Lambda"
  vpc_id      = aws_vpc.main.id
}

resource "aws_vpc_security_group_egress_rule" "lambda_all" {
  security_group_id = aws_security_group.lambda_worker.id
  ip_protocol       = "-1"
  cidr_ipv4         = "0.0.0.0/0"
}

# --- Lambda Execution Role & Policies ---

data "aws_iam_policy_document" "lambda_assume_role" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "lambda_webhook_worker" {
  name               = "${var.project_name}-lambda-role"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume_role.json
}

resource "aws_iam_role_policy_attachment" "lambda_vpc" {
  role       = aws_iam_role.lambda_webhook_worker.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaVPCAccessExecutionRole"
}

data "aws_iam_policy_document" "lambda_worker_access" {
  statement {
    sid    = "AllowLambdaWorkerS3AndSQS"
    effect = "Allow"
    actions = [
      "s3:GetObject",
      "sqs:ReceiveMessage",
      "sqs:DeleteMessage",
      "sqs:GetQueueAttributes",
    ]
    resources = [
      "${aws_s3_bucket.webhook_raw_events.arn}/*",
      aws_sqs_queue.webhooks.arn,
    ]
  }
}

resource "aws_iam_role_policy" "lambda_worker_access" {
  name   = "${var.project_name}-lambda-worker-access"
  role   = aws_iam_role.lambda_webhook_worker.name
  policy = data.aws_iam_policy_document.lambda_worker_access.json
}

# --- CloudWatch Log Group, Lambda Function & SQS Trigger ---

resource "aws_cloudwatch_log_group" "lambda_webhook_worker" {
  name              = "/aws/lambda/${var.project_name}-webhook-worker"
  retention_in_days = 30
}

data "archive_file" "webhook_worker_bootstrap" {
  type        = "zip"
  output_path = "${path.root}/.terraform/webhook-worker-bootstrap.zip"

  source {
    content  = "def lambda_handler(event, context):\n    raise RuntimeError('Deploy worker code via scripts/deploy-webhook-worker.sh')\n"
    filename = "workers/webhook_worker/handler.py"
  }
}

resource "aws_lambda_function" "webhook_worker" {
  function_name    = "${var.project_name}-webhook-worker"
  role             = aws_iam_role.lambda_webhook_worker.arn
  runtime          = "python3.14"
  architectures    = ["arm64"]
  handler          = "workers.webhook_worker.handler.lambda_handler"
  timeout          = 30
  memory_size      = 256
  filename         = data.archive_file.webhook_worker_bootstrap.output_path
  source_code_hash = data.archive_file.webhook_worker_bootstrap.output_base64sha256

  vpc_config {
    subnet_ids         = [for s in aws_subnet.private : s.id]
    security_group_ids = [aws_security_group.lambda_worker.id]
  }

  environment {
    variables = {
      DATABASE_URL         = "postgresql://${urlencode(var.rds_username)}:${urlencode(var.rds_password)}@${aws_db_instance.main.endpoint}/${var.rds_db_name}?sslmode=require"
      S3_RAW_EVENTS_BUCKET = aws_s3_bucket.webhook_raw_events.bucket
    }
  }

  depends_on = [
    aws_cloudwatch_log_group.lambda_webhook_worker,
    aws_iam_role_policy_attachment.lambda_vpc,
    aws_iam_role_policy.lambda_worker_access,
  ]

  lifecycle {
    ignore_changes = [filename, source_code_hash]
  }
}

resource "aws_lambda_event_source_mapping" "webhooks" {
  event_source_arn                   = aws_sqs_queue.webhooks.arn
  function_name                      = aws_lambda_function.webhook_worker.arn
  enabled                            = true
  batch_size                         = 10
  maximum_batching_window_in_seconds = 0
  function_response_types            = ["ReportBatchItemFailures"]
}
