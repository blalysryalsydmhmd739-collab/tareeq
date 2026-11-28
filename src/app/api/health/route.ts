import { NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase';

type ServiceStatus = 'connected' | 'unconfigured' | 'error';

export async function GET() {
  let supabaseStatus: ServiceStatus = 'unconfigured';

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    try {
      const supabase = getSupabaseServerClient();
      const { error } = await supabase.from('places').select('id').limit(1);
      supabaseStatus = error ? 'error' : 'connected';
    } catch {
      supabaseStatus = 'error';
    }
  }

  return NextResponse.json({
    status: 'ok',
    services: {
      supabase: supabaseStatus,
    },
  });
}
