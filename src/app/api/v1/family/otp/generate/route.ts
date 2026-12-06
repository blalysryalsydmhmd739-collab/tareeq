import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, requireRole } from '@/lib/auth-guard';
import { checkRateLimit } from '@/lib/rate-limit';
import { getSupabaseServerClient } from '@/lib/supabase';
import { generateNumericOtp, hashOtp, OTP_TTL_SECONDS } from '@/lib/family-otp';

export async function POST(request: NextRequest) {
  const auth = await requireRole(
    ['user', 'moderator', 'admin'],
    extractBearerToken(request.headers.get('authorization'))
  );
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rate = await checkRateLimit(`otp-gen:${auth.user.id}`, 5, 15 * 60);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'تم تجاوز الحد المسموح لإنشاء الرموز. حاول بعد قليل.' },
      { status: 429 }
    );
  }

  const otp = generateNumericOtp();
  const otpHash = hashOtp(otp);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_TTL_SECONDS * 1000).toISOString();

  try {
    const supabase = getSupabaseServerClient({ useServiceRole: true });
    if (supabase) {
      // Invalidate any previous unused active OTPs for this user
      await supabase
        .from('family_link_otps' as never)
        .update({ used_at: now.toISOString() } as never)
        .eq('child_user_id', auth.user.id)
        .is('used_at', null);

      const { error } = await supabase.from('family_link_otps' as never).insert({
        child_user_id: auth.user.id,
        otp_hash: otpHash,
        expires_at: expiresAt,
      } as never);

      if (error) {
        return NextResponse.json(
          { error: 'تعذر حفظ رمز الربط المؤقت' },
          { status: 500 }
        );
      }
    }
  } catch {
    return NextResponse.json(
      { error: 'حدث خطأ أثناء إنشاء رمز الربط' },
      { status: 500 }
    );
  }

  return NextResponse.json({
    otp,
    expiresAt,
    ttlSeconds: OTP_TTL_SECONDS,
  });
}
