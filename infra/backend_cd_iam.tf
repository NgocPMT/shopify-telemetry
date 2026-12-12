resource "aws_iam_user" "backend_cd" {
  name = "${var.project_name}-backend-cd"

  tags = {
    Name = "${var.project_name}-backend-cd"
  }
}

data "aws_iam_policy_document" "backend_cd" {
  statement {
    sid       = "AllowECRAuth"
    effect    = "Allow"
    actions   = ["ecr:GetAuthorizationToken"]
    resources = ["*"]
  }

  statement {
    sid    = "AllowECRPushBackendImage"
    effect = "Allow"
    actions = [
      "ecr:BatchCheckLayerAvailability",
      "ecr:BatchGetImage",
      "ecr:CompleteLayerUpload",
      "ecr:DescribeImages",
      "ecr:InitiateLayerUpload",
      "ecr:PutImage",
      "ecr:UploadLayerPart",
    ]
    resources = [aws_ecr_repository.backend.arn]
  }

  statement {
    sid       = "AllowDescribeBackendEC2"
    effect    = "Allow"
    actions   = ["ec2:DescribeInstances"]
    resources = ["*"]
  }

  statement {
    sid     = "AllowSSMSendCommandToBackend"
    effect  = "Allow"
    actions = ["ssm:SendCommand"]
    resources = [
      aws_instance.backend.arn,
      "arn:aws:ssm:${var.aws_region}::document/AWS-RunShellScript",
    ]
  }

  statement {
    sid       = "AllowSSMGetCommandInvocation"
    effect    = "Allow"
    actions   = ["ssm:GetCommandInvocation"]
    resources = ["*"]
  }
}

resource "aws_iam_user_policy" "backend_cd" {
  name   = "${var.project_name}-backend-cd-deploy"
  user   = aws_iam_user.backend_cd.name
  policy = data.aws_iam_policy_document.backend_cd.json
}