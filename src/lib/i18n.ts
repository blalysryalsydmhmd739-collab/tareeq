export type PreferredLanguage = 'ar' | 'en';
export type FontScale = 'normal' | 'large' | 'xlarge';
export type AccessibilityNeed =
  | 'all'
  | 'wheelchair'
  | 'visual'
  | 'hearing'
  | 'sensory';
export type DefaultRadiusM = 1000 | 3000 | 5000 | 10000;

export const I18N_DICTIONARY = {
  ar: {
    brand: 'طريق',
    navMap: 'الخريطة',
    navProfile: 'ملفي',
    navAdmin: 'الإدارة',
    searchPlaceholder: 'ابحث عن مكان أو جراج...',
    filterAll: 'الكل',
    filterAccessible: 'مجهز بالكامل',
    filterPartial: 'شبه مجهز',
    filterParking: 'الجراجات المتاحة',
    kidsHeading: 'وضع الأطفال — استكشف الأماكن الممتعة والمريحة',
    profileTitle: 'الملف الشخصي',
    saveChanges: 'حفظ التغييرات',
  },
  en: {
    brand: 'Tareeq',
    navMap: 'Map',
    navProfile: 'Profile',
    navAdmin: 'Admin',
    searchPlaceholder: 'Search for a place or garage...',
    filterAll: 'All',
    filterAccessible: 'Fully Accessible',
    filterPartial: 'Partially Accessible',
    filterParking: 'Accessible Parking',
    kidsHeading: 'Kids Mode — Explore Fun & Accessible Places',
    profileTitle: 'User Profile',
    saveChanges: 'Save Changes',
  },
} as const;

export function getDirectionForLanguage(lang: PreferredLanguage): 'rtl' | 'ltr' {
  return lang === 'en' ? 'ltr' : 'rtl';
}

export function speakPlaceReadout(text: string, lang: PreferredLanguage): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    synth.resume();

    const utterance = new SpeechSynthesisUtterance(text);
    const targetLang = lang === 'en' ? 'en-US' : 'ar-EG';
    utterance.lang = targetLang;

    const voices = synth.getVoices();
    if (voices.length > 0) {
      const prefix = lang === 'en' ? 'en' : 'ar';
      const matchedVoice =
        voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ??
        voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
      if (matchedVoice) {
        utterance.voice = matchedVoice;
        utterance.lang = matchedVoice.lang;
      }
    }

    synth.speak(utterance);
  } catch {
    // Ignore speech synthesis errors in restricted environments
  }
}
