import { Cache } from "../cache/cache.js";
import { logger } from "../utils/logger.js";
import {
  SpotifyApiError,
  AuthenticationError,
  RateLimitError,
  PremiumRequiredError,
} from "../utils/errors.js";
import { refreshAccessToken, saveTokens } from "../auth/oauth.js";
import type { StoredTokens } from "../types/spotify.js";

const BASE_URL = "https://api.spotify.com";

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: Record<string, unknown>;
  params?: Record<string, string | number | undefined>;
  cacheTtlMs?: number;
}

export class SpotifyClient {
  public cache: Cache;
  private tokens: StoredTokens;
  private maxRetries = 3;

  constructor(tokens: StoredTokens) {
    this.tokens = tokens;
    this.cache = new Cache();
  }

  async request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    const { method = "GET", body, params, cacheTtlMs } = options;

    const url = new URL(endpoint, BASE_URL);
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined) {
          url.searchParams.set(key, String(value));
        }
      }
    }

    const cacheKey = url.toString();

    if (method === "GET" && cacheTtlMs) {
      const cached = this.cache.get<T>(cacheKey);
      if (cached !== undefined) {
        logger.debug(`Cache hit: ${cacheKey}`);
        return cached;
      }
    }

    await this.ensureValidToken();

    let lastError: unknown;

    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      const headers: Record<string, string> = {
        Authorization: `Bearer ${this.tokens.access_token}`,
      };

      if (body) {
        headers["Content-Type"] = "application/json";
      }

      const fetchOptions: RequestInit = {
        method,
        headers,
      };

      if (body) {
        fetchOptions.body = JSON.stringify(body);
      }

      logger.debug(`${method} ${url.toString()}`);

      const response = await fetch(url.toString(), fetchOptions);

      if (response.status === 204) {
        return undefined as T;
      }

      if (response.status === 401 && attempt === 0) {
        logger.info("Access token expired, refreshing...");
        try {
          this.tokens = await refreshAccessToken(this.tokens);
          saveTokens(this.tokens);
          continue;
        } catch (refreshError) {
          throw new AuthenticationError(
            "Failed to refresh access token. Please re-authorize with: node dist/index.js auth"
          );
        }
      }

      if (response.status === 429) {
        const retryAfter = response.headers.get("Retry-After");
        const waitMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : 1000 * (attempt + 1);
        if (attempt < this.maxRetries - 1) {
          logger.warn(`Rate limited, waiting ${waitMs}ms before retry...`);
          await new Promise((resolve) => setTimeout(resolve, waitMs));
          continue;
        }
        throw new RateLimitError(waitMs);
      }

      if (response.status === 401) {
        throw new AuthenticationError(
          "Authentication failed. Please re-authorize with: node dist/index.js auth"
        );
      }

      if (response.status === 403) {
        const responseBody = await response.json().catch(() => ({})) as Record<string, unknown>;
        const errorObj = responseBody.error as Record<string, unknown> | undefined;
        const reason = errorObj?.reason as string | undefined;
        if (reason === "PREMIUM_REQUIRED") {
          throw new PremiumRequiredError();
        }
        throw new SpotifyApiError(
          (errorObj?.message as string) || "Forbidden",
          403
        );
      }

      if (!response.ok) {
        const responseBody = await response.json().catch(() => ({})) as Record<string, unknown>;
        const errorObj = responseBody.error as Record<string, unknown> | undefined;
        throw new SpotifyApiError(
          (errorObj?.message as string) || `HTTP ${response.status}`,
          response.status
        );
      }

      const data = (await response.json()) as T;

      if (method === "GET" && cacheTtlMs) {
        this.cache.set(cacheKey, data, cacheTtlMs);
      }

      return data;
    }

    throw lastError || new Error("Request failed after retries");
  }

  private async ensureValidToken(): Promise<void> {
    const bufferMs = 60_000;
    if (Date.now() >= this.tokens.expires_at - bufferMs) {
      logger.info("Token expiring soon, refreshing proactively...");
      this.tokens = await refreshAccessToken(this.tokens);
    }
  }
}
