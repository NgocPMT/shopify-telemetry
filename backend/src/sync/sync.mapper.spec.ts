import { describe, expect, it } from 'vitest';
import {
  mapInventoryItem,
  mapInventoryLevel,
  mapOrder,
  mapRefund,
  parseShopifyGid,
} from './sync.mapper.js';
import type {
  ShopifyInventoryItemNode,
  ShopifyOrderNode,
} from './sync.queries.js';

describe('sync.mapper', () => {
  describe('parseShopifyGid', () => {
    it('extracts numeric ID from a Shopify GID', () => {
      expect(parseShopifyGid('gid://shopify/Order/6123456789')).toBe(
        '6123456789',
      );
      expect(parseShopifyGid('gid://shopify/InventoryItem/987654')).toBe(
        '987654',
      );
    });

    it('throws on malformed GIDs', () => {
      expect(() => parseShopifyGid('not-a-gid')).toThrow(/Invalid Shopify GID/);
      expect(() => parseShopifyGid('gid://shopify/Order/abc')).toThrow(
        /Invalid Shopify GID/,
      );
    });
  });

  describe('mapInventoryItem and mapInventoryLevel', () => {
    const itemNode: ShopifyInventoryItemNode = {
      id: 'gid://shopify/InventoryItem/101',
      sku: 'TEE-BLK-M',
      tracked: true,
      requiresShipping: true,
      updatedAt: '2026-12-11T05:00:00Z',
      variants: {
        nodes: [
          {
            title: 'Black / M',
            product: { title: 'Classic Tee' },
          },
        ],
      },
      inventoryLevels: {
        nodes: [
          {
            updatedAt: '2026-12-11T05:10:00Z',
            location: {
              id: 'gid://shopify/Location/555',
              name: 'Main Warehouse',
            },
            quantities: [{ name: 'available', quantity: 14 }],
          },
        ],
      },
    };

    it('maps inventory item fields cleanly', () => {
      expect(mapInventoryItem(itemNode)).toEqual({
        shopify_inventory_item_id: '101',
        sku: 'TEE-BLK-M',
        product_title: 'Classic Tee',
        variant_title: 'Black / M',
        tracked: true,
        requires_shipping: true,
        shopify_updated_at: '2026-12-11T05:00:00Z',
      });
    });

    it('handles missing variant or null SKU', () => {
      const noVariant: ShopifyInventoryItemNode = {
        ...itemNode,
        sku: null,
        variants: { nodes: [] },
      };

      expect(mapInventoryItem(noVariant)).toMatchObject({
        sku: null,
        product_title: null,
        variant_title: null,
      });
    });

    it('maps inventory level fields and defaults available to 0 when absent', () => {
      expect(
        mapInventoryLevel('101', itemNode.inventoryLevels.nodes[0]!),
      ).toEqual({
        shopify_inventory_item_id: '101',
        shopify_location_id: '555',
        location_name: 'Main Warehouse',
        available: 14,
        shopify_updated_at: '2026-12-11T05:10:00Z',
      });

      expect(
        mapInventoryLevel('101', {
          ...itemNode.inventoryLevels.nodes[0]!,
          quantities: [],
        }).available,
      ).toBe(0);
    });
  });

  describe('mapOrder and mapRefund', () => {
    const orderNode: ShopifyOrderNode = {
      id: 'gid://shopify/Order/2001',
      name: '#1001',
      currencyCode: 'USD',
      totalPriceSet: { shopMoney: { amount: '120.00' } },
      currentTotalPriceSet: { shopMoney: { amount: '90.00' } },
      totalReceivedSet: { shopMoney: { amount: '120.00' } },
      totalRefundedSet: { shopMoney: { amount: '30.00' } },
      displayFinancialStatus: 'PARTIALLY_REFUNDED',
      displayFulfillmentStatus: null,
      cancelledAt: null,
      test: true,
      createdAt: '2026-12-10T10:00:00Z',
      updatedAt: '2026-12-11T04:00:00Z',
      refunds: [
        {
          id: 'gid://shopify/Refund/3001',
          createdAt: '2026-12-11T04:00:00Z',
          note: 'Wrong size',
          totalRefundedSet: {
            shopMoney: { amount: '30.00', currencyCode: 'USD' },
          },
          refundLineItems: {
            nodes: [{ restockType: 'RETURN' }],
          },
        },
      ],
    };

    it('maps order fields including monetary values and null fulfillment status', () => {
      expect(mapOrder(orderNode)).toEqual({
        shopify_order_id: '2001',
        order_name: '#1001',
        currency: 'USD',
        gross_total_amount: '120.00',
        current_total_amount: '90.00',
        paid_amount: '120.00',
        refunded_amount: '30.00',
        financial_status: 'PARTIALLY_REFUNDED',
        fulfillment_status: null,
        cancelled_at: null,
        is_test: true,
        shopify_created_at: '2026-12-10T10:00:00Z',
        shopify_updated_at: '2026-12-11T04:00:00Z',
      });
    });

    it('maps refund fields and infers restock from refundLineItems', () => {
      expect(mapRefund('2001', orderNode.refunds[0]!)).toEqual({
        shopify_refund_id: '3001',
        shopify_order_id: '2001',
        currency: 'USD',
        refund_amount: '30.00',
        note: 'Wrong size',
        restock: true,
        processed_at: '2026-12-11T04:00:00Z',
        shopify_created_at: '2026-12-11T04:00:00Z',
      });

      expect(
        mapRefund('2001', {
          ...orderNode.refunds[0]!,
          refundLineItems: { nodes: [{ restockType: 'NO_RESTOCK' }] },
        }).restock,
      ).toBe(false);
    });
  });
});
