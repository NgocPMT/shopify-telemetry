resource "aws_iam_user" "frontend_cd" {
  name = "${var.project_name}-frontend-cd"

  tags = {
    Name = "${var.project_name}-frontend-cd"
  }
}

data "aws_iam_policy_document" "frontend_cd" {
  statement {
    sid       = "AllowS3ListFrontendBucket"
    effect    = "Allow"
    actions   = ["s3:ListBucket"]
    resources = [aws_s3_bucket.frontend.arn]
  }

  statement {
    sid    = "AllowS3SyncFrontendObjects"
    effect = "Allow"
    actions = [
      "s3:GetObject",
      "s3:PutObject",
      "s3:DeleteObject",
    ]
    resources = ["${aws_s3_bucket.frontend.arn}/*"]
  }

  statement {
    sid    = "AllowCloudFrontInvalidation"
    effect = "Allow"
    actions = [
      "cloudfront:CreateInvalidation",
      "cloudfront:GetInvalidation",
    ]
    resources = [aws_cloudfront_distribution.frontend.arn]
  }
}

resource "aws_iam_user_policy" "frontend_cd" {
  name   = "${var.project_name}-frontend-cd-deploy"
  user   = aws_iam_user.frontend_cd.name
  policy = data.aws_iam_policy_document.frontend_cd.json
}
