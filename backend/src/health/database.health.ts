import { Injectable } from '@nestjs/common';
import {
  HealthIndicatorResult,
  HealthIndicatorService,
} from '@nestjs/terminus';
import { DatabaseService } from '../database/database.service.js';

const DB_PING_TIMEOUT_MS = 2000;

/** Checks PostgreSQL readiness for container orchestration probes. */
@Injectable()
export class DatabaseHealthIndicator {
  constructor(
    private readonly healthIndicatorService: HealthIndicatorService,
    private readonly databaseService: DatabaseService,
  ) {}

  async isHealthy(key = 'database'): Promise<HealthIndicatorResult> {
    return this.healthIndicatorService
      .check(key)
      .attempt(async () => {
        await this.databaseService.ping();
      })
      .withTimeout(DB_PING_TIMEOUT_MS);
  }
}
