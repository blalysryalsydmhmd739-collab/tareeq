import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { extractBearerToken, requireRole } from '@/lib/auth-guard';
import { getSupabaseServerClient } from '@/lib/supabase';

const favoriteBodySchema = z.object({
  place_key: z.string().trim().min(1).max(160),
  place_name_ar: z.string().trim().min(1).max(200),
  accessibility_tier: z.string().trim().max(40).optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireRole(
    ['user', 'moderator', 'admin'],
    extractBearerToken(request.headers.get('authorization'))
  );
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const supabase = getSupabaseServerClient({
    useServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });

  const { data, error } = await supabase
    .from('user_favorites' as never)
    .select('place_key, place_name_ar, accessibility_tier, created_at')
    .eq('user_id', auth.user.id)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ favorites: [] });
  }

  return NextResponse.json({ favorites: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireRole(
    ['user', 'moderator', 'admin'],
    extractBearerToken(request.headers.get('authorization'))
  );
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'صيغة الطلب غير صالحة' }, { status: 400 });
  }

  const parsed = favoriteBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: 'بيانات المفضلة غير صالحة' }, { status: 400 });
  }

  const supabase = getSupabaseServerClient({
    useServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });

  const { error } = await supabase.from('user_favorites' as never).upsert(
    {
      user_id: auth.user.id,
      place_key: parsed.data.place_key,
      place_name_ar: parsed.data.place_name_ar,
      accessibility_tier: parsed.data.accessibility_tier ?? null,
    } as never,
    { onConflict: 'user_id,place_key' }
  );

  if (error) {
    return NextResponse.json({ error: 'تعذر حفظ المفضلة' }, { status: 500 });
  }

  return NextResponse.json({ saved: true }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireRole(
    ['user', 'moderator', 'admin'],
    extractBearerToken(request.headers.get('authorization'))
  );
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const placeKey = new URL(request.url).searchParams.get('place_key')?.trim();
  if (!placeKey) {
    return NextResponse.json({ error: 'place_key مطلوب' }, { status: 400 });
  }

  const supabase = getSupabaseServerClient({
    useServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });

  await supabase
    .from('user_favorites' as never)
    .delete()
    .eq('user_id', auth.user.id)
    .eq('place_key', placeKey);

  return NextResponse.json({ deleted: true });
}
