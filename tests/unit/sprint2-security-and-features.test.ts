import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const placesUpdateSpy = vi.fn();
const reportsInsertSpy = vi.fn();
const suggestionsInsertSpy = vi.fn();

vi.mock('@/lib/auth-guard', () => ({
  extractBearerToken: (h: string | null) => h?.replace(/^Bearer\s+/i, '') ?? null,
  requireRole: vi.fn(async () => ({
    ok: true,
    user: { id: 'user-uuid-1234', role: 'user' },
  })),
}));

vi.mock('@/lib/supabase', () => ({
  getSupabaseServerClient: () => ({
    from: (table: string) => {
      if (table === 'places') {
        return {
          select: () => ({
            or: () => ({
              maybeSingle: async () => ({
                data: { id: '11111111-1111-4111-8111-111111111111' },
                error: null,
              }),
            }),
          }),
          update: (payload: unknown) => {
            placesUpdateSpy(payload);
            return { eq: async () => ({ error: null }) };
          },
        };
      }
      if (table === 'accessibility_reports') {
        return {
          insert: (payload: unknown) => {
            reportsInsertSpy(payload);
            return {
              select: () => ({
                single: async () => ({ data: { id: 'rep-uuid-1' }, error: null }),
              }),
            };
          },
        };
      }
      if (table === 'place_suggestions') {
        return {
          insert: (payload: unknown) => {
            suggestionsInsertSpy(payload);
            return {
              select: () => ({
                single: async () => ({ data: { id: 'sug-uuid-1' }, error: null }),
              }),
            };
          },
        };
      }
      return {};
    },
  }),
}));

describe('Sprint 2: Security, OSM Report Resolution, Suggestions & Accurate Specs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
  });

  it('resolves osm_* place_id to UUID and does NOT overwrite places.accessibility_tier before moderation', async () => {
    const { POST } = await import('@/app/api/v1/reports/route');
    const req = new NextRequest('http://localhost/api/v1/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok' },
      body: JSON.stringify({
        place_id: 'osm_293578673',
        reported_tier: 'accessible',
        ramp_slope_ok: true,
        door_width_ok: true,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
    expect(reportsInsertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        place_id: '11111111-1111-4111-8111-111111111111',
        moderation_status: 'pending',
      })
    );
    expect(placesUpdateSpy).not.toHaveBeenCalled();
  });

  it('validates and persists place suggestions via POST /api/v1/places/suggest', async () => {
    const { POST } = await import('@/app/api/v1/places/suggest/route');

    const badReq = new NextRequest('http://localhost/api/v1/places/suggest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok' },
      body: JSON.stringify({ name_ar: '', address_ar: 'سموحة' }),
    });
    const badRes = await POST(badReq);
    expect(badRes.status).toBe(400);

    const okReq = new NextRequest('http://localhost/api/v1/places/suggest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok' },
      body: JSON.stringify({
        name_ar: 'مركز الإسكندرية الثقافي',
        address_ar: 'سموحة، الإسكندرية',
        accessibility_tier: 'accessible',
        has_ramp: true,
      }),
    });
    const okRes = await POST(okReq);
    expect(okRes.status).toBe(201);
    expect(suggestionsInsertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        name_ar: 'مركز الإسكندرية الثقافي',
        status: 'pending',
      })
    );
  });

  it('PlaceAccessibilitySpecs reflects real has_sign_language_or_written_support instead of hardcoding true', async () => {
    const { getHearingSupportStatus, formatLastVerifiedAr } = await import(
      '@/lib/accessibility-specs'
    );

    const unconfirmed = getHearingSupportStatus({
      has_sign_language_or_written_support: false,
      has_visual_signage: false,
    });
    expect(unconfirmed.signLanguageConfirmed).toBe(false);
    expect(unconfirmed.signLanguageLabel).toContain('لا يتوفر تأكيد');

    const confirmed = getHearingSupportStatus({
      has_sign_language_or_written_support: true,
      has_visual_signage: true,
    });
    expect(confirmed.signLanguageConfirmed).toBe(true);
    expect(confirmed.signLanguageLabel).toContain('تواصل كتابي / بلغة الإشارة');

    expect(formatLastVerifiedAr(null)).toBe('بانتظار التحقق الميداني');
    expect(formatLastVerifiedAr('2026-12-01T00:00:00Z')).toContain('آخر تحقق:');

    const specsSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/places/PlaceAccessibilitySpecs.tsx'),
      'utf-8'
    );
    expect(specsSrc).toContain('getHearingSupportStatus(place)');
    expect(specsSrc).toContain('StaffCommunicationCard');
  });

  it('places-cache stores and retrieves nearby payloads within TTL', async () => {
    const { getCachedNearbyPlaces, setCachedNearbyPlaces } = await import('@/lib/places-cache');
    const saved = await setCachedNearbyPlaces('places:31.209:29.909:3000:all:all:none', {
      places: [{ id: 'p1' }],
    });
    expect(saved).toBe(true);
    const hit = await getCachedNearbyPlaces<{ places: Array<{ id: string }> }>(
      'places:31.209:29.909:3000:all:all:none'
    );
    expect(hit?.places[0]?.id).toBe('p1');
  });
});
