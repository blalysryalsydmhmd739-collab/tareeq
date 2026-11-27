import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { profileUpdateSchema } from '@/lib/validators';

describe('RBAC requireRole() & Profile Update Validation', () => {
  beforeEach(() => {
    vi.resetModules();
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns 401 Unauthorized when no bearer token is provided', async () => {
    const { requireRole } = await import('@/lib/auth-guard');
    const result = await requireRole(['user', 'moderator', 'admin'], null);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(401);
    }
  });

  it('returns 403 Forbidden when a regular user tries to access moderator/admin route', async () => {
    vi.doMock('@/lib/supabase', () => ({
      getSupabaseServerClient: () => ({
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: 'u1', email: 'user@tareeq.app' } },
            error: null,
          }),
        },
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'u1', email: 'user@tareeq.app', role: 'user' },
              }),
            }),
          }),
        }),
      }),
    }));

    const { requireRole } = await import('@/lib/auth-guard');
    const result = await requireRole(['moderator', 'admin'], 'valid-token');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(403);
    }
  });

  it('returns ok: true when role is in allowedRoles (moderator/admin)', async () => {
    vi.doMock('@/lib/supabase', () => ({
      getSupabaseServerClient: () => ({
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: 'm1', email: 'mod@tareeq.app' } },
            error: null,
          }),
        },
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'm1', email: 'mod@tareeq.app', role: 'moderator' },
              }),
            }),
          }),
        }),
      }),
    }));

    const { requireRole } = await import('@/lib/auth-guard');
    const result = await requireRole(['moderator', 'admin'], 'valid-token');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.user.role).toBe('moderator');
    }
  });

  it('validates profileUpdateSchema', () => {
    const valid = profileUpdateSchema.safeParse({
      age: 28,
      gender: 'female',
      city: 'القاهرة',
      preferred_mode: 'high_contrast',
      reduced_motion_pref: true,
    });
    expect(valid.success).toBe(true);

    const invalid = profileUpdateSchema.safeParse({
      age: 200,
    });
    expect(invalid.success).toBe(false);
  });
});
