import { SignJWT } from 'jose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const TEST_SUPABASE_SECRET = 'test-supabase-jwt-secret-at-least-32-chars!!';
const TEST_TAREEQ_SECRET = 'test-tareeq-scoped-jwt-secret-64-chars-hex-0123456789abcdef';

vi.mock('@/lib/supabase', () => ({
  getSupabaseServerClient: () => ({
    auth: {
      getUser: vi.fn(async () => ({ data: { user: null }, error: new Error('Network fallback unused') })),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { id: 'user-123', email: 'ali@example.com', role: 'user', full_name: 'علي' },
            error: null,
          }),
        }),
      }),
    }),
  }),
}));

async function makeSupabaseToken(overrides: Record<string, unknown> = {}, exp = '1h') {
  const key = new TextEncoder().encode(TEST_SUPABASE_SECRET);
  return new SignJWT({
    email: 'ali@example.com',
    role: 'authenticated',
    ...overrides,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer('https://kmnbdcdkbxmtveugajbz.supabase.co/auth/v1')
    .setSubject('user-123')
    .setIssuedAt()
    .setExpirationTime(exp)
    .sign(key);
}

describe('JWT Authentication & Scoped Tokens (jose)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://kmnbdcdkbxmtveugajbz.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
    process.env.SUPABASE_JWT_SECRET = TEST_SUPABASE_SECRET;
    process.env.TAREEQ_JWT_SECRET = TEST_TAREEQ_SECRET;
  });

  it('verifies a valid Supabase JWT locally and extracts sub, email, and role', async () => {
    const { verifySupabaseJwt } = await import('@/lib/jwt');
    const token = await makeSupabaseToken();
    const res = await verifySupabaseJwt(token);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.claims.sub).toBe('user-123');
      expect(res.claims.email).toBe('ali@example.com');
      expect(res.claims.role).toBe('authenticated');
    }
  });

  it('rejects expired Supabase JWT with 401 in requireRole', async () => {
    const { verifySupabaseJwt } = await import('@/lib/jwt');
    const { requireRole } = await import('@/lib/auth-guard');

    const expiredToken = await makeSupabaseToken({}, '-10s');
    const verifyRes = await verifySupabaseJwt(expiredToken);
    expect(verifyRes.ok).toBe(false);

    const guardRes = await requireRole(['user'], expiredToken);
    expect(guardRes.ok).toBe(false);
    if (!guardRes.ok) {
      expect(guardRes.status).toBe(401);
    }
  });

  it('rejects tampered signature JWT with 401', async () => {
    const { verifySupabaseJwt } = await import('@/lib/jwt');
    const { requireRole } = await import('@/lib/auth-guard');

    const valid = await makeSupabaseToken();
    const parts = valid.split('.');
    const tampered = `${parts[0]}.${parts[1]}.tampered_signature_value`;

    const verifyRes = await verifySupabaseJwt(tampered);
    expect(verifyRes.ok).toBe(false);

    const guardRes = await requireRole(['user'], tampered);
    expect(guardRes.ok).toBe(false);
    if (!guardRes.ok) {
      expect(guardRes.status).toBe(401);
    }
  });

  it('signs and verifies scoped Tareeq JWTs and rejects audience mismatch', async () => {
    const { signScopedJwt, verifyScopedJwt } = await import('@/lib/jwt');

    const token = await signScopedJwt(
      { childId: 'child-99', code: 'ABC123' },
      'family-qr',
      '3d'
    );
    const ok = await verifyScopedJwt<{ childId: string; code: string }>(token, 'family-qr');
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.payload.childId).toBe('child-99');
      expect(ok.payload.code).toBe('ABC123');
      expect(ok.payload.iss).toBe('tareeq');
      expect(ok.payload.jti).toBeTruthy();
    }

    const wrongAud = await verifyScopedJwt(token, 'trip-share');
    expect(wrongAud.ok).toBe(false);
  });

  it('enforces RBAC 403 when authenticated user lacks required admin role', async () => {
    const { requireRole } = await import('@/lib/auth-guard');
    const token = await makeSupabaseToken();
    const res = await requireRole(['admin'], token);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(403);
    }
  });
});
