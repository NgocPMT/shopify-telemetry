import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import {
  parseBooleanQuery,
  parseIntQuery,
  parseLowStockQuery,
  parseOrdersTelemetryQuery,
  parsePipelineQuery,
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

  describe('parseOrdersTelemetryQuery', () => {
    it('defaults to limit=20, offset=0, financialStatus=null, includeTest=true', () => {
      expect(parseOrdersTelemetryQuery({})).toEqual({
        limit: 20,
        offset: 0,
        financialStatus: null,
        includeTest: true,
      });
    });

    it('normalizes financialStatus to uppercase and trims whitespace', () => {
      expect(
        parseOrdersTelemetryQuery({
          limit: '50',
          offset: '10',
          financialStatus: ' paid ',
          includeTest: 'false',
        }),
      ).toEqual({
        limit: 50,
        offset: 10,
        financialStatus: 'PAID',
        includeTest: false,
      });
    });

    it('treats blank financialStatus as null and rejects invalid limit/offset', () => {
      expect(parseOrdersTelemetryQuery({ financialStatus: '   ' })).toEqual({
        limit: 20,
        offset: 0,
        financialStatus: null,
        includeTest: true,
      });

      expect(() => parseOrdersTelemetryQuery({ limit: '0' })).toThrow(
        BadRequestException,
      );
      expect(() => parseOrdersTelemetryQuery({ limit: '101' })).toThrow(
        BadRequestException,
      );
      expect(() => parseOrdersTelemetryQuery({ offset: '-1' })).toThrow(
        BadRequestException,
      );
      expect(() =>
        parseOrdersTelemetryQuery({ financialStatus: ['PAID', 'REFUNDED'] }),
      ).toThrow(BadRequestException);
    });
  });

  describe('parseLowStockQuery', () => {
    it('defaults to limit=50, offset=0, threshold=null', () => {
      expect(parseLowStockQuery({})).toEqual({
        limit: 50,
        offset: 0,
        threshold: null,
      });
    });

    it('parses threshold=0 and positive values, and rejects negative threshold', () => {
      expect(
        parseLowStockQuery({ limit: '25', offset: '5', threshold: '0' }),
      ).toEqual({
        limit: 25,
        offset: 5,
        threshold: 0,
      });

      expect(parseLowStockQuery({ threshold: '  ' })).toEqual({
        limit: 50,
        offset: 0,
        threshold: null,
      });

      expect(() => parseLowStockQuery({ threshold: '-1' })).toThrow(
        BadRequestException,
      );
      expect(() => parseLowStockQuery({ limit: '101' })).toThrow(
        BadRequestException,
      );
    });
  });

  describe('parsePipelineQuery', () => {
    it('defaults to failedLimit=10 and validates 1-50 range', () => {
      expect(parsePipelineQuery({})).toEqual({ failedLimit: 10 });
      expect(parsePipelineQuery({ failedLimit: '25' })).toEqual({
        failedLimit: 25,
      });

      expect(() => parsePipelineQuery({ failedLimit: '0' })).toThrow(
        BadRequestException,
      );
      expect(() => parsePipelineQuery({ failedLimit: '51' })).toThrow(
        BadRequestException,
      );
    });
  });
});
