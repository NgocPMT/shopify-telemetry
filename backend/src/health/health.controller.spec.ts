import { HealthCheckService } from '@nestjs/terminus';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { DatabaseHealthIndicator } from './database.health.js';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  let healthController: HealthController;
  let healthCheckMock: ReturnType<typeof vi.fn>;
  let isHealthyMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    healthCheckMock = vi.fn(
      async (indicators: Array<() => Promise<unknown>>) => {
        const results = await Promise.all(indicators.map((fn) => fn()));
        return {
          status: 'ok',
          details: Object.assign({}, ...results),
        };
      },
    );
    isHealthyMock = vi.fn().mockResolvedValue({
      database: { status: 'up' },
    });

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: HealthCheckService,
          useValue: { check: healthCheckMock },
        },
        {
          provide: DatabaseHealthIndicator,
          useValue: { isHealthy: isHealthyMock },
        },
      ],
    }).compile();

    healthController = module.get<HealthController>(HealthController);
  });

  it('should return ok status for liveness', () => {
    expect(healthController.check()).toEqual({ status: 'ok' });
  });

  it('should delegate readiness check to HealthCheckService and DatabaseHealthIndicator', async () => {
    const result = await healthController.ready();

    expect(healthCheckMock).toHaveBeenCalledTimes(1);
    expect(isHealthyMock).toHaveBeenCalledWith('database');
    expect(result).toEqual({
      status: 'ok',
      details: { database: { status: 'up' } },
    });
  });
});
