"""Unit tests for inventory item and inventory level webhook processors."""

from __future__ import annotations

import io
import json
from typing import Any
from unittest.mock import MagicMock

import psycopg.errors
import pytest
from workers.webhook_worker import handler
from workers.webhook_worker.processors.inventory import (
    process_inventory_item_webhook,
    process_inventory_level_webhook,
)


class FakeTransaction:
    def __init__(self, conn: FakeConnection) -> None:
        self.conn = conn

    def __enter__(self) -> FakeTransaction:
        self.conn.transactions_started += 1
        return self

    def __exit__(self, exc_type: Any, exc_val: Any, exc_tb: Any) -> bool:
        if exc_type is not None:
            self.conn.rollbacks += 1
        else:
            self.conn.commits += 1
        return False


class FakeCursor:
    def __init__(self, conn: FakeConnection) -> None:
        self.conn = conn

    def __enter__(self) -> FakeCursor:
        return self

    def __exit__(self, exc_type: Any, exc_val: Any, exc_tb: Any) -> bool:
        return False

    def execute(self, query: str, params: tuple[Any, ...] | None = None) -> None:
        if (
            self.conn.raise_on_execute is not None
            and "INSERT INTO public.inventory_levels" in query
        ):
            raise self.conn.raise_on_execute
        self.conn.executed.append((query, params))


class FakeConnection:
    def __init__(self, raise_on_execute: Exception | None = None) -> None:
        self.executed: list[tuple[str, tuple[Any, ...] | None]] = []
        self.raise_on_execute = raise_on_execute
        self.transactions_started = 0
        self.commits = 0
        self.rollbacks = 0

    def __enter__(self) -> FakeConnection:
        return self

    def __exit__(self, exc_type: Any, exc_val: Any, exc_tb: Any) -> bool:
        return False

    def transaction(self) -> FakeTransaction:
        return FakeTransaction(self)

    def cursor(self) -> FakeCursor:
        return FakeCursor(self)


def _sample_inventory_item_payload(**overrides: Any) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "id": 808950810,
        "sku": "WIDGET-BLUE-M",
        "tracked": True,
        "requires_shipping": True,
        "created_at": "2026-01-10T12:00:00Z",
        "updated_at": "2026-01-10T12:05:00Z",
    }
    payload.update(overrides)
    return payload


def _sample_inventory_level_payload(**overrides: Any) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "inventory_item_id": 808950810,
        "location_id": 655441491,
        "available": 7,
        "updated_at": "2026-01-10T12:10:00Z",
    }
    payload.update(overrides)
    return payload


def test_process_inventory_item_upserts_with_stale_guard_and_title_coalesce() -> None:
    conn = FakeConnection()
    payload = _sample_inventory_item_payload()

    process_inventory_item_webhook(conn, payload, "inventory_items/create")

    assert len(conn.executed) == 1
    sql, params = conn.executed[0]
    assert "INSERT INTO public.inventory_items" in sql
    assert "ON CONFLICT (shopify_inventory_item_id) DO UPDATE SET" in sql
    assert (
        "COALESCE(\n        EXCLUDED.product_title, "
        "public.inventory_items.product_title\n    )"
        in sql
    )
    assert (
        "COALESCE(\n        EXCLUDED.variant_title, "
        "public.inventory_items.variant_title\n    )"
        in sql
    )
    assert (
        "WHERE public.inventory_items.shopify_updated_at <= EXCLUDED.shopify_updated_at"
        in sql
    )
    assert params == (
        808950810,
        "WIDGET-BLUE-M",
        None,
        None,
        True,
        True,
        "2026-01-10T12:05:00Z",
    )


def test_process_inventory_item_update_maps_titles_and_booleans() -> None:
    conn = FakeConnection()
    payload = _sample_inventory_item_payload(
        product_title="Blue Widget",
        variant_title="Medium",
        tracked=False,
        requires_shipping=False,
    )

    process_inventory_item_webhook(conn, payload, "inventory_items/update")

    _, params = conn.executed[0]
    assert params == (
        808950810,
        "WIDGET-BLUE-M",
        "Blue Widget",
        "Medium",
        False,
        False,
        "2026-01-10T12:05:00Z",
    )


def test_process_inventory_item_rejects_unsupported_topic() -> None:
    conn = FakeConnection()
    with pytest.raises(ValueError, match="Unsupported inventory item topic"):
        process_inventory_item_webhook(
            conn, _sample_inventory_item_payload(), "orders/create"
        )


