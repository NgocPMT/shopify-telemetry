import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { SendMessageCommand, SQSClient } from '@aws-sdk/client-sqs';
import { Inject, Injectable, Optional } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { webhooksConfig } from './webhooks.config.js';
import type { SupportedWebhookTopic } from './webhooks.constants.js';

export interface WebhookQueueMessage {
  webhookId: string;
  eventId: string | null;
  topic: SupportedWebhookTopic;
  shopDomain: string;
  apiVersion: string | null;
  triggeredAt: string | null;
  s3RawKey: string;
}

/**
 * Publishes raw Shopify webhook payloads to S3 and enqueues processing jobs to SQS.
 */
@Injectable()
export class WebhookStorageService {
  private readonly s3Client: S3Client;
  private readonly sqsClient: SQSClient;

  constructor(
    @Inject(webhooksConfig.KEY)
    private readonly config: ConfigType<typeof webhooksConfig>,
    @Optional() s3Client?: S3Client,
    @Optional() sqsClient?: SQSClient,
  ) {
    this.s3Client = s3Client ?? new S3Client({ region: config.awsRegion });
    this.sqsClient = sqsClient ?? new SQSClient({ region: config.awsRegion });
  }

  /**
   * Builds a deterministic UTC-partitioned S3 object key for a raw webhook payload.
   */
  buildRawEventS3Key(
    topic: SupportedWebhookTopic,
    webhookId: string,
    receivedAt = new Date(),
  ): string {
    const year = receivedAt.getUTCFullYear();
    const month = String(receivedAt.getUTCMonth() + 1).padStart(2, '0');
    const day = String(receivedAt.getUTCDate()).padStart(2, '0');
    return `webhooks/${topic}/${year}/${month}/${day}/${webhookId}.json`;
  }

  /**
   * Uploads the raw webhook JSON bytes to the configured S3 raw events bucket.
   */
  async uploadRawPayload(key: string, rawBody: Buffer): Promise<void> {
    if (!this.config.s3RawEventsBucket) {
      throw new Error('S3_RAW_EVENTS_BUCKET is not configured');
    }

    await this.s3Client.send(
      new PutObjectCommand({
        Bucket: this.config.s3RawEventsBucket,
        Key: key,
        Body: rawBody,
        ContentType: 'application/json',
      }),
    );
  }

  /**
   * Enqueues a webhook metadata message to the configured SQS queue.
   */
  async enqueueWebhookMessage(message: WebhookQueueMessage): Promise<void> {
    if (!this.config.sqsQueueUrl) {
      throw new Error('SQS_QUEUE_URL is not configured');
    }

    await this.sqsClient.send(
      new SendMessageCommand({
        QueueUrl: this.config.sqsQueueUrl,
        MessageBody: JSON.stringify(message),
      }),
    );
  }
}
