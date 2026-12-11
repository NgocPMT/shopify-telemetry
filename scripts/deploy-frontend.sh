#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(git rev-parse --show-toplevel)"
DOMAIN_NAME="${DOMAIN_NAME:-emercard.id.vn}"
AWS_REGION="${AWS_REGION:-ap-southeast-2}"
BUILD_FRONTEND="${BUILD_FRONTEND:-true}"
DIST_DIR="$REPO_ROOT/frontend/dist"

if [ "$BUILD_FRONTEND" = "true" ]; then
  echo "==> Building frontend..."
  pnpm --dir "$REPO_ROOT/frontend" build
fi

if [ ! -f "$DIST_DIR/index.html" ]; then
  echo "Error: $DIST_DIR/index.html not found. Run frontend build first." >&2
  exit 1
fi

CLOUDFRONT_DIST_ID="${CLOUDFRONT_DIST_ID:-$(aws cloudfront list-distributions \
  --query "DistributionList.Items[?Aliases.Quantity > \`0\` && contains(Aliases.Items, '${DOMAIN_NAME}')].Id | [0]" \
  --output text)}"

if [ -z "$CLOUDFRONT_DIST_ID" ] || [ "$CLOUDFRONT_DIST_ID" = "None" ]; then
  echo "Error: Could not resolve CloudFront distribution for $DOMAIN_NAME." >&2
  exit 1
fi

S3_BUCKET="${S3_BUCKET:-$(aws cloudfront get-distribution-config \
  --id "$CLOUDFRONT_DIST_ID" \
  --query "DistributionConfig.Origins.Items[?Id=='s3-frontend'].DomainName | [0]" \
  --output text | cut -d. -f1)}"

if [ -z "$S3_BUCKET" ] || [ "$S3_BUCKET" = "None" ]; then
  echo "Error: Could not resolve S3 bucket from CloudFront distribution $CLOUDFRONT_DIST_ID." >&2
  exit 1
fi

echo "==> Syncing hashed assets to s3://$S3_BUCKET/assets (immutable, 1y)..."
if [ -d "$DIST_DIR/assets" ]; then
  aws s3 sync "$DIST_DIR/assets" "s3://$S3_BUCKET/assets" \
    --region "$AWS_REGION" \
    --cache-control "public, max-age=31536000, immutable"
fi

echo "==> Syncing root files to s3://$S3_BUCKET (must-revalidate)..."
aws s3 sync "$DIST_DIR" "s3://$S3_BUCKET" \
  --region "$AWS_REGION" \
  --exclude "assets/*" \
  --delete \
  --cache-control "public, max-age=0, must-revalidate"

if [ -d "$DIST_DIR/assets" ]; then
  echo "==> Pruning stale hashed assets in s3://$S3_BUCKET/assets..."
  aws s3 sync "$DIST_DIR/assets" "s3://$S3_BUCKET/assets" \
    --region "$AWS_REGION" \
    --delete \
    --cache-control "public, max-age=31536000, immutable"
fi

echo "==> Invalidating CloudFront cache ($CLOUDFRONT_DIST_ID)..."
INVALIDATION_ID="$(aws cloudfront create-invalidation \
  --distribution-id "$CLOUDFRONT_DIST_ID" \
  --paths "/*" \
  --query 'Invalidation.Id' \
  --output text)"

aws cloudfront wait invalidation-completed \
  --distribution-id "$CLOUDFRONT_DIST_ID" \
  --id "$INVALIDATION_ID"

echo "==> Frontend deployed to https://$DOMAIN_NAME (invalidation $INVALIDATION_ID)."
