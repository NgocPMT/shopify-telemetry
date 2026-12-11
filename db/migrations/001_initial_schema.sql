-- migrate:up

CREATE TABLE webhook_events (
    id BIGSERIAL PRIMARY KEY,
    webhook_id TEXT UNIQUE NOT NULL,
    event_id TEXT,
    topic TEXT NOT NULL,
    shop_domain TEXT NOT NULL,
    api_version TEXT,
    s3_raw_key TEXT,
    status TEXT NOT NULL CHECK (status IN ('queued', 'processed', 'failed')),
    error_message TEXT,
    triggered_at TIMESTAMPTZ,
    received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processed_at TIMESTAMPTZ
);

CREATE TABLE orders (
    shopify_order_id BIGINT PRIMARY KEY,
    order_name TEXT,
    currency CHAR(3) NOT NULL,
    gross_total_amount NUMERIC(12, 2) NOT NULL,
    current_total_amount NUMERIC(12, 2) NOT NULL,
    paid_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    refunded_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    net_revenue_amount NUMERIC(12, 2) GENERATED ALWAYS AS (paid_amount - refunded_amount) STORED,
    financial_status TEXT NOT NULL,
    fulfillment_status TEXT,
    cancelled_at TIMESTAMPTZ,
    is_test BOOLEAN NOT NULL DEFAULT FALSE,
    shopify_created_at TIMESTAMPTZ NOT NULL,
    shopify_updated_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE refunds (
    shopify_refund_id BIGINT PRIMARY KEY,
    shopify_order_id BIGINT NOT NULL REFERENCES orders (shopify_order_id) ON DELETE CASCADE,
    currency CHAR(3) NOT NULL,
    refund_amount NUMERIC(12, 2) NOT NULL,
    note TEXT,
    restock BOOLEAN NOT NULL DEFAULT FALSE,
    processed_at TIMESTAMPTZ,
    shopify_created_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE inventory_items (
    shopify_inventory_item_id BIGINT PRIMARY KEY,
    sku TEXT,
    product_title TEXT,
    variant_title TEXT,
    tracked BOOLEAN NOT NULL DEFAULT TRUE,
    requires_shipping BOOLEAN NOT NULL DEFAULT TRUE,
    shopify_updated_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE inventory_levels (
    id BIGSERIAL PRIMARY KEY,
    shopify_inventory_item_id BIGINT NOT NULL REFERENCES inventory_items (shopify_inventory_item_id) ON DELETE CASCADE,
    shopify_location_id BIGINT NOT NULL,
    location_name TEXT,
    available INTEGER NOT NULL,
    low_stock_threshold INTEGER NOT NULL DEFAULT 10,
    shopify_updated_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (shopify_inventory_item_id, shopify_location_id)
);

CREATE TABLE daily_reconciliation_reports (
    id BIGSERIAL PRIMARY KEY,
    report_date DATE UNIQUE NOT NULL,
    orders_checked INTEGER NOT NULL DEFAULT 0,
    orders_backfilled INTEGER NOT NULL DEFAULT 0,
    gross_total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    net_revenue_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    s3_report_key TEXT,
    status TEXT NOT NULL CHECK (status IN ('completed', 'failed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_orders_shopify_created_at ON orders (shopify_created_at);
CREATE INDEX idx_refunds_shopify_order_id ON refunds (shopify_order_id);
CREATE INDEX idx_inventory_levels_available ON inventory_levels (available);
CREATE INDEX idx_webhook_events_status_received_at ON webhook_events (status, received_at DESC);

-- migrate:down

DROP TABLE IF EXISTS daily_reconciliation_reports;
DROP TABLE IF EXISTS inventory_levels;
DROP TABLE IF EXISTS inventory_items;
DROP TABLE IF EXISTS refunds;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS webhook_events;
