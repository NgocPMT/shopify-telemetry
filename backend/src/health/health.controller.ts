import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  HealthCheck,
  HealthCheckResult,
  HealthCheckService,
} from '@nestjs/terminus';
import { DatabaseHealthIndicator } from './database.health.js';

export interface HealthStatus {
  status: 'ok';
}

/** Exposes process-level liveness and dependency-level readiness checks. */
@ApiTags('health')
@Controller()
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly databaseHealth: DatabaseHealthIndicator,
  ) {}

  @Get('health')
  @ApiOperation({ summary: 'Liveness check' })
  @ApiOkResponse({ description: 'Service is running' })
  check(): HealthStatus {
    return { status: 'ok' };
  }

  @Get('ready')
  @HealthCheck()
  @ApiOperation({
    summary: 'Readiness check including PostgreSQL connectivity',
  })
  ready(): Promise<HealthCheckResult> {
    return this.health.check([() => this.databaseHealth.isHealthy('database')]);
  }
}
