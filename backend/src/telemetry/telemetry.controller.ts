import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import {
  DailyRevenueResponseDto,
  LowStockResponseDto,
  PipelineHealthResponseDto,
  TelemetryOrdersResponseDto,
  TelemetrySummaryDto,
} from './telemetry.dto.js';
import {
  parseLowStockQuery,
  parseOrdersTelemetryQuery,
  parsePipelineQuery,
  parseTelemetryWindowQuery,
} from './telemetry.query.js';
import { TelemetryService } from './telemetry.service.js';

/** Exposes cached read-only telemetry endpoints for the dashboard. */
@ApiTags('telemetry')
@Controller('telemetry')
export class TelemetryController {
  constructor(private readonly telemetryService: TelemetryService) {}

  @Get('summary')
  @ApiOperation({
    summary: 'Get revenue, order, low-stock, and webhook KPI summary',
  })
  @ApiQuery({
    name: 'days',
    required: false,
    type: Number,
    description: 'UTC day window (1-365, default 30)',
  })
  @ApiQuery({
    name: 'includeTest',
    required: false,
    type: Boolean,
    description: 'Include test store orders (default true)',
  })
  @ApiOkResponse({
    description: 'Telemetry KPI summary',
    type: TelemetrySummaryDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid query parameters' })
  async getSummary(
    @Query('days') days?: unknown,
    @Query('includeTest') includeTest?: unknown,
  ): Promise<TelemetrySummaryDto> {
    const params = parseTelemetryWindowQuery({ days, includeTest });
    return this.telemetryService.getSummary(params);
  }

  @Get('revenue/daily')
  @ApiOperation({
    summary: 'Get zero-filled UTC daily revenue time series',
  })
  @ApiQuery({
    name: 'days',
    required: false,
    type: Number,
    description: 'UTC day window (1-365, default 30)',
  })
  @ApiQuery({
    name: 'includeTest',
    required: false,
    type: Boolean,
    description: 'Include test store orders (default true)',
  })
  @ApiOkResponse({
    description: 'Daily revenue time series',
    type: DailyRevenueResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid query parameters' })
  async getDailyRevenue(
    @Query('days') days?: unknown,
    @Query('includeTest') includeTest?: unknown,
  ): Promise<DailyRevenueResponseDto> {
    const params = parseTelemetryWindowQuery({ days, includeTest });
    return this.telemetryService.getDailyRevenue(params);
  }

  @Get('orders')
  @ApiOperation({
    summary: 'Get paginated synced orders ordered newest-first',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Page size (1-100, default 20)',
  })
  @ApiQuery({
    name: 'offset',
    required: false,
    type: Number,
    description: 'Pagination offset (>= 0, default 0)',
  })
  @ApiQuery({
    name: 'financialStatus',
    required: false,
    type: String,
    description: 'Optional financial status filter (e.g. PAID, REFUNDED)',
  })
  @ApiQuery({
    name: 'includeTest',
    required: false,
    type: Boolean,
    description: 'Include test store orders (default true)',
  })
  @ApiOkResponse({
    description: 'Paginated orders telemetry feed',
    type: TelemetryOrdersResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid query parameters' })
  async getOrders(
    @Query('limit') limit?: unknown,
    @Query('offset') offset?: unknown,
    @Query('financialStatus') financialStatus?: unknown,
    @Query('includeTest') includeTest?: unknown,
  ): Promise<TelemetryOrdersResponseDto> {
    const params = parseOrdersTelemetryQuery({
      limit,
      offset,
      financialStatus,
      includeTest,
    });
    return this.telemetryService.getOrders(params);
  }

  @Get('inventory/low-stock')
  @ApiOperation({
    summary: 'Get tracked inventory items at or below low-stock threshold',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Page size (1-100, default 50)',
  })
  @ApiQuery({
    name: 'offset',
    required: false,
    type: Number,
    description: 'Pagination offset (>= 0, default 0)',
  })
  @ApiQuery({
    name: 'threshold',
    required: false,
    type: Number,
    description:
      'Optional available quantity threshold override (>= 0; defaults to per-row threshold)',
  })
  @ApiOkResponse({
    description: 'Low-stock inventory alerts',
    type: LowStockResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid query parameters' })
  async getLowStock(
    @Query('limit') limit?: unknown,
    @Query('offset') offset?: unknown,
    @Query('threshold') threshold?: unknown,
  ): Promise<LowStockResponseDto> {
    const params = parseLowStockQuery({ limit, offset, threshold });
    return this.telemetryService.getLowStock(params);
  }

  @Get('pipeline')
  @ApiOperation({
    summary: 'Get webhook pipeline health and latest reconciliation report',
  })
  @ApiQuery({
    name: 'failedLimit',
    required: false,
    type: Number,
    description:
      'Maximum recent failed webhook events to return (1-50, default 10)',
  })
  @ApiOkResponse({
    description: 'Webhook and reconciliation pipeline health',
    type: PipelineHealthResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid query parameters' })
  async getPipeline(
    @Query('failedLimit') failedLimit?: unknown,
  ): Promise<PipelineHealthResponseDto> {
    const params = parsePipelineQuery({ failedLimit });
    return this.telemetryService.getPipeline(params);
  }
}
