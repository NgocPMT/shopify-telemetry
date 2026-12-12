import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { DatabaseService } from '../database/database.service.js';
import type { WebhookStorageService } from './webhook-storage.service.js';
import {
  WebhooksService,
  type IngestWebhookInput,
} from './webhooks.service.js';

function createMockDb(options: {
  existingRow?: { id: string } | undefined;
  insertedRow?: { id: string } | undefined;
}) {
  const selectExecuteTakeFirst = vi.fn().mockResolvedValue(options.existingRow);
  const selectWhere = vi
    .fn()
    .mockReturnValue({ executeTakeFirst: selectExecuteTakeFirst });
  const selectSelect = vi.fn().mockReturnValue({ where: selectWhere });
  const selectFrom = vi.fn().mockReturnValue({ select: selectSelect });

  const insertExecuteTakeFirst = vi.fn().mockResolvedValue(options.insertedRow);
  const insertReturning = vi
    .fn()
    .mockReturnValue({ executeTakeFirst: insertExecuteTakeFirst });
  const insertOnConflict = vi
    .fn()
    .mockReturnValue({ returning: insertReturning });
  const insertValues = vi
    .fn()
    .mockReturnValue({ onConflict: insertOnConflict });
  const insertInto = vi.fn().mockReturnValue({ values: insertValues });

  const trx = { insertInto };
  const transactionExecute = vi
    .fn()
    .mockImplementation(async (callback: (t: typeof trx) => Promise<unknown>) =>
      callback(trx),
    );
  const transaction = vi.fn().mockReturnValue({ execute: transactionExecute });

  const db = {
    selectFrom,
    transaction,
  };

  return {
    database: { db } as unknown as DatabaseService,
    spies: {
      selectFrom,
      insertInto,
      insertValues,
      transactionExecute,
    },
  };
}

function createMockStorage() {
  return {
    buildRawEventS3Key: vi
      .fn()
      .mockReturnValue('webhooks/orders/create/2026/12/12/wh_123.json'),
    uploadRawPayload: vi.fn().mockResolvedValue(undefined),
    enqueueWebhookMessage: vi.fn().mockResolvedValue(undefined),
  } as unknown as WebhookStorageService & {
    buildRawEventS3Key: ReturnType<typeof vi.fn>;
    uploadRawPayload: ReturnType<typeof vi.fn>;
    enqueueWebhookMessage: ReturnType<typeof vi.fn>;
  };
}

function makeInput(
  overrides: Partial<IngestWebhookInput> = {},
): IngestWebhookInput {
  return {
    webhookId: 'wh_123',
    eventId: 'evt_456',
    topic: 'orders/create',
    shopDomain: 'test-store.myshopify.com',
    apiVersion: '2026-10',
    triggeredAt: '2026-12-12T10:00:00Z',
    rawBody: Buffer.from(JSON.stringify({ id: 999, total_price: '50.00' })),
    ...overrides,
  };
}

describe('WebhooksService', () => {
  it('uploads raw payload, inserts queued webhook_events row, and enqueues SQS message', async () => {
    const { database, spies } = createMockDb({
      existingRow: undefined,
      insertedRow: { id: '1' },
    });
    const storage = createMockStorage();
    const service = new WebhooksService(database, storage);

    const input = makeInput();
    const result = await service.ingestWebhook(input);

    expect(result).toEqual({
      status: 'queued',
      webhookId: 'wh_123',
      s3RawKey: 'webhooks/orders/create/2026/12/12/wh_123.json',
    });
    expect(storage.uploadRawPayload).toHaveBeenCalledWith(
      'webhooks/orders/create/2026/12/12/wh_123.json',
      input.rawBody,
    );
    expect(spies.insertInto).toHaveBeenCalledWith('webhook_events');
    expect(storage.enqueueWebhookMessage).toHaveBeenCalledWith({
      webhookId: 'wh_123',
      eventId: 'evt_456',
      topic: 'orders/create',
      shopDomain: 'test-store.myshopify.com',
      apiVersion: '2026-10',
      triggeredAt: '2026-12-12T10:00:00.000Z',
      s3RawKey: 'webhooks/orders/create/2026/12/12/wh_123.json',
    });
  });

  it('returns duplicate immediately on fast-path check without S3 or SQS calls', async () => {
    const { database, spies } = createMockDb({
      existingRow: { id: '1' },
    });
    const storage = createMockStorage();
    const service = new WebhooksService(database, storage);

    const result = await service.ingestWebhook(makeInput());

    expect(result).toEqual({ status: 'duplicate', webhookId: 'wh_123' });
    expect(storage.uploadRawPayload).not.toHaveBeenCalled();
    expect(storage.enqueueWebhookMessage).not.toHaveBeenCalled();
    expect(spies.transactionExecute).not.toHaveBeenCalled();
  });

  it('returns duplicate without SQS call when concurrent insert hits ON CONFLICT DO NOTHING', async () => {
    const { database } = createMockDb({
      existingRow: undefined,
      insertedRow: undefined,
    });
    const storage = createMockStorage();
    const service = new WebhooksService(database, storage);

    const result = await service.ingestWebhook(makeInput());

    expect(result).toEqual({ status: 'duplicate', webhookId: 'wh_123' });
    expect(storage.uploadRawPayload).toHaveBeenCalledTimes(1);
    expect(storage.enqueueWebhookMessage).not.toHaveBeenCalled();
  });

  it('throws BadRequestException when rawBody is invalid JSON or not a JSON object', async () => {
    const { database } = createMockDb({});
    const storage = createMockStorage();
    const service = new WebhooksService(database, storage);

    await expect(
      service.ingestWebhook(makeInput({ rawBody: Buffer.from('not-json') })),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.ingestWebhook(makeInput({ rawBody: Buffer.from('[1, 2, 3]') })),
    ).rejects.toThrow(BadRequestException);

    expect(storage.uploadRawPayload).not.toHaveBeenCalled();
  });

  it('throws BadRequestException when triggeredAt is not a valid timestamp', async () => {
    const { database } = createMockDb({});
    const storage = createMockStorage();
    const service = new WebhooksService(database, storage);

    await expect(
      service.ingestWebhook(makeInput({ triggeredAt: 'not-a-timestamp' })),
    ).rejects.toThrow(BadRequestException);

    expect(storage.uploadRawPayload).not.toHaveBeenCalled();
  });

  it('propagates S3 upload failure without starting DB transaction or SQS enqueue', async () => {
    const { database, spies } = createMockDb({ existingRow: undefined });
    const storage = createMockStorage();
    storage.uploadRawPayload.mockRejectedValue(new Error('S3 upload failed'));
    const service = new WebhooksService(database, storage);

    await expect(service.ingestWebhook(makeInput())).rejects.toThrow(
      'S3 upload failed',
    );
    expect(spies.transactionExecute).not.toHaveBeenCalled();
    expect(storage.enqueueWebhookMessage).not.toHaveBeenCalled();
  });

  it('propagates SQS enqueue failure inside the DB transaction', async () => {
    const { database } = createMockDb({
      existingRow: undefined,
      insertedRow: { id: '1' },
    });
    const storage = createMockStorage();
    storage.enqueueWebhookMessage.mockRejectedValue(
      new Error('SQS enqueue failed'),
    );
    const service = new WebhooksService(database, storage);

    await expect(service.ingestWebhook(makeInput())).rejects.toThrow(
      'SQS enqueue failed',
    );
  });
});
