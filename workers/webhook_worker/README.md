# Shopify Webhook Worker (AWS Lambda)

SQS-triggered AWS Lambda worker (`python3.14`, `arm64`) that consumes Shopify webhook events, loads raw JSON payloads from S3, upserts records into PostgreSQL (`orders`, `refunds`, `inventory_items`, `inventory_levels`), and updates `webhook_events` status.

## Handler & Topics

- **Lambda handler:** `workers.webhook_worker.handler.lambda_handler`
- **Supported topics:**
  - `orders/create`, `orders/updated`, `orders/cancelled`
  - `refunds/create`
  - `inventory_items/create`, `inventory_items/update`
  - `inventory_levels/update`

## Environment Variables

- `DATABASE_URL` — PostgreSQL connection string
- `S3_RAW_EVENTS_BUCKET` — S3 bucket containing raw webhook JSON payloads

## Local Development & Testing

```bash
uv run --project workers/webhook_worker ruff check workers/webhook_worker
uv run --project workers/webhook_worker pytest workers/webhook_worker -v
```

## Packaging & Deployment

Builds an ARM64 (`aarch64-manylinux2014`) Python 3.14 deployment zip containing `psycopg[binary]` (relying on the Lambda runtime's built-in `boto3`) and updates `shopify-telemetry-webhook-worker` in `ap-southeast-2`:

```bash
./scripts/deploy-webhook-worker.sh
```

To verify the archive build without deploying:

```bash
./scripts/deploy-webhook-worker.sh --build-only
```
