import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, requireRole } from '@/lib/auth-guard';
import { getSupabaseServerClient } from '@/lib/supabase';
import { createReportBodySchema } from '@/lib/validators';

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'صيغة الطلب غير صالحة (JSON مطلوب)' },
      { status: 400 }
    );
  }

  const parsed = createReportBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'بيانات التقرير غير صالحة',
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const {
    place_id,
    reported_tier,
    ramp_slope_ok,
    door_width_ok,
    has_restroom,
    kids_friendly,
    notes,
    photo_url,
    alt_text,
    metadata,
  } = parsed.data;

  let supabaseReportId: string | null = null;
  let userId: string | null = null;

  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    const auth = await requireRole(
      ['user', 'moderator', 'admin'],
      extractBearerToken(request.headers.get('authorization'))
    );
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    try {
      userId = auth.user.id;
      const supabaseWrite = getSupabaseServerClient({
        useServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
      });

      const { data: insertedReport, error: insertError } = await supabaseWrite
        .from('accessibility_reports')
        .insert({
          place_id,
          user_id: userId,
          reported_tier,
          ramp_slope_ok: ramp_slope_ok ?? null,
          door_width_ok: door_width_ok ?? null,
          notes: notes ?? null,
          photo_url: photo_url ?? null,
        })
        .select('id')
        .single();

      if (insertError) {
        console.error('[POST /api/v1/reports] Supabase insert error:', insertError.message);
        return NextResponse.json(
          { error: 'تعذر حفظ التقرير في قاعدة البيانات' },
          { status: 500 }
        );
      }

      supabaseReportId = insertedReport?.id ?? null;

      await supabaseWrite
        .from('places')
        .update({
          accessibility_tier: reported_tier,
          last_synced_at: new Date().toISOString(),
        })
        .eq('id', place_id);
    } catch (error) {
      console.error('[POST /api/v1/reports] Supabase error:', error);
      return NextResponse.json(
        { error: 'حدث خطأ أثناء الاتصال بقاعدة البيانات' },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    {
      message: 'تم استلام تقرير إمكانية الوصول بنجاح',
      report_id: supabaseReportId,
    },
    { status: 201 }
  );
}
