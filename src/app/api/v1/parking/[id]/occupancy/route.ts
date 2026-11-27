import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, requireRole } from '@/lib/auth-guard';
import { getMongoDb } from '@/lib/mongodb';
import { getSupabaseServerClient } from '@/lib/supabase';
import {
  clampParkingSpots,
  parkingOccupancyBodySchema,
} from '@/lib/validators';

const SEVEN_DAYS_SECONDS = 7 * 24 * 60 * 60;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const token = extractBearerToken(request.headers.get('authorization'));
  const guard = await requireRole(['user', 'moderator', 'admin'], token);
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const { id } = await context.params;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'صيغة الطلب غير صالحة' }, { status: 400 });
  }

  const parsed = parkingOccupancyBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'بيانات الإشغال غير صالحة' },
      { status: 400 }
    );
  }

  const supabase = getSupabaseServerClient({
    useServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });

  const { data: lot, error: fetchError } = await supabase
    .from('parking_lots')
    .select('id, total_accessible_spots')
    .eq('id', id)
    .single();

  if (fetchError || !lot) {
    return NextResponse.json({ error: 'الموقف غير موجود' }, { status: 404 });
  }

  const total = lot.total_accessible_spots;
  let requestedSpots = parsed.data.available_spots_est;

  if (requestedSpots === undefined && parsed.data.status) {
    if (parsed.data.status === 'available') {
      requestedSpots = Math.max(1, Math.ceil(total * 0.6));
    } else if (parsed.data.status === 'busy') {
      requestedSpots = Math.max(1, Math.floor(total * 0.2));
    } else {
      requestedSpots = 0;
    }
  }

  const clampedSpots = clampParkingSpots(requestedSpots ?? 0, total);
  const nowIso = new Date().toISOString();

  const { error: updateError } = await supabase
    .from('parking_lots')
    .update({
      available_spots_est: clampedSpots,
      updated_at: nowIso,
    })
    .eq('id', id);

  if (updateError) {
    return NextResponse.json(
      { error: 'تعذر تحديث حالة إشغال الموقف' },
      { status: 500 }
    );
  }

  if (process.env.MONGODB_URI) {
    try {
      const db = await getMongoDb();
      const logs = db.collection('parking_occupancy_logs');
      await logs.createIndex(
        { createdAt: 1 },
        { name: 'parking_logs_ttl', expireAfterSeconds: SEVEN_DAYS_SECONDS }
      );
      await logs.insertOne({
        parking_lot_id: id,
        user_id: guard.user.id,
        available_spots_est: clampedSpots,
        total_accessible_spots: total,
        status: parsed.data.status ?? null,
        createdAt: new Date(),
      });
    } catch {
      // Non-fatal if MongoDB is unreachable in local dev
    }
  }

  return NextResponse.json({
    message: 'تم تحديث حالة الموقف بنجاح',
    available_spots_est: clampedSpots,
    last_occupancy_update: nowIso,
  });
}
