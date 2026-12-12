import { registerAs } from '@nestjs/config';

export interface WebhooksEnvConfig {
  awsRegion: string;
  s3RawEventsBucket: string | undefined;
  sqsQueueUrl: string | undefined;
  sqsDlqUrl: string | undefined;
}

const DEFAULT_AWS_REGION = 'ap-southeast-2';

function readOptionalEnv(
  env: Record<string, string | undefined>,
  key: string,
): string | undefined {
  const value = env[key]?.trim();
  return value ? value : undefined;
}

function parseOptionalHttpsUrl(
  env: Record<string, string | undefined>,
  key: string,
): string | undefined {
  const value = readOptionalEnv(env, key);
  if (!value) {
    return undefined;
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${key} must be a valid HTTPS URL`);
  }

  if (parsed.protocol !== 'https:') {
    throw new Error(`${key} must use HTTPS`);
  }

  return value;
}

/**
 * Validates optional AWS webhook storage configuration.
 * Bucket and queue URLs may be omitted at boot so integration/DAST runs without AWS.
 */
export function validateWebhooksEnv(
  env: Record<string, string | undefined>,
): WebhooksEnvConfig {
  const awsRegion = readOptionalEnv(env, 'AWS_REGION') ?? DEFAULT_AWS_REGION;
  const s3RawEventsBucket = readOptionalEnv(env, 'S3_RAW_EVENTS_BUCKET');
  const sqsQueueUrl = parseOptionalHttpsUrl(env, 'SQS_QUEUE_URL');
  const sqsDlqUrl = parseOptionalHttpsUrl(env, 'SQS_DLQ_URL');

  return {
    awsRegion,
    s3RawEventsBucket,
    sqsQueueUrl,
    sqsDlqUrl,
  };
}

export const webhooksConfig = registerAs('webhooks', () =>
  validateWebhooksEnv(process.env),
);
