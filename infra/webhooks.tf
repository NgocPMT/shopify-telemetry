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
