import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase';
import { availableParkingQuerySchema } from '@/lib/validators';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const parsed = availableParkingQuerySchema.safeParse({
    lat: searchParams.get('lat'),
    lng: searchParams.get('lng'),
    radius: searchParams.get('radius') ?? undefined,
    vehicleHeight: searchParams.get('vehicleHeight') ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'معايير البحث عن المواقف غير صالحة',
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.json({
      parking_lots: [],
      count: 0,
      note: 'إعدادات Supabase غير مكتملة في البيئة المحلية',
    });
  }

  const { lat, lng, radius, vehicleHeight } = parsed.data;

  try {
    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase.rpc('find_nearby_parking', {
      p_lat: lat,
      p_lng: lng,
      p_radius_m: radius,
      p_min_height_cm: vehicleHeight,
    });

    if (error) {
      console.error('[GET /api/v1/parking/available] RPC error:', error.message);
      return NextResponse.json(
        { error: 'تعذر جلب بيانات المواقف المخصصة' },
        { status: 500 }
      );
    }

    const parkingLots = (data ?? []).map((lot) => ({
      ...lot,
      distance_m: Math.round(lot.distance_m),
      coverage_label_ar: lot.is_covered ? 'موقف مغطى' : 'موقف مكشوف',
    }));

    return NextResponse.json({
      parking_lots: parkingLots,
      count: parkingLots.length,
    });
  } catch (error) {
    console.error('[GET /api/v1/parking/available] Unexpected error:', error);
    return NextResponse.json(
      { error: 'حدث خطأ غير متوقع أثناء البحث عن المواقف' },
      { status: 500 }
    );
  }
}
