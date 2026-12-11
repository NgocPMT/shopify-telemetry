import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ShopifyClientService } from './shopify-client.service.js';
import type { ShopifyEnvConfig } from './shopify.config.js';

describe('ShopifyClientService', () => {
  const config: ShopifyEnvConfig = {
    shopDomain: 'demo-store.myshopify.com',
    clientId: 'client-id',
    clientSecret: 'client-secret',
    apiVersion: '2026-10',
  };

  let fetchMock: ReturnType<typeof vi.fn>;
  let service: ShopifyClientService;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-11T00:00:00Z'));
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    service = new ShopifyClientService(config);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  it('exchanges client credentials once and caches the token across GraphQL calls', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          access_token: 'tok-1',
          scope: 'read_orders',
          expires_in: 86399,
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ data: { shop: { name: 'Demo' } } }))
      .mockResolvedValueOnce(jsonResponse({ data: { orders: [] } }));

    const first = await service.graphql<{ shop: { name: string } }>(
      '{ shop { name } }',
    );
    const second = await service.graphql<{ orders: unknown[] }>(
      '{ orders { id } }',
    );

    expect(first).toEqual({ shop: { name: 'Demo' } });
    expect(second).toEqual({ orders: [] });
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const [tokenUrl, tokenInit] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(tokenUrl).toBe(
      'https://demo-store.myshopify.com/admin/oauth/access_token',
    );
    expect(tokenInit.method).toBe('POST');

    const [gqlUrl, gqlInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(gqlUrl).toBe(
      'https://demo-store.myshopify.com/admin/api/2026-10/graphql.json',
    );
    expect(
      (gqlInit.headers as Record<string, string>)['X-Shopify-Access-Token'],
    ).toBe('tok-1');
  });

  it('refreshes the cached token when within the 60s expiry buffer', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          access_token: 'tok-1',
          scope: 'read_orders',
          expires_in: 120,
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ data: { ok: 1 } }))
      .mockResolvedValueOnce(
        jsonResponse({
          access_token: 'tok-2',
          scope: 'read_orders',
          expires_in: 120,
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ data: { ok: 2 } }));

    await service.graphql('{ ok }');
    vi.advanceTimersByTime(61_000);
    await service.graphql('{ ok }');

    expect(fetchMock).toHaveBeenCalledTimes(4);
    const secondGqlHeaders = (
      fetchMock.mock.calls[3] as [string, RequestInit]
    )[1].headers as Record<string, string>;
    expect(secondGqlHeaders['X-Shopify-Access-Token']).toBe('tok-2');
  });

  it('coalesces concurrent token refreshes into a single OAuth request', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          access_token: 'tok-shared',
          scope: 'read_orders',
          expires_in: 3600,
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ data: { a: 1 } }))
      .mockResolvedValueOnce(jsonResponse({ data: { b: 2 } }));

    const [resA, resB] = await Promise.all([
      service.graphql('{ a }'),
      service.graphql('{ b }'),
    ]);

    expect(resA).toEqual({ a: 1 });
    expect(resB).toEqual({ b: 2 });
    const tokenCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes('/admin/oauth/access_token'),
    );
    expect(tokenCalls).toHaveLength(1);
  });

  it('retries once with a fresh token on HTTP 401', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          access_token: 'tok-stale',
          scope: 'read_orders',
          expires_in: 3600,
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ errors: 'Unauthorized' }, 401))
      .mockResolvedValueOnce(
        jsonResponse({
          access_token: 'tok-fresh',
          scope: 'read_orders',
          expires_in: 3600,
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ data: { recovered: true } }));

    const result = await service.graphql<{ recovered: boolean }>(
      '{ recovered }',
    );

    expect(result).toEqual({ recovered: true });
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('throws when OAuth token exchange fails', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response('shop_not_permitted', { status: 403 }),
    );

    await expect(service.graphql('{ shop { name } }')).rejects.toThrow(
      /Shopify OAuth token request failed \(403\)/,
    );
  });

  it('throws when GraphQL returns errors', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          access_token: 'tok-1',
          scope: 'read_orders',
          expires_in: 3600,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          errors: [{ message: 'Field does not exist' }],
        }),
      );

    await expect(service.graphql('{ invalid }')).rejects.toThrow(
      /Field does not exist/,
    );
  });
});
