/**
 * Supported Shopify webhook topics routed by POST /api/webhooks/shopify.
 */
export const SUPPORTED_WEBHOOK_TOPICS = [
  'orders/create',
  'orders/updated',
  'orders/cancelled',
  'refunds/create',
  'inventory_levels/update',
  'inventory_items/create',
  'inventory_items/update',
] as const;

export type SupportedWebhookTopic = (typeof SUPPORTED_WEBHOOK_TOPICS)[number];

/**
 * Lowercase HTTP header names used by Shopify webhook requests.
 */
export const SHOPIFY_WEBHOOK_HEADERS = {
  hmacSha256: 'x-shopify-hmac-sha256',
  shopDomain: 'x-shopify-shop-domain',
  topic: 'x-shopify-topic',
  webhookId: 'x-shopify-webhook-id',
  eventId: 'x-shopify-event-id',
  apiVersion: 'x-shopify-api-version',
  triggeredAt: 'x-shopify-triggered-at',
} as const;
