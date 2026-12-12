import { PutObjectCommand } from '@aws-sdk/client-s3';
import { SendMessageCommand } from '@aws-sdk/client-sqs';
import { describe, expect, it, vi } from 'vitest';
import type { WebhooksEnvConfig } from './webhooks.config.js';
import {
  WebhookStorageService,
  type WebhookQueueMessage,
} from './webhook-storage.service.js';

const TEST_CONFIG: WebhooksEnvConfig = {
  awsRegion: 'ap-southeast-2',
  s3RawEventsBucket: 'shopify-telemetry-raw-events-921315580542',
  sqsQueueUrl:
    'https://sqs.ap-southeast-2.amazonaws.com/921315580542/shopify-telemetry-webhooks',
  sqsDlqUrl:
    'https://sqs.ap-southeast-2.amazonaws.com/921315580542/shopify-telemetry-webhooks-dlq',
};

describe('WebhookStorageService', () => {
  it('formats S3 raw event keys deterministically using UTC dates', () => {
    const service = new WebhookStorageService(TEST_CONFIG);
    const receivedAt = new Date('2026-12-31T23:30:00-02:00'); // 2027-01-01T01:30:00Z

    expect(
      service.buildRawEventS3Key('orders/create', 'wh_abc123', receivedAt),
    ).toBe('webhooks/orders/create/2027/01/01/wh_abc123.json');
  });

  it('uploads raw JSON payload to S3 with PutObjectCommand', async () => {
    const s3Send = vi.fn().mockResolvedValue({});
    const sqsSend = vi.fn();
    const service = new WebhookStorageService(
      TEST_CONFIG,
      { send: s3Send } as never,
      { send: sqsSend } as never,
    );

    const rawBody = Buffer.from('{"id":123}');
    await service.uploadRawPayload(
      'webhooks/orders/create/2026/12/12/wh_123.json',
      rawBody,
    );

    expect(s3Send).toHaveBeenCalledTimes(1);
    const command = s3Send.mock.calls[0]?.[0];
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect(command.input).toEqual({
      Bucket: 'shopify-telemetry-raw-events-921315580542',
      Key: 'webhooks/orders/create/2026/12/12/wh_123.json',
      Body: rawBody,
      ContentType: 'application/json',
    });
  });

  it('enqueues webhook message to SQS with SendMessageCommand', async () => {
    const s3Send = vi.fn();
    const sqsSend = vi.fn().mockResolvedValue({ MessageId: 'msg-1' });
    const service = new WebhookStorageService(
      TEST_CONFIG,
      { send: s3Send } as never,
      { send: sqsSend } as never,
    );

    const message: WebhookQueueMessage = {
      webhookId: 'wh_123',
      eventId: 'evt_123',
      topic: 'orders/create',
      shopDomain: 'test-store.myshopify.com',
      apiVersion: '2026-10',
      triggeredAt: '2026-12-12T10:00:00Z',
      s3RawKey: 'webhooks/orders/create/2026/12/12/wh_123.json',
    };

    await service.enqueueWebhookMessage(message);

    expect(sqsSend).toHaveBeenCalledTimes(1);
    const command = sqsSend.mock.calls[0]?.[0];
    expect(command).toBeInstanceOf(SendMessageCommand);
    expect(command.input).toEqual({
      QueueUrl:
        'https://sqs.ap-southeast-2.amazonaws.com/921315580542/shopify-telemetry-webhooks',
      MessageBody: JSON.stringify(message),
    });
  });

  it('throws explicit error when S3 bucket or SQS queue URL is unconfigured', async () => {
    const s3Send = vi.fn();
    const sqsSend = vi.fn();
    const unconfiguredService = new WebhookStorageService(
      {
        awsRegion: 'ap-southeast-2',
        s3RawEventsBucket: undefined,
        sqsQueueUrl: undefined,
        sqsDlqUrl: undefined,
      },
      { send: s3Send } as never,
      { send: sqsSend } as never,
    );

    await expect(
      unconfiguredService.uploadRawPayload(
        'webhooks/orders/create/2026/12/12/wh_1.json',
        Buffer.from('{}'),
      ),
    ).rejects.toThrow(/S3_RAW_EVENTS_BUCKET/);

    await expect(
      unconfiguredService.enqueueWebhookMessage({
        webhookId: 'wh_1',
        eventId: null,
        topic: 'orders/create',
        shopDomain: 'test-store.myshopify.com',
        apiVersion: null,
        triggeredAt: null,
        s3RawKey: 'webhooks/orders/create/2026/12/12/wh_1.json',
      }),
    ).rejects.toThrow(/SQS_QUEUE_URL/);

    expect(s3Send).not.toHaveBeenCalled();
    expect(sqsSend).not.toHaveBeenCalled();
  });

  it('propagates AWS SDK errors cleanly', async () => {
    const s3Send = vi.fn().mockRejectedValue(new Error('S3 unavailable'));
    const sqsSend = vi.fn().mockRejectedValue(new Error('SQS unavailable'));
    const service = new WebhookStorageService(
      TEST_CONFIG,
      { send: s3Send } as never,
      { send: sqsSend } as never,
    );

    await expect(
      service.uploadRawPayload(
        'webhooks/orders/create/2026/12/12/wh_1.json',
        Buffer.from('{}'),
      ),
    ).rejects.toThrow('S3 unavailable');

    await expect(
      service.enqueueWebhookMessage({
        webhookId: 'wh_1',
        eventId: null,
        topic: 'orders/create',
        shopDomain: 'test-store.myshopify.com',
        apiVersion: null,
        triggeredAt: null,
        s3RawKey: 'webhooks/orders/create/2026/12/12/wh_1.json',
      }),
    ).rejects.toThrow('SQS unavailable');
  });
});
