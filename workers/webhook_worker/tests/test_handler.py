"""Unit tests for SQS Lambda handler, S3 loader, and DB status helpers."""

from __future__ import annotations

import io
import json
from typing import Any
from unittest.mock import MagicMock

import pytest
from workers.webhook_worker import handler
from workers.webhook_worker.s3_loader import load_raw_payload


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
        self.conn.executed.append((query, params))


class FakeConnection:
    def __init__(self) -> None:
        self.executed: list[tuple[str, tuple[Any, ...] | None]] = []
        self.transactions_started = 0
        self.commits = 0
        self.rollbacks = 0
        self.closed = False

    def __enter__(self) -> FakeConnection:
        return self

    def __exit__(self, exc_type: Any, exc_val: Any, exc_tb: Any) -> bool:
        self.closed = True
        return False

    def transaction(self) -> FakeTransaction:
        return FakeTransaction(self)

    def cursor(self) -> FakeCursor:
        return FakeCursor(self)


def _make_sqs_record(message_id: str, body: dict[str, Any] | str) -> dict[str, Any]:
    return {
        "messageId": message_id,
        "body": body if isinstance(body, str) else json.dumps(body),
    }


def _make_s3_client(payloads: dict[str, bytes | Exception]) -> MagicMock:
    client = MagicMock()

    def get_object(*, Bucket: str, Key: str) -> dict[str, Any]:
        value = payloads[Key]
        if isinstance(value, Exception):
            raise value
        return {"Body": io.BytesIO(value)}

    client.get_object.side_effect = get_object
    return client


def test_load_raw_payload_parses_json_object() -> None:
    s3_client = _make_s3_client({"raw/1.json": b'{"id": 123, "name": "#1001"}'})
    result = load_raw_payload(s3_client, "my-bucket", "raw/1.json")
    assert result == {"id": 123, "name": "#1001"}
    s3_client.get_object.assert_called_once_with(Bucket="my-bucket", Key="raw/1.json")


def test_load_raw_payload_rejects_non_object_json() -> None:
    s3_client = _make_s3_client({"raw/bad.json": b"[1, 2, 3]"})
    with pytest.raises(ValueError, match="JSON object"):
        load_raw_payload(s3_client, "my-bucket", "raw/bad.json")


def test_multi_record_batch_isolates_failures(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("S3_RAW_EVENTS_BUCKET", "test-bucket")
    monkeypatch.setenv("DATABASE_URL", "postgresql://test:test@localhost:5432/test")

    fake_conn = FakeConnection()
    monkeypatch.setattr(handler, "get_connection", lambda: fake_conn)

    s3_client = _make_s3_client(
        {
            "raw/ok-1.json": b'{"id": 1}',
            "raw/fail-s3.json": RuntimeError("S3 boom"),
            "raw/ok-2.json": b'{"id": 2}',
        }
    )
    monkeypatch.setattr(handler, "_get_s3_client", lambda: s3_client)

    processed_calls: list[tuple[dict[str, Any], str]] = []

    def fake_processor(conn: Any, payload: dict[str, Any], topic: str) -> None:
        processed_calls.append((payload, topic))

    monkeypatch.setattr(handler, "TOPIC_PROCESSORS", {"orders/create": fake_processor})

    event = {
        "Records": [
            _make_sqs_record(
                "msg-1",
                {
                    "webhookId": "wh-1",
                    "eventId": "ev-1",
                    "topic": "orders/create",
                    "shopDomain": "test.myshopify.com",
                    "apiVersion": "2025-01",
                    "triggeredAt": "2026-01-01T00:00:00Z",
                    "s3RawKey": "raw/ok-1.json",
                },
            ),
            _make_sqs_record(
                "msg-2",
                {
                    "webhookId": "wh-2",
                    "eventId": "ev-2",
                    "topic": "orders/create",
                    "shopDomain": "test.myshopify.com",
                    "apiVersion": "2025-01",
                    "triggeredAt": "2026-01-01T00:00:00Z",
                    "s3RawKey": "raw/fail-s3.json",
                },
            ),
            _make_sqs_record(
                "msg-3",
                {
                    "webhookId": "wh-3",
                    "eventId": "ev-3",
                    "topic": "orders/create",
                    "shopDomain": "test.myshopify.com",
                    "apiVersion": "2025-01",
                    "triggeredAt": "2026-01-01T00:00:00Z",
                    "s3RawKey": "raw/ok-2.json",
                },
            ),
        ]
    }

    result = handler.lambda_handler(event, None)

    assert result == {"batchItemFailures": [{"itemIdentifier": "msg-2"}]}
    assert processed_calls == [
        ({"id": 1}, "orders/create"),
        ({"id": 2}, "orders/create"),
    ]
    # Two processed updates + one failed update
    assert len(fake_conn.executed) == 3
    assert "status = 'processed'" in fake_conn.executed[0][0]
    assert fake_conn.executed[0][1] == ("wh-1",)
    assert "status = 'failed'" in fake_conn.executed[1][0]
    assert fake_conn.executed[1][1][1] == "wh-2"
    assert "S3 boom" in fake_conn.executed[1][1][0]
    assert "status = 'processed'" in fake_conn.executed[2][0]
    assert fake_conn.executed[2][1] == ("wh-3",)


def test_malformed_sqs_body_returns_item_identifier(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("S3_RAW_EVENTS_BUCKET", "test-bucket")
    monkeypatch.setenv("DATABASE_URL", "postgresql://test:test@localhost:5432/test")

    fake_conn = FakeConnection()
    monkeypatch.setattr(handler, "get_connection", lambda: fake_conn)
    monkeypatch.setattr(handler, "_get_s3_client", lambda: _make_s3_client({}))

    event = {"Records": [_make_sqs_record("msg-bad-json", "{not-valid-json")]}
    result = handler.lambda_handler(event, None)

    assert result == {"batchItemFailures": [{"itemIdentifier": "msg-bad-json"}]}
    assert fake_conn.executed == []


def test_unsupported_topic_fails_record_and_marks_failed(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("S3_RAW_EVENTS_BUCKET", "test-bucket")
    monkeypatch.setenv("DATABASE_URL", "postgresql://test:test@localhost:5432/test")

    fake_conn = FakeConnection()
    monkeypatch.setattr(handler, "get_connection", lambda: fake_conn)
    monkeypatch.setattr(
        handler,
        "_get_s3_client",
        lambda: _make_s3_client({"raw/unknown.json": b'{"id": 99}'}),
    )

    event = {
        "Records": [
            _make_sqs_record(
                "msg-unsupported",
                {
                    "webhookId": "wh-unsupported",
                    "eventId": "ev-99",
                    "topic": "customers/create",
                    "shopDomain": "test.myshopify.com",
                    "apiVersion": "2025-01",
                    "triggeredAt": "2026-01-01T00:00:00Z",
                    "s3RawKey": "raw/unknown.json",
                },
            )
        ]
    }

    result = handler.lambda_handler(event, None)

    assert result == {"batchItemFailures": [{"itemIdentifier": "msg-unsupported"}]}
    assert len(fake_conn.executed) == 1
    query, params = fake_conn.executed[0]
    assert "status = 'failed'" in query
    assert params is not None
    assert params[1] == "wh-unsupported"
    assert "Unsupported" in params[0]
