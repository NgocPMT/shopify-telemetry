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
      refundedOrderCount: 0,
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

  it('delegates /revenue/daily with parsed query params to TelemetryService', async () => {
    const dailyResult = {
      days: 7,
      includeTest: false,
      currency: 'USD',
      series: [],
    };
    const getDailyRevenueMock = vi.fn().mockResolvedValue(dailyResult);
    const service = {
      getDailyRevenue: getDailyRevenueMock,
    } as unknown as TelemetryService;

    const controller = new TelemetryController(service);
    await expect(controller.getDailyRevenue('7', 'false')).resolves.toEqual(
      dailyResult,
    );
    expect(getDailyRevenueMock).toHaveBeenCalledWith({
      days: 7,
      includeTest: false,
    });
  });

  it('rejects invalid query params on /revenue/daily before calling service', async () => {
    const getDailyRevenueMock = vi.fn();
    const service = {
      getDailyRevenue: getDailyRevenueMock,
    } as unknown as TelemetryService;
    const controller = new TelemetryController(service);

    await expect(controller.getDailyRevenue('366', 'true')).rejects.toThrow(
      BadRequestException,
    );
    expect(getDailyRevenueMock).not.toHaveBeenCalled();
  });

  it('delegates /orders with parsed query params to TelemetryService', async () => {
    const ordersResult = {
      limit: 20,
      offset: 0,
      financialStatus: null,
      includeTest: true,
      total: 0,
      items: [],
    };
    const getOrdersMock = vi.fn().mockResolvedValue(ordersResult);
    const service = {
      getOrders: getOrdersMock,
    } as unknown as TelemetryService;

    const controller = new TelemetryController(service);
    await expect(
      controller.getOrders('10', '5', 'paid', 'false'),
    ).resolves.toEqual(ordersResult);
    expect(getOrdersMock).toHaveBeenCalledWith({
      limit: 10,
      offset: 5,
      financialStatus: 'PAID',
      includeTest: false,
    });
  });

  it('rejects invalid query params on /orders before calling service', async () => {
    const getOrdersMock = vi.fn();
    const service = {
      getOrders: getOrdersMock,
    } as unknown as TelemetryService;
    const controller = new TelemetryController(service);

    await expect(controller.getOrders('0')).rejects.toThrow(
      BadRequestException,
    );
    await expect(controller.getOrders('20', '-1')).rejects.toThrow(
      BadRequestException,
    );
    expect(getOrdersMock).not.toHaveBeenCalled();
  });

  it('delegates /inventory/low-stock with parsed query params to TelemetryService', async () => {
    const lowStockResult = {
      limit: 50,
      offset: 0,
      threshold: 0,
      total: 0,
      items: [],
    };
    const getLowStockMock = vi.fn().mockResolvedValue(lowStockResult);
    const service = {
      getLowStock: getLowStockMock,
    } as unknown as TelemetryService;

    const controller = new TelemetryController(service);
    await expect(controller.getLowStock('15', '2', '0')).resolves.toEqual(
      lowStockResult,
    );
    expect(getLowStockMock).toHaveBeenCalledWith({
      limit: 15,
      offset: 2,
      threshold: 0,
    });
  });

  it('rejects invalid query params on /inventory/low-stock before calling service', async () => {
    const getLowStockMock = vi.fn();
    const service = {
      getLowStock: getLowStockMock,
    } as unknown as TelemetryService;
    const controller = new TelemetryController(service);

    await expect(controller.getLowStock('50', '0', '-1')).rejects.toThrow(
      BadRequestException,
    );
    expect(getLowStockMock).not.toHaveBeenCalled();
  });

  it('delegates /pipeline with parsed query params to TelemetryService', async () => {
    const pipelineResult = {
      failedLimit: 5,
      webhookCounts: { queued: 0, processed: 0, failed: 0 },
      recentFailures: [],
      latestReconciliation: null,
    };
    const getPipelineMock = vi.fn().mockResolvedValue(pipelineResult);
    const service = {
      getPipeline: getPipelineMock,
    } as unknown as TelemetryService;

    const controller = new TelemetryController(service);
    await expect(controller.getPipeline('5')).resolves.toEqual(pipelineResult);
    expect(getPipelineMock).toHaveBeenCalledWith({ failedLimit: 5 });
  });

  it('rejects invalid query params on /pipeline before calling service', async () => {
    const getPipelineMock = vi.fn();
    const service = {
      getPipeline: getPipelineMock,
    } as unknown as TelemetryService;
    const controller = new TelemetryController(service);

    await expect(controller.getPipeline('51')).rejects.toThrow(
      BadRequestException,
    );
    expect(getPipelineMock).not.toHaveBeenCalled();
  });
});
