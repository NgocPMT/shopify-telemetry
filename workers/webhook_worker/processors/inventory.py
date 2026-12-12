"""Processors for Shopify inventory item and inventory level webhooks."""

from __future__ import annotations

from typing import Any

_INVENTORY_ITEM_UPSERT_SQL = """
INSERT INTO public.inventory_items (
    shopify_inventory_item_id,
    sku,
    product_title,
    variant_title,
    tracked,
    requires_shipping,
    shopify_updated_at
) VALUES (
    %s, %s, %s, %s, %s, %s, %s
)
ON CONFLICT (shopify_inventory_item_id) DO UPDATE SET
    sku = EXCLUDED.sku,
    product_title = COALESCE(
        EXCLUDED.product_title, public.inventory_items.product_title
    ),
    variant_title = COALESCE(
        EXCLUDED.variant_title, public.inventory_items.variant_title
    ),
    tracked = EXCLUDED.tracked,
    requires_shipping = EXCLUDED.requires_shipping,
    shopify_updated_at = EXCLUDED.shopify_updated_at,
    updated_at = NOW()
WHERE public.inventory_items.shopify_updated_at <= EXCLUDED.shopify_updated_at
"""

_INVENTORY_LEVEL_UPSERT_SQL = """
INSERT INTO public.inventory_levels (
    shopify_inventory_item_id,
    shopify_location_id,
    location_name,
    available,
    shopify_updated_at
) VALUES (
    %s, %s, %s, %s, %s
)
ON CONFLICT (shopify_inventory_item_id, shopify_location_id) DO UPDATE SET
    location_name = COALESCE(
        EXCLUDED.location_name, public.inventory_levels.location_name
    ),
    available = EXCLUDED.available,
    shopify_updated_at = EXCLUDED.shopify_updated_at,
    updated_at = NOW()
WHERE public.inventory_levels.shopify_updated_at <= EXCLUDED.shopify_updated_at
"""


def process_inventory_item_webhook(
    conn: Any,
    payload: dict[str, Any],
    topic: str,
) -> None:
    """Upsert a Shopify inventory_items/create or inventory_items/update payload."""
    if topic not in ("inventory_items/create", "inventory_items/update"):
        raise ValueError(f"Unsupported inventory item topic: {topic}")

    shopify_inventory_item_id = int(payload["id"])
    sku = payload.get("sku")
    product_title = payload.get("product_title")
    variant_title = payload.get("variant_title")
    tracked = (
        bool(payload["tracked"]) if payload.get("tracked") is not None else True
    )
    requires_shipping = (
        bool(payload["requires_shipping"])
        if payload.get("requires_shipping") is not None
        else True
    )
    shopify_updated_at = payload.get("updated_at") or payload["created_at"]

    with conn.cursor() as cur:
        cur.execute(
            _INVENTORY_ITEM_UPSERT_SQL,
            (
                shopify_inventory_item_id,
                sku,
                product_title,
                variant_title,
                tracked,
                requires_shipping,
                shopify_updated_at,
            ),
        )


def process_inventory_level_webhook(
    conn: Any,
    payload: dict[str, Any],
    topic: str,
) -> None:
    """Upsert a Shopify inventory_levels/update payload into public.inventory_levels."""
    if topic != "inventory_levels/update":
        raise ValueError(f"Unsupported inventory level topic: {topic}")

    shopify_inventory_item_id = int(payload["inventory_item_id"])
    shopify_location_id = int(payload["location_id"])
    location_name = payload.get("location_name")
    available = (
        int(payload["available"]) if payload.get("available") is not None else 0
    )
    shopify_updated_at = payload["updated_at"]

    with conn.cursor() as cur:
        cur.execute(
            _INVENTORY_LEVEL_UPSERT_SQL,
            (
                shopify_inventory_item_id,
                shopify_location_id,
                location_name,
                available,
                shopify_updated_at,
            ),
        )
