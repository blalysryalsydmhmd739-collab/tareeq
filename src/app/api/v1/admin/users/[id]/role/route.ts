import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { extractBearerToken, requireRole } from '@/lib/auth-guard';
import { getSupabaseServerClient } from '@/lib/supabase';

const updateUserRoleSchema = z.object({
  role: z.enum(['user', 'moderator']),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const token = extractBearerToken(request.headers.get('authorization'));
  const guard = await requireRole(['admin'], token);
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const { id } = await context.params;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'صيغة الطلب غير صالحة' }, { status: 400 });
  }

  const parsed = updateUserRoleSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'الدور المطلوب غير صالح' },
      { status: 400 }
    );
  }

  const supabase = getSupabaseServerClient({
    useServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });

  const { data: updatedUser, error } = await supabase
    .from('users')
    .update({
      role: parsed.data.role,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select('id, email, role')
    .single();

  if (error || !updatedUser) {
    return NextResponse.json(
      { error: 'تعذر تحديث صلاحية المستخدم' },
      { status: 500 }
    );
  }

  return NextResponse.json({
    message: 'تم تحديث صلاحية المستخدم بنجاح',
    user: updatedUser,
  });
}
