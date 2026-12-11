import type { Cache } from 'cache-manager';
import { describe, expect, it, vi } from 'vitest';
import type { DatabaseService } from '../database/database.service.js';
import type { ShopifyClientService } from '../shopify/shopify-client.service.js';
import { SyncService } from './sync.service.js';

function createMockDb() {
  const executeMock = vi.fn().mockResolvedValue([]);
  const doUpdateSetMock = vi.fn().mockReturnValue({ execute: executeMock });
  const columnsMock = vi.fn().mockReturnValue({ doUpdateSet: doUpdateSetMock });
  const onConflictMock = vi.fn(
    (
      cb: (oc: {
        column: typeof columnsMock;
        columns: typeof columnsMock;
      }) => unknown,
    ) => {
      cb({ column: columnsMock, columns: columnsMock });
      return { execute: executeMock };
    },
  );
  const valuesMock = vi.fn().mockReturnValue({ onConflict: onConflictMock });
  const insertIntoMock = vi.fn().mockReturnValue({ values: valuesMock });
  const trx = { insertInto: insertIntoMock };
  const transactionExecuteMock = vi.fn(
    async (fn: (t: typeof trx) => Promise<void>) => fn(trx),
  );

  const dbService = {
    db: {
      transaction: () => ({ execute: transactionExecuteMock }),
    },
  } as unknown as DatabaseService;

  return {
    dbService,
    insertIntoMock,
    valuesMock,
    doUpdateSetMock,
    transactionExecuteMock,
  };
}

