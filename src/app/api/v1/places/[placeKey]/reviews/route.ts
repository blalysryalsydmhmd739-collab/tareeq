import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { extractBearerToken, requireRole } from '@/lib/auth-guard';
import { getSupabaseServerClient } from '@/lib/supabase';

const createReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(2, 'التعليق قصير جداً').max(800),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ placeKey: string }> }
) {
  const { placeKey } = await context.params;
  const decodedKey = decodeURIComponent(placeKey);

  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from('place_reviews' as never)
    .select('id, author_name, rating, comment, created_at')
    .eq('place_key', decodedKey)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ reviews: [] });
  }

  return NextResponse.json({ reviews: data ?? [] });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ placeKey: string }> }
) {
  const { placeKey } = await context.params;
  const decodedKey = decodeURIComponent(placeKey);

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

  const parsed = createReviewSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'بيانات التقييم غير صالحة', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const supabase = getSupabaseServerClient({
    useServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });

  const { data: userRow } = await supabase
    .from('users')
    .select('full_name')
    .eq('id', auth.user.id)
    .maybeSingle();

  const authorName =
    (userRow as { full_name?: string } | null)?.full_name?.trim() || 'مستخدم طريق';

  const { data: inserted, error } = await supabase
    .from('place_reviews' as never)
    .insert({
      place_key: decodedKey,
      user_id: auth.user.id,
      author_name: authorName,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
    } as never)
    .select('id, author_name, rating, comment, created_at')
    .single();

  if (error) {
    return NextResponse.json({ error: 'تعذر حفظ التقييم' }, { status: 500 });
  }

  return NextResponse.json({ review: inserted }, { status: 201 });
}
