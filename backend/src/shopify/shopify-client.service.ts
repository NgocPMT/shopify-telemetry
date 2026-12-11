import { Inject, Injectable } from '@nestjs/common';
import { shopifyConfig, type ShopifyEnvConfig } from './shopify.config.js';

interface TokenResponse {
  access_token: string;
  scope: string;
  expires_in: number;
}

interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message: string }>;
}

const TOKEN_REFRESH_BUFFER_MS = 60_000;

/** Authenticates via Shopify client credentials grant and executes Admin GraphQL queries. */
@Injectable()
export class ShopifyClientService {
  private cachedToken: { token: string; expiresAt: number } | null = null;
  private inflightTokenPromise: Promise<string> | null = null;

  constructor(
    @Inject(shopifyConfig.KEY) private readonly config: ShopifyEnvConfig,
  ) {}

  /** Executes an Admin GraphQL operation, refreshing the access token when needed. */
  async graphql<T>(
    query: string,
    variables?: Record<string, unknown>,
  ): Promise<T> {
    const response = await this.executeGraphQL(
      await this.getAccessToken(),
      query,
      variables,
    );

    if (response.status === 401) {
      this.cachedToken = null;
      const retryResponse = await this.executeGraphQL(
        await this.getAccessToken(),
        query,
        variables,
      );
      return this.parseGraphQLResponse<T>(retryResponse);
    }

    return this.parseGraphQLResponse<T>(response);
  }

  private async executeGraphQL(
    accessToken: string,
    query: string,
    variables?: Record<string, unknown>,
  ): Promise<Response> {
    const url = `https://${this.config.shopDomain}/admin/api/${this.config.apiVersion}/graphql.json`;
    return fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': accessToken,
      },
      body: JSON.stringify({ query, variables }),
    });
  }

  private async parseGraphQLResponse<T>(response: Response): Promise<T> {
    if (!response.ok) {
      const body = await response.text();
      throw new Error(
        `Shopify GraphQL request failed (${response.status}): ${body}`,
      );
    }

    const payload = (await response.json()) as GraphQLResponse<T>;
    if (payload.errors && payload.errors.length > 0) {
      const messages = payload.errors.map((err) => err.message).join('; ');
      throw new Error(`Shopify GraphQL error: ${messages}`);
    }

    if (payload.data === undefined) {
      throw new Error('Shopify GraphQL response did not include data');
    }

    return payload.data;
  }

  private async getAccessToken(): Promise<string> {
    if (this.cachedToken && Date.now() < this.cachedToken.expiresAt) {
      return this.cachedToken.token;
    }

    if (this.inflightTokenPromise) {
      return this.inflightTokenPromise;
    }

    this.inflightTokenPromise = this.fetchAccessToken().finally(() => {
      this.inflightTokenPromise = null;
    });

    return this.inflightTokenPromise;
  }

  private async fetchAccessToken(): Promise<string> {
    const url = `https://${this.config.shopDomain}/admin/oauth/access_token`;
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: this.config.clientId,
      client_secret: this.config.clientSecret,
    });

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Shopify OAuth token request failed (${response.status}): ${errorText}`,
      );
    }

    const tokenData = (await response.json()) as TokenResponse;
    this.cachedToken = {
      token: tokenData.access_token,
      expiresAt:
        Date.now() +
        Math.max(0, tokenData.expires_in * 1000 - TOKEN_REFRESH_BUFFER_MS),
    };

    return tokenData.access_token;
  }
}
