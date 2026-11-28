export const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

export interface QrPayload {
  token: string;
  childName: string;
  createdAt: number;
  expiresAt: number;
}

export function validateFamilyQrPayload(
  raw: string,
  now = Date.now()
): { ok: true; payload: QrPayload } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as Partial<QrPayload>;
    if (
      typeof parsed.token !== 'string' ||
      parsed.token.length < 16 ||
      typeof parsed.createdAt !== 'number' ||
      typeof parsed.expiresAt !== 'number'
    ) {
      return { ok: false, error: 'رمز QR غير تابع لمنصة طريق.' };
    }
    if (parsed.expiresAt - parsed.createdAt > THREE_DAYS_MS + 1000) {
      return {
        ok: false,
        error: 'مدة صلاحية رمز QR تتجاوز الحد الأقصى (3 أيام).',
      };
    }
    if (now > parsed.expiresAt) {
      return {
        ok: false,
        error: 'انتهت صلاحية رمز QR (الحد الأقصى 3 أيام). يرجى توليد رمز جديد.',
      };
    }
    return {
      ok: true,
      payload: {
        token: parsed.token,
        childName:
          typeof parsed.childName === 'string' ? parsed.childName : 'طفل طريق',
        createdAt: parsed.createdAt,
        expiresAt: parsed.expiresAt,
      },
    };
  } catch {
    return { ok: false, error: 'صيغة رمز QR غير صالحة.' };
  }
}
