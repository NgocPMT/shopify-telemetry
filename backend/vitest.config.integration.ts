import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    fileParallelism: false,
    root: './',
    include: ['test/integration/**/*.integration-spec.ts'],
    env: {
      SHOPIFY_SHOP_DOMAIN:
        process.env.SHOPIFY_SHOP_DOMAIN ?? 'test-placeholder.myshopify.com',
      SHOPIFY_CLIENT_ID: process.env.SHOPIFY_CLIENT_ID ?? 'test-client-id',
      SHOPIFY_CLIENT_SECRET:
        process.env.SHOPIFY_CLIENT_SECRET ?? 'test-client-secret',
      SYNC_ON_STARTUP: 'false',
      ENABLE_SWAGGER: 'false',
    },
  },
});
