import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  generateNumericOtp,
  hashOtp,
  normalizeOtpDigits,
} from '@/lib/family-otp';

const mockRequireRole = vi.fn();
const mockCheckRateLimit = vi.fn();
const mockGetSupabaseServerClient = vi.fn();

vi.mock('@/lib/auth-guard', () => ({
  extractBearerToken: (h?: string | null) => (h?.startsWith('Bearer ') ? h.slice(7) : null),
  requireRole: (...args: unknown[]) => mockRequireRole(...args),
}));

vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: (...args: unknown[]) => mockCheckRateLimit(...args),
}));

vi.mock('@/lib/supabase', () => ({
  getSupabaseServerClient: (...args: unknown[]) => mockGetSupabaseServerClient(...args),
}));

describe('Family OTP helpers & verification', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireRole.mockResolvedValue({
      ok: true,
      user: { id: 'parent-1', email: 'p@test.com', role: 'user', profile: null },
    });
    mockCheckRateLimit.mockResolvedValue({ allowed: true, remaining: 9, retryAfterSeconds: 0 });
  });

  it('generates 6-digit numeric OTP and hashes deterministically', () => {
    const otp = generateNumericOtp();
    expect(otp).toMatch(/^\d{6}$/);
    expect(hashOtp(otp, 'salt')).toBe(hashOtp(otp, 'salt'));
    expect(hashOtp(otp, 'salt')).not.toBe(otp);
  });

  it('normalizes Arabic-Indic digits ٤٨٢٩١٥ to 482915', () => {
    expect(normalizeOtpDigits('٤٨٢٩١٥')).toBe('482915');
    expect(normalizeOtpDigits('٤٨٢-٩١٥')).toBe('482915');
  });

  it('rejects expired OTP with 410 Gone', async () => {
    const { POST } = await import('@/app/api/v1/family/otp/verify/route');
    mockGetSupabaseServerClient.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            is: () => ({
              order: () => ({
                limit: async () => ({
                  data: [
                    {
                      id: 'otp-1',
                      child_user_id: 'child-1',
                      otp_hash: hashOtp('482915'),
                      expires_at: new Date(Date.now() - 60_000).toISOString(),
                      attempts: 0,
                      max_attempts: 5,
                      used_at: null,
                    },
                  ],
                }),
              }),
            }),
          }),
        }),
      }),
    });

    const req = new NextRequest('http://localhost/api/v1/family/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ otp: '٤٨٢٩١٥' }),
      headers: { Authorization: 'Bearer tok' },
    });
    const res = await POST(req);
    expect(res.status).toBe(410);
  });

  it('rejects self-linking with 400', async () => {
    const { POST } = await import('@/app/api/v1/family/otp/verify/route');
    mockGetSupabaseServerClient.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            is: () => ({
              order: () => ({
                limit: async () => ({
                  data: [
                    {
                      id: 'otp-2',
                      child_user_id: 'parent-1',
                      otp_hash: hashOtp('482915'),
                      expires_at: new Date(Date.now() + 60_000).toISOString(),
                      attempts: 0,
                      max_attempts: 5,
                      used_at: null,
                    },
                  ],
                }),
              }),
            }),
          }),
        }),
      }),
    });

    const req = new NextRequest('http://localhost/api/v1/family/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ otp: '482915' }),
      headers: { Authorization: 'Bearer tok' },
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('locks after 5 failed attempts with 429', async () => {
    const { POST } = await import('@/app/api/v1/family/otp/verify/route');
    mockGetSupabaseServerClient.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            is: () => ({
              order: () => ({
                limit: async () => ({
                  data: [
                    {
                      id: 'otp-3',
                      child_user_id: 'child-1',
                      otp_hash: hashOtp('482915'),
                      expires_at: new Date(Date.now() + 60_000).toISOString(),
                      attempts: 5,
                      max_attempts: 5,
                      used_at: null,
                    },
                  ],
                }),
              }),
            }),
          }),
        }),
      }),
    });

    const req = new NextRequest('http://localhost/api/v1/family/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ otp: '482915' }),
      headers: { Authorization: 'Bearer tok' },
    });
    const res = await POST(req);
    expect(res.status).toBe(429);
  });

  it('rejects already-used or invalid OTP with 400', async () => {
    const { POST } = await import('@/app/api/v1/family/otp/verify/route');
    mockGetSupabaseServerClient.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            is: () => ({
              order: () => ({
                limit: async () => ({ data: [] }),
              }),
            }),
          }),
        }),
      }),
    });

    const req = new NextRequest('http://localhost/api/v1/family/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ otp: '482915' }),
      headers: { Authorization: 'Bearer tok' },
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});
