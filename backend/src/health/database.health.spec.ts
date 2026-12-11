import { HealthIndicatorService } from '@nestjs/terminus';
import { vi } from 'vitest';
import type { DatabaseService } from '../database/database.service.js';
import { DatabaseHealthIndicator } from './database.health.js';

describe('DatabaseHealthIndicator', () => {
  let indicator: DatabaseHealthIndicator;
  let pingMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    pingMock = vi.fn().mockResolvedValue(undefined);
    const databaseService = {
      ping: pingMock,
    } as unknown as DatabaseService;

    indicator = new DatabaseHealthIndicator(
      new HealthIndicatorService(),
      databaseService,
    );
  });

  it('returns up when database ping succeeds', async () => {
    const result = await indicator.isHealthy('database');

    expect(pingMock).toHaveBeenCalledTimes(1);
    expect(result.database.status).toBe('up');
  });

  it('returns down when database ping fails', async () => {
    pingMock.mockRejectedValueOnce(new Error('connection refused'));

    const result = await indicator.isHealthy('database');

    expect(result.database.status).toBe('down');
  });
});
