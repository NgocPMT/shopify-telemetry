"""S3 payload loader for raw Shopify webhook events."""

from __future__ import annotations

import json
from typing import Any


def load_raw_payload(s3_client: Any, bucket: str, key: str) -> dict[str, Any]:
    """Fetch and parse a raw JSON webhook payload object from S3."""
    if not bucket:
        raise ValueError("S3 bucket name must not be empty")
    if not key:
        raise ValueError("S3 object key must not be empty")

    response = s3_client.get_object(Bucket=bucket, Key=key)
    raw_bytes = response["Body"].read()
    if isinstance(raw_bytes, bytes):
        raw_text = raw_bytes.decode("utf-8")
    else:
        raw_text = str(raw_bytes)

    payload = json.loads(raw_text)
    if not isinstance(payload, dict):
        raise ValueError("Raw S3 webhook payload must be a JSON object")

    return payload
