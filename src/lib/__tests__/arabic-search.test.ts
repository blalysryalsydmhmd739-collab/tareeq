import { describe, expect, it } from 'vitest';
import {
  matchesArabicQuery,
  normalizeArabic,
  scoreArabicMatch,
  shouldTriggerAiSearch,
} from '../arabic-search';

describe('arabic-search Tier 1', () => {
  it('normalizes hamza, ta marbuta, ya, diacritics, tatweel, separators', () => {
    expect(normalizeArabic('أَإِآَ')).toBe('ااا');
    expect(normalizeArabic('محطه')).toBe('محطه');
    expect(matchesArabicQuery('محطة الرمل', 'محطه الرمل')).toBe(true);
    expect(matchesArabicQuery('رياض', 'رِيَاض')).toBe(true);
    expect(normalizeArabic('تـــرام')).toBe('ترام');
    expect(normalizeArabic('كرموز-الرمل')).toBe('كرموز الرمل');
  });

  it('converts Arabic-Indic digits and separates letters from digits', () => {
    expect(normalizeArabic('ترام١')).toBe('ترام 1');
    expect(matchesArabicQuery('ترام 1', 'ترام١')).toBe(true);
    expect(matchesArabicQuery('ترام 1', 'ترام1')).toBe(true);
    expect(matchesArabicQuery('كيلو 21', 'كيلو21')).toBe(true);
  });

  it('treats order-independent tokens and Egyptian synonyms as equivalent', () => {
    expect(matchesArabicQuery('ترام 1', '1 ترام')).toBe(true);
    expect(matchesArabicQuery('ميكروباص', 'مكروباص')).toBe(true);
    expect(matchesArabicQuery('مشروع', 'ميكروباص')).toBe(true);
    expect(matchesArabicQuery('اتوبيس', 'باص')).toBe(true);
    expect(matchesArabicQuery('جراج', 'باركنج')).toBe(true);
    expect(matchesArabicQuery('ترام', 'ترامواي')).toBe(true);
    expect(matchesArabicQuery('فيكتوريا', 'فكتوريا')).toBe(true);
    expect(matchesArabicQuery('كرموز', 'كرموس')).toBe(true);
  });

  it('space-insensitive, prefix, strips ال, and tolerates one typo for tokens >=4', () => {
    expect(matchesArabicQuery('سيدي جابر', 'سيديجابر')).toBe(true);
    expect(matchesArabicQuery('محطة الرمل', 'رمل محطه')).toBe(true);
    expect(matchesArabicQuery('محطة الرمل', 'محطة الرم')).toBe(true);
    expect(scoreArabicMatch('سيدي جابر', 'سيدي جابر')).toBeGreaterThan(scoreArabicMatch('سيدي جابر', 'سيدي'));
    expect(matchesArabicQuery('فيكتوريا', 'فيكتوريا')).toBe(true);
    expect(matchesArabicQuery('العصافرة', 'العصافره')).toBe(true);
    expect(matchesArabicQuery('محطة الرمل', 'محطة الرمبل')).toBe(true); // one deletion
    expect(matchesArabicQuery('سموحة', 'سموخة')).toBe(true); // one substitution
  });

  it('normalization removes tashkeel and maps ى -> ي', () => {
    expect(normalizeArabic('رِيَاضٌ')).toBe('رياض');
    expect(normalizeArabic('القدسَ')).toBe('القدس');
    expect(matchesArabicQuery('الأقصى', 'الاقصي')).toBe(true);
  });
});

describe('Tier 2 trigger rules', () => {
  it('never triggers on keystroke', () => {
    expect(shouldTriggerAiSearch('كافيه هادي مجهز لكرسي متحرك', 0, 'keystroke')).toBe(false);
  });

  it('Sparkles always triggers; Enter only for natural sentence >=3 words or zero Tier 1 results', () => {
    expect(shouldTriggerAiSearch('كافيه هادي', 5, 'sparkles')).toBe(true);
    expect(shouldTriggerAiSearch('كافيه هادي', 5, 'enter')).toBe(false);
    expect(shouldTriggerAiSearch('كافيه هادي مجهز لكرسي متحرك في الشاطبي', 5, 'enter')).toBe(true);
    expect(shouldTriggerAiSearch('كافيه نادر', 0, 'enter')).toBe(true);
    expect(shouldTriggerAiSearch('كافيه نادر', 0, 'zero-result-pill')).toBe(true);
  });
});
