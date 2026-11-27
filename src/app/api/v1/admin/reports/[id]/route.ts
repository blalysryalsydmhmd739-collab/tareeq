import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { extractBearerToken, requireRole } from '@/lib/auth-guard';
import { getSupabaseServerClient } from '@/lib/supabase';

const moderateReportSchema = z.object({
  moderation_status: z.enum(['approved', 'rejected']),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const token = extractBearerToken(request.headers.get('authorization'));
  const guard = await requireRole(['moderator', 'admin'], token);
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

  const parsed = moderateReportSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'حالة المراجعة غير صالحة' },
      { status: 400 }
    );
  }

  const supabase = getSupabaseServerClient({
    useServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });

  const { data: report, error: reportError } = await supabase
    .from('accessibility_reports')
    .update({
      moderation_status: parsed.data.moderation_status,
      reviewed_by: guard.user.id,
    })
    .eq('id', id)
    .select('id, place_id, reported_tier')
    .single();

  if (reportError || !report) {
    return NextResponse.json(
      { error: 'تعذر تحديث حالة التقرير' },
      { status: 500 }
    );
  }

  if (parsed.data.moderation_status === 'approved') {
    await supabase
      .from('places')
      .update({
        accessibility_tier: report.reported_tier,
        last_synced_at: new Date().toISOString(),
      })
      .eq('id', report.place_id);
  }

  return NextResponse.json({
    message: 'تم تحديث حالة التقرير بنجاح',
    report,
  });
}
