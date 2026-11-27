import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, requireRole } from '@/lib/auth-guard';
import { getSupabaseServerClient } from '@/lib/supabase';
import { profileUpdateSchema } from '@/lib/validators';

export async function PATCH(request: NextRequest) {
  const token = extractBearerToken(request.headers.get('authorization'));
  const guard = await requireRole(['user', 'moderator', 'admin'], token);

  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'صيغة الطلب غير صالحة' }, { status: 400 });
  }

  const parsed = profileUpdateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'بيانات الملف الشخصي غير صالحة',
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const supabase = getSupabaseServerClient({
    useServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });

  // Never allow updating `role` from profile endpoint
  const { error } = await supabase
    .from('users')
    .update({
      ...parsed.data,
      updated_at: new Date().toISOString(),
    })
    .eq('id', guard.user.id);

  if (error) {
    return NextResponse.json(
      { error: 'تعذر تحديث الملف الشخصي' },
      { status: 500 }
    );
  }

  return NextResponse.json({ message: 'تم تحديث الملف الشخصي بنجاح' });
}
