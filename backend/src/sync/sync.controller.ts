import { Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { SyncSecretGuard } from './sync.guard.js';
import { SyncService, type SyncResult } from './sync.service.js';

/** Exposes manual synchronization triggers for the connected Shopify dev store. */
@Controller('sync')
@UseGuards(SyncSecretGuard)
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  @Post()
  @HttpCode(200)
  async triggerSync(): Promise<SyncResult> {
    return this.syncService.syncAll();
  }
}
