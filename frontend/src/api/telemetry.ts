export interface WebhookCountsDto {
  queued: number;
  processed: number;
  failed: number;
}

export interface TelemetrySummaryDto {
  days: number;
  includeTest: boolean;
  currency: string | null;
  orderCount: number;
  cancelledOrderCount: number;
  refundedOrderCount: number;
  grossTotalAmount: string;
  paidAmount: string;
  refundedAmount: string;
  netRevenueAmount: string;
  lowStockCount: number;
  webhookCounts: WebhookCountsDto;
}

export interface DailyRevenuePointDto {
  date: string;
  orderCount: number;
  grossTotalAmount: string;
  paidAmount: string;
  refundedAmount: string;
  netRevenueAmount: string;
}

export interface DailyRevenueResponseDto {
  days: number;
  includeTest: boolean;
  currency: string | null;
  series: DailyRevenuePointDto[];
}

export interface TelemetryOrderItemDto {
  shopifyOrderId: string;
  orderName: string;
  currency: string;
  grossTotalAmount: string;
  currentTotalAmount: string;
  paidAmount: string;
  refundedAmount: string;
  netRevenueAmount: string;
  financialStatus: string;
  fulfillmentStatus: string | null;
  cancelledAt: string | null;
  isTest: boolean;
  shopifyCreatedAt: string;
  shopifyUpdatedAt: string;
}

export interface TelemetryOrdersResponseDto {
  limit: number;
  offset: number;
  financialStatus: string | null;
  includeTest: boolean;
  total: number;
  items: TelemetryOrderItemDto[];
}

export interface LowStockItemDto {
  shopifyInventoryItemId: string;
  shopifyLocationId: string;
  locationName: string | null;
  sku: string | null;
  productTitle: string | null;
  variantTitle: string | null;
  available: number;
  lowStockThreshold: number;
  tracked: boolean;
  shopifyUpdatedAt: string | null;
}

export interface LowStockResponseDto {
  limit: number;
  offset: number;
  threshold: number | null;
  total: number;
  items: LowStockItemDto[];
}

export interface PipelineFailureItemDto {
  id: string;
  webhookId: string;
  topic: string;
  errorMessage: string | null;
  receivedAt: string;
  triggeredAt: string | null;
}

export interface LatestReconciliationDto {
  id: string;
  reportDate: string;
  ordersChecked: number;
  ordersBackfilled: number;
  grossTotalAmount: string;
  netRevenueAmount: string;
  s3ReportKey: string | null;
  status: string;
  createdAt: string;
}

export interface PipelineHealthResponseDto {
  failedLimit: number;
  webhookCounts: WebhookCountsDto;
  recentFailures: PipelineFailureItemDto[];
  latestReconciliation: LatestReconciliationDto | null;
}

export interface HealthResponseDto {
  status: string;
}

/** Error raised when a telemetry API request returns a non-OK HTTP status. */
export class TelemetryApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'TelemetryApiError';
    this.status = status;
  }
}

async function requestJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    let detail = response.statusText || `HTTP ${response.status}`;
    try {
      const body = (await response.json()) as { message?: string };
      if (body && typeof body.message === 'string') {
        detail = body.message;
      }
    } catch {
      // Fall back to HTTP status text when response body is not JSON.
    }
    throw new TelemetryApiError(response.status, detail);
  }
  return (await response.json()) as T;
}

/** Fetch backend liveness status from /api/health. */
export function fetchHealth(signal?: AbortSignal): Promise<HealthResponseDto> {
  return requestJson<HealthResponseDto>('/api/health', signal);
}

/** Fetch aggregate telemetry summary metrics. */
export function fetchTelemetrySummary(
  params: { days: number; includeTest: boolean },
  signal?: AbortSignal,
): Promise<TelemetrySummaryDto> {
  const query = new URLSearchParams({
    days: String(params.days),
    includeTest: String(params.includeTest),
  });
  return requestJson<TelemetrySummaryDto>(
    `/api/telemetry/summary?${query.toString()}`,
    signal,
  );
}

/** Fetch daily revenue time series. */
export function fetchDailyRevenue(
  params: { days: number; includeTest: boolean },
  signal?: AbortSignal,
): Promise<DailyRevenueResponseDto> {
  const query = new URLSearchParams({
    days: String(params.days),
    includeTest: String(params.includeTest),
  });
  return requestJson<DailyRevenueResponseDto>(
    `/api/telemetry/revenue/daily?${query.toString()}`,
    signal,
  );
}

/** Fetch paginated orders feed with optional status and test filters. */
export function fetchTelemetryOrders(
  params: {
    limit?: number;
    offset?: number;
    financialStatus?: string | null;
    includeTest?: boolean;
  },
  signal?: AbortSignal,
): Promise<TelemetryOrdersResponseDto> {
  const query = new URLSearchParams();
  if (params.limit !== undefined) {
    query.set('limit', String(params.limit));
  }
  if (params.offset !== undefined) {
    query.set('offset', String(params.offset));
  }
  if (params.financialStatus) {
    query.set('financialStatus', params.financialStatus);
  }
  if (params.includeTest !== undefined) {
    query.set('includeTest', String(params.includeTest));
  }
  const qs = query.toString();
  return requestJson<TelemetryOrdersResponseDto>(
    qs ? `/api/telemetry/orders?${qs}` : '/api/telemetry/orders',
    signal,
  );
}

/** Fetch paginated low-stock inventory feed with optional threshold override. */
export function fetchLowStockInventory(
  params: { limit?: number; offset?: number; threshold?: number | null },
  signal?: AbortSignal,
): Promise<LowStockResponseDto> {
  const query = new URLSearchParams();
  if (params.limit !== undefined) {
    query.set('limit', String(params.limit));
  }
  if (params.offset !== undefined) {
    query.set('offset', String(params.offset));
  }
  if (params.threshold !== undefined && params.threshold !== null) {
    query.set('threshold', String(params.threshold));
  }
  const qs = query.toString();
  return requestJson<LowStockResponseDto>(
    qs
      ? `/api/telemetry/inventory/low-stock?${qs}`
      : '/api/telemetry/inventory/low-stock',
    signal,
  );
}

/** Fetch webhook pipeline health and latest reconciliation summary. */
export function fetchPipelineHealth(
  params?: { failedLimit?: number },
  signal?: AbortSignal,
): Promise<PipelineHealthResponseDto> {
  const query = new URLSearchParams();
  if (params?.failedLimit !== undefined) {
    query.set('failedLimit', String(params.failedLimit));
  }
  const qs = query.toString();
  return requestJson<PipelineHealthResponseDto>(
    qs ? `/api/telemetry/pipeline?${qs}` : '/api/telemetry/pipeline',
    signal,
  );
}
