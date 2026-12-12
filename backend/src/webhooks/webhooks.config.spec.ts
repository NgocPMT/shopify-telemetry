import { describe, expect, it } from 'vitest';
import { validateWebhooksEnv, webhooksConfig } from './webhooks.config.js';
import { SUPPORTED_WEBHOOK_TOPICS } from './webhooks.constants.js';

describe('webhooksConfig', () => {
  it('parses valid AWS webhook configuration', () => {
    const config = validateWebhooksEnv({
      AWS_REGION: 'us-east-1',
      S3_RAW_EVENTS_BUCKET: 'shopify-telemetry-raw-events-921315580542',
      SQS_QUEUE_URL:
        'https://sqs.ap-southeast-2.amazonaws.com/921315580542/shopify-telemetry-webhooks',
      SQS_DLQ_URL:
        'https://sqs.ap-southeast-2.amazonaws.com/921315580542/shopify-telemetry-webhooks-dlq',
    });

    expect(config).toEqual({
      awsRegion: 'us-east-1',
      s3RawEventsBucket: 'shopify-telemetry-raw-events-921315580542',
      sqsQueueUrl:
        'https://sqs.ap-southeast-2.amazonaws.com/921315580542/shopify-telemetry-webhooks',
      sqsDlqUrl:
        'https://sqs.ap-southeast-2.amazonaws.com/921315580542/shopify-telemetry-webhooks-dlq',
    });
  });

  it('defaults AWS_REGION to ap-southeast-2 and allows unset AWS bucket/queues', () => {
    const config = validateWebhooksEnv({});

    expect(config).toEqual({
      awsRegion: 'ap-southeast-2',
      s3RawEventsBucket: undefined,
      sqsQueueUrl: undefined,
      sqsDlqUrl: undefined,
    });
  });

  it('treats empty or whitespace strings as unset', () => {
    const config = validateWebhooksEnv({
      AWS_REGION: '   ',
      S3_RAW_EVENTS_BUCKET: '  ',
      SQS_QUEUE_URL: '',
      SQS_DLQ_URL: ' \t ',
    });

    expect(config).toEqual({
      awsRegion: 'ap-southeast-2',
      s3RawEventsBucket: undefined,
      sqsQueueUrl: undefined,
      sqsDlqUrl: undefined,
    });
  });

  it('rejects malformed or non-HTTPS SQS_QUEUE_URL', () => {
    expect(() =>
      validateWebhooksEnv({
        SQS_QUEUE_URL: 'http://sqs.ap-southeast-2.amazonaws.com/123/queue',
      }),
    ).toThrow(/SQS_QUEUE_URL/);

    expect(() =>
      validateWebhooksEnv({
        SQS_QUEUE_URL: 'not-a-valid-url',
      }),
    ).toThrow(/SQS_QUEUE_URL/);
  });

  it('rejects malformed or non-HTTPS SQS_DLQ_URL', () => {
    expect(() =>
      validateWebhooksEnv({
        SQS_DLQ_URL: 'http://sqs.ap-southeast-2.amazonaws.com/123/dlq',
      }),
    ).toThrow(/SQS_DLQ_URL/);

    expect(() =>
      validateWebhooksEnv({
        SQS_DLQ_URL: 'not-a-valid-url',
      }),
    ).toThrow(/SQS_DLQ_URL/);
  });

  it('registers under the webhooks namespace', () => {
    expect(webhooksConfig.KEY).toBe('CONFIGURATION(webhooks)');
  });

  it('defines all 7 supported Shopify webhook topics', () => {
    expect(SUPPORTED_WEBHOOK_TOPICS).toEqual([
      'orders/create',
      'orders/updated',
      'orders/cancelled',
      'refunds/create',
      'inventory_levels/update',
      'inventory_items/create',
      'inventory_items/update',
    ]);
  });
});
