import { trustProxy } from '../config';

export interface RateLimitResult {
  limited: boolean;
  retryAfterSeconds: number;
  remaining: number;
}

export interface InMemoryRateLimiter {
  take: (key: string) => RateLimitResult;
}

const RATE_LIMIT_POLICY_TRUSTED_PROXY = 'trusted-proxy';
const RATE_LIMIT_POLICY_DISABLED_DIRECT = 'disabled-direct-no-trusted-client-key';

/** Threshold at which expired-bucket cleanup runs. */
const CLEANUP_THRESHOLD = 1000;

/** If an expiry sweep leaves the map above this hard cap, drop the oldest entries. */
const MAX_BUCKETS = 5000;

/** Per-process fixed-window limiter with bounded bucket storage. */
export function createInMemoryRateLimiter(
  maxRequests: number,
  windowMs: number,
  {
    cleanupThreshold = CLEANUP_THRESHOLD,
    maxBuckets = MAX_BUCKETS,
  }: { cleanupThreshold?: number; maxBuckets?: number } = {}
): InMemoryRateLimiter {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  function cleanup(now: number): void {
    for (const [k, v] of buckets) {
      if (now >= v.resetAt) {
        buckets.delete(k);
      }
    }

    if (buckets.size > maxBuckets) {
      const excess = buckets.size - maxBuckets;
      let deleted = 0;
      for (const k of buckets.keys()) {
        if (deleted >= excess) break;
        buckets.delete(k);
        deleted++;
      }
    }
  }

  return {
    take(key: string): RateLimitResult {
      const now = Date.now();
      const current = buckets.get(key);
      if (!current || now >= current.resetAt) {
        buckets.set(key, { count: 1, resetAt: now + windowMs });

        if (buckets.size > cleanupThreshold) {
          cleanup(now);
        }

        return {
          limited: false,
          retryAfterSeconds: Math.ceil(windowMs / 1000),
          remaining: Math.max(0, maxRequests - 1),
        };
      }

      current.count += 1;
      const retryAfterSeconds = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      if (current.count > maxRequests) {
        return { limited: true, retryAfterSeconds, remaining: 0 };
      }
      return {
        limited: false,
        retryAfterSeconds,
        remaining: Math.max(0, maxRequests - current.count),
      };
    },
  };
}

/**
 * The client address for rate limiting, or null when it cannot be trusted.
 *
 * Only a trusted reverse proxy that appends to or overwrites `X-Forwarded-For` makes this safe:
 * without one, clients choose the value themselves, so per-client limiting stays off rather than
 * collapsing every caller into one bucket. `X-Real-IP` is ignored, because Next.js always fills in
 * `X-Forwarded-For` and a proxy that does not set `X-Real-IP` passes a client's own value through.
 */
export function extractClientKeyFromHeaders(headers: Headers): string | null {
  if (!trustProxy()) return null;
  // The trusted proxy appends the address it saw; earlier entries are client-supplied.
  // shortcut: assumes exactly one trusted proxy hop; read further left once a CDN sits in front.
  return headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || null;
}

export function rateLimitHeaders(limit: RateLimitResult | null): Record<string, string> {
  if (!limit) {
    return { 'X-RateLimit-Policy': RATE_LIMIT_POLICY_DISABLED_DIRECT };
  }
  return {
    'X-RateLimit-Policy': RATE_LIMIT_POLICY_TRUSTED_PROXY,
    'X-RateLimit-Remaining': String(limit.remaining),
  };
}
