import {
  BadRequestException,
  Controller,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  SHOPIFY_WEBHOOK_HEADERS,
  type SupportedWebhookTopic,
} from './webhooks.constants.js';
import { WebhooksGuard } from './webhooks.guard.js';
import {
  WebhooksService,
  type IngestWebhookResult,
} from './webhooks.service.js';

export interface ShopifyWebhookHttpRequest {
  headers: Record<string, string | string[] | undefined>;
  rawBody?: Buffer;
}

export class IngestWebhookResponseDto implements IngestWebhookResult {
  @ApiProperty({ enum: ['queued', 'duplicate'], example: 'queued' })
  status!: 'queued' | 'duplicate';

  @ApiProperty({ example: 'b54557e4-bdd9-4b37-8a5f-bf7d70bcd043' })
  webhookId!: string;

  @ApiPropertyOptional({
    example:
      'webhooks/orders/create/2026/12/12/b54557e4-bdd9-4b37-8a5f-bf7d70bcd043.json',
  })
  s3RawKey?: string;
}

function readHeader(
  headers: Record<string, string | string[] | undefined>,
  headerName: string,
): string | null {
  const direct = headers[headerName];
  const matched =
    direct !== undefined
      ? direct
      : Object.entries(headers).find(
          ([key]) => key.toLowerCase() === headerName.toLowerCase(),
        )?.[1];

  const value = Array.isArray(matched) ? matched[0] : matched;
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/**
 * Receives and ingests verified Shopify webhook deliveries.
 */
@ApiTags('webhooks')
@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Post('shopify')
  @HttpCode(200)
  @UseGuards(WebhooksGuard)
  @ApiOperation({ summary: 'Ingest a Shopify webhook event' })
  @ApiOkResponse({ type: IngestWebhookResponseDto })
  @ApiBadRequestResponse({
    description: 'Missing headers, unsupported topic, or invalid JSON',
  })
  @ApiUnauthorizedResponse({
    description: 'Invalid Shopify HMAC signature or shop domain',
  })
  async handleShopifyWebhook(
    @Req() request: ShopifyWebhookHttpRequest,
  ): Promise<IngestWebhookResult> {
    if (!Buffer.isBuffer(request.rawBody)) {
      throw new BadRequestException('Missing raw request body');
    }

    const webhookId = readHeader(
      request.headers,
      SHOPIFY_WEBHOOK_HEADERS.webhookId,
    );
    const topic = readHeader(request.headers, SHOPIFY_WEBHOOK_HEADERS.topic);
    const shopDomain = readHeader(
      request.headers,
      SHOPIFY_WEBHOOK_HEADERS.shopDomain,
    );

    if (!webhookId || !topic || !shopDomain) {
      throw new BadRequestException('Missing required Shopify webhook headers');
    }

    return this.webhooksService.ingestWebhook({
      webhookId,
      eventId: readHeader(request.headers, SHOPIFY_WEBHOOK_HEADERS.eventId),
      topic: topic as SupportedWebhookTopic,
      shopDomain,
      apiVersion: readHeader(
        request.headers,
        SHOPIFY_WEBHOOK_HEADERS.apiVersion,
      ),
      triggeredAt: readHeader(
        request.headers,
        SHOPIFY_WEBHOOK_HEADERS.triggeredAt,
      ),
      rawBody: request.rawBody,
    });
  }
}
