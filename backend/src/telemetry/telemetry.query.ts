import { BadRequestException } from '@nestjs/common';

export interface TelemetryWindowQuery {
  days: number;
  includeTest: boolean;
}

export interface OrdersTelemetryQuery {
  limit: number;
  offset: number;
  financialStatus: string | null;
  includeTest: boolean;
}

export interface LowStockQuery {
  limit: number;
  offset: number;
  threshold: number | null;
}

export interface PipelineQuery {
  failedLimit: number;
}

/** Parses an optional integer query parameter within [min, max]. */
export function parseIntQuery(
  raw: unknown,
  opts: { name: string; defaultValue: number; min: number; max: number },
): number {
  if (raw === undefined) {
    return opts.defaultValue;
  }
  if (typeof raw !== 'string') {
    throw new BadRequestException(`${opts.name} must be an integer`);
  }

  const trimmed = raw.trim();
  if (trimmed === '') {
    return opts.defaultValue;
  }

  if (!/^-?\d+$/.test(trimmed)) {
    throw new BadRequestException(`${opts.name} must be an integer`);
  }

  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < opts.min || parsed > opts.max) {
    throw new BadRequestException(
      `${opts.name} must be between ${opts.min} and ${opts.max}`,
    );
  }

  return parsed;
}

/** Parses an optional boolean query parameter ('true' | 'false'). */
export function parseBooleanQuery(
  raw: unknown,
  opts: { name: string; defaultValue: boolean },
): boolean {
  if (raw === undefined) {
    return opts.defaultValue;
  }
  if (typeof raw !== 'string') {
    throw new BadRequestException(`${opts.name} must be true or false`);
  }

  const normalized = raw.trim().toLowerCase();
  if (normalized === '') {
    return opts.defaultValue;
  }
  if (normalized === 'true') {
    return true;
  }
  if (normalized === 'false') {
    return false;
  }

  throw new BadRequestException(`${opts.name} must be true or false`);
}

/** Parses shared window parameters for summary and daily revenue endpoints. */
export function parseTelemetryWindowQuery(query: {
  days?: unknown;
  includeTest?: unknown;
}): TelemetryWindowQuery {
  return {
    days: parseIntQuery(query.days, {
      name: 'days',
      defaultValue: 30,
      min: 1,
      max: 365,
    }),
    includeTest: parseBooleanQuery(query.includeTest, {
      name: 'includeTest',
      defaultValue: true,
    }),
  };
}

/** Parses an optional trimmed uppercase string query parameter. */
export function parseOptionalUpperStringQuery(
  raw: unknown,
  name: string,
): string | null {
  if (raw === undefined) {
    return null;
  }
  if (typeof raw !== 'string') {
    throw new BadRequestException(`${name} must be a string`);
  }

  const trimmed = raw.trim();
  return trimmed === '' ? null : trimmed.toUpperCase();
}

/** Parses pagination and filter parameters for the orders feed endpoint. */
export function parseOrdersTelemetryQuery(query: {
  limit?: unknown;
  offset?: unknown;
  financialStatus?: unknown;
  includeTest?: unknown;
}): OrdersTelemetryQuery {
  return {
    limit: parseIntQuery(query.limit, {
      name: 'limit',
      defaultValue: 20,
      min: 1,
      max: 100,
    }),
    offset: parseIntQuery(query.offset, {
      name: 'offset',
      defaultValue: 0,
      min: 0,
      max: 1_000_000,
    }),
    financialStatus: parseOptionalUpperStringQuery(
      query.financialStatus,
      'financialStatus',
    ),
    includeTest: parseBooleanQuery(query.includeTest, {
      name: 'includeTest',
      defaultValue: true,
    }),
  };
}

/** Parses an optional integer query parameter, returning null when omitted or blank. */
export function parseOptionalIntQuery(
  raw: unknown,
  opts: { name: string; min: number; max: number },
): number | null {
  if (raw === undefined) {
    return null;
  }
  if (typeof raw !== 'string') {
    throw new BadRequestException(`${opts.name} must be an integer`);
  }
  if (raw.trim() === '') {
    return null;
  }

  return parseIntQuery(raw, {
    ...opts,
    defaultValue: opts.min,
  });
}

/** Parses pagination and threshold override parameters for low-stock alerts. */
export function parseLowStockQuery(query: {
  limit?: unknown;
  offset?: unknown;
  threshold?: unknown;
}): LowStockQuery {
  return {
    limit: parseIntQuery(query.limit, {
      name: 'limit',
      defaultValue: 50,
      min: 1,
      max: 100,
    }),
    offset: parseIntQuery(query.offset, {
      name: 'offset',
      defaultValue: 0,
      min: 0,
      max: 1_000_000,
    }),
    threshold: parseOptionalIntQuery(query.threshold, {
      name: 'threshold',
      min: 0,
      max: 1_000_000,
    }),
  };
}

/** Parses parameters for the webhook and reconciliation pipeline endpoint. */
export function parsePipelineQuery(query: {
  failedLimit?: unknown;
}): PipelineQuery {
  return {
    failedLimit: parseIntQuery(query.failedLimit, {
      name: 'failedLimit',
      defaultValue: 10,
      min: 1,
      max: 50,
    }),
  };
}
