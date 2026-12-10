import { Controller, Get } from '@nestjs/common';

export interface HealthStatus {
  status: 'ok';
}

/** Exposes process-level liveness checks for container orchestration. */
@Controller('health')
export class HealthController {
  @Get()
  check(): HealthStatus {
    return { status: 'ok' };
  }
}
