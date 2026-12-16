import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { extractBearerToken, requireRole } from '@/lib/auth-guard';
import { getSupabaseServerClient } from '@/lib/supabase';

const moderateReportSchema = z.object({
  moderation_status: z.enum(['approved', 'rejected']),
  rejection_reason: z.string().optional().nullable(),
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

  // Update the report with moderation status and reviewer info
  const { data: report, error: reportError } = await supabase
    .from('accessibility_reports')
    .update({
      moderation_status: parsed.data.moderation_status,
      reviewed_by: guard.user.id,
      reviewed_at: new Date().toISOString(),
      rejection_reason: parsed.data.rejection_reason ?? null,
    })
    .eq('id', id)
    .select('id, place_id, reported_tier, moderation_status')
    .single();

  if (reportError || !report) {
    console.error('[PATCH /api/v1/reviewer/reports/[id]]', reportError);
    return NextResponse.json(
      { error: 'تعذر تحديث حالة التقرير' },
      { status: 500 }
    );
  }

  // If approved, update the place's accessibility tier and last_synced_at
  if (parsed.data.moderation_status === 'approved') {
    const { error: placeError } = await supabase
      .from('places')
      .update({
        accessibility_tier: report.reported_tier,
        last_synced_at: new Date().toISOString(),
        last_verified_at: new Date().toISOString(),
      })
      .eq('id', report.place_id);

    if (placeError) {
      console.error('[PATCH /api/v1/reviewer/reports/[id]] place update', placeError);
    }
  }

  // Log the moderation action
  await supabase.rpc('log_moderation_action', {
    p_moderator_id: guard.user.id,
    p_action: parsed.data.moderation_status === 'approved' ? 'approve_report' : 'reject_report',
    p_target_type: 'accessibility_report',
    p_target_id: id,
    p_reason: parsed.data.rejection_reason ?? null,
    p_metadata: {
      reported_tier: report.reported_tier,
      place_id: report.place_id,
    },
  });

  return NextResponse.json({
    message: 'تم تحديث حالة التقرير بنجاح',
    report,
  });
}
