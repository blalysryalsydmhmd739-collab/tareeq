import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getGeminiClient, GEMINI_MODEL } from '@/lib/gemini';
import { getMongoDb, ensureAiSummariesIndexes } from '@/lib/mongodb';
import { buildPlaceSummarizerPrompt } from '@/lib/ai-prompts';
import { normalizeArabicForSpeech } from '@/lib/arabic-speech-normalizer';

export const runtime = 'nodejs';

const SummarizePlaceRequestSchema = z.object({
  placeId: z.string().min(1, 'placeId required'),
  placeName: z.string().min(1, 'placeName required'),
  tier: z.string().optional().default('مجهز'),
  features: z.array(z.string()).optional().default([]),
  need: z.enum(['wheelchair', 'visual', 'hearing', 'sensory', 'all']).optional().default('all'),
  reviews: z.array(z.string()).optional().default([]),
  dbFields: z
    .object({
      has_ramp: z.boolean().optional(),
      has_elevator: z.boolean().optional(),
      has_restroom: z.boolean().optional(),
      has_parking: z.boolean().optional(),
      has_sign_language_or_written_support: z.boolean().optional(),
      has_visual_signage: z.boolean().optional(),
      is_sensory_quiet: z.boolean().optional(),
      kids_friendly: z.boolean().optional(),
    })
    .optional(),
  parkingInfo: z
    .object({
      totalSpots: z.number().optional(),
      availableSpots: z.number().optional(),
      isCovered: z.boolean().optional(),
      maxHeightCm: z.number().nullable().optional(),
      distanceM: z.number().nullable().optional(),
    })
    .optional(),
  transitInfo: z
    .object({
      routeNumber: z.string().optional(),
      boardingStopName: z.string().optional(),
      walkDistanceM: z.number().optional(),
    })
    .optional(),
});

export interface PlaceSummaryResponse {
  summary: string;
  spokenSummary?: string;
  source: 'gemini' | 'fallback';
  cached?: boolean;
}

function generateRuleBasedSummary(
  placeName: string,
  tier: string,
  features: string[],
  need: string,
  parkingInfo?: { availableSpots?: number; distanceM?: number | null },
  transitInfo?: { routeNumber?: string; walkDistanceM?: number }
): string {
  const featText = features.length > 0 ? features.join(' و') : 'المرافق الأساسية';

  if (need === 'wheelchair') {
    const parkText = parkingInfo?.distanceM ? ` وموقف سيارات على بُعد ${parkingInfo.distanceM} متر` : '';
    return `${placeName} مصنف كـ "${tier}" ويوفر مساراً مستوياً مع ${featText}${parkText}. تتوفر به سهولة حركة للكراسي المتحركة مع ممرات مريحة ودخول سلس.`;
  }

  if (need === 'visual') {
    return `${placeName} مصنف كـ "${tier}"، ويمتاز بمدخل آمن خالٍ من العوائق المرتفعة مع توفر ${featText}. يُنصح بالاستعانة بالتوجيه الصوتي للوصول المباشر والتحرك بأمان.`;
  }

  if (need === 'hearing') {
    return `${placeName} مصنف كـ "${tier}" ويوفر لوحات إرشادية بصرية واضحة لدعم التواصل وسهولة التعرف على المسارات. يمكن الوصول إلى ${featText} ومتابعة الخدمة بوضوح بصري تام.`;
  }

  if (need === 'sensory') {
    return `${placeName} يتميز بأجواء مريحة ومصنف كـ "${tier}" في خريطة طريق. يوفر بيئة منخفضة الضوضاء نسبياً مع ${featText} لضمان زيارة هادئة وغير مزدحمة.`;
  }

  const transitText = transitInfo?.routeNumber ? ` بالقرب من خط ${transitInfo.routeNumber}` : '';
  return `${placeName} مصنف كـ "${tier}" في خريطة طريق${transitText}. يتميز بتوفر ${featText} لضمان تجربة زيارة مريحة وشاملة للجميع.`;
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

    const { placeId, placeName, tier, features, need, reviews, dbFields, parkingInfo, transitInfo } = parsed.data;
    const cacheKey = `${placeId}:${need}`;

    // 1. Check in-memory cache
    const memSummary = memorySummaries.get(cacheKey);
    if (memSummary) {
      return NextResponse.json({
        summary: memSummary,
        spokenSummary: normalizeArabicForSpeech(memSummary),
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
            spokenSummary: normalizeArabicForSpeech(cached.summary),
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
      const fallbackSummary = generateRuleBasedSummary(placeName, tier, features, need, parkingInfo, transitInfo);
      return NextResponse.json({
        summary: fallbackSummary,
        spokenSummary: normalizeArabicForSpeech(fallbackSummary),
        source: 'fallback',
      });
    }

    const { systemInstruction, prompt } = buildPlaceSummarizerPrompt({
      placeName,
      tier,
      features,
      need,
      reviews,
      dbFields,
      parkingInfo,
      transitInfo,
    });

    const response = await gemini.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.25,
      },
    });

    const summaryText = response.text?.trim();
    const finalSummary = summaryText || generateRuleBasedSummary(placeName, tier, features, need, parkingInfo, transitInfo);

    // Save in memory
    memorySummaries.set(cacheKey, finalSummary);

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
              summary: finalSummary,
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
      summary: finalSummary,
      spokenSummary: normalizeArabicForSpeech(finalSummary),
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
        spokenSummary: normalizeArabicForSpeech(fallbackSummary),
        source: 'fallback',
      });
    } catch {
      const defaultSummary = 'المكان مجهز لاستقبال الزوار وتتوفر به المرافق الأساسية.';
      return NextResponse.json({
        summary: defaultSummary,
        spokenSummary: normalizeArabicForSpeech(defaultSummary),
        source: 'fallback',
      });
    }
  }
}
