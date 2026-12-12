import {
  BadRequestException,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { ShopifyEnvConfig } from '../shopify/shopify.config.js';
import { WebhooksGuard } from './webhooks.guard.js';

const TEST_SHOPIFY_CONFIG: ShopifyEnvConfig = {
  shopDomain: 'test-store.myshopify.com',
  clientId: 'test-client-id',
  clientSecret: 'test-client-secret',
  apiVersion: '2026-10',
};

function signPayload(
  rawBody: Buffer,
  secret = TEST_SHOPIFY_CONFIG.clientSecret,
): string {
  return createHmac('sha256', secret).update(rawBody).digest('base64');
}

function createMockContext(
  headers: Record<string, string | string[] | undefined>,
  rawBody?: Buffer,
): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        headers,
        rawBody,
      }),
    }),
  } as unknown as ExecutionContext;
}

describe('WebhooksGuard', () => {
  const guard = new WebhooksGuard(TEST_SHOPIFY_CONFIG);
  const rawBody = Buffer.from(
    JSON.stringify({ id: 12345, total_price: '42.00' }),
  );

  it('returns true for valid HMAC, matching shop domain, webhook ID, and supported topic', () => {
    const context = createMockContext(
      {
        'x-shopify-hmac-sha256': signPayload(rawBody),
        'x-shopify-shop-domain': 'test-store.myshopify.com',
        'x-shopify-webhook-id': 'wh_123',
        'x-shopify-topic': 'orders/create',
      },
      rawBody,
    );

    expect(guard.canActivate(context)).toBe(true);
  });

  it('reads Shopify headers case-insensitively', () => {
    const context = createMockContext(
      {
        'X-Shopify-Hmac-Sha256': signPayload(rawBody),
        'X-Shopify-Shop-Domain': 'TEST-STORE.myshopify.com',
        'X-Shopify-Webhook-Id': 'wh_case_1',
        'X-Shopify-Topic': 'refunds/create',
      },
      rawBody,
    );

    expect(guard.canActivate(context)).toBe(true);
  });

  it('throws UnauthorizedException when rawBody is missing', () => {
    const context = createMockContext({
      'x-shopify-hmac-sha256': signPayload(rawBody),
      'x-shopify-shop-domain': 'test-store.myshopify.com',
      'x-shopify-webhook-id': 'wh_123',
      'x-shopify-topic': 'orders/create',
    });

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it('throws UnauthorizedException when HMAC header is missing', () => {
    const context = createMockContext(
      {
        'x-shopify-shop-domain': 'test-store.myshopify.com',
        'x-shopify-webhook-id': 'wh_123',
        'x-shopify-topic': 'orders/create',
      },
      rawBody,
    );

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it('throws UnauthorizedException when body is tampered or signed with wrong secret', () => {
    const tamperedContext = createMockContext(
      {
        'x-shopify-hmac-sha256': signPayload(rawBody),
        'x-shopify-shop-domain': 'test-store.myshopify.com',
        'x-shopify-webhook-id': 'wh_123',
        'x-shopify-topic': 'orders/create',
      },
      Buffer.from(JSON.stringify({ id: 12345, total_price: '999.00' })),
    );

    expect(() => guard.canActivate(tamperedContext)).toThrow(
      UnauthorizedException,
    );

    const wrongSecretContext = createMockContext(
      {
        'x-shopify-hmac-sha256': signPayload(rawBody, 'wrong-secret'),
        'x-shopify-shop-domain': 'test-store.myshopify.com',
        'x-shopify-webhook-id': 'wh_123',
        'x-shopify-topic': 'orders/create',
      },
      rawBody,
    );

    expect(() => guard.canActivate(wrongSecretContext)).toThrow(
      UnauthorizedException,
    );
  });

  it('throws UnauthorizedException when HMAC length does not match', () => {
    const context = createMockContext(
      {
        'x-shopify-hmac-sha256': 'short',
        'x-shopify-shop-domain': 'test-store.myshopify.com',
        'x-shopify-webhook-id': 'wh_123',
        'x-shopify-topic': 'orders/create',
      },
      rawBody,
    );

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it('throws UnauthorizedException when shop domain does not match', () => {
    const context = createMockContext(
      {
        'x-shopify-hmac-sha256': signPayload(rawBody),
        'x-shopify-shop-domain': 'evil-store.myshopify.com',
        'x-shopify-webhook-id': 'wh_123',
        'x-shopify-topic': 'orders/create',
      },
      rawBody,
    );

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it('throws BadRequestException when X-Shopify-Webhook-Id is missing or empty', () => {
    const context = createMockContext(
      {
        'x-shopify-hmac-sha256': signPayload(rawBody),
        'x-shopify-shop-domain': 'test-store.myshopify.com',
        'x-shopify-webhook-id': '   ',
        'x-shopify-topic': 'orders/create',
      },
      rawBody,
    );

    expect(() => guard.canActivate(context)).toThrow(BadRequestException);
  });

  it('throws BadRequestException when X-Shopify-Topic is missing or unsupported', () => {
    const context = createMockContext(
      {
        'x-shopify-hmac-sha256': signPayload(rawBody),
        'x-shopify-shop-domain': 'test-store.myshopify.com',
        'x-shopify-webhook-id': 'wh_123',
        'x-shopify-topic': 'products/delete',
      },
      rawBody,
    );

    expect(() => guard.canActivate(context)).toThrow(BadRequestException);
  });
});
