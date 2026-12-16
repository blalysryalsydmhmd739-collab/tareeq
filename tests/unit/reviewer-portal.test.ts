import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockGetUser = vi.fn();
const mockSingle = vi.fn();
const mockRpc = vi.fn().mockResolvedValue({ data: 'log-1', error: null });

vi.mock('@/lib/supabase', () => ({
  getSupabaseServerClient: () => ({
    auth: {
      getUser: mockGetUser,
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: mockSingle,
          single: mockSingle,
        }),
      }),
      update: () => ({
        eq: () => ({
          select: () => ({
            single: mockSingle,
          }),
        }),
      }),
    }),
    rpc: mockRpc,
  }),
}));

import { requireAdmin, requireReviewerOrAdmin } from '@/lib/auth-guard';
import { PATCH as moderateReport } from '@/app/api/v1/reviewer/reports/[id]/route';
import { PATCH as moderateReview } from '@/app/api/v1/reviewer/reviews/[id]/route';

describe('Reviewer Portal RBAC & API Validation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
  });

  it('requireReviewerOrAdmin allows moderator and admin, blocks standard user', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'u1', email: 'rev@tareeq.app' } },
      error: null,
    });

    mockSingle.mockResolvedValueOnce({ data: { role: 'moderator' }, error: null });
    const modResult = await requireReviewerOrAdmin('token-1');
    expect(modResult.ok).toBe(true);

    mockSingle.mockResolvedValueOnce({ data: { role: 'user' }, error: null });
    const userResult = await requireReviewerOrAdmin('token-3');
    expect(userResult.ok).toBe(false);
    if (!userResult.ok) {
      expect(userResult.status).toBe(403);
    }
  });

  it('requireAdmin blocks moderator (trusted reviewer) with 403', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'u1', email: 'rev@tareeq.app' } },
      error: null,
    });
    mockSingle.mockResolvedValueOnce({ data: { role: 'moderator' }, error: null });

    const res = await requireAdmin('token-1');
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(403);
    }
  });

  it('PATCH /api/v1/reviewer/reports/[id] rejects invalid moderation_status with 400', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'u1', email: 'rev@tareeq.app' } },
      error: null,
    });
    mockSingle.mockResolvedValueOnce({ data: { role: 'moderator' }, error: null });

    const req = new NextRequest('http://localhost/api/v1/reviewer/reports/r1', {
      method: 'PATCH',
      headers: { authorization: 'Bearer token-1', 'content-type': 'application/json' },
      body: JSON.stringify({ moderation_status: 'invalid_status' }),
    });

    const res = await moderateReport(req, { params: Promise.resolve({ id: 'r1' }) });
    expect(res.status).toBe(400);
  });

  it('PATCH /api/v1/reviewer/reviews/[id] hides review and logs moderation action', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'u1', email: 'rev@tareeq.app' } },
      error: null,
    });
    mockSingle
      .mockResolvedValueOnce({ data: { role: 'moderator' }, error: null })
      .mockResolvedValueOnce({ data: { id: 'rev-1', place_id: 'place-1' }, error: null });

    const req = new NextRequest('http://localhost/api/v1/reviewer/reviews/rev-1', {
      method: 'PATCH',
      headers: { authorization: 'Bearer token-1', 'content-type': 'application/json' },
      body: JSON.stringify({ is_hidden: true, hidden_reason: 'محتوى غير لائق' }),
    });

    const res = await moderateReview(req, { params: Promise.resolve({ id: 'rev-1' }) });
    expect(res.status).toBe(200);
    expect(mockRpc).toHaveBeenCalledWith(
      'log_moderation_action',
      expect.objectContaining({
        p_action: 'hide_review',
        p_target_type: 'place_review',
        p_target_id: 'rev-1',
      })
    );
  });
});
