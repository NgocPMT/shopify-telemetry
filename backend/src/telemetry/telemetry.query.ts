import { BadRequestException } from '@nestjs/common';

export interface TelemetryWindowQuery {
  days: number;
  includeTest: boolean;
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
