import { ConfigService } from '@nestjs/config';
import { vi } from 'vitest';
import { validateEnv } from './database.config.js';
import { DatabaseService } from './database.service.js';

describe('validateEnv', () => {
  it('accepts a valid postgres:// DATABASE_URL and defaults PORT to 3000', () => {
    const result = validateEnv({
      DATABASE_URL:
        'postgres://shopify:shopify@localhost:5432/shopify_telemetry',
    });

    expect(result).toEqual({
      DATABASE_URL:
        'postgres://shopify:shopify@localhost:5432/shopify_telemetry',
      PORT: 3000,
      TELEMETRY_CACHE_TTL_MS: 30000,
    });
  });

  it('accepts a postgresql:// DATABASE_URL and custom PORT', () => {
    const result = validateEnv({
      DATABASE_URL: 'postgresql://user:pass@db.example.com:5432/app',
      PORT: '4000',
      TELEMETRY_CACHE_TTL_MS: '0',
    });

    expect(result).toEqual({
      DATABASE_URL: 'postgresql://user:pass@db.example.com:5432/app',
      PORT: 4000,
      TELEMETRY_CACHE_TTL_MS: 0,
    });
  });

  it('throws when TELEMETRY_CACHE_TTL_MS is negative or non-integer', () => {
    expect(() =>
      validateEnv({
        DATABASE_URL:
          'postgres://shopify:shopify@localhost:5432/shopify_telemetry',
        TELEMETRY_CACHE_TTL_MS: '-1',
      }),
    ).toThrow(/TELEMETRY_CACHE_TTL_MS/);

    expect(() =>
      validateEnv({
        DATABASE_URL:
          'postgres://shopify:shopify@localhost:5432/shopify_telemetry',
        TELEMETRY_CACHE_TTL_MS: '12.5',
      }),
    ).toThrow(/TELEMETRY_CACHE_TTL_MS/);

    expect(() =>
      validateEnv({
        DATABASE_URL:
          'postgres://shopify:shopify@localhost:5432/shopify_telemetry',
        TELEMETRY_CACHE_TTL_MS: 'abc',
      }),
    ).toThrow(/TELEMETRY_CACHE_TTL_MS/);
  });

  it('preserves additional environment keys for feature modules', () => {
    const result = validateEnv({
      DATABASE_URL:
        'postgres://shopify:shopify@localhost:5432/shopify_telemetry',
      SHOPIFY_SHOP_DOMAIN: 'demo.myshopify.com',
      ENABLE_SWAGGER: 'true',
    });

    expect(result).toMatchObject({
      DATABASE_URL:
        'postgres://shopify:shopify@localhost:5432/shopify_telemetry',
      PORT: 3000,
      SHOPIFY_SHOP_DOMAIN: 'demo.myshopify.com',
      ENABLE_SWAGGER: 'true',
    });
  });

  it('throws when DATABASE_URL is missing', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });

  it('throws when DATABASE_URL is not a PostgreSQL URL', () => {
    expect(() =>
      validateEnv({ DATABASE_URL: 'mysql://localhost:3306/app' }),
    ).toThrow(/DATABASE_URL/);
  });

  it('throws when PORT is out of range', () => {
    expect(() =>
      validateEnv({
        DATABASE_URL:
          'postgres://shopify:shopify@localhost:5432/shopify_telemetry',
        PORT: '70000',
      }),
    ).toThrow(/PORT/);
  });
});

describe('DatabaseService', () => {
  let service: DatabaseService;

  beforeEach(() => {
    const configService = {
      getOrThrow: vi
        .fn()
        .mockReturnValue(
          'postgres://shopify:shopify@localhost:5432/shopify_telemetry?sslmode=disable',
        ),
    } as unknown as ConfigService;

    service = new DatabaseService(configService);
  });

  afterEach(async () => {
    await service.onModuleDestroy();
  });

  it('initializes a Kysely instance', () => {
    expect(service.db).toBeDefined();
  });

  it('executes SELECT 1 on ping()', async () => {
    const executeSpy = vi
      .spyOn(service.db.getExecutor(), 'executeQuery')
      .mockResolvedValue({ rows: [{ '?column?': 1 }] });

    await expect(service.ping()).resolves.toBeUndefined();
    expect(executeSpy).toHaveBeenCalledTimes(1);
  });

  it('destroys the Kysely instance on module destroy', async () => {
    const destroySpy = vi
      .spyOn(service.db, 'destroy')
      .mockResolvedValue(undefined);

    await service.onModuleDestroy();

    expect(destroySpy).toHaveBeenCalledTimes(1);
  });
});
