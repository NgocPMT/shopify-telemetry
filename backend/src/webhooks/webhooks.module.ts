import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { shopifyConfig } from '../shopify/shopify.config.js';
import { WebhookStorageService } from './webhook-storage.service.js';
import { webhooksConfig } from './webhooks.config.js';
import { WebhooksController } from './webhooks.controller.js';
import { WebhooksGuard } from './webhooks.guard.js';
import { WebhooksService } from './webhooks.service.js';

/**
 * Registers Shopify webhook ingestion endpoint, HMAC guard, and AWS storage publisher.
 */
@Module({
  imports: [
    ConfigModule.forFeature(webhooksConfig),
    ConfigModule.forFeature(shopifyConfig),
  ],
  controllers: [WebhooksController],
  providers: [WebhooksGuard, WebhookStorageService, WebhooksService],
})
export class WebhooksModule {}
