"""Processor for Shopify refunds/create webhooks."""

from __future__ import annotations

from decimal import Decimal
from typing import Any

_REFUND_UPSERT_SQL = """
INSERT INTO public.refunds (
    shopify_refund_id,
    shopify_order_id,
    currency,
    refund_amount,
    note,
    restock,
    processed_at,
    shopify_created_at
) VALUES (
    %s, %s, %s, %s, %s, %s, %s, %s
)
ON CONFLICT (shopify_refund_id) DO UPDATE SET
    currency = EXCLUDED.currency,
    refund_amount = EXCLUDED.refund_amount,
    note = EXCLUDED.note,
    restock = EXCLUDED.restock,
    processed_at = EXCLUDED.processed_at
"""


def _extract_currency(payload: dict[str, Any]) -> str:
    if isinstance(payload.get("currency"), str) and payload["currency"]:
        return payload["currency"]

    for tx in payload.get("transactions") or []:
        if (
            isinstance(tx, dict)
            and isinstance(tx.get("currency"), str)
            and tx["currency"]
        ):
            return tx["currency"]

    for item in payload.get("refund_line_items") or []:
        if not isinstance(item, dict):
            continue
        shop_money = (item.get("subtotal_set") or {}).get("shop_money") or {}
        code = shop_money.get("currency_code")
        if isinstance(code, str) and code:
            return code

    raise ValueError("Refund payload missing currency")


def _extract_refund_amount(payload: dict[str, Any]) -> Decimal:
    transactions = payload.get("transactions") or []
    if isinstance(transactions, list) and transactions:
        total = Decimal("0.00")
        for tx in transactions:
            if not isinstance(tx, dict):
                continue
            if (
                tx.get("kind", "refund") == "refund"
                and tx.get("status", "success") == "success"
            ):
                total += Decimal(str(tx.get("amount", "0.00")))
        return total

    if payload.get("amount") is not None:
        return Decimal(str(payload["amount"]))

    line_total = Decimal("0.00")
    for item in payload.get("refund_line_items") or []:
        if not isinstance(item, dict):
            continue
        line_total += Decimal(str(item.get("subtotal", "0.00")))
        line_total += Decimal(str(item.get("total_tax", "0.00")))
    return line_total


def process_refund_webhook(
    conn: Any,
    payload: dict[str, Any],
    topic: str = "refunds/create",
) -> None:
    """Upsert a Shopify refunds/create webhook payload into public.refunds.

    Lets psycopg.errors.ForeignKeyViolation propagate when the parent order
    row does not exist yet so SQS retries the delivery.
    """
    if topic != "refunds/create":
        raise ValueError(f"Unsupported refund topic: {topic}")

    shopify_refund_id = int(payload["id"])
    shopify_order_id = int(payload["order_id"])
    currency = _extract_currency(payload)
    refund_amount = _extract_refund_amount(payload)
    note = payload.get("note")
    restock = bool(payload.get("restock", False))
    processed_at = payload.get("processed_at")
    shopify_created_at = payload["created_at"]

    with conn.cursor() as cur:
        cur.execute(
            _REFUND_UPSERT_SQL,
            (
                shopify_refund_id,
                shopify_order_id,
                currency,
                refund_amount,
                note,
                restock,
                processed_at,
                shopify_created_at,
            ),
        )
