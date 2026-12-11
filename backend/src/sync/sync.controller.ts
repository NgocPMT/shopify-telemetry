import { Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SyncSecretGuard } from './sync.guard.js';
import { SyncService, type SyncResult } from './sync.service.js';

export class SyncResultDto implements SyncResult {
  @ApiProperty({ example: 12 })
  ordersSynced!: number;

  @ApiProperty({ example: 2 })
  refundsSynced!: number;

  @ApiProperty({ example: 25 })
  inventoryItemsSynced!: number;

  @ApiProperty({ example: 25 })
  inventoryLevelsSynced!: number;
}

/** Exposes manual synchronization triggers for the connected Shopify dev store. */
@ApiTags('sync')
@ApiSecurity('sync-secret')
@Controller('sync')
@UseGuards(SyncSecretGuard)
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({
    summary: 'Trigger a manual Shopify dev store sync',
    description:
      'Pulls inventory items, inventory levels, orders, and refunds from Shopify Admin GraphQL and upserts them into PostgreSQL.',
  })
  @ApiOkResponse({
    description: 'Synchronization completed successfully',
    type: SyncResultDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid X-Sync-Secret header',
  })
  async triggerSync(): Promise<SyncResult> {
    return this.syncService.syncAll();
  }
}
