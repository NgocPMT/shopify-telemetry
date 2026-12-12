import {
  BadRequestException,
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { shopifyConfig } from '../shopify/shopify.config.js';
import {
  SHOPIFY_WEBHOOK_HEADERS,
  SUPPORTED_WEBHOOK_TOPICS,
  type SupportedWebhookTopic,
} from './webhooks.constants.js';

interface WebhookRequest {
  headers: Record<string, string | string[] | undefined>;
  rawBody?: Buffer;
}

function readHeader(
  headers: Record<string, string | string[] | undefined>,
  headerName: string,
): string | undefined {
  const direct = headers[headerName];
  const matched =
    direct !== undefined
      ? direct
      : Object.entries(headers).find(
          ([key]) => key.toLowerCase() === headerName.toLowerCase(),
        )?.[1];

  const value = Array.isArray(matched) ? matched[0] : matched;
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function isSupportedTopic(topic: string): topic is SupportedWebhookTopic {
  return (SUPPORTED_WEBHOOK_TOPICS as readonly string[]).includes(topic);
}

/**
 * Verifies Shopify webhook HMAC-SHA256 signatures, shop domain, webhook ID, and topic allowlist.
 */
@Injectable()
export class WebhooksGuard implements CanActivate {
  constructor(
    @Inject(shopifyConfig.KEY)
    private readonly shopify: ConfigType<typeof shopifyConfig>,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<WebhookRequest>();

    if (!Buffer.isBuffer(request.rawBody)) {
      throw new UnauthorizedException('Missing raw request body');
    }

    const providedHmac = readHeader(
      request.headers,
      SHOPIFY_WEBHOOK_HEADERS.hmacSha256,
    );
    if (!providedHmac) {
      throw new UnauthorizedException('Missing Shopify HMAC header');
    }

    const expectedHmac = createHmac('sha256', this.shopify.clientSecret)
      .update(request.rawBody)
      .digest('base64');

    const providedBuf = Buffer.from(providedHmac, 'utf8');
    const expectedBuf = Buffer.from(expectedHmac, 'utf8');
    if (
      providedBuf.length !== expectedBuf.length ||
      !timingSafeEqual(providedBuf, expectedBuf)
    ) {
      throw new UnauthorizedException('Invalid Shopify HMAC signature');
    }

    const shopDomain = readHeader(
      request.headers,
      SHOPIFY_WEBHOOK_HEADERS.shopDomain,
    );
    if (
      !shopDomain ||
      shopDomain.toLowerCase() !== this.shopify.shopDomain.toLowerCase()
    ) {
      throw new UnauthorizedException('Invalid Shopify shop domain');
    }

    const webhookId = readHeader(
      request.headers,
      SHOPIFY_WEBHOOK_HEADERS.webhookId,
    );
    if (!webhookId) {
      throw new BadRequestException('Missing X-Shopify-Webhook-Id header');
    }

    const topic = readHeader(request.headers, SHOPIFY_WEBHOOK_HEADERS.topic);
    if (!topic || !isSupportedTopic(topic)) {
      throw new BadRequestException(
        'Unsupported or missing X-Shopify-Topic header',
      );
    }

    return true;
  }
}
