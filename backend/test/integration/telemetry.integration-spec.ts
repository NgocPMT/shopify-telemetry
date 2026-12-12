import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { Cache } from 'cache-manager';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';
import { DatabaseService } from '../../src/database/database.service.js';

describe('TelemetryController (integration)', () => {
  let app: INestApplication<App>;
  let database: DatabaseService;
  let cacheManager: Cache;

  async function clearTables(): Promise<void> {
    await database.db.deleteFrom('daily_reconciliation_reports').execute();
    await database.db.deleteFrom('webhook_events').execute();
    await database.db.deleteFrom('inventory_levels').execute();
    await database.db.deleteFrom('inventory_items').execute();
    await database.db.deleteFrom('refunds').execute();
    await database.db.deleteFrom('orders').execute();
    await cacheManager.clear();
  }

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await configureApp(app);
    await app.init();

    database = app.get(DatabaseService);
    cacheManager = app.get<Cache>(CACHE_MANAGER);
    await clearTables();
  });

  afterEach(async () => {
    await clearTables();
    await app.close();
  });

  it('GET /api/telemetry/summary returns zeroed KPIs when database is empty', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/telemetry/summary')
      .expect(200);

    expect(res.body).toEqual({
      days: 30,
      includeTest: true,
      currency: null,
      orderCount: 0,
      cancelledOrderCount: 0,
      refundedOrderCount: 0,
      grossTotalAmount: '0.00',
      paidAmount: '0.00',
      refundedAmount: '0.00',
      netRevenueAmount: '0.00',
      lowStockCount: 0,
      webhookCounts: {
        queued: 0,
        processed: 0,
        failed: 0,
      },
    });
  });

  it('GET /api/telemetry/summary aggregates orders, filters test/window, and caches response', async () => {
    const now = new Date();
    const oldDate = new Date(now.getTime() - 45 * 24 * 60 * 60 * 1000);

    await database.db
      .insertInto('orders')
      .values([
        {
          shopify_order_id: '9001',
          order_name: '#9001',
          currency: 'USD',
          gross_total_amount: '100.00',
          current_total_amount: '80.00',
          paid_amount: '100.00',
          refunded_amount: '20.00',
          financial_status: 'PARTIALLY_REFUNDED',
          is_test: false,
          shopify_created_at: now,
          shopify_updated_at: now,
        },
        {
          shopify_order_id: '9002',
          order_name: '#9002',
          currency: 'USD',
          gross_total_amount: '50.00',
          current_total_amount: '50.00',
          paid_amount: '50.00',
          refunded_amount: '0.00',
          financial_status: 'PAID',
          cancelled_at: now,
          is_test: true,
          shopify_created_at: now,
          shopify_updated_at: now,
        },
        {
          shopify_order_id: '9003',
          order_name: '#9003',
          currency: 'USD',
          gross_total_amount: '999.00',
          current_total_amount: '999.00',
          paid_amount: '999.00',
          refunded_amount: '0.00',
          financial_status: 'PAID',
          is_test: false,
          shopify_created_at: oldDate,
          shopify_updated_at: oldDate,
        },
      ])
      .execute();

    await database.db
      .insertInto('inventory_items')
      .values([
        {
          shopify_inventory_item_id: '8001',
          sku: 'LOW-1',
          product_title: 'Tracked Low',
          tracked: true,
          shopify_updated_at: now,
        },
        {
          shopify_inventory_item_id: '8002',
          sku: 'UNTRACKED-1',
          product_title: 'Untracked Low',
          tracked: false,
          shopify_updated_at: now,
        },
      ])
      .execute();

    await database.db
      .insertInto('inventory_levels')
      .values([
        {
          shopify_inventory_item_id: '8001',
          shopify_location_id: '1',
          location_name: 'HQ',
          available: 3,
          low_stock_threshold: 10,
          shopify_updated_at: now,
        },
        {
          shopify_inventory_item_id: '8002',
          shopify_location_id: '1',
          location_name: 'HQ',
          available: 0,
          low_stock_threshold: 10,
          shopify_updated_at: now,
        },
      ])
      .execute();

    await database.db
      .insertInto('webhook_events')
      .values([
        {
          webhook_id: 'wh-1',
          topic: 'orders/create',
          shop_domain: 'demo.myshopify.com',
          status: 'processed',
        },
        {
          webhook_id: 'wh-2',
          topic: 'orders/updated',
          shop_domain: 'demo.myshopify.com',
          status: 'failed',
        },
      ])
      .execute();

    const includeTestRes = await request(app.getHttpServer())
      .get('/api/telemetry/summary?days=30')
      .expect(200);

    expect(includeTestRes.body).toEqual({
      days: 30,
      includeTest: true,
      currency: 'USD',
      orderCount: 2,
      cancelledOrderCount: 1,
      refundedOrderCount: 0,
      grossTotalAmount: '150.00',
      paidAmount: '150.00',
      refundedAmount: '20.00',
      netRevenueAmount: '130.00',
      lowStockCount: 1,
      webhookCounts: {
        queued: 0,
        processed: 1,
        failed: 1,
      },
    });

    const excludeTestRes = await request(app.getHttpServer())
      .get('/api/telemetry/summary?days=30&includeTest=false')
      .expect(200);

    expect(excludeTestRes.body).toMatchObject({
      days: 30,
      includeTest: false,
      orderCount: 1,
      cancelledOrderCount: 0,
      refundedOrderCount: 0,
      grossTotalAmount: '100.00',
      netRevenueAmount: '80.00',
    });

    // Insert another order; cached response should remain until cache is cleared
    await database.db
      .insertInto('orders')
      .values({
        shopify_order_id: '9004',
        order_name: '#9004',
        currency: 'USD',
        gross_total_amount: '25.00',
        current_total_amount: '25.00',
        paid_amount: '25.00',
        refunded_amount: '0.00',
        financial_status: 'PAID',
        is_test: false,
        shopify_created_at: now,
        shopify_updated_at: now,
      })
      .execute();

    const cachedRes = await request(app.getHttpServer())
      .get('/api/telemetry/summary?includeTest=true&days=30')
      .expect(200);
    expect(cachedRes.body.orderCount).toBe(2);

    await cacheManager.clear();

    const refreshedRes = await request(app.getHttpServer())
      .get('/api/telemetry/summary?days=30')
      .expect(200);
    expect(refreshedRes.body.orderCount).toBe(3);
  });

  it('GET /api/telemetry/summary returns 400 on invalid query parameters', async () => {
    await request(app.getHttpServer())
      .get('/api/telemetry/summary?days=0')
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/telemetry/summary?includeTest=invalid')
      .expect(400);
  });

  it('GET /api/telemetry/revenue/daily returns zero-filled UTC buckets and aggregates per day', async () => {
    const now = new Date();
    const todayUtc = now.toISOString().slice(0, 10);
    const twoDaysAgo = new Date(
      Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() - 2,
        23,
        59,
        59,
      ),
    );
    const twoDaysAgoUtc = twoDaysAgo.toISOString().slice(0, 10);

    await database.db
      .insertInto('orders')
      .values([
        {
          shopify_order_id: '9101',
          order_name: '#9101',
          currency: 'USD',
          gross_total_amount: '120.00',
          current_total_amount: '100.00',
          paid_amount: '120.00',
          refunded_amount: '20.00',
          financial_status: 'PARTIALLY_REFUNDED',
          is_test: false,
          shopify_created_at: now,
          shopify_updated_at: now,
        },
        {
          shopify_order_id: '9102',
          order_name: '#9102',
          currency: 'USD',
          gross_total_amount: '80.00',
          current_total_amount: '80.00',
          paid_amount: '80.00',
          refunded_amount: '0.00',
          financial_status: 'PAID',
          is_test: true,
          shopify_created_at: twoDaysAgo,
          shopify_updated_at: twoDaysAgo,
        },
      ])
      .execute();

    const res = await request(app.getHttpServer())
      .get('/api/telemetry/revenue/daily?days=3')
      .expect(200);

    expect(res.body.days).toBe(3);
    expect(res.body.includeTest).toBe(true);
    expect(res.body.currency).toBe('USD');
    expect(res.body.series).toHaveLength(3);

    const byDate = new Map(
      (res.body.series as Array<{ date: string }>).map((b) => [b.date, b]),
    );
    expect(byDate.get(twoDaysAgoUtc)).toEqual({
      date: twoDaysAgoUtc,
      orderCount: 1,
      grossTotalAmount: '80.00',
      paidAmount: '80.00',
      refundedAmount: '0.00',
      netRevenueAmount: '80.00',
    });
    expect(byDate.get(todayUtc)).toEqual({
      date: todayUtc,
      orderCount: 1,
      grossTotalAmount: '120.00',
      paidAmount: '120.00',
      refundedAmount: '20.00',
      netRevenueAmount: '100.00',
    });

    const filteredRes = await request(app.getHttpServer())
      .get('/api/telemetry/revenue/daily?days=3&includeTest=false')
      .expect(200);

    expect(filteredRes.body.series).toHaveLength(3);
    const filteredTwoDaysAgo = (
      filteredRes.body.series as Array<{ date: string; orderCount: number }>
    ).find((b) => b.date === twoDaysAgoUtc);
    expect(filteredTwoDaysAgo).toEqual({
      date: twoDaysAgoUtc,
      orderCount: 0,
      grossTotalAmount: '0.00',
      paidAmount: '0.00',
      refundedAmount: '0.00',
      netRevenueAmount: '0.00',
    });
  });

  it('GET /api/telemetry/orders returns deterministic paginated orders with filters and 64-bit IDs', async () => {
    const older = new Date('2026-12-09T10:00:00.000Z');
    const sameTs = new Date('2026-12-10T10:00:00.000Z');

    await database.db
      .insertInto('orders')
      .values([
        {
          shopify_order_id: '9007199254740993',
          order_name: '#9201',
          currency: 'USD',
          gross_total_amount: '150.00',
          current_total_amount: '125.00',
          paid_amount: '150.00',
          refunded_amount: '25.00',
          financial_status: 'PARTIALLY_REFUNDED',
          fulfillment_status: 'FULFILLED',
          cancelled_at: null,
          is_test: false,
          shopify_created_at: sameTs,
          shopify_updated_at: sameTs,
        },
        {
          shopify_order_id: '9007199254740992',
          order_name: '#9202',
          currency: 'USD',
          gross_total_amount: '90.00',
          current_total_amount: '90.00',
          paid_amount: '90.00',
          refunded_amount: '0.00',
          financial_status: 'PAID',
          fulfillment_status: null,
          cancelled_at: null,
          is_test: true,
          shopify_created_at: sameTs,
          shopify_updated_at: sameTs,
        },
        {
          shopify_order_id: '9200',
          order_name: '#9200',
          currency: 'USD',
          gross_total_amount: '40.00',
          current_total_amount: '40.00',
          paid_amount: '40.00',
          refunded_amount: '0.00',
          financial_status: 'PAID',
          fulfillment_status: null,
          cancelled_at: null,
          is_test: false,
          shopify_created_at: older,
          shopify_updated_at: older,
        },
      ])
      .execute();

    const pageRes = await request(app.getHttpServer())
      .get('/api/telemetry/orders?limit=2&offset=0')
      .expect(200);

    expect(pageRes.body.total).toBe(3);
    expect(pageRes.body.limit).toBe(2);
    expect(pageRes.body.offset).toBe(0);
    expect(pageRes.body.items).toHaveLength(2);
    expect(pageRes.body.items[0]).toMatchObject({
      shopifyOrderId: '9007199254740993',
      orderName: '#9201',
      currency: 'USD',
      grossTotalAmount: '150.00',
      currentTotalAmount: '125.00',
      paidAmount: '150.00',
      refundedAmount: '25.00',
      netRevenueAmount: '125.00',
      financialStatus: 'PARTIALLY_REFUNDED',
      fulfillmentStatus: 'FULFILLED',
      cancelledAt: null,
      isTest: false,
    });
    expect(pageRes.body.items[1].shopifyOrderId).toBe('9007199254740992');

    const filteredRes = await request(app.getHttpServer())
      .get('/api/telemetry/orders?financialStatus=paid&includeTest=false')
      .expect(200);

    expect(filteredRes.body.financialStatus).toBe('PAID');
    expect(filteredRes.body.includeTest).toBe(false);
    expect(filteredRes.body.total).toBe(1);
    expect(filteredRes.body.items).toHaveLength(1);
    expect(filteredRes.body.items[0].shopifyOrderId).toBe('9200');

    const pastEndRes = await request(app.getHttpServer())
      .get('/api/telemetry/orders?offset=50')
      .expect(200);

    expect(pastEndRes.body.total).toBe(3);
    expect(pastEndRes.body.items).toEqual([]);
  });

  it('GET /api/telemetry/inventory/low-stock excludes untracked items, sorts negative first, and respects threshold override', async () => {
    const updatedAt = new Date('2026-12-10T12:00:00.000Z');

    await database.db
      .insertInto('inventory_items')
      .values([
        {
          shopify_inventory_item_id: '7001',
          sku: 'SKU-OVERSOLD',
          product_title: 'Oversold Tee',
          variant_title: 'M',
          tracked: true,
          requires_shipping: true,
          shopify_updated_at: updatedAt,
        },
        {
          shopify_inventory_item_id: '7002',
          sku: 'SKU-LOW',
          product_title: 'Low Mug',
          variant_title: 'Default',
          tracked: true,
          requires_shipping: true,
          shopify_updated_at: updatedAt,
        },
        {
          shopify_inventory_item_id: '7003',
          sku: 'SKU-HEALTHY',
          product_title: 'Healthy Hat',
          variant_title: 'One Size',
          tracked: true,
          requires_shipping: true,
          shopify_updated_at: updatedAt,
        },
        {
          shopify_inventory_item_id: '7004',
          sku: 'SKU-UNTRACKED',
          product_title: 'Digital Gift',
          variant_title: null,
          tracked: false,
          requires_shipping: false,
          shopify_updated_at: updatedAt,
        },
      ])
      .execute();

    await database.db
      .insertInto('inventory_levels')
      .values([
        {
          shopify_inventory_item_id: '7001',
          shopify_location_id: '100',
          location_name: 'Main Warehouse',
          available: -2,
          low_stock_threshold: 10,
          shopify_updated_at: updatedAt,
        },
        {
          shopify_inventory_item_id: '7002',
          shopify_location_id: '100',
          location_name: 'Main Warehouse',
          available: 5,
          low_stock_threshold: 10,
          shopify_updated_at: updatedAt,
        },
        {
          shopify_inventory_item_id: '7003',
          shopify_location_id: '100',
          location_name: 'Main Warehouse',
          available: 25,
          low_stock_threshold: 10,
          shopify_updated_at: updatedAt,
        },
        {
          shopify_inventory_item_id: '7004',
          shopify_location_id: '100',
          location_name: 'Main Warehouse',
          available: 0,
          low_stock_threshold: 10,
          shopify_updated_at: updatedAt,
        },
      ])
      .execute();

    const defaultRes = await request(app.getHttpServer())
      .get('/api/telemetry/inventory/low-stock')
      .expect(200);

    expect(defaultRes.body.threshold).toBeNull();
    expect(defaultRes.body.total).toBe(2);
    expect(defaultRes.body.items).toHaveLength(2);
    expect(defaultRes.body.items[0]).toMatchObject({
      shopifyInventoryItemId: '7001',
      sku: 'SKU-OVERSOLD',
      available: -2,
      lowStockThreshold: 10,
      tracked: true,
    });
    expect(defaultRes.body.items[1]).toMatchObject({
      shopifyInventoryItemId: '7002',
      sku: 'SKU-LOW',
      available: 5,
      lowStockThreshold: 10,
      tracked: true,
    });

    const zeroThresholdRes = await request(app.getHttpServer())
      .get('/api/telemetry/inventory/low-stock?threshold=0')
      .expect(200);

    expect(zeroThresholdRes.body.threshold).toBe(0);
    expect(zeroThresholdRes.body.total).toBe(1);
    expect(zeroThresholdRes.body.items).toHaveLength(1);
    expect(zeroThresholdRes.body.items[0].shopifyInventoryItemId).toBe('7001');
  });

  it('GET /api/telemetry/pipeline returns zeroed counts when empty and caps recentFailures + latest reconciliation', async () => {
    const emptyRes = await request(app.getHttpServer())
      .get('/api/telemetry/pipeline')
      .expect(200);

    expect(emptyRes.body).toEqual({
      failedLimit: 10,
      webhookCounts: { queued: 0, processed: 0, failed: 0 },
      recentFailures: [],
      latestReconciliation: null,
    });

    await database.db
      .insertInto('webhook_events')
      .values([
        {
          webhook_id: 'wh-q-1',
          topic: 'orders/create',
          shop_domain: 'dev.myshopify.com',
          status: 'queued',
          received_at: new Date('2026-12-10T08:00:00.000Z'),
        },
        {
          webhook_id: 'wh-p-1',
          topic: 'orders/updated',
          shop_domain: 'dev.myshopify.com',
          status: 'processed',
          received_at: new Date('2026-12-10T09:00:00.000Z'),
        },
        {
          webhook_id: 'wh-f-1',
          topic: 'orders/create',
          shop_domain: 'dev.myshopify.com',
          status: 'failed',
          error_message: 'Older failure',
          triggered_at: new Date('2026-12-10T10:00:00.000Z'),
          received_at: new Date('2026-12-10T10:00:05.000Z'),
        },
        {
          webhook_id: 'wh-f-2',
          topic: 'refunds/create',
          shop_domain: 'dev.myshopify.com',
          status: 'failed',
          error_message: 'Newest failure',
          triggered_at: new Date('2026-12-10T11:00:00.000Z'),
          received_at: new Date('2026-12-10T11:00:05.000Z'),
        },
      ])
      .execute();

    await database.db
      .insertInto('daily_reconciliation_reports')
      .values([
        {
          report_date: new Date('2026-12-09'),
          orders_checked: 10,
          orders_backfilled: 0,
          gross_total_amount: '500.00',
          net_revenue_amount: '450.00',
          s3_report_key: 'reports/2026-12-09.json',
          status: 'completed',
        },
        {
          report_date: new Date('2026-12-10'),
          orders_checked: 12,
          orders_backfilled: 1,
          gross_total_amount: '620.00',
          net_revenue_amount: '580.00',
          s3_report_key: 'reports/2026-12-10.json',
          status: 'completed',
        },
      ])
      .execute();

    const populatedRes = await request(app.getHttpServer())
      .get('/api/telemetry/pipeline?failedLimit=1')
      .expect(200);

    expect(populatedRes.body.failedLimit).toBe(1);
    expect(populatedRes.body.webhookCounts).toEqual({
      queued: 1,
      processed: 1,
      failed: 2,
    });
    expect(populatedRes.body.recentFailures).toHaveLength(1);
    expect(populatedRes.body.recentFailures[0]).toMatchObject({
      webhookId: 'wh-f-2',
      topic: 'refunds/create',
      errorMessage: 'Newest failure',
    });
    expect(populatedRes.body.latestReconciliation).toMatchObject({
      reportDate: '2026-12-10',
      ordersChecked: 12,
      ordersBackfilled: 1,
      grossTotalAmount: '620.00',
      netRevenueAmount: '580.00',
      s3ReportKey: 'reports/2026-12-10.json',
      status: 'completed',
    });
  });
});
