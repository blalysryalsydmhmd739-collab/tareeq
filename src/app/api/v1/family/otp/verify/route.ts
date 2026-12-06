import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { extractBearerToken, requireRole } from '@/lib/auth-guard';
import { checkRateLimit } from '@/lib/rate-limit';
import { getSupabaseServerClient } from '@/lib/supabase';
import { hashOtp, normalizeOtpDigits, OTP_MAX_ATTEMPTS } from '@/lib/family-otp';

const verifySchema = z.object({
  otp: z.string().min(1),
});

interface OtpRow {
  id: string;
  child_user_id: string;
  otp_hash: string;
  expires_at: string;
  attempts: number;
  max_attempts: number;
  used_at: string | null;
}

export async function POST(request: NextRequest) {
  const auth = await requireRole(
    ['user', 'moderator', 'admin'],
    extractBearerToken(request.headers.get('authorization'))
  );
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rate = await checkRateLimit(`otp-verify:${auth.user.id}`, 10, 15 * 60);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'تم تجاوز عدد المحاولات المسموح بها. حاول لاحقاً.' },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'صيغة الطلب غير صالحة' }, { status: 400 });
  }

  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'يرجى إدخال رمز OTP صالح' }, { status: 400 });
  }

  const normalizedOtp = normalizeOtpDigits(parsed.data.otp);
  if (normalizedOtp.length !== 6) {
    return NextResponse.json(
      { error: 'يجب أن يتكون الرمز من 6 أرقام' },
      { status: 400 }
    );
  }

  const supabase = getSupabaseServerClient({ useServiceRole: true });
  if (!supabase) {
    return NextResponse.json({ error: 'خدمة قاعدة البيانات غير متاحة' }, { status: 503 });
  }

  const candidateHash = hashOtp(normalizedOtp);
  const { data: matchedRows } = await supabase
    .from('family_link_otps' as never)
    .select('*')
    .eq('otp_hash', candidateHash)
    .is('used_at', null)
    .order('created_at', { ascending: false })
    .limit(1);

  const row = (Array.isArray(matchedRows) ? matchedRows[0] : null) as OtpRow | null;
  if (!row) {
    return NextResponse.json(
      { error: 'الرمز غير صحيح أو تم استخدامه بالفعل' },
      { status: 400 }
    );
  }

  if (row.child_user_id === auth.user.id) {
    return NextResponse.json(
      { error: 'لا يمكنك ربط حسابك بنفسك' },
      { status: 400 }
    );
  }

  if (row.attempts >= (row.max_attempts || OTP_MAX_ATTEMPTS)) {
    return NextResponse.json(
      { error: 'تم قفل الرمز بعد 5 محاولات خاطئة. اطلب رمزاً جديداً.' },
      { status: 429 }
    );
  }

  if (new Date(row.expires_at).getTime() <= Date.now()) {
    return NextResponse.json(
      { error: 'انتهت صلاحية الرمز، اطلب رمزاً جديداً' },
      { status: 410 }
    );
  }

  await supabase
    .from('family_link_otps' as never)
    .update({ used_at: new Date().toISOString() } as never)
    .eq('id', row.id);

  const { data: childProfile } = await supabase
    .from('users')
    .select('full_name, avatar_url')
    .eq('id', row.child_user_id)
    .maybeSingle();

  const profileData = childProfile as { full_name?: string; avatar_url?: string | null } | null;

  return NextResponse.json({
    linked: true,
    childId: row.child_user_id,
    childProfile: {
      name: profileData?.full_name || 'حساب عائلي مرتبط',
      avatar_url: profileData?.avatar_url ?? null,
    },
  });
}
