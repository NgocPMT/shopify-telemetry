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
