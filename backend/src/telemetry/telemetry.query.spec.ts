import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import {
  parseBooleanQuery,
  parseIntQuery,
  parseTelemetryWindowQuery,
} from './telemetry.query.js';

describe('telemetry query parsers', () => {
  describe('parseIntQuery', () => {
    const opts = { name: 'days', defaultValue: 30, min: 1, max: 365 };

    it('returns defaultValue when undefined or empty string', () => {
      expect(parseIntQuery(undefined, opts)).toBe(30);
      expect(parseIntQuery('', opts)).toBe(30);
      expect(parseIntQuery('   ', opts)).toBe(30);
    });

    it('parses valid boundary integers', () => {
      expect(parseIntQuery('1', opts)).toBe(1);
      expect(parseIntQuery('365', opts)).toBe(365);
      expect(parseIntQuery(' 14 ', opts)).toBe(14);
    });

    it('throws BadRequestException on invalid, float, or out-of-range values', () => {
      for (const bad of ['0', '-1', '366', '7.5', 'abc', ['7', '30']]) {
        expect(() => parseIntQuery(bad, opts)).toThrow(BadRequestException);
      }
    });
  });

  describe('parseBooleanQuery', () => {
    const opts = { name: 'includeTest', defaultValue: true };

    it('returns defaultValue when undefined or empty string', () => {
      expect(parseBooleanQuery(undefined, opts)).toBe(true);
      expect(parseBooleanQuery('', opts)).toBe(true);
    });

    it('parses true and false case-insensitively', () => {
      expect(parseBooleanQuery('true', opts)).toBe(true);
      expect(parseBooleanQuery('FALSE', opts)).toBe(false);
      expect(parseBooleanQuery(' false ', opts)).toBe(false);
    });

    it('throws BadRequestException on non-boolean strings or arrays', () => {
      for (const bad of ['1', '0', 'yes', 'maybe', ['true', 'false']]) {
        expect(() => parseBooleanQuery(bad, opts)).toThrow(BadRequestException);
      }
    });
  });

  describe('parseTelemetryWindowQuery', () => {
    it('defaults to days=30 and includeTest=true', () => {
      expect(parseTelemetryWindowQuery({})).toEqual({
        days: 30,
        includeTest: true,
      });
    });

    it('parses valid days and includeTest values', () => {
      expect(
        parseTelemetryWindowQuery({ days: '7', includeTest: 'false' }),
      ).toEqual({
        days: 7,
        includeTest: false,
      });
    });
  });
});
