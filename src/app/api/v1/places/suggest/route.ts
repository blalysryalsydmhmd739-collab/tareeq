import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { extractBearerToken, requireRole } from '@/lib/auth-guard';
import { getSupabaseServerClient } from '@/lib/supabase';

const suggestPlaceSchema = z.object({
  name_ar: z.string().trim().min(2, 'اسم المكان مطلوب').max(180),
  address_ar: z.string().trim().min(2, 'العنوان مطلوب').max(300),
  category: z.string().trim().max(40).optional().default('general'),
  district: z.string().trim().max(120).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  accessibility_tier: z.enum(['accessible', 'partial', 'not_accessible']).default('partial'),
  has_ramp: z.boolean().optional().default(false),
  has_restroom: z.boolean().optional().default(false),
  has_parking: z.boolean().optional().default(false),
  notes: z.string().trim().max(1000).optional(),
  photo_url: z.string().url().optional().nullable(),
});

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'صيغة الطلب غير صالحة' }, { status: 400 });
  }

  const parsed = suggestPlaceSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'بيانات الاقتراح غير صالحة', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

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
    .from('place_suggestions' as never)
    .insert({
      user_id: auth.user.id,
      name_ar: parsed.data.name_ar,
      address_ar: parsed.data.address_ar,
      category: parsed.data.category,
      district: parsed.data.district ?? null,
      lat: parsed.data.lat ?? null,
      lng: parsed.data.lng ?? null,
      accessibility_tier: parsed.data.accessibility_tier,
      has_ramp: parsed.data.has_ramp,
      has_restroom: parsed.data.has_restroom,
      has_parking: parsed.data.has_parking,
      notes: parsed.data.notes ?? null,
      photo_url: parsed.data.photo_url ?? null,
      status: 'pending',
    } as never)
    .select('id')
    .single();

  if (error) {
    console.error('[POST /api/v1/places/suggest]', error.message);
    return NextResponse.json(
      { error: 'تعذر حفظ اقتراح المكان حالياً' },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      message: 'تم استلام اقتراح المكان بنجاح وسيتم مراجعته من فريق طريق',
      suggestion_id: (data as { id?: string } | null)?.id ?? null,
    },
    { status: 201 }
  );
}
