#!/usr/bin/env node

/**
 * Idempotently registers Shopify Admin webhook subscriptions for all
 * telemetry topics against the configured callback URL.
 */

const REQUIRED_TOPICS = [
  'ORDERS_CREATE',
  'ORDERS_UPDATED',
  'ORDERS_CANCELLED',
  'REFUNDS_CREATE',
  'INVENTORY_LEVELS_UPDATE',
  'INVENTORY_ITEMS_CREATE',
  'INVENTORY_ITEMS_UPDATE',
];

const LIST_WEBHOOK_SUBSCRIPTIONS_QUERY = `
  query ListWebhookSubscriptions($first: Int!, $after: String) {
    webhookSubscriptions(first: $first, after: $after) {
      edges {
        node {
          id
          topic
          uri
          format
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`;

const CREATE_WEBHOOK_SUBSCRIPTION_MUTATION = `
  mutation CreateWebhookSubscription(
    $topic: WebhookSubscriptionTopic!
    $webhookSubscription: WebhookSubscriptionInput!
  ) {
    webhookSubscriptionCreate(
      topic: $topic
      webhookSubscription: $webhookSubscription
    ) {
      webhookSubscription {
        id
        topic
        uri
        format
      }
      userErrors {
        field
        message
      }
    }
  }
`;

function requireEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

async function fetchAccessToken(shopDomain, clientId, clientSecret) {
  const url = `https://${shopDomain}/admin/oauth/access_token`;
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
  });

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(
      `Failed to obtain Shopify access token (${response.status}): ${text}`,
    );
  }

  const data = await response.json();
  if (!data.access_token) {
    throw new Error('Shopify token response did not include access_token');
  }
  return data.access_token;
}

async function shopifyGraphQL(shopDomain, apiVersion, accessToken, query, variables = {}) {
  const url = `https://${shopDomain}/admin/api/${apiVersion}/graphql.json`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': accessToken,
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Shopify GraphQL request failed (${response.status}): ${text}`);
  }

  const payload = await response.json();
  if (Array.isArray(payload.errors) && payload.errors.length > 0) {
    const messages = payload.errors.map((err) => err.message).join('; ');
    throw new Error(`Shopify GraphQL error: ${messages}`);
  }

  if (payload.data === undefined) {
    throw new Error('Shopify GraphQL response did not include data');
  }

  return payload.data;
}

async function listExistingSubscriptions(shopDomain, apiVersion, accessToken) {
  const subscriptions = [];
  let after = null;

  do {
    const data = await shopifyGraphQL(
      shopDomain,
      apiVersion,
      accessToken,
      LIST_WEBHOOK_SUBSCRIPTIONS_QUERY,
      { first: 100, after },
    );

    const conn = data.webhookSubscriptions;
    for (const edge of conn.edges) {
      subscriptions.push(edge.node);
    }

    after = conn.pageInfo.hasNextPage ? conn.pageInfo.endCursor : null;
  } while (after);

  return subscriptions;
}

async function main() {
  const shopDomain = requireEnv('SHOPIFY_SHOP_DOMAIN')
    .replace(/^https?:\/\//, '')
    .replace(/\/+$/, '');
  const clientId = requireEnv('SHOPIFY_CLIENT_ID');
  const clientSecret = requireEnv('SHOPIFY_CLIENT_SECRET');
  const apiVersion = process.env.SHOPIFY_API_VERSION?.trim() || '2026-10';
  const callbackUrl =
    process.env.WEBHOOK_CALLBACK_URL?.trim() ||
    'https://emercard.id.vn/api/webhooks/shopify';

  console.log(
    `Registering webhooks for ${shopDomain} (API ${apiVersion}) -> ${callbackUrl}`,
  );

  const accessToken = await fetchAccessToken(shopDomain, clientId, clientSecret);
  const existing = await listExistingSubscriptions(
    shopDomain,
    apiVersion,
    accessToken,
  );

  const existingKeys = new Set(
    existing.map((sub) => `${sub.topic}::${sub.uri}`),
  );

  for (const topic of REQUIRED_TOPICS) {
    const key = `${topic}::${callbackUrl}`;
    if (existingKeys.has(key)) {
      console.log(`[SKIP] ${topic} already subscribed to ${callbackUrl}`);
      continue;
    }

    const data = await shopifyGraphQL(
      shopDomain,
      apiVersion,
      accessToken,
      CREATE_WEBHOOK_SUBSCRIPTION_MUTATION,
      {
        topic,
        webhookSubscription: {
          uri: callbackUrl,
          format: 'JSON',
        },
      },
    );

    const result = data.webhookSubscriptionCreate;
    if (result.userErrors && result.userErrors.length > 0) {
      const details = result.userErrors
        .map((err) => `${(err.field || []).join('.')}: ${err.message}`)
        .join('; ');
      throw new Error(`Failed to register ${topic}: ${details}`);
    }

    const created = result.webhookSubscription;
    console.log(`[CREATED] ${created.topic} (${created.id}) -> ${created.uri}`);
  }

  console.log('Webhook registration complete.');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
