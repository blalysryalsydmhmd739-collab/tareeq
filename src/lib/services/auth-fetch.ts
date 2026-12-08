import { getSupabaseBrowserClient } from '@/lib/supabase';

const REFRESH_LEEWAY_SECONDS = 60;

async function resolveValidAccessToken(forceRefresh = false): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  try {
    const supabase = getSupabaseBrowserClient();
    if (forceRefresh) {
      const { data } = await supabase.auth.refreshSession();
      return data.session?.access_token ?? null;
    }

    const { data } = await supabase.auth.getSession();
    const session = data.session;
    if (!session) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (session.expires_at && session.expires_at - nowSec <= REFRESH_LEEWAY_SECONDS) {
      const { data: refreshed } = await supabase.auth.refreshSession();
      return refreshed.session?.access_token ?? session.access_token;
    }

    return session.access_token;
  } catch {
    return null;
  }
}

/**
 * Authenticated fetch wrapper that attaches the active Supabase JWT,
 * refreshes automatically if within 60s of expiry, and retries once on 401.
 */
export async function authFetch(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  const token = await resolveValidAccessToken(false);
  const headers = new Headers(init.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(input, { ...init, headers });
  if (response.status !== 401) {
    return response;
  }

  const refreshedToken = await resolveValidAccessToken(true);
  if (!refreshedToken || refreshedToken === token) {
    return response;
  }

  const retryHeaders = new Headers(init.headers);
  retryHeaders.set('Authorization', `Bearer ${refreshedToken}`);
  return fetch(input, { ...init, headers: retryHeaders });
}
