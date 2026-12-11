import { Module } from '@nestjs/common';
import { ShopifyModule } from '../shopify/shopify.module.js';
import { SyncController } from './sync.controller.js';
import { SyncSecretGuard } from './sync.guard.js';
import { SyncService } from './sync.service.js';

/** Orchestrates initial and on-demand Shopify dev store synchronization. */
@Module({
  imports: [ShopifyModule],
  controllers: [SyncController],
  providers: [SyncService, SyncSecretGuard],
  exports: [SyncService],
})
export class SyncModule {}
