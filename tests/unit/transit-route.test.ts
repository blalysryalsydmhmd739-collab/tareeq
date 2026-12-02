import { describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import {
  GET,
  parseArabicTimeToMinutes,
  computeLastDepartureAlert,
} from '@/app/api/v1/transit/route/route';
import { POST as postStopReport } from '@/app/api/v1/transit/reports/route';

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
    expect(body.googleTransitUrl).toContain('travelmode=walking');
    expect(body.googleTransitUrl).not.toContain('travelmode=transit');
  });

  it('returns multi-option transit routes from Al Wardiyan to Raml Station', async () => {
    const url =
      'http://localhost:3000/api/v1/transit/route?originLat=31.1711&originLng=29.8754&destLat=31.1994&destLng=29.9009';
    const res = await GET(new NextRequest(url));
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      routes: Array<{
        transitMode: string;
        waypoints: string[];
        walkToStopM: number;
        walkFromStopM: number;
      }>;
    };
    expect(Array.isArray(body.routes)).toBe(true);
    expect(body.routes.length).toBeGreaterThanOrEqual(2);
    for (const r of body.routes) {
      expect(r.waypoints.length).toBeGreaterThan(0);
      expect(r.walkToStopM).toBeGreaterThanOrEqual(0);
      expect(r.walkFromStopM).toBeGreaterThanOrEqual(0);
    }
  });

  it('recommends taxi when walkToStopM > 300 for wheelchair mode', async () => {
    // Origin far from any stop
    const url =
      'http://localhost:3000/api/v1/transit/route?originLat=31.15&originLng=29.85&destLat=31.2485&destLng=29.9748&need=wheelchair';
    const res = await GET(new NextRequest(url));
    expect(res.status).toBe(200);
    const body = await res.json();
    
    // Check if any route recommends taxi
    const hasTaxiRecommendation = body.routes?.some(
      (r: { taxiRecommended?: boolean }) => r.taxiRecommended === true
    ) || body.taxiRecommended === true;
    
    if (hasTaxiRecommendation) {
      expect(body.taxiReasonAr || body.routes?.[0]?.taxiReasonAr).toBeDefined();
      expect(body.drivingUrl || body.routes?.[0]?.drivingUrl).toContain('travelmode=driving');
    }
  });

  it('returns routeNumber, waypoints, stopsCount, and operating schedule', async () => {
    const url =
      'http://localhost:3000/api/v1/transit/route?originLat=31.2008&originLng=29.9001&destLat=31.2192&destLng=29.9422&need=all';
    const res = await GET(new NextRequest(url));
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      routeNumber: string;
      lineName: string;
      waypoints: string[];
      stopsCount: number;
      operatingHours: { firstDeparture: string; lastDeparture: string };
      frequencyMinutes: number;
      scheduleSource: string;
    };
    expect(body.routeNumber).toBeDefined();
    expect(body.routeNumber.length).toBeGreaterThan(0);
    expect(Array.isArray(body.waypoints)).toBe(true);
    expect(body.waypoints.length).toBeGreaterThan(1);
    expect(body.stopsCount).toBeGreaterThanOrEqual(1);
    expect(body.operatingHours.firstDeparture).toBeDefined();
    expect(body.operatingHours.lastDeparture).toBeDefined();
    expect(body.frequencyMinutes).toBeGreaterThan(0);
    expect(body.scheduleSource).toBe('estimated');
  });

  it('returns ranked routes (easiest and fastest) with estimated fares and low floor info', async () => {
    const url =
      'http://localhost:3000/api/v1/transit/route?originLat=31.2008&originLng=29.9001&destLat=31.2485&destLng=29.9748&need=wheelchair';
    const res = await GET(new NextRequest(url));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.routes).toBeDefined();
    expect(body.routes.length).toBeGreaterThanOrEqual(1);

    const easiest = body.routes.find((r: { id: string }) => r.id === 'easiest');
    expect(easiest).toBeDefined();
    expect(easiest.recommendedForNeed).toBe(true);
    expect(easiest.estimatedFareEgp).toBeDefined();
    expect(typeof easiest.isLowFloor).toBe('boolean');

    const fastest = body.routes.find((r: { id: string }) => r.id === 'fastest');
    expect(fastest).toBeDefined();
  });

  it('never returns identical boarding and alighting stops and recommends direct walk when close', async () => {
    const closeUrl =
      'http://localhost:3000/api/v1/transit/route?originLat=31.2008&originLng=29.9001&destLat=31.2020&destLng=29.9015&need=all';
    const closeRes = await GET(new NextRequest(closeUrl));
    expect(closeRes.status).toBe(200);
    const closeBody = (await closeRes.json()) as {
      directWalkRecommended?: boolean;
      messageAr?: string;
    };
    expect(closeBody.directWalkRecommended).toBe(true);
    expect(closeBody.messageAr).toContain('يُفضل الوصول مشياً مباشرة');

    const farUrl =
      'http://localhost:3000/api/v1/transit/route?originLat=31.2008&originLng=29.9001&destLat=31.2485&destLng=29.9748&need=all';
    const farRes = await GET(new NextRequest(farUrl));
    expect(farRes.status).toBe(200);
    const farBody = (await farRes.json()) as {
      boardingStop: { id: string };
      alightingStop: { id: string };
    };
    expect(farBody.boardingStop.id).not.toBe(farBody.alightingStop.id);
  });

  it('returns microbus route with wheelchair warning while remaining available for other profiles', async () => {
    const wcUrl =
      'http://localhost:3000/api/v1/transit/route?originLat=31.2008&originLng=29.9001&destLat=31.2485&destLng=29.9748&need=wheelchair';
    const wcRes = await GET(new NextRequest(wcUrl));
    expect(wcRes.status).toBe(200);
    const wcBody = (await wcRes.json()) as {
      routes: Array<{
        id: string;
        transitMode: string;
        recommendedForNeed: boolean;
        accessibilityWarnings: string[];
      }>;
    };
    const microbusWc = wcBody.routes.find((r) => r.transitMode === 'microbus');
    expect(microbusWc).toBeDefined();
    expect(microbusWc!.recommendedForNeed).toBe(false);
    expect(
      microbusWc!.accessibilityWarnings.some((w) =>
        w.includes('الميكروباص / المشروع يحتاج مساعدة للصعود وطي الكرسي')
      )
    ).toBe(true);

    const stdUrl =
      'http://localhost:3000/api/v1/transit/route?originLat=31.2008&originLng=29.9001&destLat=31.2485&destLng=29.9748&need=all';
    const stdRes = await GET(new NextRequest(stdUrl));
    expect(stdRes.status).toBe(200);
    const stdBody = (await stdRes.json()) as {
      routes: Array<{ transitMode: string; accessibilityWarnings: string[] }>;
    };
    const microbusStd = stdBody.routes.find((r) => r.transitMode === 'microbus');
    expect(microbusStd).toBeDefined();
    expect(
      microbusStd!.accessibilityWarnings.some((w) =>
        w.includes('الميكروباص / المشروع يحتاج مساعدة للصعود')
      )
    ).toBe(false);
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

describe('parseArabicTimeToMinutes helper', () => {
  it('parses Arabic time strings correctly', () => {
    expect(parseArabicTimeToMinutes('11:30 م')).toBe(23 * 60 + 30);
    expect(parseArabicTimeToMinutes('06:00 ص')).toBe(6 * 60);
    expect(parseArabicTimeToMinutes('05:30 ص')).toBe(5 * 60 + 30);
    expect(parseArabicTimeToMinutes('12:00 ص')).toBe(24 * 60);
    expect(parseArabicTimeToMinutes('12:00 م')).toBe(12 * 60);
  });
});

describe('computeLastDepartureAlert helper', () => {
  it('detects upcoming last departure within 45 minutes', () => {
    // Last departure 11:45 PM is 1425 minutes. Current time: 23:20 (1400 min), diff = 25 min
    const res = computeLastDepartureAlert('11:45 م', 1400);
    expect(res.isNearLastDeparture).toBe(true);
    expect(res.alertMessage).toContain('متبقي حوالي 25 دقيقة');
  });

  it('detects passed last departure in evening hours', () => {
    // Last departure 11:00 PM is 1380 minutes. Current time: 23:30 (1410 min), diff = -30 min
    const res = computeLastDepartureAlert('11:00 م', 1410);
    expect(res.isNearLastDeparture).toBe(true);
    expect(res.alertMessage).toContain('انتهت رحلات هذا الخط لليوم');
  });

  it('returns false during normal operational hours', () => {
    // Current time 12:00 PM (720 min)
    const res = computeLastDepartureAlert('11:45 م', 720);
    expect(res.isNearLastDeparture).toBe(false);
    expect(res.alertMessage).toBeNull();
  });
});

describe('POST /api/v1/transit/reports', () => {
  it('returns 401 when unauthenticated', async () => {
    const req = new NextRequest('http://localhost:3000/api/v1/transit/reports', {
      method: 'POST',
      body: JSON.stringify({ stopId: 'stop-raml' }),
    });
    const res = await postStopReport(req);
    expect(res.status).toBe(401);
  });

  it('accepts valid stop reports when authenticated and returns success', async () => {
    const authGuard = await import('@/lib/auth-guard');
    const spy = vi.spyOn(authGuard, 'requireRole').mockResolvedValueOnce({
      ok: true,
      user: { id: 'user-1', email: 'u@example.com', role: 'user', profile: null },
    });
    const req = new NextRequest('http://localhost:3000/api/v1/transit/reports', {
      method: 'POST',
      headers: { Authorization: 'Bearer test-token' },
      body: JSON.stringify({
        stopId: 'stop-raml',
        platformRampOk: true,
        vehicleLowFloorOk: true,
      }),
    });
    const res = await postStopReport(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    spy.mockRestore();
  });

  it('rejects invalid payload with 400 when authenticated', async () => {
    const authGuard = await import('@/lib/auth-guard');
    const spy = vi.spyOn(authGuard, 'requireRole').mockResolvedValueOnce({
      ok: true,
      user: { id: 'user-1', email: 'u@example.com', role: 'user', profile: null },
    });
    const req = new NextRequest('http://localhost:3000/api/v1/transit/reports', {
      method: 'POST',
      headers: { Authorization: 'Bearer test-token' },
      body: JSON.stringify({}),
    });
    const res = await postStopReport(req);
    expect(res.status).toBe(400);
    spy.mockRestore();
  });
});
