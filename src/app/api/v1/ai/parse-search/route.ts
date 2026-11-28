import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getGeminiClient, GEMINI_MODEL } from '@/lib/gemini';
import { buildSearchParserPrompt, SEARCH_PARSER_SCHEMA } from '@/lib/ai-prompts';

export const runtime = 'nodejs';

const ParseSearchRequestSchema = z.object({
  query: z.string().min(1, 'Query cannot be empty').max(300, 'Query too long'),
});

export interface ParsedSearchResponse {
  searchQuery: string;
  category: 'health' | 'dining' | 'services' | 'shopping' | 'parks' | 'education' | 'general' | 'all';
  status: 'accessible' | 'partial' | 'all';
  features: ('ramp' | 'restroom' | 'parking' | 'kids')[];
  city: 'alexandria' | 'cairo' | 'all';
  need: 'wheelchair' | 'visual' | 'hearing' | 'sensory' | 'all';
  fallback?: boolean;
}

function normalizeCity(rawCity?: string): 'alexandria' | 'cairo' | 'all' {
  if (!rawCity) return 'all';
  const c = rawCity.toLowerCase().trim();
  if (c === 'alexandria' || c.includes('إسكندرية') || c.includes('اسكندرية') || c.includes('alex')) {
    return 'alexandria';
  }
  if (c === 'cairo' || c.includes('قاهرة') || c.includes('القاهرة')) {
    return 'cairo';
  }
  return 'all';
}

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
  const cleanedQuery = rawQuery.trim()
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

export async function POST(request: Request) {
  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = ParseSearchRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid query' }, { status: 400 });
    }

    const { query } = parsed.data;
    const gemini = getGeminiClient();

    if (!gemini) {
      return NextResponse.json(ruleBasedFallbackParse(query));
    }

    const { systemInstruction, prompt } = buildSearchParserPrompt(query);

    const response = await gemini.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: SEARCH_PARSER_SCHEMA,
      },
    });

    const responseText = response.text?.trim();
    if (!responseText) {
      return NextResponse.json(ruleBasedFallbackParse(query));
    }

    try {
      const json = JSON.parse(responseText) as Partial<ParsedSearchResponse>;
      const result: ParsedSearchResponse = {
        searchQuery: json.searchQuery !== undefined ? json.searchQuery : query,
        category: (json.category as ParsedSearchResponse['category']) || 'all',
        status: (json.status as ParsedSearchResponse['status']) || 'all',
        features: Array.isArray(json.features) ? json.features : [],
        city: normalizeCity(json.city),
        need: (json.need as ParsedSearchResponse['need']) || 'all',
      };
      return NextResponse.json(result);
    } catch {
      return NextResponse.json(ruleBasedFallbackParse(query));
    }
  } catch (error) {
    console.warn('AI search parse error, using fallback:', error);
    try {
      const body = await request.clone().json().catch(() => ({ query: '' }));
      return NextResponse.json(ruleBasedFallbackParse(body.query || ''));
    } catch {
      return NextResponse.json(ruleBasedFallbackParse(''));
    }
  }
}
