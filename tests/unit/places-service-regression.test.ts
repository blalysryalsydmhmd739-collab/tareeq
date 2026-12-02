import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/supabase', () => ({
  getSupabaseServerClient: () => ({
    rpc: vi.fn(async () => ({
      data: [
        {
          id: 'sb-1',
          google_place_id: 'sb-g-1',
          name_ar: 'صيدلية الورديان التجريبية',
          lat: 31.182,
          lng: 29.882,
          distance_m: 650,
          accessibility_tier: 'partial',
          has_ramp: false,
          has_restroom: false,
          kids_friendly: false,
        },
      ],
      error: null,
    })),
  }),
}));

import { fetchFallbackSeededPlaces } from '@/lib/places-service';

describe('places-service regression: merge Supabase + JSON & auto-expand radius', () => {
  it('merges sparse Supabase rows with Alexandria JSON so green accessible places are never hidden from Qabbari/Wardian', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';

    // Query from Qabbari (31.185, 29.885) with 3km radius
    const qabbariPlaces = await fetchFallbackSeededPlaces(31.185, 29.885, 3000);
    expect(qabbariPlaces.length).toBeGreaterThan(50);
    expect(qabbariPlaces.some((p) => p.accessibility_tier === 'accessible')).toBe(true);
    expect(qabbariPlaces.some((p) => p.accessibility_tier === 'partial')).toBe(true);

    // Query from far-west El-Max / Wardian (31.16, 29.84) with 3km radius -> auto-expands to 15km
    const westPlaces = await fetchFallbackSeededPlaces(31.16, 29.84, 3000);
    expect(westPlaces.length).toBeGreaterThan(20);
    expect(westPlaces.some((p) => p.accessibility_tier === 'accessible')).toBe(true);
  });
});
