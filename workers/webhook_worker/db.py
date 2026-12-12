"""PostgreSQL connection and webhook_events status helpers."""

from __future__ import annotations

import os
from typing import Any

import psycopg

DEFAULT_ERROR_MAX_LENGTH = 1000


def get_connection(database_url: str | None = None) -> psycopg.Connection[Any]:
    """Open a PostgreSQL connection using DATABASE_URL."""
    url = database_url or os.environ.get("DATABASE_URL", "")
    if not url:
        raise RuntimeError("DATABASE_URL environment variable is required")
    return psycopg.connect(url)


def mark_webhook_processed(conn: Any, webhook_id: str) -> None:
    """Mark a webhook_events row as processed within the active transaction."""
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE public.webhook_events
            SET status = 'processed',
                error_message = NULL,
                processed_at = NOW()
            WHERE webhook_id = %s
            """,
            (webhook_id,),
        )


def mark_webhook_failed(
    conn: Any,
    webhook_id: str,
    error_message: str,
    *,
    max_length: int = DEFAULT_ERROR_MAX_LENGTH,
) -> None:
    """Mark a webhook_events row as failed with a truncated error message."""
    truncated = error_message[:max_length]
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE public.webhook_events
            SET status = 'failed',
                error_message = %s
            WHERE webhook_id = %s
            """,
            (truncated, webhook_id),
        )
