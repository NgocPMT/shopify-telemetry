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
  TelemetrySummaryDto,
} from './telemetry.dto.js';
import { parseTelemetryWindowQuery } from './telemetry.query.js';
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
}
