import { describe, expect, it } from 'vitest';
import { validateShopifyEnv } from './shopify.config.js';

describe('validateShopifyEnv', () => {
  const validEnv = {
    SHOPIFY_SHOP_DOMAIN: 'demo-store.myshopify.com',
    SHOPIFY_CLIENT_ID: 'client-id-123',
    SHOPIFY_CLIENT_SECRET: 'client-secret-456',
  };

  it('returns normalized config and defaults API version to 2026-10', () => {
    expect(validateShopifyEnv(validEnv)).toEqual({
      shopDomain: 'demo-store.myshopify.com',
      clientId: 'client-id-123',
      clientSecret: 'client-secret-456',
      apiVersion: '2026-10',
    });
  });

  it('respects an explicit SHOPIFY_API_VERSION and trims whitespace', () => {
    expect(
      validateShopifyEnv({
        SHOPIFY_SHOP_DOMAIN: '  Demo-Store.myshopify.com  ',
        SHOPIFY_CLIENT_ID: '  client-id-123  ',
        SHOPIFY_CLIENT_SECRET: '  client-secret-456  ',
        SHOPIFY_API_VERSION: ' 2026-07 ',
      }),
    ).toEqual({
      shopDomain: 'demo-store.myshopify.com',
      clientId: 'client-id-123',
      clientSecret: 'client-secret-456',
      apiVersion: '2026-07',
    });
  });

  it('throws when SHOPIFY_SHOP_DOMAIN is missing or empty', () => {
    expect(() =>
      validateShopifyEnv({ ...validEnv, SHOPIFY_SHOP_DOMAIN: '' }),
    ).toThrow(/SHOPIFY_SHOP_DOMAIN/);
  });

  it('throws when SHOPIFY_SHOP_DOMAIN includes a protocol or non-myshopify domain', () => {
    expect(() =>
      validateShopifyEnv({
        ...validEnv,
        SHOPIFY_SHOP_DOMAIN: 'https://demo-store.myshopify.com',
      }),
    ).toThrow(/\.myshopify\.com/);

    expect(() =>
      validateShopifyEnv({
        ...validEnv,
        SHOPIFY_SHOP_DOMAIN: 'example.com',
      }),
    ).toThrow(/\.myshopify\.com/);
  });

  it('throws when SHOPIFY_CLIENT_ID or SHOPIFY_CLIENT_SECRET is missing', () => {
    expect(() =>
      validateShopifyEnv({ ...validEnv, SHOPIFY_CLIENT_ID: '   ' }),
    ).toThrow(/SHOPIFY_CLIENT_ID/);

    expect(() =>
      validateShopifyEnv({ ...validEnv, SHOPIFY_CLIENT_SECRET: undefined }),
    ).toThrow(/SHOPIFY_CLIENT_SECRET/);
  });

  it('throws when SHOPIFY_API_VERSION does not match YYYY-MM', () => {
    expect(() =>
      validateShopifyEnv({ ...validEnv, SHOPIFY_API_VERSION: 'latest' }),
    ).toThrow(/SHOPIFY_API_VERSION/);
  });
});
