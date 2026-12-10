variable "aws_region" {
  type    = string
  default = "ap-southeast-2"
}

variable "frontend_bucket_name" {
  type        = string
  description = "Globally unique S3 bucket name hosting the frontend build"
}

variable "domain_name" {
  type        = string
  default     = "emercard.id.vn"
  description = "primary web domain"
}