def test_process_inventory_level_upserts_with_stale_guard() -> None:
    conn = FakeConnection()
    payload = _sample_inventory_level_payload(location_name="Sydney Warehouse")

    process_inventory_level_webhook(conn, payload, "inventory_levels/update")

    assert len(conn.executed) == 1
    sql, params = conn.executed[0]
    assert "INSERT INTO public.inventory_levels" in sql
    assert (
        "ON CONFLICT (shopify_inventory_item_id, shopify_location_id) DO UPDATE SET"
        in sql
    )
    assert (
        "WHERE public.inventory_levels.shopify_updated_at "
        "<= EXCLUDED.shopify_updated_at"
        in sql
    )
    assert params == (
        808950810,
        655441491,
        "Sydney Warehouse",
        7,
        "2026-01-10T12:10:00Z",
    )


def test_process_inventory_level_rejects_unsupported_topic() -> None:
    conn = FakeConnection()
    with pytest.raises(ValueError, match="Unsupported inventory level topic"):
        process_inventory_level_webhook(
            conn, _sample_inventory_level_payload(), "inventory_items/update"
        )


def test_inventory_level_fk_violation_propagates_for_sqs_retry(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("S3_RAW_EVENTS_BUCKET", "test-bucket")
    monkeypatch.setenv("DATABASE_URL", "postgresql://test:test@localhost:5432/test")

    fk_error = psycopg.errors.ForeignKeyViolation(
        'insert or update on table "inventory_levels" violates foreign key constraint'
    )
    fake_conn = FakeConnection(raise_on_execute=fk_error)
    monkeypatch.setattr(handler, "get_connection", lambda: fake_conn)

    s3_client = MagicMock()
    raw_level = json.dumps(_sample_inventory_level_payload()).encode("utf-8")
    s3_client.get_object.return_value = {"Body": io.BytesIO(raw_level)}
    monkeypatch.setattr(handler, "_get_s3_client", lambda: s3_client)

    event = {
        "Records": [
            {
                "messageId": "msg-inv-fk-1",
                "body": json.dumps(
                    {
                        "webhookId": "wh-inv-fk-1",
                        "topic": "inventory_levels/update",
                        "s3RawKey": "raw/inv-level-1.json",
                    }
                ),
            }
        ]
    }

    result = handler.lambda_handler(event, None)

    assert result == {"batchItemFailures": [{"itemIdentifier": "msg-inv-fk-1"}]}
    assert fake_conn.rollbacks == 1
    assert any(
        "SET status = 'failed'" in sql for sql, _ in fake_conn.executed
    )


def test_handler_dispatches_inventory_topics(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("S3_RAW_EVENTS_BUCKET", "test-bucket")
    monkeypatch.setenv("DATABASE_URL", "postgresql://test:test@localhost:5432/test")

    fake_conn = FakeConnection()
    monkeypatch.setattr(handler, "get_connection", lambda: fake_conn)

    payloads = {
        "raw/item-create.json": json.dumps(_sample_inventory_item_payload()).encode(
            "utf-8"
        ),
        "raw/item-update.json": json.dumps(
            _sample_inventory_item_payload(sku="WIDGET-BLUE-L")
        ).encode("utf-8"),
        "raw/level-update.json": json.dumps(
            _sample_inventory_level_payload()
        ).encode("utf-8"),
    }

    s3_client = MagicMock()
    s3_client.get_object.side_effect = lambda *, Bucket, Key: {
        "Body": io.BytesIO(payloads[Key])
    }
    monkeypatch.setattr(handler, "_get_s3_client", lambda: s3_client)

    event = {
        "Records": [
            {
                "messageId": "msg-item-create",
                "body": json.dumps(
                    {
                        "webhookId": "wh-item-create",
                        "topic": "inventory_items/create",
                        "s3RawKey": "raw/item-create.json",
                    }
                ),
            },
            {
                "messageId": "msg-item-update",
                "body": json.dumps(
                    {
                        "webhookId": "wh-item-update",
                        "topic": "inventory_items/update",
                        "s3RawKey": "raw/item-update.json",
                    }
                ),
            },
            {
                "messageId": "msg-level-update",
                "body": json.dumps(
                    {
                        "webhookId": "wh-level-update",
                        "topic": "inventory_levels/update",
                        "s3RawKey": "raw/level-update.json",
                    }
                ),
            },
        ]
    }

    result = handler.lambda_handler(event, None)

    assert result == {"batchItemFailures": []}
    assert fake_conn.commits == 3
    assert any(
        "INSERT INTO public.inventory_items" in sql for sql, _ in fake_conn.executed
    )
    assert any(
        "INSERT INTO public.inventory_levels" in sql for sql, _ in fake_conn.executed
    )
