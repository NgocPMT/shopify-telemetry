import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ShopifyClientService } from './shopify-client.service.js';
import { shopifyConfig } from './shopify.config.js';

/** Provides authenticated Shopify Admin GraphQL access for feature modules. */
@Module({
  imports: [ConfigModule.forFeature(shopifyConfig)],
  providers: [ShopifyClientService],
  exports: [ShopifyClientService],
})
export class ShopifyModule {}
