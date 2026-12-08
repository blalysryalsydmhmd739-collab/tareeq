import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ placeKey: string }> }
) {
  const { placeKey } = await context.params;
  const decodedKey = decodeURIComponent(placeKey);

  const supabase = getSupabaseServerClient();
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(decodedKey);

  const query = supabase
    .from('places')
    .select('id, last_verified_at, last_synced_at, has_sign_language_or_written_support, has_visual_signage');

  const { data: placeRow } = isUuid
    ? await query.eq('id', decodedKey).maybeSingle()
    : await query
        .or(`external_osm_id.eq.${decodedKey},google_place_id.eq.${decodedKey}`)
        .maybeSingle();

  const resolvedId = (placeRow as { id?: string } | null)?.id;
  let photos: Array<{ id: string; photo_url: string; created_at: string; reported_tier: string }> = [];

  if (resolvedId) {
    const { data: reportRows } = await supabase
      .from('accessibility_reports')
      .select('id, photo_url, created_at, reported_tier')
      .eq('place_id', resolvedId)
      .eq('moderation_status', 'approved')
      .not('photo_url', 'is', null)
      .order('created_at', { ascending: false })
      .limit(6);

    photos = ((reportRows ?? []) as Array<{
      id: string;
      photo_url: string | null;
      created_at: string;
      reported_tier: string;
    }>).filter((r): r is { id: string; photo_url: string; created_at: string; reported_tier: string } =>
      Boolean(r.photo_url)
    );
  }

  const typedPlace = placeRow as {
    last_verified_at?: string | null;
    last_synced_at?: string | null;
    has_sign_language_or_written_support?: boolean;
    has_visual_signage?: boolean;
  } | null;

  return NextResponse.json({
    last_verified_at: typedPlace?.last_verified_at ?? typedPlace?.last_synced_at ?? null,
    has_sign_language_or_written_support: Boolean(
      typedPlace?.has_sign_language_or_written_support
    ),
    has_visual_signage: Boolean(typedPlace?.has_visual_signage),
    photos,
  });
}
