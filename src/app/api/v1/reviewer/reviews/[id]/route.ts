import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { extractBearerToken, requireReviewerOrAdmin } from '@/lib/auth-guard';
import { getSupabaseServerClient } from '@/lib/supabase';

const moderateReviewSchema = z.object({
  is_hidden: z.boolean(),
  hidden_reason: z.string().trim().max(500).optional().nullable(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const token = extractBearerToken(request.headers.get('authorization'));
  const guard = await requireReviewerOrAdmin(token);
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

  const parsed = moderateReviewSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'بيانات مراجعة التعليق غير صالحة' },
      { status: 400 }
    );
  }

  const supabase = getSupabaseServerClient({
    useServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });

  const { data: updated, error } = await (supabase as unknown as {
    from: (table: string) => {
      update: (values: Record<string, unknown>) => {
        eq: (col: string, val: string) => {
          select: (cols: string) => {
            single: () => Promise<{ data: { id: string; place_id: string } | null; error: unknown }>;
          };
        };
      };
    };
  })
    .from('place_reviews')
    .update({
      is_hidden: parsed.data.is_hidden,
      hidden_by: parsed.data.is_hidden ? guard.user.id : null,
      hidden_at: parsed.data.is_hidden ? new Date().toISOString() : null,
      hidden_reason: parsed.data.is_hidden ? (parsed.data.hidden_reason ?? null) : null,
    })
    .eq('id', id)
    .select('id, place_id')
    .single();

  if (error || !updated) {
    console.error('[PATCH /api/v1/reviewer/reviews/[id]]', error);
    return NextResponse.json(
      { error: 'تعذر تحديث حالة التعليق' },
      { status: 500 }
    );
  }

  await supabase.rpc('log_moderation_action', {
    p_moderator_id: guard.user.id,
    p_action: 'hide_review',
    p_target_type: 'place_review',
    p_target_id: id,
    p_reason: parsed.data.hidden_reason ?? null,
    p_metadata: {
      is_hidden: parsed.data.is_hidden,
      place_id: updated.place_id,
    },
  });

  return NextResponse.json({
    message: parsed.data.is_hidden ? 'تم إخفاء التعليق بنجاح' : 'تمت استعادة التعليق بنجاح',
    review: { id, is_hidden: parsed.data.is_hidden },
  });
}