describe('SyncService', () => {
  it('paginates inventory items and upserts items and levels', async () => {
    const { dbService, insertIntoMock, transactionExecuteMock } =
      createMockDb();
    const graphqlMock = vi
      .fn()
      .mockResolvedValueOnce({
        inventoryItems: {
          pageInfo: { hasNextPage: true, endCursor: 'cur-1' },
          nodes: [
            {
              id: 'gid://shopify/InventoryItem/1',
              sku: 'SKU-1',
              tracked: true,
              requiresShipping: true,
              updatedAt: '2026-12-11T00:00:00Z',
              variants: {
                nodes: [{ title: 'Default', product: { title: 'Shirt' } }],
              },
              inventoryLevels: {
                nodes: [
                  {
                    updatedAt: '2026-12-11T00:00:00Z',
                    location: { id: 'gid://shopify/Location/10', name: 'HQ' },
                    quantities: [{ name: 'available', quantity: 5 }],
                  },
                ],
              },
            },
          ],
        },
      })
      .mockResolvedValueOnce({
        inventoryItems: {
          pageInfo: { hasNextPage: false, endCursor: null },
          nodes: [
            {
              id: 'gid://shopify/InventoryItem/2',
              sku: null,
              tracked: false,
              requiresShipping: false,
              updatedAt: '2026-12-11T00:00:00Z',
              variants: { nodes: [] },
              inventoryLevels: { nodes: [] },
            },
          ],
        },
      });

    const shopifyClient = {
      graphql: graphqlMock,
    } as unknown as ShopifyClientService;

    const service = new SyncService(shopifyClient, dbService);
    const result = await service.syncInventory();

    expect(result).toEqual({
      inventoryItemsSynced: 2,
      inventoryLevelsSynced: 1,
    });
    expect(graphqlMock).toHaveBeenCalledTimes(2);
    expect(graphqlMock).toHaveBeenNthCalledWith(2, expect.any(String), {
      first: 50,
      after: 'cur-1',
    });
    expect(transactionExecuteMock).toHaveBeenCalledTimes(2);
    expect(insertIntoMock).toHaveBeenCalledWith('inventory_items');
    expect(insertIntoMock).toHaveBeenCalledWith('inventory_levels');
  });

  it('paginates orders and upserts orders and refunds', async () => {
    const { dbService, insertIntoMock, transactionExecuteMock } =
      createMockDb();
    const graphqlMock = vi.fn().mockResolvedValueOnce({
      orders: {
        pageInfo: { hasNextPage: false, endCursor: null },
        nodes: [
          {
            id: 'gid://shopify/Order/100',
            name: '#1001',
            currencyCode: 'USD',
            totalPriceSet: { shopMoney: { amount: '50.00' } },
            currentTotalPriceSet: { shopMoney: { amount: '40.00' } },
            totalReceivedSet: { shopMoney: { amount: '50.00' } },
            totalRefundedSet: { shopMoney: { amount: '10.00' } },
            displayFinancialStatus: 'PARTIALLY_REFUNDED',
            displayFulfillmentStatus: 'FULFILLED',
            cancelledAt: null,
            test: true,
            createdAt: '2026-12-10T00:00:00Z',
            updatedAt: '2026-12-11T00:00:00Z',
            refunds: [
              {
                id: 'gid://shopify/Refund/500',
                createdAt: '2026-12-11T00:00:00Z',
                note: null,
                totalRefundedSet: {
                  shopMoney: { amount: '10.00', currencyCode: 'USD' },
                },
                refundLineItems: { nodes: [] },
              },
            ],
          },
        ],
      },
    });

    const shopifyClient = {
      graphql: graphqlMock,
    } as unknown as ShopifyClientService;

    const service = new SyncService(shopifyClient, dbService);
    const result = await service.syncOrders();

    expect(result).toEqual({
      ordersSynced: 1,
      refundsSynced: 1,
    });
    expect(transactionExecuteMock).toHaveBeenCalledTimes(1);
    expect(insertIntoMock).toHaveBeenCalledWith('orders');
    expect(insertIntoMock).toHaveBeenCalledWith('refunds');
  });

  it('handles empty store without opening DB transactions', async () => {
    const { dbService, transactionExecuteMock } = createMockDb();
    const graphqlMock = vi
      .fn()
      .mockResolvedValueOnce({
        inventoryItems: {
          pageInfo: { hasNextPage: false, endCursor: null },
          nodes: [],
        },
      })
      .mockResolvedValueOnce({
        orders: {
          pageInfo: { hasNextPage: false, endCursor: null },
          nodes: [],
        },
      });

    const shopifyClient = {
      graphql: graphqlMock,
    } as unknown as ShopifyClientService;

    const service = new SyncService(shopifyClient, dbService);
    const result = await service.syncAll();

    expect(result).toEqual({
      inventoryItemsSynced: 0,
      inventoryLevelsSynced: 0,
      ordersSynced: 0,
      refundsSynced: 0,
    });
    expect(transactionExecuteMock).not.toHaveBeenCalled();
  });

  it('coalesces concurrent syncAll calls into a single run', async () => {
    const { dbService } = createMockDb();
    const graphqlMock = vi
      .fn()
      .mockResolvedValueOnce({
        inventoryItems: {
          pageInfo: { hasNextPage: false, endCursor: null },
          nodes: [],
        },
      })
      .mockResolvedValueOnce({
        orders: {
          pageInfo: { hasNextPage: false, endCursor: null },
          nodes: [],
        },
      });

    const shopifyClient = {
      graphql: graphqlMock,
    } as unknown as ShopifyClientService;

    const service = new SyncService(shopifyClient, dbService);
    const [a, b] = await Promise.all([service.syncAll(), service.syncAll()]);

    expect(a).toEqual(b);
    expect(graphqlMock).toHaveBeenCalledTimes(2);
  });

  it('clears cache after syncAll completes and coalesces clear across concurrent callers', async () => {
    const { dbService } = createMockDb();
    const graphqlMock = vi
      .fn()
      .mockResolvedValueOnce({
        inventoryItems: {
          pageInfo: { hasNextPage: false, endCursor: null },
          nodes: [],
        },
      })
      .mockResolvedValueOnce({
        orders: {
          pageInfo: { hasNextPage: false, endCursor: null },
          nodes: [],
        },
      });
    const shopifyClient = {
      graphql: graphqlMock,
    } as unknown as ShopifyClientService;
    const cacheManager = {
      clear: vi.fn().mockResolvedValue(undefined),
    } as unknown as Cache;

    const service = new SyncService(shopifyClient, dbService, cacheManager);
    await Promise.all([service.syncAll(), service.syncAll()]);

    expect(cacheManager.clear).toHaveBeenCalledTimes(1);
  });

  it('clears cache even if syncAll fails mid-run without masking the sync error', async () => {
    const { dbService } = createMockDb();
    const graphqlMock = vi
      .fn()
      .mockResolvedValueOnce({
        inventoryItems: {
          pageInfo: { hasNextPage: false, endCursor: null },
          nodes: [],
        },
      })
      .mockRejectedValueOnce(new Error('Shopify API down'));
    const shopifyClient = {
      graphql: graphqlMock,
    } as unknown as ShopifyClientService;
    const cacheManager = {
      clear: vi.fn().mockRejectedValue(new Error('Cache clear failed')),
    } as unknown as Cache;

    const service = new SyncService(shopifyClient, dbService, cacheManager);

    await expect(service.syncAll()).rejects.toThrow('Shopify API down');
    expect(cacheManager.clear).toHaveBeenCalledTimes(1);
  });
});
