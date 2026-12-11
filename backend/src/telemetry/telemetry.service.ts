import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Cache } from 'cache-manager';
import { DatabaseService } from '../database/database.service.js';

const DEFAULT_CACHE_TTL_MS = 30000;

/** Serves cached telemetry aggregations backed by PostgreSQL. */
@Injectable()
export class TelemetryService {
  private readonly inflight = new Map<string, Promise<unknown>>();
  private readonly ttlMs: number;

  constructor(
    readonly database: DatabaseService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    configService: ConfigService,
  ) {
    this.ttlMs = configService.get<number>(
      'TELEMETRY_CACHE_TTL_MS',
      DEFAULT_CACHE_TTL_MS,
    );
  }

  /** Returns a cached entry or runs loader once across concurrent callers. */
  async getOrSet<T>(key: string, loader: () => Promise<T>): Promise<T> {
    if (this.ttlMs <= 0) {
      return loader();
    }

    const cached = await this.cacheManager.get<T>(key);
    if (cached !== undefined) {
      return cached;
    }

    const existing = this.inflight.get(key) as Promise<T> | undefined;
    if (existing) {
      return existing;
    }

    const promise = (async () => {
      try {
        const value = await loader();
        await this.cacheManager.set(key, value, this.ttlMs);
        return value;
      } finally {
        this.inflight.delete(key);
      }
    })();

    this.inflight.set(key, promise);
    return promise;
  }
}
