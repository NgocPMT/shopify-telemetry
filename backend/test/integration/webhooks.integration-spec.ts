import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, type TestingModule } from '@nestjs/testing';
import { createHmac } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';
import { DatabaseService } from '../../src/database/database.service.js';
import { WebhookStorageService } from '../../src/webhooks/webhook-storage.service.js';

function signBody(rawBody: string, secret: string): string {
  return createHmac('sha256', secret).update(rawBody, 'utf8').digest('base64');
}

describe('WebhooksController (integration)', () => {
  let app: INestApplication<App>;
  let database: DatabaseService;
  let shopDomain: string;
  let clientSecret: string;

  const mockStorage = {
    buildRawEventS3Key: vi.fn(
      (topic: string, webhookId: string) =>
        `webhooks/${topic}/2026/12/12/${webhookId}.json`,
    ),
    uploadRawPayload: vi.fn().mockResolvedValue(undefined),
    enqueueWebhookMessage: vi.fn().mockResolvedValue(undefined),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(WebhookStorageService)
      .useValue(mockStorage)
      .compile();

    app = moduleFixture.createNestApplication({ rawBody: true });
    await configureApp(app);
    await app.init();

    database = app.get(DatabaseService);
    const configService = app.get(ConfigService);
    shopDomain = configService.getOrThrow<string>('SHOPIFY_SHOP_DOMAIN');
    clientSecret = configService.getOrThrow<string>('SHOPIFY_CLIENT_SECRET');
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    mockStorage.uploadRawPayload.mockResolvedValue(undefined);
    mockStorage.enqueueWebhookMessage.mockResolvedValue(undefined);
    await database.db.deleteFrom('webhook_events').execute();
  });

  afterAll(async () => {
    await database.db.deleteFrom('webhook_events').execute();
    await app.close();
  });

  it('POST /api/webhooks/shopify ingests valid webhook and inserts queued row', async () => {
    const payload = JSON.stringify({ id: 9001, total_price: '120.00' });

    const response = await request(app.getHttpServer())
      .post('/api/webhooks/shopify')
      .set('Content-Type', 'application/json')
      .set('X-Shopify-Hmac-Sha256', signBody(payload, clientSecret))
      .set('X-Shopify-Shop-Domain', shopDomain)
      .set('X-Shopify-Webhook-Id', 'wh_int_001')
      .set('X-Shopify-Event-Id', 'evt_int_001')
      .set('X-Shopify-Topic', 'orders/create')
      .set('X-Shopify-Api-Version', '2026-10')
      .set('X-Shopify-Triggered-At', '2026-12-12T10:00:00Z')
      .send(payload)
      .expect(200);

    expect(response.body).toEqual({
      status: 'queued',
      webhookId: 'wh_int_001',
      s3RawKey: 'webhooks/orders/create/2026/12/12/wh_int_001.json',
    });

    expect(mockStorage.uploadRawPayload).toHaveBeenCalledTimes(1);
    expect(mockStorage.enqueueWebhookMessage).toHaveBeenCalledTimes(1);

    const rows = await database.db
      .selectFrom('webhook_events')
      .selectAll()
      .where('webhook_id', '=', 'wh_int_001')
      .execute();

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      webhook_id: 'wh_int_001',
      event_id: 'evt_int_001',
      topic: 'orders/create',
      shop_domain: shopDomain,
      api_version: '2026-10',
      s3_raw_key: 'webhooks/orders/create/2026/12/12/wh_int_001.json',
      status: 'queued',
    });
  });

  it('POST /api/webhooks/shopify returns 200 duplicate without re-uploading or re-enqueuing', async () => {
    const payload = JSON.stringify({ id: 9002 });
    const headers = {
      'Content-Type': 'application/json',
      'X-Shopify-Hmac-Sha256': signBody(payload, clientSecret),
      'X-Shopify-Shop-Domain': shopDomain,
      'X-Shopify-Webhook-Id': 'wh_int_dup',
      'X-Shopify-Topic': 'orders/updated',
    };

    await request(app.getHttpServer())
      .post('/api/webhooks/shopify')
      .set(headers)
      .send(payload)
      .expect(200);

    vi.clearAllMocks();

    const duplicateResponse = await request(app.getHttpServer())
      .post('/api/webhooks/shopify')
      .set(headers)
      .send(payload)
      .expect(200);

    expect(duplicateResponse.body).toEqual({
      status: 'duplicate',
      webhookId: 'wh_int_dup',
    });
    expect(mockStorage.uploadRawPayload).not.toHaveBeenCalled();
    expect(mockStorage.enqueueWebhookMessage).not.toHaveBeenCalled();

    const rows = await database.db
      .selectFrom('webhook_events')
      .selectAll()
      .where('webhook_id', '=', 'wh_int_dup')
      .execute();
    expect(rows).toHaveLength(1);
  });

  it('POST /api/webhooks/shopify rejects invalid HMAC with 401', async () => {
    const payload = JSON.stringify({ id: 9003 });

    await request(app.getHttpServer())
      .post('/api/webhooks/shopify')
      .set('Content-Type', 'application/json')
      .set('X-Shopify-Hmac-Sha256', 'invalid-signature')
      .set('X-Shopify-Shop-Domain', shopDomain)
      .set('X-Shopify-Webhook-Id', 'wh_int_bad_hmac')
      .set('X-Shopify-Topic', 'orders/create')
      .send(payload)
      .expect(401);

    expect(mockStorage.uploadRawPayload).not.toHaveBeenCalled();
  });

  it('POST /api/webhooks/shopify rejects unsupported topic or invalid JSON with 400', async () => {
    const payload = JSON.stringify({ id: 9004 });

    await request(app.getHttpServer())
      .post('/api/webhooks/shopify')
      .set('Content-Type', 'application/json')
      .set('X-Shopify-Hmac-Sha256', signBody(payload, clientSecret))
      .set('X-Shopify-Shop-Domain', shopDomain)
      .set('X-Shopify-Webhook-Id', 'wh_int_bad_topic')
      .set('X-Shopify-Topic', 'products/delete')
      .send(payload)
      .expect(400);

    const invalidJson = '{not-json';
    await request(app.getHttpServer())
      .post('/api/webhooks/shopify')
      .set('Content-Type', 'application/json')
      .set('X-Shopify-Hmac-Sha256', signBody(invalidJson, clientSecret))
      .set('X-Shopify-Shop-Domain', shopDomain)
      .set('X-Shopify-Webhook-Id', 'wh_int_bad_json')
      .set('X-Shopify-Topic', 'orders/create')
      .send(invalidJson)
      .expect(400);
  });

  it('POST /api/webhooks/shopify rolls back webhook_events row when SQS enqueue fails', async () => {
    const payload = JSON.stringify({ id: 9005 });
    mockStorage.enqueueWebhookMessage.mockRejectedValueOnce(
      new Error('SQS unavailable'),
    );

    await request(app.getHttpServer())
      .post('/api/webhooks/shopify')
      .set('Content-Type', 'application/json')
      .set('X-Shopify-Hmac-Sha256', signBody(payload, clientSecret))
      .set('X-Shopify-Shop-Domain', shopDomain)
      .set('X-Shopify-Webhook-Id', 'wh_int_sqs_fail')
      .set('X-Shopify-Topic', 'refunds/create')
      .send(payload)
      .expect(500);

    const rows = await database.db
      .selectFrom('webhook_events')
      .selectAll()
      .where('webhook_id', '=', 'wh_int_sqs_fail')
      .execute();

    expect(rows).toHaveLength(0);
  });

  it('/api/docs-json includes /api/webhooks/shopify when ENABLE_SWAGGER=true', async () => {
    const previous = process.env.ENABLE_SWAGGER;
    process.env.ENABLE_SWAGGER = 'true';
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(WebhookStorageService)
      .useValue(mockStorage)
      .compile();

    const swaggerApp = moduleFixture.createNestApplication({ rawBody: true });
    await configureApp(swaggerApp);
    await swaggerApp.init();

    try {
      const response = await request(swaggerApp.getHttpServer())
        .get('/api/docs-json')
        .expect(200);
      expect(response.body.paths).toHaveProperty('/api/webhooks/shopify');
    } finally {
      await swaggerApp.close();
      if (previous === undefined) {
        delete process.env.ENABLE_SWAGGER;
      } else {
        process.env.ENABLE_SWAGGER = previous;
      }
    }
  });
});
