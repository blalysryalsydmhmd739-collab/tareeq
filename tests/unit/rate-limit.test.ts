import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/supabase', () => ({
  getSupabaseServerClient: () => ({
    rpc: async () => ({ data: null, error: { message: 'mocked db offline' } }),
  }),
}));

import { checkRateLimit, rateLimitExceededResponse } from '@/lib/rate-limit';

describe('rate-limit', () => {
  it('allows requests within the limit using memory fallback when DB is unavailable', async () => {
    const key = `test-key-${Date.now()}`;
    const first = await checkRateLimit(key, 2, 60);
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(1);

    const second = await checkRateLimit(key, 2, 60);
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(0);

    const third = await checkRateLimit(key, 2, 60);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('returns 429 with Retry-After header and Arabic message', async () => {
    const res = rateLimitExceededResponse(42);
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('42');
    const body = (await res.json()) as { error: string; retryAfterSeconds: number };
    expect(body.retryAfterSeconds).toBe(42);
    expect(body.error).toContain('تم تجاوز الحد المسموح');
  });
});
