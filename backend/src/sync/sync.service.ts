import { CACHE_MANAGER } from '@nestjs/cache-manager';
import {
  Inject,
  Injectable,
  Logger,
  Optional,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import type { Cache } from 'cache-manager';
import { sql, type Insertable } from 'kysely';
import { DatabaseService } from '../database/database.service.js';
import type {
  InventoryItems,
  InventoryLevels,
  Orders,
  Refunds,
} from '../database/db.types.js';
import { ShopifyClientService } from '../shopify/shopify-client.service.js';
import {
  mapInventoryItem,
  mapInventoryLevel,
  mapOrder,
  mapRefund,
  parseShopifyGid,
} from './sync.mapper.js';
import {
  INVENTORY_ITEMS_QUERY,
  ORDERS_QUERY,
  type PageInfo,
  type SyncInventoryItemsResponse,
  type SyncOrdersResponse,
} from './sync.queries.js';

export interface SyncResult {
  ordersSynced: number;
  refundsSynced: number;
  inventoryItemsSynced: number;
  inventoryLevelsSynced: number;
}

const PAGE_SIZE = 50;

/** Syncs orders, refunds, and inventory data from Shopify Admin GraphQL into PostgreSQL. */
@Injectable()
export class SyncService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SyncService.name);
  private inflightSync: Promise<SyncResult> | null = null;

  constructor(
    private readonly shopifyClient: ShopifyClientService,
    private readonly database: DatabaseService,
    @Optional() @Inject(CACHE_MANAGER) private readonly cacheManager?: Cache,
  ) {}

  onApplicationBootstrap(): void {
    if (
      process.env.SYNC_ON_STARTUP === 'false' ||
      process.env.NODE_ENV === 'test' ||
      process.env.VITEST === 'true'
    ) {
      return;
    }

    void this.syncAll()
      .then((result) => {
        this.logger.log(
          `Initial sync completed: ${result.ordersSynced} orders, ${result.refundsSynced} refunds, ${result.inventoryItemsSynced} inventory items`,
        );
      })
      .catch((error: unknown) => {
        const message =
          error instanceof Error ? error.message : 'Unknown sync error';
        this.logger.warn(`Initial sync skipped or failed: ${message}`);
      });
  }

  /** Pulls inventory items and levels page-by-page from Shopify and upserts them. */
  async syncInventory(): Promise<{
    inventoryItemsSynced: number;
    inventoryLevelsSynced: number;
  }> {
    let inventoryItemsSynced = 0;
    let inventoryLevelsSynced = 0;

    await this.paginateEach(
      INVENTORY_ITEMS_QUERY,
      (res: SyncInventoryItemsResponse) => res.inventoryItems,
      async (nodes) => {
        const items: Array<Insertable<InventoryItems>> = [];
        const levels: Array<Insertable<InventoryLevels>> = [];

        for (const node of nodes) {
          const itemId = parseShopifyGid(node.id);
          items.push(mapInventoryItem(node));
          for (const levelNode of node.inventoryLevels.nodes) {
            levels.push(mapInventoryLevel(itemId, levelNode));
          }
        }

        if (items.length === 0) {
          return;
        }

        await this.database.db.transaction().execute(async (trx) => {
          await trx
            .insertInto('inventory_items')
            .values(items)
            .onConflict((oc) =>
              oc.column('shopify_inventory_item_id').doUpdateSet((eb) => ({
                sku: eb.ref('excluded.sku'),
                product_title: eb.ref('excluded.product_title'),
                variant_title: eb.ref('excluded.variant_title'),
                tracked: eb.ref('excluded.tracked'),
                requires_shipping: eb.ref('excluded.requires_shipping'),
                shopify_updated_at: eb.ref('excluded.shopify_updated_at'),
                updated_at: sql`NOW()`,
              })),
            )
            .execute();

          if (levels.length > 0) {
            await trx
              .insertInto('inventory_levels')
              .values(levels)
              .onConflict((oc) =>
                oc
                  .columns(['shopify_inventory_item_id', 'shopify_location_id'])
                  .doUpdateSet((eb) => ({
                    location_name: eb.ref('excluded.location_name'),
                    available: eb.ref('excluded.available'),
                    shopify_updated_at: eb.ref('excluded.shopify_updated_at'),
                    updated_at: sql`NOW()`,
                  })),
              )
              .execute();
          }
        });

        inventoryItemsSynced += items.length;
        inventoryLevelsSynced += levels.length;
      },
    );

    return { inventoryItemsSynced, inventoryLevelsSynced };
  }

  /** Pulls orders and refunds page-by-page from Shopify and upserts them. */
  async syncOrders(): Promise<{
    ordersSynced: number;
    refundsSynced: number;
  }> {
    let ordersSynced = 0;
    let refundsSynced = 0;

    await this.paginateEach(
      ORDERS_QUERY,
      (res: SyncOrdersResponse) => res.orders,
      async (nodes) => {
        const orders: Array<Insertable<Orders>> = [];
        const refunds: Array<Insertable<Refunds>> = [];

        for (const node of nodes) {
          const orderId = parseShopifyGid(node.id);
          orders.push(mapOrder(node));
          for (const refundNode of node.refunds) {
            refunds.push(mapRefund(orderId, refundNode));
          }
        }

        if (orders.length === 0) {
          return;
        }

        await this.database.db.transaction().execute(async (trx) => {
          await trx
            .insertInto('orders')
            .values(orders)
            .onConflict((oc) =>
              oc.column('shopify_order_id').doUpdateSet((eb) => ({
                order_name: eb.ref('excluded.order_name'),
                currency: eb.ref('excluded.currency'),
                gross_total_amount: eb.ref('excluded.gross_total_amount'),
                current_total_amount: eb.ref('excluded.current_total_amount'),
                paid_amount: eb.ref('excluded.paid_amount'),
                refunded_amount: eb.ref('excluded.refunded_amount'),
                financial_status: eb.ref('excluded.financial_status'),
                fulfillment_status: eb.ref('excluded.fulfillment_status'),
                cancelled_at: eb.ref('excluded.cancelled_at'),
                is_test: eb.ref('excluded.is_test'),
                shopify_created_at: eb.ref('excluded.shopify_created_at'),
                shopify_updated_at: eb.ref('excluded.shopify_updated_at'),
                updated_at: sql`NOW()`,
              })),
            )
            .execute();

          if (refunds.length > 0) {
            await trx
              .insertInto('refunds')
              .values(refunds)
              .onConflict((oc) =>
                oc.column('shopify_refund_id').doUpdateSet((eb) => ({
                  currency: eb.ref('excluded.currency'),
                  refund_amount: eb.ref('excluded.refund_amount'),
                  note: eb.ref('excluded.note'),
                  restock: eb.ref('excluded.restock'),
                  processed_at: eb.ref('excluded.processed_at'),
                  shopify_created_at: eb.ref('excluded.shopify_created_at'),
                })),
              )
              .execute();
          }
        });

        ordersSynced += orders.length;
        refundsSynced += refunds.length;
      },
    );

    return { ordersSynced, refundsSynced };
  }

  /** Runs inventory and order syncs, coalescing concurrent callers. */
  async syncAll(): Promise<SyncResult> {
    if (this.inflightSync) {
      return this.inflightSync;
    }

    this.inflightSync = (async () => {
      try {
        const inventory = await this.syncInventory();
        const orders = await this.syncOrders();
        return {
          ...inventory,
          ...orders,
        };
      } finally {
        await this.clearTelemetryCache();
      }
    })().finally(() => {
      this.inflightSync = null;
    });

    return this.inflightSync;
  }

  private async clearTelemetryCache(): Promise<void> {
    if (!this.cacheManager) {
      return;
    }

    try {
      await this.cacheManager.clear();
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Unknown cache error';
      this.logger.warn(
        `Failed to clear telemetry cache after sync: ${message}`,
      );
    }
  }

  private async paginateEach<TResponse, TNode>(
    query: string,
    extractConnection: (res: TResponse) => {
      pageInfo: PageInfo;
      nodes: TNode[];
    },
    onPage: (nodes: TNode[]) => Promise<void>,
  ): Promise<void> {
    let cursor: string | null = null;

    while (true) {
      const response = await this.shopifyClient.graphql<TResponse>(query, {
        first: PAGE_SIZE,
        after: cursor,
      });
      const connection = extractConnection(response);
      await onPage(connection.nodes);

      if (!connection.pageInfo.hasNextPage || !connection.pageInfo.endCursor) {
        break;
      }
      cursor = connection.pageInfo.endCursor;
    }
  }
}
