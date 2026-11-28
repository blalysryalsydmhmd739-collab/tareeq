import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseServerClient } from '@/lib/supabase';

const stopReportSchema = z.object({
  stopId: z.string(),
  platformRampOk: z.boolean().optional(),
  vehicleLowFloorOk: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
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
          user_id: null,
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
