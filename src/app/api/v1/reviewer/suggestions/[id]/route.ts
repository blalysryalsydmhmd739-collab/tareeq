import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { extractBearerToken, requireRole } from '@/lib/auth-guard';
import { getSupabaseServerClient } from '@/lib/supabase';

const moderateSuggestionSchema = z.object({
  status: z.enum(['approved', 'rejected']),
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

  const parsed = moderateSuggestionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'حالة المراجعة غير صالحة' },
      { status: 400 }
    );
  }

  const supabase = getSupabaseServerClient({
    useServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });

  // Fetch the suggestion first
  const { data: suggestion, error: fetchError } = await supabase
    .from('place_suggestions')
    .select('*')
    .eq('id', id)
    .single();

  if (fetchError || !suggestion) {
    return NextResponse.json(
      { error: 'تعذر العثور على الاقتراح' },
      { status: 404 }
    );
  }

  // Update the suggestion status
  const { error: updateError } = await supabase
    .from('place_suggestions')
    .update({
      status: parsed.data.status,
      reviewed_by: guard.user.id,
      reviewed_at: new Date().toISOString(),
      rejection_reason: parsed.data.rejection_reason ?? null,
    })
    .eq('id', id);

  if (updateError) {
    console.error('[PATCH /api/v1/reviewer/suggestions/[id]]', updateError);
    return NextResponse.json(
      { error: 'تعذر تحديث حالة الاقتراح' },
      { status: 500 }
    );
  }

  // If approved, insert the suggestion as a new place (if lat/lng provided)
  if (parsed.data.status === 'approved' && suggestion.lat && suggestion.lng) {
    const locationWKT = `POINT(${suggestion.lng} ${suggestion.lat})`;
    
    const { error: insertError } = await supabase
      .from('places')
      .insert({
        name_ar: suggestion.name_ar,
        google_place_id: `manual_${Date.now()}_${suggestion.id.slice(0, 8)}`,
        location: locationWKT,
        accessibility_tier: suggestion.accessibility_tier as 'accessible' | 'partial' | 'not_accessible',
        has_ramp: suggestion.has_ramp,
        has_restroom: suggestion.has_restroom,
        has_parking: suggestion.has_parking,
        kids_friendly: false,
        last_verified_at: new Date().toISOString(),
        formatted_address: suggestion.address_ar,
      });

    if (insertError) {
      console.error('[PATCH /api/v1/reviewer/suggestions/[id]] place insert', insertError);
    }
  }

  // Log the moderation action
  await supabase.rpc('log_moderation_action', {
    p_moderator_id: guard.user.id,
    p_action: parsed.data.status === 'approved' ? 'approve_suggestion' : 'reject_suggestion',
    p_target_type: 'place_suggestion',
    p_target_id: id,
    p_reason: parsed.data.rejection_reason ?? null,
    p_metadata: {
      name_ar: suggestion.name_ar,
      accessibility_tier: suggestion.accessibility_tier,
    },
  });

  return NextResponse.json({
    message: 'تم تحديث حالة الاقتراح بنجاح',
    suggestion: { id, status: parsed.data.status },
  });
}
