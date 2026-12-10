resource "aws_ecr_repository" "backend" {
  name                 = "shopify-telemetry-backend"
  image_tag_mutability = "IMMUTABLE"
}
