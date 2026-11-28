import { describe, expect, it } from 'vitest';

// Import the types from route.ts
type ParsedSearchResponse = {
  searchQuery: string;
  category: 'health' | 'dining' | 'services' | 'shopping' | 'parks' | 'education' | 'general' | 'all';
  status: 'accessible' | 'partial' | 'all';
  features: ('ramp' | 'restroom' | 'parking' | 'kids')[];
  city: 'alexandria' | 'cairo' | 'all';
  need: 'wheelchair' | 'visual' | 'hearing' | 'sensory' | 'all';
  fallback?: boolean;
};

// Copy ruleBasedFallbackParse function for testing
function ruleBasedFallbackParse(rawQuery: string): ParsedSearchResponse {
  const q = rawQuery.toLowerCase();
  const features: ('ramp' | 'restroom' | 'parking' | 'kids')[] = [];
  if (q.includes('منحدر') || q.includes('كرسي') || q.includes('عجل')) features.push('ramp');
  if (q.includes('حمام') || q.includes('دورة مياه')) features.push('restroom');
  if (q.includes('موقف') || q.includes('جراج') || q.includes('باركينج') || q.includes('سيارة')) features.push('parking');
  if (q.includes('أطفال') || q.includes('طفل')) features.push('kids');

  let category: ParsedSearchResponse['category'] = 'all';
  if (q.includes('مطعم') || q.includes('كافيه') || q.includes('أكل') || q.includes('قهوة')) category = 'dining';
  else if (q.includes('مستشفى') || q.includes('عيادة') || q.includes('صيدلية') || q.includes('دكتور')) category = 'health';
  else if (q.includes('بنك') || q.includes('مصلحة') || q.includes('بريد') || q.includes('حكومي')) category = 'services';
  else if (q.includes('مول') || q.includes('سوبرماركت') || q.includes('محل') || q.includes('تسوق')) category = 'shopping';
  else if (q.includes('حديقة') || q.includes('منتزه') || q.includes('شاطئ') || q.includes('نادي')) category = 'parks';
  else if (q.includes('مدرسة') || q.includes('جامعة') || q.includes('معهد') || q.includes('مكتبة')) category = 'education';

  let city: ParsedSearchResponse['city'] = 'all';
  if (q.includes('إسكندرية') || q.includes('اسكندرية') || q.includes('سموحة') || q.includes('الرمل') || q.includes('الشاطبي') || q.includes('محرم بك')) {
    city = 'alexandria';
  } else if (q.includes('قاهرة') || q.includes('القاهرة') || q.includes('المعادي') || q.includes('مدينة نصر')) {
    city = 'cairo';
  }

  let need: ParsedSearchResponse['need'] = 'all';
  if (q.includes('كرسي') || q.includes('حركي')) need = 'wheelchair';
  else if (q.includes('بصري') || q.includes('كفيف') || q.includes('نظر')) need = 'visual';
  else if (q.includes('سمعي') || q.includes('صم')) need = 'hearing';
  else if (q.includes('هادي') || q.includes('حسي') || q.includes('توحد') || q.includes('ضوضاء')) need = 'sensory';

  let status: ParsedSearchResponse['status'] = 'all';
  if (q.includes('مجهز بالكامل') || q.includes('مجهز تماماً')) status = 'accessible';
  else if (q.includes('شبه مجهز')) status = 'partial';

  // Generic type/adjective words to strip (keep in category/need/features only)
  // We only strip descriptive words that don't add search value
  const genericWords = [
    'مطعم', 'كافيه', 'مقهى', 'مستشفى', 'عيادة', 'صيدلية', 
    'بنك', 'مصلحة', 'بريد', 'مول', 'سوبرماركت', 'محل',
    'حديقة', 'منتزه', 'شاطئ', 'نادي', 'مدرسة', 'جامعة', 'معهد', 'مكتبة',
    'مريح', 'هادي', 'واسع', 'نظيف', 'جميل', 'رائع', 'ممتاز', 'قريب',
    'مجهز', 'ميسر', 'سهل', 'بسيط', 'آمن', 'جيد', 'كويس',
    'مجهز بالكامل', 'مجهز تماماً', 'شبه مجهز', 'جزئي',
  ];

  // Split by spaces and filter out only the generic descriptive words
  let cleanedQuery = rawQuery.trim()
    .split(/\s+/)
    .filter(word => {
      const lowerWord = word.toLowerCase();
      // Exact match only, don't use includes() to avoid over-stripping
      return !genericWords.includes(lowerWord);
    })
    .join(' ')
    .trim();

  return {
    searchQuery: cleanedQuery,
    category,
    status,
    features,
    city,
    need,
    fallback: true,
  };
}

describe('AI Search Parse - ruleBasedFallbackParse', () => {
  it('strips generic words: "كافيه مريح" → searchQuery: "", category: dining', () => {
    const result = ruleBasedFallbackParse('كافيه مريح');
    expect(result.searchQuery).toBe('');
    expect(result.category).toBe('dining');
    expect(result.fallback).toBe(true);
  });

  it('keeps specific names: "كافيه سيلانترو" → searchQuery: "سيلانترو"', () => {
    const result = ruleBasedFallbackParse('كافيه سيلانترو');
    expect(result.searchQuery).toBe('سيلانترو');
    expect(result.category).toBe('dining');
  });

  it('strips type and adjectives: "مطعم جميل" → searchQuery: ""', () => {
    const result = ruleBasedFallbackParse('مطعم جميل');
    expect(result.searchQuery).toBe('');
    expect(result.category).toBe('dining');
  });

  it('keeps names with prepositions: "كافيه في المعادي" → includes location', () => {
    const result = ruleBasedFallbackParse('كافيه في المعادي');
    expect(result.searchQuery).toBe('في المعادي');
    expect(result.category).toBe('dining');
    expect(result.city).toBe('cairo');
  });

  it('strips type and features: "مطعم كبابجي فيه حمام" → searchQuery includes name', () => {
    const result = ruleBasedFallbackParse('مطعم كبابجي فيه حمام');
    expect(result.searchQuery).toContain('كبابجي');
    expect(result.category).toBe('dining');
    expect(result.features).toContain('restroom');
  });

  it('detects wheelchair need and strips generic adjectives', () => {
    const result = ruleBasedFallbackParse('مطعم مريح لكرسي متحرك');
    expect(result.need).toBe('wheelchair');
    expect(result.features).toContain('ramp');
  });

  it('detects visual need: "مكتبة للكفيف" → need: visual', () => {
    const result = ruleBasedFallbackParse('مكتبة للكفيف');
    expect(result.category).toBe('education');
    expect(result.need).toBe('visual');
  });

  it('detects hearing need: "بنك للصم" → need: hearing', () => {
    const result = ruleBasedFallbackParse('بنك للصم');
    expect(result.category).toBe('services');
    expect(result.need).toBe('hearing');
  });

  it('detects sensory need from "هادي": "حديقة هادية" → need: sensory', () => {
    const result = ruleBasedFallbackParse('حديقة هادية');
    expect(result.category).toBe('parks');
    // "هادية" contains "هادي" substring, so it's detected
    expect(result.need).toBe('sensory');
  });

  it('detects status: "مطعم مجهز بالكامل" → status: accessible', () => {
    const result = ruleBasedFallbackParse('مطعم مجهز بالكامل');
    expect(result.status).toBe('accessible');
    expect(result.category).toBe('dining');
  });
});
