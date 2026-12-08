import {
  createRemoteJWKSet,
  decodeProtectedHeader,
  errors as JoseErrors,
  jwtVerify,
  SignJWT,
  type JWTPayload,
} from 'jose';

if (typeof window !== 'undefined') {
  throw new Error('jwt.ts must only be imported and executed on the server side.');
}

export interface SupabaseJwtClaims {
  sub: string;
  email: string;
  role: string;
}

export type VerifySupabaseJwtResult =
  | { ok: true; claims: SupabaseJwtClaims }
  | { ok: false; reason: 'expired' | 'invalid' | 'unconfigured'; shouldFallback: boolean };

export type VerifyScopedJwtResult<T> =
  | { ok: true; payload: T & JWTPayload }
  | { ok: false; reason: 'expired' | 'invalid' | 'unconfigured' };

declare global {
  var _tareeqSupabaseJwks: ReturnType<typeof createRemoteJWKSet> | undefined;
  var _tareeqSupabaseJwksUrl: string | undefined;
}

function getSupabaseIssuer(): string | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!url) return null;
  return `${url.replace(/\/$/, '')}/auth/v1`;
}

function getCachedJwks(issuer: string) {
  const jwksUrl = `${issuer}/.well-known/jwks.json`;
  if (!globalThis._tareeqSupabaseJwks || globalThis._tareeqSupabaseJwksUrl !== jwksUrl) {
    globalThis._tareeqSupabaseJwks = createRemoteJWKSet(new URL(jwksUrl));
    globalThis._tareeqSupabaseJwksUrl = jwksUrl;
  }
  return globalThis._tareeqSupabaseJwks;
}

function getTareeqJwtKey(): Uint8Array | null {
  const secret = process.env.TAREEQ_JWT_SECRET?.trim();
  if (!secret || secret.length < 16) return null;
  return new TextEncoder().encode(secret);
}

/**
 * Verifies a Supabase Bearer JWT locally using `jose` (HS256 secret or cached JWKS),
 * checking `exp` and `iss` and extracting `sub`, `email`, and `role`.
 */
export async function verifySupabaseJwt(token: string): Promise<VerifySupabaseJwtResult> {
  if (!token) {
    return { ok: false, reason: 'invalid', shouldFallback: false };
  }
  if (token.split('.').length !== 3) {
    return { ok: false, reason: 'invalid', shouldFallback: true };
  }

  const issuer = getSupabaseIssuer();
  if (!issuer) {
    return { ok: false, reason: 'unconfigured', shouldFallback: true };
  }

  const jwtSecret = process.env.SUPABASE_JWT_SECRET?.trim();

  try {
    const header = decodeProtectedHeader(token);
    const keyOrJwks =
      header.alg === 'HS256' && jwtSecret
        ? new TextEncoder().encode(jwtSecret)
        : getCachedJwks(issuer);

    const { payload } = await jwtVerify(token, keyOrJwks, {
      issuer,
    });

    if (!payload.sub) {
      return { ok: false, reason: 'invalid', shouldFallback: false };
    }

    return {
      ok: true,
      claims: {
        sub: payload.sub,
        email: typeof payload.email === 'string' ? payload.email : '',
        role: typeof payload.role === 'string' ? payload.role : 'authenticated',
      },
    };
  } catch (err) {
    if (err instanceof JoseErrors.JWTExpired) {
      return { ok: false, reason: 'expired', shouldFallback: false };
    }
    if (
      err instanceof JoseErrors.JWSSignatureVerificationFailed ||
      err instanceof JoseErrors.JWTClaimValidationFailed ||
      err instanceof JoseErrors.JWSInvalid ||
      err instanceof JoseErrors.JWTInvalid
    ) {
      return { ok: false, reason: 'invalid', shouldFallback: false };
    }
    return { ok: false, reason: 'unconfigured', shouldFallback: true };
  }
}

/**
 * Signs a short-lived, tamper-proof HS256 JWT for scoped Tareeq actions
 * (e.g., family-qr pairing, companion trip-share links).
 */
export async function signScopedJwt(
  payload: Record<string, unknown>,
  audience: string,
  expiresIn = '15m'
): Promise<string> {
  const key = getTareeqJwtKey();
  if (!key) {
    throw new Error('TAREEQ_JWT_SECRET is not configured');
  }

  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer('tareeq')
    .setAudience(audience)
    .setJti(crypto.randomUUID())
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(key);
}

/**
 * Verifies a scoped Tareeq HS256 JWT against its expected `iss` and `aud`.
 */
export async function verifyScopedJwt<T extends Record<string, unknown>>(
  token: string,
  audience: string
): Promise<VerifyScopedJwtResult<T>> {
  const key = getTareeqJwtKey();
  if (!key) {
    return { ok: false, reason: 'unconfigured' };
  }

  try {
    const { payload } = await jwtVerify(token, key, {
      issuer: 'tareeq',
      audience,
    });
    return { ok: true, payload: payload as T & JWTPayload };
  } catch (err) {
    if (err instanceof JoseErrors.JWTExpired) {
      return { ok: false, reason: 'expired' };
    }
    return { ok: false, reason: 'invalid' };
  }
}
