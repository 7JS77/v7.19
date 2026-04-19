/**
 * src/lib/rateLimit.ts — v7.12
 *
 * Interface/Adapter pattern with two implementations:
 *
 * 1. RedisRateLimitStore  — uses ioredis with a sliding-window INCR/EXPIRE
 *    script. Shared state across all Docker workers and survives container
 *    restarts.  Activated when REDIS_URL is set and Redis is reachable.
 *
 * 2. MemoryRateLimitStore — in-process fallback for dev/test environments
 *    or when Redis is temporarily unavailable.
 *
 * The public `checkRateLimit` function selects the appropriate store
 * automatically; call sites need no changes.
 */

import { env } from '@/lib/env';

// ─── Interface ────────────────────────────────────────────────────────────────

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface RateLimitStore {
  check(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult>;
}

// ─── Redis Implementation ─────────────────────────────────────────────────────

/**
 * Sliding-window counter using Redis INCR + EXPIRE.
 * Uses a Lua script for atomicity — no race conditions between INCR and EXPIRE.
 */
class RedisRateLimitStore implements RateLimitStore {
  // Lazy singleton — one connection shared across all route invocations
  private static client: import('ioredis').Redis | null = null;

  private async getClient(): Promise<import('ioredis').Redis | null> {
    if (RedisRateLimitStore.client) return RedisRateLimitStore.client;
    if (!env.REDIS_URL) return null;

    try {
      const { default: Redis } = await import('ioredis');
      const client = new Redis(env.REDIS_URL, {
        maxRetriesPerRequest: 1,       // fail fast, fall back to memory store
        connectTimeout: 2000,
        lazyConnect: true,
        enableOfflineQueue: false,     // don't queue commands when disconnected
      });

      await client.connect();

      client.on('error', (err) => {
        console.warn('[RateLimit] Redis error — will fall back to memory store:', err.message);
        RedisRateLimitStore.client = null;
      });

      RedisRateLimitStore.client = client;
      return client;
    } catch (err) {
      console.warn('[RateLimit] Redis connection failed — using memory store:', err);
      return null;
    }
  }

  async check(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
    const client = await this.getClient();
    if (!client) {
      // Fall through to memory store when Redis is unavailable
      return memoryStore.check(key, limit, windowSeconds);
    }

    try {
      // Atomic Lua: INCR the counter; on first write set EXPIRE.
      // Returns [count, ttl_milliseconds]
      const result = (await client.eval(
        `local count = redis.call('INCR', KEYS[1])
         if count == 1 then
           redis.call('PEXPIRE', KEYS[1], ARGV[1])
         end
         return {count, redis.call('PTTL', KEYS[1])}`,
        1,
        `rl:${key}`,
        String(windowSeconds * 1000),
      )) as [number, number];

      const count = result[0];
      const pttl  = result[1];

      if (count > limit) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.ceil(pttl / 1000),
        };
      }

      return {
        allowed: true,
        remaining: Math.max(0, limit - count),
        retryAfterSeconds: 0,
      };
    } catch (err) {
      console.warn('[RateLimit] Redis eval failed — falling back:', err);
      RedisRateLimitStore.client = null;
      return memoryStore.check(key, limit, windowSeconds);
    }
  }
}

// ─── In-Memory Fallback ───────────────────────────────────────────────────────

interface MemoryEntry { count: number; windowStart: number }

class MemoryRateLimitStore implements RateLimitStore {
  private readonly map = new Map<string, MemoryEntry>();

  constructor() {
    if (typeof setInterval !== 'undefined') {
      setInterval(() => {
        const cutoff = Date.now() - 3_600_000;
        for (const [key, entry] of this.map) {
          if (entry.windowStart < cutoff) this.map.delete(key);
        }
      }, 5 * 60 * 1000);
    }
  }

  async check(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
    const now = Date.now();
    const windowMs = windowSeconds * 1000;
    const entry = this.map.get(key);

    if (!entry || now - entry.windowStart > windowMs) {
      this.map.set(key, { count: 1, windowStart: now });
      return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
    }

    if (entry.count >= limit) {
      const retryAfterSeconds = Math.ceil((entry.windowStart + windowMs - now) / 1000);
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    entry.count += 1;
    return { allowed: true, remaining: limit - entry.count, retryAfterSeconds: 0 };
  }
}

// ─── Singletons ───────────────────────────────────────────────────────────────

const memoryStore = new MemoryRateLimitStore();
const redisStore  = new RedisRateLimitStore();

// ─── Public API ───────────────────────────────────────────────────────────────

export interface RateLimitOptions {
  limit: number;
  windowSeconds: number;
  /** Override the default store (useful in tests) */
  store?: RateLimitStore;
}

/**
 * Checks the rate limit for `key`.
 * Automatically uses Redis when REDIS_URL is set and Redis is healthy;
 * falls back to the in-memory store otherwise.
 */
export async function checkRateLimit(
  key: string,
  opts: RateLimitOptions,
): Promise<RateLimitResult> {
  const store = opts.store ?? (env.REDIS_URL ? redisStore : memoryStore);
  return store.check(key, opts.limit, opts.windowSeconds);
}

/**
 * Extract the real client IP from a Next.js Request.
 *
 * Priority (most-trusted first):
 *   1. cf-connecting-ip  — Cloudflare CDN
 *   2. x-real-ip         — Vercel edge / single Nginx proxy
 *   3. x-forwarded-for   — First (leftmost) entry; configure Nginx to overwrite,
 *                          not append, so only one trusted value is present.
 */
export function getClientIp(req: Request): string {
  const h = req.headers;
  const cf = h.get('cf-connecting-ip');
  if (cf?.trim()) return cf.trim();
  const real = h.get('x-real-ip');
  if (real?.trim()) return real.trim();
  const fwd = h.get('x-forwarded-for');
  if (fwd) {
    const first = fwd.split(',')[0]?.trim();
    if (first) return first;
  }
  return 'unknown';
}
