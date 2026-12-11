import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../src/app.module.js';
import { DatabaseService } from '../../src/database/database.service.js';

describe('DatabaseModule (integration)', () => {
  let moduleRef: TestingModule;
  let databaseService: DatabaseService;

  beforeEach(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    await moduleRef.init();
    databaseService = moduleRef.get(DatabaseService);
  });

  afterEach(async () => {
    await moduleRef.close();
  });

  it('connects to PostgreSQL and responds to ping()', async () => {
    await expect(databaseService.ping()).resolves.toBeUndefined();
  });

  it('computes generated net_revenue_amount on orders in a rolled-back transaction', async () => {
    const rollbackMarker = new Error('ROLLBACK_TEST');

    await expect(
      databaseService.db.transaction().execute(async (trx) => {
        const now = new Date();
        await trx
          .insertInto('orders')
          .values({
            shopify_order_id: '9000000001',
            order_name: '#9001',
            currency: 'USD',
            gross_total_amount: '100.00',
            current_total_amount: '74.50',
            paid_amount: '100.00',
            refunded_amount: '25.50',
            financial_status: 'PARTIALLY_REFUNDED',
            is_test: true,
            shopify_created_at: now,
            shopify_updated_at: now,
          })
          .execute();

        const order = await trx
          .selectFrom('orders')
          .select(['shopify_order_id', 'net_revenue_amount', 'is_test'])
          .where('shopify_order_id', '=', '9000000001')
          .executeTakeFirstOrThrow();

        expect(order).toEqual({
          shopify_order_id: '9000000001',
          net_revenue_amount: '74.50',
          is_test: true,
        });

        throw rollbackMarker;
      }),
    ).rejects.toThrow(rollbackMarker);
  });
});
