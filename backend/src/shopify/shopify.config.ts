import { registerAs } from '@nestjs/config';

export interface ShopifyEnvConfig {
  shopDomain: string;
  clientId: string;
  clientSecret: string;
  apiVersion: string;
}

const DEFAULT_API_VERSION = '2026-10';
const SHOP_DOMAIN_PATTERN = /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/;
const API_VERSION_PATTERN = /^\d{4}-\d{2}$/;

function requireNonEmptyString(
  env: Record<string, unknown>,
  key: string,
): string {
  const value = env[key];
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`${key} environment variable is required`);
  }
  return value.trim();
}

/** Validates Shopify Admin API credentials and store configuration. */
export function validateShopifyEnv(
  env: Record<string, unknown>,
): ShopifyEnvConfig {
  const shopDomain = requireNonEmptyString(
    env,
    'SHOPIFY_SHOP_DOMAIN',
  ).toLowerCase();
  if (!SHOP_DOMAIN_PATTERN.test(shopDomain)) {
    throw new Error(
      'SHOPIFY_SHOP_DOMAIN must be a valid *.myshopify.com hostname without protocol',
    );
  }

  const clientId = requireNonEmptyString(env, 'SHOPIFY_CLIENT_ID');
  const clientSecret = requireNonEmptyString(env, 'SHOPIFY_CLIENT_SECRET');

  const rawVersion = env.SHOPIFY_API_VERSION;
  let apiVersion = DEFAULT_API_VERSION;
  if (typeof rawVersion === 'string' && rawVersion.trim().length > 0) {
    apiVersion = rawVersion.trim();
    if (!API_VERSION_PATTERN.test(apiVersion)) {
      throw new Error('SHOPIFY_API_VERSION must match YYYY-MM');
    }
  }

  return {
    shopDomain,
    clientId,
    clientSecret,
    apiVersion,
  };
}

export const shopifyConfig = registerAs('shopify', () =>
  validateShopifyEnv(process.env),
);
