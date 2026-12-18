import { createHash } from "node:crypto";

export type SessionTokens = {
  accessToken: string;
  refreshToken: string;
};

export type RefreshOutcome =
  | { ok: true; tokens: SessionTokens }
  | { ok: false; status: 401 | 503; bodyText: string; contentType: string };

type RefreshCacheEntry = {
  promise: Promise<RefreshOutcome>;
  expiresAt: number;
};

const REFRESH_GRACE_TTL_MS = 15_000;
const IN_FLIGHT_MAX_MS = 60_000;
const GLOBAL_CACHE_KEY = "__veloraAdminRefreshCache";

function getRefreshCache(): Map<string, RefreshCacheEntry> {
  const globalRecord = globalThis as typeof globalThis & {
    [GLOBAL_CACHE_KEY]?: Map<string, RefreshCacheEntry>;
  };

  if (!globalRecord[GLOBAL_CACHE_KEY]) {
    globalRecord[GLOBAL_CACHE_KEY] = new Map<string, RefreshCacheEntry>();
  }

  return globalRecord[GLOBAL_CACHE_KEY];
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function pruneExpiredEntries(
  cache: Map<string, RefreshCacheEntry>,
  now: number
) {
  for (const [key, entry] of cache.entries()) {
    if (entry.expiresAt <= now) {
      cache.delete(key);
    }
  }
}

export function invalidateRefreshTokenCache(refreshToken?: string | null) {
  if (!refreshToken) return;
  getRefreshCache().delete(hashToken(refreshToken));
}

export function clearRefreshTokenCache() {
  getRefreshCache().clear();
}

/**
 * Deduplicates concurrent and closely-spaced single-use admin refresh token
 * rotations so parallel BFF requests share one rotation instead of wiping
 * each other's newly issued session cookies.
 */
export async function coordinateRefresh(
  refreshToken: string,
  performRefresh: (token: string) => Promise<RefreshOutcome>,
  graceTtlMs = REFRESH_GRACE_TTL_MS
): Promise<RefreshOutcome> {
  const cache = getRefreshCache();
  const now = Date.now();
  pruneExpiredEntries(cache, now);

  const key = hashToken(refreshToken);
  const existing = cache.get(key);
  if (existing && existing.expiresAt > now) {
    return existing.promise;
  }

  const entry: RefreshCacheEntry = {
    expiresAt: now + IN_FLIGHT_MAX_MS,
    promise: performRefresh(refreshToken)
      .then((outcome) => {
        if (outcome.ok) {
          entry.expiresAt = Date.now() + graceTtlMs;
        } else if (cache.get(key) === entry) {
          cache.delete(key);
        }
        return outcome;
      })
      .catch((error) => {
        if (cache.get(key) === entry) {
          cache.delete(key);
        }
        throw error;
      }),
  };

  cache.set(key, entry);
  return entry.promise;
}
