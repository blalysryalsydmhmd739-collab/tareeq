export interface HearingSpecInput {
  has_sign_language_or_written_support?: boolean;
  has_visual_signage?: boolean;
}

export function getHearingSupportStatus(place: HearingSpecInput): {
  signLanguageConfirmed: boolean;
  signLanguageLabel: string;
  visualSignageConfirmed: boolean;
  visualSignageLabel: string;
} {
  const signLanguageConfirmed = Boolean(place.has_sign_language_or_written_support);
  const visualSignageConfirmed = Boolean(place.has_visual_signage);

  return {
    signLanguageConfirmed,
    signLanguageLabel: signLanguageConfirmed
      ? 'تواصل كتابي / بلغة الإشارة متاح ومؤكد'
      : 'لا يتوفر تأكيد للتواصل بلغة الإشارة أو الكتابة',
    visualSignageConfirmed,
    visualSignageLabel: visualSignageConfirmed
      ? 'لوحات إرشادية بصرية واضحة مؤكدة'
      : 'توفر اللوحات الإرشادية البصرية غير مؤكد',
  };
}

export function formatLastVerifiedAr(lastVerifiedAt?: string | null): string {
  if (!lastVerifiedAt) return 'بانتظار التحقق الميداني';
  const ts = new Date(lastVerifiedAt).getTime();
  if (Number.isNaN(ts)) return 'بانتظار التحقق الميداني';
  return `آخر تحقق: ${new Date(ts).toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })}`;
}
