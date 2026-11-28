import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getGeminiClient, GEMINI_MODEL } from '@/lib/gemini';
import { getMongoDb, ensureAiSummariesIndexes } from '@/lib/mongodb';

export const runtime = 'nodejs';

const SummarizePlaceRequestSchema = z.object({
  placeId: z.string().min(1, 'placeId required'),
  placeName: z.string().min(1, 'placeName required'),
  tier: z.string().optional().default('مجهز'),
  features: z.array(z.string()).optional().default([]),
  need: z.enum(['wheelchair', 'visual', 'hearing', 'sensory', 'all']).optional().default('all'),
  reviews: z.array(z.string()).optional().default([]),
});

export interface PlaceSummaryResponse {
  summary: string;
  source: 'gemini' | 'fallback';
  cached?: boolean;
}

function generateRuleBasedSummary(
  placeName: string,
  tier: string,
  features: string[],
  need: string
): string {
  const featText = features.length > 0 ? features.join(' و') : 'المرافق الأساسية';
  if (need === 'wheelchair') {
    return `${placeName} مصنف كـ "${tier}". يوفر سهولة في حركة الكراسي المتحركة مع ${featText}، مما يجعله مناسباً للتنقل السلس.`;
  }
  if (need === 'visual') {
    return `${placeName} مصنف كـ "${tier}". المسارات الداخلية واضحة مع توفر ${featText}، ويُنصح بالاستعانة بالتوجيه الصوتي للوصول المباشر.`;
  }
  if (need === 'hearing') {
    return `${placeName} مصنف كـ "${tier}". تتوفر به لوحات إرشادية وتواصل كتابي مناسب، مع إمكانية الوصول إلى ${featText} بكل وضوح بصري.`;
  }
  if (need === 'sensory') {
    return `${placeName} يوفر أجواء مناسبة ومصنف كـ "${tier}". يحتوي على ${featText} في بيئة مريحة وخالية من الازدحام الشديد.`;
  }
  return `${placeName} مصنف كـ "${tier}" في خريطة طريق. يتميز بتوفر ${featText} لضمان تجربة زيارة مريحة وشاملة للجميع.`;
}

// In-memory fallback cache
const memorySummaries = new Map<string, string>();

export async function POST(request: Request) {
  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = SummarizePlaceRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid request' }, { status: 400 });
    }

    const { placeId, placeName, tier, features, need, reviews } = parsed.data;
    const cacheKey = `${placeId}:${need}`;

    // 1. Check in-memory cache
    const memSummary = memorySummaries.get(cacheKey);
    if (memSummary) {
      return NextResponse.json({
        summary: memSummary,
        source: 'gemini',
        cached: true,
      });
    }

    // 2. Check MongoDB ai_summaries (if configured)
    let mongoDbAvailable = false;
    try {
      if (process.env.MONGODB_URI) {
        const db = await getMongoDb();
        mongoDbAvailable = true;
        const cached = await db.collection<{ summary: string }>('ai_summaries').findOne({ key: cacheKey });
        if (cached?.summary) {
          memorySummaries.set(cacheKey, cached.summary);
          return NextResponse.json({
            summary: cached.summary,
            source: 'gemini',
            cached: true,
          });
        }
      }
    } catch {
      // Ignore Mongo error
    }

    // 3. Generate summary via Gemini API
    const gemini = getGeminiClient();
    if (!gemini) {
      const fallbackSummary = generateRuleBasedSummary(placeName, tier, features, need);
      return NextResponse.json({
        summary: fallbackSummary,
        source: 'fallback',
      });
    }

    const prompt = `You are the empathetic, precise accessibility guide for "طريق (Tareeq)", an accessible spatial map platform in Egypt.
Create an accurate, natural 2-sentence Arabic summary of the accessibility experience of the following venue tailored specifically to the user's disability profile:
- Venue Name: "${placeName}"
- Classification Tier: "${tier}"
- Accessibility Features: ${features.join(', ') || 'غير محدد'}
- Disability Profile (Need): "${need}" (wheelchair / visual / hearing / sensory / all)
- User Reviews: ${reviews.join(' | ') || 'لا توجد مراجعات حالياً'}

Rules:
- Strictly exactly 2 sentences in natural, human Arabic (لهجة فصحى بسيطة وودودة ومحترمة).
- Focus on practical accessibility tips relevant to the user's specific need (e.g. ramp gradient, door width, lighting, acoustics, audio landmarks).
- Do not add any preamble, markdown asterisks, or quotes. Output plain text Arabic only.`;

    const response = await gemini.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
    });

    const summary = response.text?.trim() || generateRuleBasedSummary(placeName, tier, features, need);

    // Save in memory
    memorySummaries.set(cacheKey, summary);

    // Save in MongoDB (24-hour TTL)
    if (mongoDbAvailable) {
      try {
        const db = await getMongoDb();
        await ensureAiSummariesIndexes(db);
        await db.collection('ai_summaries').updateOne(
          { key: cacheKey },
          {
            $set: {
              key: cacheKey,
              placeId,
              placeName,
              need,
              summary,
              createdAt: new Date(),
            },
          },
          { upsert: true }
        );
      } catch {
        // Safe to ignore Mongo write errors
      }
    }

    return NextResponse.json({
      summary,
      source: 'gemini',
    });
  } catch (error) {
    console.warn('AI summarize place error, using fallback:', error);
    try {
      const body = (await request.clone().json().catch(() => ({}))) as Record<string, unknown>;
      const fallbackSummary = generateRuleBasedSummary(
        String(body.placeName || 'المكان'),
        String(body.tier || 'مجهز'),
        Array.isArray(body.features) ? (body.features as string[]) : [],
        String(body.need || 'all')
      );
      return NextResponse.json({
        summary: fallbackSummary,
        source: 'fallback',
      });
    } catch {
      return NextResponse.json({
        summary: 'المكان مجهز لاستقبال الزوار وتتوفر به المرافق الأساسية.',
        source: 'fallback',
      });
    }
  }
}
