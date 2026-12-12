import { BadRequestException, Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import { WebhookStorageService } from './webhook-storage.service.js';
import type { SupportedWebhookTopic } from './webhooks.constants.js';

export interface IngestWebhookInput {
  webhookId: string;
  eventId: string | null;
  topic: SupportedWebhookTopic;
  shopDomain: string;
  apiVersion: string | null;
  triggeredAt: string | null;
  rawBody: Buffer;
}

export interface IngestWebhookResult {
  status: 'queued' | 'duplicate';
  webhookId: string;
  s3RawKey?: string;
}

function assertJsonObject(rawBody: Buffer): void {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody.toString('utf8'));
  } catch {
    throw new BadRequestException('Webhook payload must be valid JSON');
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new BadRequestException('Webhook payload must be a JSON object');
  }
}

function parseTriggeredAt(triggeredAt: string | null): Date | null {
  if (!triggeredAt) {
    return null;
  }

  const parsed = new Date(triggeredAt);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException('Invalid X-Shopify-Triggered-At header');
  }

  return parsed;
}

/**
 * Coordinates idempotent Shopify webhook ingestion across S3, PostgreSQL, and SQS.
 */
@Injectable()
export class WebhooksService {
  constructor(
    private readonly database: DatabaseService,
    private readonly storage: WebhookStorageService,
  ) {}

  /**
   * Validates, deduplicates, stores raw JSON in S3, records webhook_events, and enqueues SQS work.
   */
  async ingestWebhook(input: IngestWebhookInput): Promise<IngestWebhookResult> {
    assertJsonObject(input.rawBody);
    const triggeredAtDate = parseTriggeredAt(input.triggeredAt);

    const existing = await this.database.db
      .selectFrom('webhook_events')
      .select('id')
      .where('webhook_id', '=', input.webhookId)
      .executeTakeFirst();

    if (existing) {
      return {
        status: 'duplicate',
        webhookId: input.webhookId,
      };
    }

    const s3RawKey = this.storage.buildRawEventS3Key(
      input.topic,
      input.webhookId,
    );
    await this.storage.uploadRawPayload(s3RawKey, input.rawBody);

    return this.database.db.transaction().execute(async (trx) => {
      const inserted = await trx
        .insertInto('webhook_events')
        .values({
          webhook_id: input.webhookId,
          event_id: input.eventId,
          topic: input.topic,
          shop_domain: input.shopDomain,
          api_version: input.apiVersion,
          s3_raw_key: s3RawKey,
          status: 'queued',
          triggered_at: triggeredAtDate,
        })
        .onConflict((oc) => oc.column('webhook_id').doNothing())
        .returning('id')
        .executeTakeFirst();

      if (!inserted) {
        return {
          status: 'duplicate',
          webhookId: input.webhookId,
        };
      }

      await this.storage.enqueueWebhookMessage({
        webhookId: input.webhookId,
        eventId: input.eventId,
        topic: input.topic,
        shopDomain: input.shopDomain,
        apiVersion: input.apiVersion,
        triggeredAt: triggeredAtDate ? triggeredAtDate.toISOString() : null,
        s3RawKey,
      });

      return {
        status: 'queued',
        webhookId: input.webhookId,
        s3RawKey,
      };
    });
  }
}
