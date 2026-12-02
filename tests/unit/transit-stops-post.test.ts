import { describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/auth-guard', () => ({
  extractBearerToken: (h: string | null) => (h?.startsWith('Bearer ') ? h.slice(7) : null),
  getCurrentUserWithRole: vi.fn(async (token: string | null) =>
    token === 'valid-token'
      ? { id: 'user-1', email: 'user@example.com', role: 'user', profile: null }
      : null
  ),
}));

vi.mock('@/lib/supabase', () => ({
  getSupabaseServerClient: () => ({
    from: () => ({
      insert: async () => ({ error: null }),
    }),
  }),
}));

import { POST } from '@/app/api/v1/transit/stops/route';

describe('POST /api/v1/transit/stops', () => {
  it('rejects unauthenticated requests with 401', async () => {
    const req = new NextRequest('http://localhost:3000/api/v1/transit/stops', {
      method: 'POST',
      body: JSON.stringify({
        name_ar: 'موقف سيدي بشر',
        stop_type: 'microbus',
        line_name_ar: 'مشروع الكورنيش',
        lat: 31.261,
        lng: 29.992,
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('rejects offshore Alexandria coordinates with 400', async () => {
    const req = new NextRequest('http://localhost:3000/api/v1/transit/stops', {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-token' },
      body: JSON.stringify({
        name_ar: 'موقف في البحر',
        stop_type: 'microbus',
        line_name_ar: 'مشروع الكورنيش',
        lat: 31.23,
        lng: 29.915,
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('stores valid inland microbus stand as pending approval (201)', async () => {
    const req = new NextRequest('http://localhost:3000/api/v1/transit/stops', {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-token' },
      body: JSON.stringify({
        name_ar: 'موقف سيدي بشر الترام',
        stop_type: 'microbus',
        line_name_ar: 'مشروع الكورنيش',
        lat: 31.261,
        lng: 29.992,
        estimated_fare_egp: 8,
        is_wheelchair_accessible: false,
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(201);
    const body = (await res.json()) as { success: boolean; pendingApproval: boolean };
    expect(body.success).toBe(true);
    expect(body.pendingApproval).toBe(true);
  });
});
