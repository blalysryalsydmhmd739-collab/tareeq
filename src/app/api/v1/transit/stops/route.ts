import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { extractBearerToken, getCurrentUserWithRole } from '@/lib/auth-guard';
import { isValidEgyptianInlandCoord } from '@/lib/geo-bounds';
import { getSupabaseServerClient } from '@/lib/supabase';

const submitStopSchema = z.object({
  name_ar: z.string().trim().min(2, 'اسم الموقف أو المحطة مطلوب').max(120),
  stop_type: z.enum(['bus', 'tram', 'metro', 'train', 'microbus', 'minibus']),
  line_name_ar: z.string().trim().min(2, 'اسم الخط مطلوب').max(120),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  estimated_fare_egp: z.coerce.number().min(0).max(500).optional(),
  is_wheelchair_accessible: z.boolean().optional().default(false),
  has_visual_displays: z.boolean().optional().default(false),
  has_audio_announcements: z.boolean().optional().default(false),
  is_quiet_friendly: z.boolean().optional().default(false),
});

export async function POST(request: NextRequest) {
  const token = extractBearerToken(request.headers.get('authorization'));
  const user = await getCurrentUserWithRole(token);

  if (!user) {
    return NextResponse.json(
      { error: 'يرجى تسجيل الدخول لإضافة موقف أو محطة جديدة.' },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'تنسيق JSON غير صالح.' }, { status: 400 });
  }

  const parsed = submitStopSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'بيانات الموقف غير صالحة.',
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  if (!isValidEgyptianInlandCoord(data.lat, data.lng)) {
    return NextResponse.json(
      { error: 'الإحداثيات خارج النطاق البري المعتمد في مصر.' },
      { status: 400 }
    );
  }

  try {
    const supabase = getSupabaseServerClient({ useServiceRole: true });
    if (supabase) {
      const { error } = await supabase.from('transit_stops').insert({
        name_ar: data.name_ar,
        stop_type: data.stop_type,
        line_name_ar: data.line_name_ar,
        location: `SRID=4326;POINT(${data.lng} ${data.lat})`,
        is_wheelchair_accessible: data.is_wheelchair_accessible,
        has_visual_displays: data.has_visual_displays,
        has_audio_announcements: data.has_audio_announcements,
        is_quiet_friendly: data.is_quiet_friendly,
        estimated_fare_egp: data.estimated_fare_egp ?? null,
        is_approved: false,
        submitted_by: user.id,
      } as never);

      if (error) {
        return NextResponse.json(
          { error: 'تعذر حفظ الموقف الجديد، يرجى المحاولة لاحقاً.' },
          { status: 500 }
        );
      }
    }

    return NextResponse.json(
      {
        success: true,
        pendingApproval: true,
        message: 'تم إرسال الموقف للمراجعة وسيظهر على الخريطة بعد موافقة الإدارة.',
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: 'حدث خطأ غير متوقع أثناء إرسال الموقف.' },
      { status: 500 }
    );
  }
}
