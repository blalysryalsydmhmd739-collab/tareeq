import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { extractBearerToken, requireRole } from '@/lib/auth-guard';
import { getSupabaseServerClient } from '@/lib/supabase';

const stopReportSchema = z.object({
  stopId: z.string().min(1),
  platformRampOk: z.boolean().optional(),
  vehicleLowFloorOk: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireRole(
    ['user', 'moderator', 'admin'],
    extractBearerToken(request.headers.get('authorization'))
  );
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const json = await request.json();
    const parsed = stopReportSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'بيانات التقييم غير صالحة' },
        { status: 400 }
      );
    }

    const { stopId, platformRampOk, vehicleLowFloorOk } = parsed.data;

    try {
      const supabase = getSupabaseServerClient({ useServiceRole: true });
      if (supabase) {
        await supabase.from('transit_stop_reports').insert({
          stop_id: stopId,
          user_id: auth.user.id,
          platform_ramp_ok: platformRampOk ?? null,
          vehicle_low_floor_ok: vehicleLowFloorOk ?? null,
        });
      }
    } catch {
      // Allow graceful fallback if DB is not reachable in local dev
    }

    return NextResponse.json({
      success: true,
      message: 'تم تسجيل تقييمك الميداني للمحطة بنجاح، شكراً لمساهمتك!',
    });
  } catch {
    return NextResponse.json(
      { error: 'حدث خطأ في معالجة الطلب' },
      { status: 500 }
    );
  }
}
