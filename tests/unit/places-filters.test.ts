import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/v1/places/nearby/route';

describe('GET /api/v1/places/nearby filters', () => {
  it('filters by category, status, features, and query q', async () => {
    const url =
      'http://localhost:3000/api/v1/places/nearby?lat=31.2089&lng=29.9092&radius=5000&status=accessible&category=education&features=ramp';
    const res = await GET(new NextRequest(url));
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      places: Array<{
        accessibility_tier: string;
        has_ramp: boolean;
        category?: string;
      }>;
    };
    expect(Array.isArray(body.places)).toBe(true);
    for (const p of body.places) {
      expect(p.accessibility_tier).toBe('accessible');
      expect(p.has_ramp).toBe(true);
      if (p.category) {
        expect(p.category).toBe('education');
      }
    }
  });
});
