import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  TelemetryApiError,
  fetchDailyRevenue,
  fetchHealth,
  fetchLowStockInventory,
  fetchPipelineHealth,
  fetchTelemetryOrders,
  fetchTelemetrySummary,
} from './telemetry.ts';

describe('telemetry API client', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('requests summary with days and includeTest query params', async () => {
    const payload = {
      days: 30,
      includeTest: true,
      currency: 'USD',
      orderCount: 12,
      cancelledOrderCount: 1,
      refundedOrderCount: 1,
      grossTotalAmount: '1500.00',
      paidAmount: '1400.00',
      refundedAmount: '100.00',
      netRevenueAmount: '1300.00',
      lowStockCount: 3,
      webhookCounts: { queued: 1, processed: 20, failed: 2 },
    };
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify(payload), { status: 200 }),
      );

    const controller = new AbortController();
    const result = await fetchTelemetrySummary(
      { days: 30, includeTest: true },
      controller.signal,
    );

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/telemetry/summary?days=30&includeTest=true',
      { signal: controller.signal },
    );
    expect(result).toEqual(payload);
  });

  it('requests daily revenue, health, and pipeline endpoints', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: 'ok' }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            days: 7,
            includeTest: false,
            currency: 'USD',
            series: [],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            failedLimit: 5,
            webhookCounts: { queued: 0, processed: 10, failed: 1 },
            recentFailures: [],
            latestReconciliation: null,
          }),
          { status: 200 },
        ),
      );

    await fetchHealth();
    await fetchDailyRevenue({ days: 7, includeTest: false });
    await fetchPipelineHealth({ failedLimit: 5 });

    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/health', {
      signal: undefined,
    });
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/telemetry/revenue/daily?days=7&includeTest=false',
      { signal: undefined },
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      '/api/telemetry/pipeline?failedLimit=5',
      { signal: undefined },
    );
  });

  it('omits empty optional filters for orders and low-stock endpoints', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            limit: 20,
            offset: 0,
            financialStatus: null,
            includeTest: true,
            total: 0,
            items: [],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            limit: 25,
            offset: 25,
            threshold: 5,
            total: 0,
            items: [],
          }),
          { status: 200 },
        ),
      );

    await fetchTelemetryOrders({
      limit: 20,
      offset: 0,
      financialStatus: '',
      includeTest: true,
    });
    await fetchLowStockInventory({ limit: 25, offset: 25, threshold: 5 });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/telemetry/orders?limit=20&offset=0&includeTest=true',
      { signal: undefined },
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/telemetry/inventory/low-stock?limit=25&offset=25&threshold=5',
      { signal: undefined },
    );
  });

  it('throws TelemetryApiError on non-OK HTTP responses', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ message: 'Internal failure' }), {
        status: 500,
      }),
    );

    await expect(
      fetchTelemetrySummary({ days: 30, includeTest: true }),
    ).rejects.toMatchObject({
      name: 'TelemetryApiError',
      status: 500,
    });
    await expect(
      fetchTelemetrySummary({ days: 30, includeTest: true }),
    ).rejects.toBeInstanceOf(TelemetryApiError);
  });
});
