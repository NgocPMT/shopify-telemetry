export interface EnvConfig extends Record<string, unknown> {
  PORT: number;
  DATABASE_URL: string;
  TELEMETRY_CACHE_TTL_MS: number;
}

/** Validates required runtime environment variables for NestJS ConfigModule. */
export function validateEnv(config: Record<string, unknown>): EnvConfig {
  const rawDatabaseUrl = config.DATABASE_URL;
  if (
    typeof rawDatabaseUrl !== 'string' ||
    rawDatabaseUrl.trim().length === 0
  ) {
    throw new Error('DATABASE_URL environment variable is required');
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawDatabaseUrl);
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL');
  }

  if (
    parsedUrl.protocol !== 'postgres:' &&
    parsedUrl.protocol !== 'postgresql:'
  ) {
    throw new Error(
      'DATABASE_URL must use the postgres:// or postgresql:// scheme',
    );
  }

  const rawPort = config.PORT;
  let port = 3000;
  if (rawPort !== undefined && rawPort !== '') {
    const parsedPort = Number(rawPort);
    if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
      throw new Error('PORT must be an integer between 1 and 65535');
    }
    port = parsedPort;
  }

  const rawTtl = config.TELEMETRY_CACHE_TTL_MS;
  let telemetryCacheTtlMs = 30000;
  if (
    rawTtl !== undefined &&
    (typeof rawTtl !== 'string' || rawTtl.trim() !== '')
  ) {
    const parsedTtl =
      typeof rawTtl === 'number' || typeof rawTtl === 'string'
        ? Number(rawTtl)
        : Number.NaN;
    if (!Number.isInteger(parsedTtl) || parsedTtl < 0) {
      throw new Error('TELEMETRY_CACHE_TTL_MS must be a non-negative integer');
    }
    telemetryCacheTtlMs = parsedTtl;
  }

  return {
    ...config,
    DATABASE_URL: rawDatabaseUrl,
    PORT: port,
    TELEMETRY_CACHE_TTL_MS: telemetryCacheTtlMs,
  };
}
