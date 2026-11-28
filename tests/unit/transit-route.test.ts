import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/v1/transit/route/route';

describe('GET /api/v1/transit/route', () => {
  it('returns wheelchair-accessible stops when need=wheelchair', async () => {
    const url =
      'http://localhost:3000/api/v1/transit/route?originLat=31.2089&originLng=29.9092&destLat=31.2485&destLng=29.9748&need=wheelchair';
    const res = await GET(new NextRequest(url));
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      boardingStop: { is_wheelchair_accessible: boolean };
      alightingStop: { is_wheelchair_accessible: boolean };
      googleTransitUrl: string;
    };
    expect(body.boardingStop.is_wheelchair_accessible).toBe(true);
    expect(body.alightingStop.is_wheelchair_accessible).toBe(true);
    expect(body.googleTransitUrl).toContain('travelmode=transit');
  });

  it('rejects invalid coordinates with 400', async () => {
    const res = await GET(
      new NextRequest(
        'http://localhost:3000/api/v1/transit/route?originLat=999&originLng=29.9&destLat=31.2&destLng=29.9'
      )
    );
    expect(res.status).toBe(400);
  });
});
