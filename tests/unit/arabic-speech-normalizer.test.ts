import { describe, expect, it } from 'vitest';
import { normalizeArabicForSpeech } from '@/lib/arabic-speech-normalizer';

describe('normalizeArabicForSpeech', () => {
  it('expands distance and size abbreviations into full Arabic words', () => {
    expect(normalizeArabicForSpeech('على بُعد 150 م')).toBe('على بُعد 150 متر');
    expect(normalizeArabicForSpeech('نطاق 3 كم')).toBe('نطاق 3 كيلومتر');
    expect(normalizeArabicForSpeech('ارتفاع 220 سم')).toBe('ارتفاع 220 سنتيمتر');
  });

  it('applies targeted Tashkeel to Egyptian neighborhoods', () => {
    const out = normalizeArabicForSpeech('فرع سموحة و الشاطبي و سيدي جابر و المعادي');
    expect(out).toContain('سَمُوحَة');
    expect(out).toContain('الشَّاطْبِي');
    expect(out).toContain('سِيدِي جَابِر');
    expect(out).toContain('المَعَادِي');
  });

  it('adds brief pauses around Latin brand names', () => {
    const out = normalizeArabicForSpeech('مقهى Starbucks في الزمالك');
    expect(out).toContain('، Starbucks، ');
    expect(out).toContain('الزَّمَالِك');
  });
});
