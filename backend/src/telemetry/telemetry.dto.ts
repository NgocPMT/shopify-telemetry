import { ApiProperty } from '@nestjs/swagger';

export class WebhookCountsDto {
  @ApiProperty({ example: 0 })
  queued!: number;

  @ApiProperty({ example: 14 })
  processed!: number;

  @ApiProperty({ example: 1 })
  failed!: number;
}

export class TelemetrySummaryDto {
  @ApiProperty({ example: 30 })
  days!: number;

  @ApiProperty({ example: true })
  includeTest!: boolean;

  @ApiProperty({ example: 'USD', nullable: true, type: String })
  currency!: string | null;

  @ApiProperty({ example: 12 })
  orderCount!: number;

  @ApiProperty({ example: 1 })
  cancelledOrderCount!: number;

  @ApiProperty({ example: '1450.00' })
  grossTotalAmount!: string;

  @ApiProperty({ example: '1300.00' })
  paidAmount!: string;

  @ApiProperty({ example: '50.00' })
  refundedAmount!: string;

  @ApiProperty({ example: '1250.00' })
  netRevenueAmount!: string;

  @ApiProperty({ example: 3 })
  lowStockCount!: number;

  @ApiProperty({ type: WebhookCountsDto })
  webhookCounts!: WebhookCountsDto;
}

export class DailyRevenueBucketDto {
  @ApiProperty({ example: '2026-12-10' })
  date!: string;

  @ApiProperty({ example: 2 })
  orderCount!: number;

  @ApiProperty({ example: '200.00' })
  grossTotalAmount!: string;

  @ApiProperty({ example: '200.00' })
  paidAmount!: string;

  @ApiProperty({ example: '25.00' })
  refundedAmount!: string;

  @ApiProperty({ example: '175.00' })
  netRevenueAmount!: string;
}

export class DailyRevenueResponseDto {
  @ApiProperty({ example: 30 })
  days!: number;

  @ApiProperty({ example: true })
  includeTest!: boolean;

  @ApiProperty({ example: 'USD', nullable: true, type: String })
  currency!: string | null;

  @ApiProperty({ type: [DailyRevenueBucketDto] })
  series!: DailyRevenueBucketDto[];
}

export class TelemetryOrderItemDto {
  @ApiProperty({ example: '6123456789012' })
  shopifyOrderId!: string;

  @ApiProperty({ example: '#1001' })
  orderName!: string;

  @ApiProperty({ example: 'USD' })
  currency!: string;

  @ApiProperty({ example: '150.00' })
  grossTotalAmount!: string;

  @ApiProperty({ example: '125.00' })
  currentTotalAmount!: string;

  @ApiProperty({ example: '150.00' })
  paidAmount!: string;

  @ApiProperty({ example: '25.00' })
  refundedAmount!: string;

  @ApiProperty({ example: '125.00' })
  netRevenueAmount!: string;

  @ApiProperty({ example: 'PARTIALLY_REFUNDED' })
  financialStatus!: string;

  @ApiProperty({ example: 'FULFILLED', nullable: true, type: String })
  fulfillmentStatus!: string | null;

  @ApiProperty({ example: null, nullable: true, type: String })
  cancelledAt!: string | null;

  @ApiProperty({ example: true })
  isTest!: boolean;

  @ApiProperty({ example: '2026-12-10T10:00:00.000Z' })
  shopifyCreatedAt!: string;

  @ApiProperty({ example: '2026-12-10T10:05:00.000Z' })
  shopifyUpdatedAt!: string;
}

export class TelemetryOrdersResponseDto {
  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 0 })
  offset!: number;

  @ApiProperty({ example: 'PAID', nullable: true, type: String })
  financialStatus!: string | null;

  @ApiProperty({ example: true })
  includeTest!: boolean;

  @ApiProperty({ example: 42 })
  total!: number;

  @ApiProperty({ type: [TelemetryOrderItemDto] })
  items!: TelemetryOrderItemDto[];
}

export class LowStockItemDto {
  @ApiProperty({ example: '4512345678901' })
  shopifyInventoryItemId!: string;

  @ApiProperty({ example: '78123456789' })
  shopifyLocationId!: string;

  @ApiProperty({ example: 'Main Warehouse', nullable: true, type: String })
  locationName!: string | null;

  @ApiProperty({ example: 'SKU-TEE-M', nullable: true, type: String })
  sku!: string | null;

  @ApiProperty({ example: 'Classic Tee', nullable: true, type: String })
  productTitle!: string | null;

  @ApiProperty({ example: 'Medium / Black', nullable: true, type: String })
  variantTitle!: string | null;

  @ApiProperty({ example: 3 })
  available!: number;

  @ApiProperty({ example: 10 })
  lowStockThreshold!: number;

  @ApiProperty({ example: true })
  tracked!: boolean;

  @ApiProperty({
    example: '2026-12-10T12:00:00.000Z',
    nullable: true,
    type: String,
  })
  shopifyUpdatedAt!: string | null;
}

export class LowStockResponseDto {
  @ApiProperty({ example: 50 })
  limit!: number;

  @ApiProperty({ example: 0 })
  offset!: number;

  @ApiProperty({ example: null, nullable: true, type: Number })
  threshold!: number | null;

  @ApiProperty({ example: 4 })
  total!: number;

  @ApiProperty({ type: [LowStockItemDto] })
  items!: LowStockItemDto[];
}
