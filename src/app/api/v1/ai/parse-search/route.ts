import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getGeminiClient, GEMINI_MODEL } from '@/lib/gemini';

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
  if (q.includes('إسكندرية') || q.includes('اسكندرية') || q.includes('سموحة') || q.includes('الرمل') || q.includes('الشاطبي')) {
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

  return {
    searchQuery: rawQuery.trim(),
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

    const prompt = `You are an expert natural language query parser for "طريق (Tareeq)", an accessible spatial map application in Egypt.
Parse the following Arabic user search query into structured search parameters:
User query: "${query}"

Respond strictly with valid JSON with these keys:
{
  "searchQuery": string (cleaned keyword for place names or specific neighborhood, without generic filter words),
  "category": "health" | "dining" | "services" | "shopping" | "parks" | "education" | "general" | "all",
  "status": "accessible" | "partial" | "all",
  "features": array of strings from ["ramp", "restroom", "parking", "kids"],
  "city": "alexandria" | "cairo" | "all",
  "need": "wheelchair" | "visual" | "hearing" | "sensory" | "all"
}`;

    const response = await gemini.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const responseText = response.text?.trim();
    if (!responseText) {
      return NextResponse.json(ruleBasedFallbackParse(query));
    }

    try {
      const json = JSON.parse(responseText) as Partial<ParsedSearchResponse>;
      const result: ParsedSearchResponse = {
        searchQuery: json.searchQuery || query,
        category: json.category || 'all',
        status: json.status || 'all',
        features: Array.isArray(json.features) ? json.features : [],
        city: json.city || 'all',
        need: json.need || 'all',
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
