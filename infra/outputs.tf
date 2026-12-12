output "frontend_bucket_name" {
  description = "S3 bucket name hosting the frontend static build"
  value       = aws_s3_bucket.frontend.id
}

output "cloudfront_distribution_id" {
  description = "CloudFront distribution ID serving the frontend and API"
  value       = aws_cloudfront_distribution.frontend.id
}

output "frontend_cd_iam_user_name" {
  description = "IAM user name for GitHub Actions frontend CD deployments"
  value       = aws_iam_user.frontend_cd.name
}

output "backend_cd_iam_user_name" {
  description = "IAM user name for GitHub Actions backend CD deployments"
  value       = aws_iam_user.backend_cd.name
}

output "ecr_repository_name" {
  description = "ECR repository name for the backend container image"
  value       = aws_ecr_repository.backend.name
}

output "backend_ec2_instance_id" {
  description = "EC2 instance ID running the backend K3s node"
  value       = aws_instance.backend.id
}
