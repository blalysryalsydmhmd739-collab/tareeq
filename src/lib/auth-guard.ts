import 'server-only';

import { verifySupabaseJwt } from '@/lib/jwt';
import { getSupabaseServerClient } from '@/lib/supabase';
import type { UserRole, UserRow } from '@/types/database';
import { PRIMARY_ADMIN_EMAIL } from '@/lib/auth-constants';

// Re-export for backward compatibility
export { PRIMARY_ADMIN_EMAIL };

export interface AuthenticatedUserWithRole {
  id: string;
  email: string;
  role: UserRole;
  profile: UserRow | null;
}

export type RoleGuardResult =
  | { ok: true; user: AuthenticatedUserWithRole }
  | { ok: false; status: 401 | 403; error: string };

/**
 * Extracts a Bearer token from an Authorization header value.
 */
export function extractBearerToken(authHeader?: string | null): string | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : null;
}

/**
 * Verifies the Supabase session and fetches the authoritative `role`
 * from `public.users` on the server (never trusts client-sent role claims).
 */
export async function getCurrentUserWithRole(
  bearerToken?: string | null
): Promise<AuthenticatedUserWithRole | null> {
  if (
    !bearerToken ||
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return null;
  }

  try {
    let authUserId: string | null = null;
    let authEmail = '';

    const localVerify = await verifySupabaseJwt(bearerToken);
    if (localVerify.ok) {
      authUserId = localVerify.claims.sub;
      authEmail = localVerify.claims.email;
    } else if (localVerify.shouldFallback) {
      const supabaseAuth = getSupabaseServerClient();
      const { data: authData, error: authError } =
        await supabaseAuth.auth.getUser(bearerToken);
      if (authError || !authData.user) {
        return null;
      }
      authUserId = authData.user.id;
      authEmail = authData.user.email ?? '';
    } else {
      return null;
    }

    const supabaseDb = getSupabaseServerClient({
      useServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    });

    const { data: profile } = await supabaseDb
      .from('users')
      .select('*')
      .eq('id', authUserId)
      .maybeSingle();

    const email = authEmail.toLowerCase();
    const rawRole = profile?.role;
    const role: UserRole =
      email === PRIMARY_ADMIN_EMAIL
        ? 'admin'
        : rawRole === 'moderator'
          ? 'moderator'
          : 'user';

    return {
      id: authUserId,
      email: authEmail,
      role,
      profile: profile ?? null,
    };
  } catch {
    return null;
  }
}

/**
 * Enforces RBAC for Next.js API Route Handlers and Server Components.
 * Returns 401 if unauthenticated, 403 if role is not permitted, or 200-ready user.
 */
export async function requireRole(
  allowedRoles: UserRole[],
  bearerToken?: string | null
): Promise<RoleGuardResult> {
  const user = await getCurrentUserWithRole(bearerToken);

  if (!user) {
    return {
      ok: false,
      status: 401,
      error: 'يجب تسجيل الدخول للوصول إلى هذه الصفحة أو الخدمة',
    };
  }

  if (!allowedRoles.includes(user.role)) {
    return {
      ok: false,
      status: 403,
      error: 'ليس لديك صلاحية كافية لتنفيذ هذا الإجراء',
    };
  }

  return { ok: true, user };
}

export async function requireReviewerOrAdmin(
  bearerToken?: string | null
): Promise<RoleGuardResult> {
  return requireRole(['moderator', 'admin'], bearerToken);
}

export async function requireAdmin(
  bearerToken?: string | null
): Promise<RoleGuardResult> {
  return requireRole(['admin'], bearerToken);
}
