import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, requireRole } from '@/lib/auth-guard';
import { getSupabaseServerClient } from '@/lib/supabase';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export async function POST(request: NextRequest) {
  const token = extractBearerToken(request.headers.get('authorization'));
  const guard = await requireRole(['user', 'moderator', 'admin'], token);
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: 'تعذر قراءة الملف المرفق' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'يرجى إرفاق ملف صورة صالح' }, { status: 400 });
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: 'صيغة الصورة غير مدعومة (JPG / PNG / WebP فقط)' },
      { status: 400 }
    );
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json(
      { error: 'حجم الصورة يتجاوز الحد الأقصى (5 ميجابايت)' },
      { status: 400 }
    );
  }

  const ext = file.type.split('/')[1] ?? 'jpg';
  const filePath = `${guard.user.id}/${Date.now()}.${ext}`;
  const supabase = getSupabaseServerClient({
    useServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });

  const arrayBuffer = await file.arrayBuffer();
  const { error: uploadError } = await supabase.storage
    .from('report-photos')
    .upload(filePath, arrayBuffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json(
      { error: 'تعذر رفع الصورة إلى وحدة التخزين' },
      { status: 500 }
    );
  }

  const { data: publicUrlData } = supabase.storage
    .from('report-photos')
    .getPublicUrl(filePath);

  return NextResponse.json(
    { photo_url: publicUrlData.publicUrl },
    { status: 201 }
  );
}
