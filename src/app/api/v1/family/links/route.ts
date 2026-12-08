import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { extractBearerToken, requireRole } from '@/lib/auth-guard';
import { signScopedJwt, verifyScopedJwt } from '@/lib/jwt';
import { getSupabaseServerClient } from '@/lib/supabase';

const createLinkSchema = z.object({
  action: z.enum(['register_code', 'pair_code']),
  pairing_code: z.string().trim().min(4).max(64),
  share_token: z.string().trim().optional(),
  child_name: z.string().trim().max(120).optional(),
  expires_at: z.number().optional(),
});

interface FamilyLinkRow {
  id: string;
  pairing_code: string;
  child_name: string;
  last_place_name: string | null;
  expires_at: string;
}

export async function GET(request: NextRequest) {
  const auth = await requireRole(
    ['user', 'moderator', 'admin'],
    extractBearerToken(request.headers.get('authorization'))
  );
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const supabase = getSupabaseServerClient({
    useServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });

  const { data } = await supabase
    .from('family_links' as never)
    .select('id, pairing_code, child_name, last_place_name, expires_at')
    .eq('parent_user_id', auth.user.id)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false });

  const links = ((data ?? []) as FamilyLinkRow[]).map((row) => ({
    token: row.pairing_code,
    childName: row.child_name,
    lastPlace: row.last_place_name || 'لم تتم مشاركة موقع بعد',
    expiresAt: new Date(row.expires_at).getTime(),
  }));

  return NextResponse.json({ links });
}

export async function POST(request: NextRequest) {
  const auth = await requireRole(
    ['user', 'moderator', 'admin'],
    extractBearerToken(request.headers.get('authorization'))
  );
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'صيغة الطلب غير صالحة' }, { status: 400 });
  }

  const parsed = createLinkSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: 'بيانات الربط غير صالحة' }, { status: 400 });
  }

  const supabase = getSupabaseServerClient({
    useServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });

  const code = parsed.data.pairing_code.toUpperCase();
  const expiresIso = new Date(
    parsed.data.expires_at ?? Date.now() + 3 * 24 * 60 * 60 * 1000
  ).toISOString();

  if (parsed.data.action === 'register_code') {
    const { error } = await supabase.from('family_links' as never).upsert(
      {
        child_user_id: auth.user.id,
        pairing_code: code,
        child_name: parsed.data.child_name || 'طفل طريق',
        expires_at: expiresIso,
      } as never,
      { onConflict: 'pairing_code' }
    );
    if (error) {
      return NextResponse.json({ error: 'تعذر حفظ كود الربط' }, { status: 500 });
    }
    let shareToken: string | null = null;
    if (process.env.TAREEQ_JWT_SECRET?.trim()) {
      shareToken = await signScopedJwt(
        { childId: auth.user.id, code },
        'family-qr',
        '3d'
      );
    }
    return NextResponse.json({ registered: true, shareToken }, { status: 201 });
  }

  let resolvedCode = code;
  if (parsed.data.share_token) {
    const verified = await verifyScopedJwt<{ code?: string }>(
      parsed.data.share_token,
      'family-qr'
    );
    if (!verified.ok || !verified.payload.code) {
      return NextResponse.json(
        { error: 'رمز المشاركة غير صالح أو منتهي الصلاحية' },
        { status: 401 }
      );
    }
    resolvedCode = verified.payload.code.toUpperCase();
  }

  // action === 'pair_code': parent links to an existing child pairing code
  const { data: existing } = await supabase
    .from('family_links' as never)
    .select('id, child_user_id, child_name, last_place_name, expires_at')
    .eq('pairing_code', resolvedCode)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  const row = existing as (FamilyLinkRow & { child_user_id: string }) | null;
  if (!row) {
    return NextResponse.json(
      { error: 'كود الربط غير موجود أو انتهت صلاحيته' },
      { status: 404 }
    );
  }
  if (row.child_user_id === auth.user.id) {
    return NextResponse.json({ error: 'لا يمكنك ربط حسابك بنفسك' }, { status: 400 });
  }

  const { error: updateErr } = await supabase
    .from('family_links' as never)
    .update({ parent_user_id: auth.user.id } as never)
    .eq('id', row.id);

  if (updateErr) {
    return NextResponse.json({ error: 'تعذر إتمام الربط العائلي' }, { status: 500 });
  }

  return NextResponse.json({
    link: {
      token: code,
      childName: row.child_name,
      lastPlace: row.last_place_name || 'لم تتم مشاركة موقع بعد',
      expiresAt: new Date(row.expires_at).getTime(),
    },
  });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireRole(
    ['user', 'moderator', 'admin'],
    extractBearerToken(request.headers.get('authorization'))
  );
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const code = new URL(request.url).searchParams.get('code')?.trim().toUpperCase();
  if (!code) {
    return NextResponse.json({ error: 'code مطلوب' }, { status: 400 });
  }

  const supabase = getSupabaseServerClient({
    useServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });

  await supabase
    .from('family_links' as never)
    .update({ parent_user_id: null } as never)
    .eq('parent_user_id', auth.user.id)
    .eq('pairing_code', code);

  return NextResponse.json({ unlinked: true });
}
