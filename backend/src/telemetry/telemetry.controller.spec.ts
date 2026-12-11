import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { TelemetryController } from './telemetry.controller.js';
import type { TelemetryService } from './telemetry.service.js';

describe('TelemetryController', () => {
  it('delegates /summary with parsed defaults to TelemetryService', async () => {
    const summaryResult = {
      days: 30,
      includeTest: true,
      currency: 'USD',
      orderCount: 2,
      cancelledOrderCount: 0,
      grossTotalAmount: '100.00',
      paidAmount: '100.00',
      refundedAmount: '0.00',
      netRevenueAmount: '100.00',
      lowStockCount: 1,
      webhookCounts: { queued: 0, processed: 0, failed: 0 },
    };
    const getSummaryMock = vi.fn().mockResolvedValue(summaryResult);
    const service = {
      getSummary: getSummaryMock,
    } as unknown as TelemetryService;

    const controller = new TelemetryController(service);
    await expect(controller.getSummary()).resolves.toEqual(summaryResult);
    expect(getSummaryMock).toHaveBeenCalledWith({
      days: 30,
      includeTest: true,
    });
  });

  it('rejects invalid query params on /summary before calling service', async () => {
    const getSummaryMock = vi.fn();
    const service = {
      getSummary: getSummaryMock,
    } as unknown as TelemetryService;
    const controller = new TelemetryController(service);

    await expect(controller.getSummary('0', 'true')).rejects.toThrow(
      BadRequestException,
    );
    await expect(controller.getSummary('7', 'maybe')).rejects.toThrow(
      BadRequestException,
    );
    expect(getSummaryMock).not.toHaveBeenCalled();
  });
});
