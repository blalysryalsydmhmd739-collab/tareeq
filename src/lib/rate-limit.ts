import { NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase';

interface MemoryBucket {
  count: number;
  resetAt: number;
}

const memoryBurstFallback = new Map<string, MemoryBucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Checks an atomic Supabase Postgres rate-limit window, with an in-memory
 * burst fallback if the database is unreachable.
 */
export async function checkRateLimit(
  key: string,
  limit = 20,
  windowSeconds = 60
): Promise<RateLimitResult> {
  try {
    const supabase = getSupabaseServerClient({ useServiceRole: true });
    if (supabase) {
      const rpc = supabase.rpc as unknown as (
        fn: string,
        args: Record<string, unknown>
      ) => Promise<{ data: unknown; error: unknown }>;
      const { data, error } = await rpc('check_rate_limit', {
        p_key: key,
        p_limit: limit,
        p_window_seconds: windowSeconds,
      });

      if (!error && Array.isArray(data) && data.length > 0) {
        const row = data[0] as unknown as {
          allowed: boolean;
          remaining: number;
          retry_after_seconds: number;
        };
        return {
          allowed: Boolean(row.allowed),
          remaining: Number(row.remaining ?? 0),
          retryAfterSeconds: Number(row.retry_after_seconds ?? 0),
        };
      }
    }
  } catch {
    // Fall through to in-memory burst fallback
  }

  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const existing = memoryBurstFallback.get(key);

  if (!existing || existing.resetAt <= now) {
    memoryBurstFallback.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: Math.max(0, limit - 1), retryAfterSeconds: 0 };
  }

  existing.count += 1;
  if (existing.count <= limit) {
    return {
      allowed: true,
      remaining: Math.max(0, limit - existing.count),
      retryAfterSeconds: 0,
    };
  }

  return {
    allowed: false,
    remaining: 0,
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

export function rateLimitExceededResponse(retryAfterSeconds: number) {
  return NextResponse.json(
    {
      error: 'تم تجاوز الحد المسموح من الطلبات مؤقتاً. يرجى المحاولة بعد قليل.',
      retryAfterSeconds,
    },
    {
      status: 429,
      headers: {
        'Retry-After': String(Math.max(1, retryAfterSeconds)),
      },
    }
  );
}
