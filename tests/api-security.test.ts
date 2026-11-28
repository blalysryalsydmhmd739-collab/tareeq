import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getNearbyPlaces } from '@/app/api/v1/places/nearby/route';
import { GET as getAvailableParking } from '@/app/api/v1/parking/available/route';
import { PATCH as patchOccupancy } from '@/app/api/v1/parking/[id]/occupancy/route';
import { POST as postReport } from '@/app/api/v1/reports/route';
import { PATCH as patchProfile } from '@/app/api/v1/profile/route';
import { PATCH as patchAdminReport } from '@/app/api/v1/admin/reports/[id]/route';
import { PATCH as patchAdminRole } from '@/app/api/v1/admin/users/[id]/role/route';

describe('API & Security Boundary Audit', () => {
  it('rejects invalid lat/lng and extreme radius on /api/v1/places/nearby', async () => {
    const invalidLat = await getNearbyPlaces(
      new NextRequest('http://localhost:3000/api/v1/places/nearby?lat=999&lng=29.9&radius=3000')
    );
    expect(invalidLat.status).toBe(400);

    const extremeRadius = await getNearbyPlaces(
      new NextRequest('http://localhost:3000/api/v1/places/nearby?lat=31.2&lng=29.9&radius=9999999')
    );
    expect(extremeRadius.status).toBe(400);
  });

  it('validates /api/v1/parking/available filter combinations', async () => {
    const res = await getAvailableParking(
      new NextRequest(
        'http://localhost:3000/api/v1/parking/available?lat=31.2089&lng=29.9092&radius=5000&onlyAvailable=true&coveredOnly=true&minHeightCm=220'
      )
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      parking_lots: Array<{
        available_spots_est: number;
        is_covered: boolean;
        max_height_cm: number | null;
      }>;
    };
    for (const lot of body.parking_lots) {
      expect(lot.available_spots_est).toBeGreaterThan(0);
      expect(lot.is_covered).toBe(true);
      if (lot.max_height_cm !== null) {
        expect(lot.max_height_cm).toBeGreaterThanOrEqual(220);
      }
    }
  });

  it('rejects negative occupancy on /api/v1/parking/[id]/occupancy', async () => {
    const res = await patchOccupancy(
      new NextRequest('http://localhost:3000/api/v1/parking/demo-parking-1/occupancy', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ available_spots_est: -5 }),
      }),
      { params: Promise.resolve({ id: 'demo-parking-1' }) }
    );
    expect([400, 401]).toContain(res.status);
  });

  it('enforces 401 Unauthorized on unauthenticated protected endpoints', async () => {
    const profileRes = await patchProfile(
      new NextRequest('http://localhost:3000/api/v1/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: 'Test' }),
      })
    );
    expect(profileRes.status).toBe(401);

    const reportRes = await postReport(
      new NextRequest('http://localhost:3000/api/v1/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          place_id: 'test',
          reported_tier: 'accessible',
        }),
      })
    );
    expect(reportRes.status).toBe(401);

    const adminReportRes = await patchAdminReport(
      new NextRequest('http://localhost:3000/api/v1/admin/reports/123', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'approved' }),
      }),
      { params: Promise.resolve({ id: '123' }) }
    );
    expect(adminReportRes.status).toBe(401);

    const adminRoleRes = await patchAdminRole(
      new NextRequest('http://localhost:3000/api/v1/admin/users/123/role', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'moderator' }),
      }),
      { params: Promise.resolve({ id: '123' }) }
    );
    expect(adminRoleRes.status).toBe(401);
  });

  it('contains zero server secret references in client components', () => {
    const secrets = [
      'GOOGLE_PLACES_SERVER_KEY',
      'SUPABASE_SERVICE_ROLE_KEY',
      'MONGODB_URI',
    ];
    const walk = (dir: string): string[] => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      return entries.flatMap((e) => {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) return walk(full);
        if (full.endsWith('.ts') || full.endsWith('.tsx')) return [full];
        return [];
      });
    };

    const clientFiles = walk(path.join(process.cwd(), 'src')).filter((f) => {
      const content = fs.readFileSync(f, 'utf8');
      return content.includes("'use client'") || content.includes('"use client"');
    });

    for (const file of clientFiles) {
      const content = fs.readFileSync(file, 'utf8');
      for (const secret of secrets) {
        expect(content).not.toContain(secret);
      }
    }
  });
});
