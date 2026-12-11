import type { Insertable } from 'kysely';
import type {
  InventoryItems,
  InventoryLevels,
  Orders,
  Refunds,
} from '../database/db.types.js';
import type {
  ShopifyInventoryItemNode,
  ShopifyInventoryLevelNode,
  ShopifyOrderNode,
  ShopifyRefundNode,
} from './sync.queries.js';

const GID_PATTERN = /^gid:\/\/shopify\/[A-Za-z0-9_]+\/(\d+)$/;

/** Extracts the numeric ID from a Shopify GraphQL Global ID. */
export function parseShopifyGid(gid: string): string {
  const match = GID_PATTERN.exec(gid);
  if (!match?.[1]) {
    throw new Error(`Invalid Shopify GID: ${gid}`);
  }
  return match[1];
}

/** Maps a Shopify Admin GraphQL InventoryItem node to an inventory_items row. */
export function mapInventoryItem(
  node: ShopifyInventoryItemNode,
): Insertable<InventoryItems> {
  const variant = node.variants.nodes[0];
  return {
    shopify_inventory_item_id: parseShopifyGid(node.id),
    sku: node.sku,
    product_title: variant?.product.title ?? null,
    variant_title: variant?.title ?? null,
    tracked: node.tracked,
    requires_shipping: node.requiresShipping,
    shopify_updated_at: node.updatedAt,
  };
}

/** Maps a Shopify Admin GraphQL InventoryLevel node to an inventory_levels row. */
export function mapInventoryLevel(
  shopifyInventoryItemId: string,
  node: ShopifyInventoryLevelNode,
): Insertable<InventoryLevels> {
  const availableQuantity =
    node.quantities.find((q) => q.name === 'available')?.quantity ?? 0;

  return {
    shopify_inventory_item_id: shopifyInventoryItemId,
    shopify_location_id: parseShopifyGid(node.location.id),
    location_name: node.location.name,
    available: availableQuantity,
    shopify_updated_at: node.updatedAt,
  };
}

/** Maps a Shopify Admin GraphQL Order node to an orders row. */
export function mapOrder(node: ShopifyOrderNode): Insertable<Orders> {
  return {
    shopify_order_id: parseShopifyGid(node.id),
    order_name: node.name,
    currency: node.currencyCode,
    gross_total_amount: node.totalPriceSet.shopMoney.amount,
    current_total_amount: node.currentTotalPriceSet.shopMoney.amount,
    paid_amount: node.totalReceivedSet.shopMoney.amount,
    refunded_amount: node.totalRefundedSet.shopMoney.amount,
    financial_status: node.displayFinancialStatus ?? 'UNKNOWN',
    fulfillment_status: node.displayFulfillmentStatus,
    cancelled_at: node.cancelledAt,
    is_test: node.test,
    shopify_created_at: node.createdAt,
    shopify_updated_at: node.updatedAt,
  };
}

/** Maps a Shopify Admin GraphQL Refund node to a refunds row. */
export function mapRefund(
  shopifyOrderId: string,
  node: ShopifyRefundNode,
): Insertable<Refunds> {
  const restock = node.refundLineItems.nodes.some(
    (item) => item.restockType !== 'NO_RESTOCK',
  );

  return {
    shopify_refund_id: parseShopifyGid(node.id),
    shopify_order_id: shopifyOrderId,
    currency: node.totalRefundedSet.shopMoney.currencyCode,
    refund_amount: node.totalRefundedSet.shopMoney.amount,
    note: node.note,
    restock,
    processed_at: node.createdAt,
    shopify_created_at: node.createdAt,
  };
}
