output "frontend_bucket_name" {
  description = "S3 bucket name hosting the frontend static build"
  value       = aws_s3_bucket.frontend.id
}

output "cloudfront_distribution_id" {
  description = "CloudFront distribution ID serving the frontend and API"
  value       = aws_cloudfront_distribution.frontend.id
}
