import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { WebhooksController } from './webhooks.controller.js';
import type { WebhooksService } from './webhooks.service.js';

describe('WebhooksController', () => {
  it('forwards Shopify headers and rawBody to WebhooksService and returns result', async () => {
    const ingestWebhook = vi.fn().mockResolvedValue({
      status: 'queued',
      webhookId: 'wh_123',
      s3RawKey: 'webhooks/orders/create/2026/12/12/wh_123.json',
    });
    const controller = new WebhooksController({
      ingestWebhook,
    } as unknown as WebhooksService);
    const rawBody = Buffer.from(JSON.stringify({ id: 42 }));

    const result = await controller.handleShopifyWebhook({
      headers: {
        'X-Shopify-Webhook-Id': 'wh_123',
        'X-Shopify-Event-Id': 'evt_456',
        'X-Shopify-Topic': 'orders/create',
        'X-Shopify-Shop-Domain': 'test-store.myshopify.com',
        'X-Shopify-Api-Version': '2026-10',
        'X-Shopify-Triggered-At': '2026-12-12T10:00:00Z',
      },
      rawBody,
    });

    expect(ingestWebhook).toHaveBeenCalledWith({
      webhookId: 'wh_123',
      eventId: 'evt_456',
      topic: 'orders/create',
      shopDomain: 'test-store.myshopify.com',
      apiVersion: '2026-10',
      triggeredAt: '2026-12-12T10:00:00Z',
      rawBody,
    });
    expect(result).toEqual({
      status: 'queued',
      webhookId: 'wh_123',
      s3RawKey: 'webhooks/orders/create/2026/12/12/wh_123.json',
    });
  });

  it('defaults optional Shopify headers to null when omitted', async () => {
    const ingestWebhook = vi.fn().mockResolvedValue({
      status: 'duplicate',
      webhookId: 'wh_999',
    });
    const controller = new WebhooksController({
      ingestWebhook,
    } as unknown as WebhooksService);
    const rawBody = Buffer.from('{}');

    await controller.handleShopifyWebhook({
      headers: {
        'x-shopify-webhook-id': 'wh_999',
        'x-shopify-topic': 'refunds/create',
        'x-shopify-shop-domain': 'test-store.myshopify.com',
      },
      rawBody,
    });

    expect(ingestWebhook).toHaveBeenCalledWith({
      webhookId: 'wh_999',
      eventId: null,
      topic: 'refunds/create',
      shopDomain: 'test-store.myshopify.com',
      apiVersion: null,
      triggeredAt: null,
      rawBody,
    });
  });

  it('throws BadRequestException when rawBody is missing', async () => {
    const ingestWebhook = vi.fn();
    const controller = new WebhooksController({
      ingestWebhook,
    } as unknown as WebhooksService);

    await expect(
      controller.handleShopifyWebhook({
        headers: {
          'x-shopify-webhook-id': 'wh_1',
          'x-shopify-topic': 'orders/create',
          'x-shopify-shop-domain': 'test-store.myshopify.com',
        },
      }),
    ).rejects.toThrow(BadRequestException);
    expect(ingestWebhook).not.toHaveBeenCalled();
  });
});
