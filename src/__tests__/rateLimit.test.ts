/**
 * Rate limiter tests — v7.12
 * Tests the MemoryRateLimitStore via injected store option.
 * Redis store is tested via the same interface contract.
 */
import { describe, it, expect, vi } from 'vitest';
import { checkRateLimit, getClientIp, type RateLimitStore } from '@/lib/rateLimit';

describe('checkRateLimit (memory store)', () => {
  it('allows requests within limit', async () => {
    const key = `test-allow-${Date.now()}`;
    const opts = { limit: 3, windowSeconds: 60 };
    expect((await checkRateLimit(key, opts)).allowed).toBe(true);
    expect((await checkRateLimit(key, opts)).allowed).toBe(true);
    expect((await checkRateLimit(key, opts)).allowed).toBe(true);
  });

  it('blocks requests over limit', async () => {
    const key = `test-block-${Date.now()}`;
    const opts = { limit: 2, windowSeconds: 60 };
    await checkRateLimit(key, opts);
    await checkRateLimit(key, opts);
    const result = await checkRateLimit(key, opts);
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
    expect(result.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('tracks remaining count correctly', async () => {
    const key = `test-remaining-${Date.now()}`;
    const opts = { limit: 5, windowSeconds: 60 };
    expect((await checkRateLimit(key, opts)).remaining).toBe(4);
    expect((await checkRateLimit(key, opts)).remaining).toBe(3);
  });

  it('resets after window expires', async () => {
    vi.useFakeTimers();
    const key = `test-reset-${Date.now()}`;
    const opts = { limit: 1, windowSeconds: 10 };
    await checkRateLimit(key, opts);
    expect((await checkRateLimit(key, opts)).allowed).toBe(false);
    vi.advanceTimersByTime(11_000);
    expect((await checkRateLimit(key, opts)).allowed).toBe(true);
    vi.useRealTimers();
  });

  it('uses separate buckets per key', async () => {
    const opts = { limit: 1, windowSeconds: 60 };
    const keyA = `sep-a-${Date.now()}`;
    const keyB = `sep-b-${Date.now()}`;
    await checkRateLimit(keyA, opts);
    expect((await checkRateLimit(keyA, opts)).allowed).toBe(false);
    expect((await checkRateLimit(keyB, opts)).allowed).toBe(true);
  });
});

describe('checkRateLimit (custom store injection)', () => {
  it('uses injected store and passes correct arguments', async () => {
    const calls: Array<{ key: string; limit: number; windowSeconds: number }> = [];
    const mockStore: RateLimitStore = {
      async check(key, limit, windowSeconds) {
        calls.push({ key, limit, windowSeconds });
        return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
      },
    };
    await checkRateLimit('injected-test', { limit: 10, windowSeconds: 60, store: mockStore });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual({ key: 'injected-test', limit: 10, windowSeconds: 60 });
  });

  it('exposes the RateLimitStore interface for Redis adapters', () => {
    // Compile-time contract check — if this compiles, the interface is correct
    const adapter: RateLimitStore = {
      async check(_key, limit, _windowSeconds) {
        return { allowed: true, remaining: limit, retryAfterSeconds: 0 };
      },
    };
    expect(adapter).toBeDefined();
  });
});

describe('getClientIp', () => {
  function req(headers: Record<string, string>): Request {
    return new Request('https://example.com', { headers });
  }

  it('prefers cf-connecting-ip (Cloudflare)', () => {
    expect(getClientIp(req({ 'cf-connecting-ip': '1.2.3.4', 'x-real-ip': '9.9.9.9' }))).toBe('1.2.3.4');
  });

  it('falls back to x-real-ip', () => {
    expect(getClientIp(req({ 'x-real-ip': '5.6.7.8' }))).toBe('5.6.7.8');
  });

  it('takes leftmost entry from x-forwarded-for', () => {
    expect(getClientIp(req({ 'x-forwarded-for': '10.0.0.1, 10.0.0.2, 10.0.0.3' }))).toBe('10.0.0.1');
  });

  it('returns unknown when no IP headers present', () => {
    expect(getClientIp(req({}))).toBe('unknown');
  });

  it('trims whitespace', () => {
    expect(getClientIp(req({ 'cf-connecting-ip': '  1.2.3.4  ' }))).toBe('1.2.3.4');
  });
});
