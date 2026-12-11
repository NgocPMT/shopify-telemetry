import type { ConfigService } from '@nestjs/config';
import type { Cache } from 'cache-manager';
import { describe, expect, it, vi } from 'vitest';
import type { DatabaseService } from '../database/database.service.js';
import { TelemetryService } from './telemetry.service.js';

function createMemoryCacheMock(): Cache & {
  store: Map<string, unknown>;
  get: ReturnType<typeof vi.fn>;
  set: ReturnType<typeof vi.fn>;
} {
  const store = new Map<string, unknown>();
  return {
    store,
    get: vi.fn(async (key: string) => store.get(key)),
    set: vi.fn(async (key: string, value: unknown) => {
      store.set(key, value);
      return value;
    }),
  } as unknown as Cache & {
    store: Map<string, unknown>;
    get: ReturnType<typeof vi.fn>;
    set: ReturnType<typeof vi.fn>;
  };
}

function createConfigService(ttlMs = 30000): ConfigService {
  return {
    get: vi.fn((key: string, fallback?: unknown) =>
      key === 'TELEMETRY_CACHE_TTL_MS' ? ttlMs : fallback,
    ),
  } as unknown as ConfigService;
}

describe('TelemetryService caching', () => {
  it('returns cached value on hit without re-invoking loader', async () => {
    const cache = createMemoryCacheMock();
    const service = new TelemetryService(
      {} as DatabaseService,
      cache,
      createConfigService(30000),
    );
    const loader = vi.fn().mockResolvedValue({ count: 42 });

    const first = await service.getOrSet('telemetry:test', loader);
    const second = await service.getOrSet('telemetry:test', loader);

    expect(first).toEqual({ count: 42 });
    expect(second).toEqual({ count: 42 });
    expect(loader).toHaveBeenCalledTimes(1);
    expect(cache.set).toHaveBeenCalledWith(
      'telemetry:test',
      { count: 42 },
      30000,
    );
  });

  it('deduplicates concurrent cache misses for the same key', async () => {
    const cache = createMemoryCacheMock();
    const service = new TelemetryService(
      {} as DatabaseService,
      cache,
      createConfigService(30000),
    );

    let resolveLoader!: (value: { ok: boolean }) => void;
    const loader = vi.fn(
      () =>
        new Promise<{ ok: boolean }>((resolve) => {
          resolveLoader = resolve;
        }),
    );

    const p1 = service.getOrSet('telemetry:concurrent', loader);
    const p2 = service.getOrSet('telemetry:concurrent', loader);

    await vi.waitFor(() => expect(loader).toHaveBeenCalledTimes(1));
    resolveLoader({ ok: true });

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toEqual({ ok: true });
    expect(r2).toEqual({ ok: true });
  });

  it('clears in-flight entry on loader error so subsequent calls retry', async () => {
    const cache = createMemoryCacheMock();
    const service = new TelemetryService(
      {} as DatabaseService,
      cache,
      createConfigService(30000),
    );
    const loader = vi
      .fn()
      .mockRejectedValueOnce(new Error('DB transient error'))
      .mockResolvedValueOnce({ recovered: true });

    await expect(service.getOrSet('telemetry:retry', loader)).rejects.toThrow(
      'DB transient error',
    );
    await expect(service.getOrSet('telemetry:retry', loader)).resolves.toEqual({
      recovered: true,
    });
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('bypasses cache store when TELEMETRY_CACHE_TTL_MS is 0', async () => {
    const cache = createMemoryCacheMock();
    const service = new TelemetryService(
      {} as DatabaseService,
      cache,
      createConfigService(0),
    );
    const loader = vi
      .fn()
      .mockResolvedValueOnce({ n: 1 })
      .mockResolvedValueOnce({ n: 2 });

    await expect(
      service.getOrSet('telemetry:nocache', loader),
    ).resolves.toEqual({
      n: 1,
    });
    await expect(
      service.getOrSet('telemetry:nocache', loader),
    ).resolves.toEqual({
      n: 2,
    });
    expect(loader).toHaveBeenCalledTimes(2);
    expect(cache.get).not.toHaveBeenCalled();
    expect(cache.set).not.toHaveBeenCalled();
  });
});
