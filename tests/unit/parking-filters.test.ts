import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { GET } from '@/app/api/v1/parking/available/route';

describe('GET /api/v1/parking/available filters', () => {
  it('filters by onlyAvailable, coveredOnly, and minHeightCm', async () => {
    const req = new NextRequest(
      'http://127.0.0.1:3000/api/v1/parking/available?lat=31.2089&lng=29.9092&radius=15000&onlyAvailable=true&coveredOnly=true&minHeightCm=220'
    );
    const res = await GET(req);
    const body = (await res.json()) as {
      parking_lots: Array<{
        available_spots_est: number;
        is_covered: boolean;
        max_height_cm: number | null;
      }>;
      count: number;
    };

    expect(res.status).toBe(200);
    expect(body.count).toBe(body.parking_lots.length);
    for (const lot of body.parking_lots) {
      expect(lot.available_spots_est).toBeGreaterThan(0);
      expect(lot.is_covered).toBe(true);
      expect(lot.max_height_cm).toBeGreaterThanOrEqual(220);
    }
  });
});
