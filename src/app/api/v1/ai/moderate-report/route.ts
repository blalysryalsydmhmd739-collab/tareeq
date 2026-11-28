import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getGeminiClient, GEMINI_MODEL } from '@/lib/gemini';

export const runtime = 'nodejs';

const ModerateReportSchema = z.object({
  reportId: z.string().optional(),
  placeName: z.string().min(1, 'Place name required'),
  reportedTier: z.string().min(1, 'Reported tier required'),
  rampOk: z.boolean().nullable().optional(),
  doorOk: z.boolean().nullable().optional(),
  parkingOk: z.boolean().nullable().optional(),
  restroomOk: z.boolean().nullable().optional(),
  comment: z.string().optional().default(''),
  photoAlt: z.string().optional().default(''),
});

export interface ModerateReportResponse {
  recommendation: 'approve' | 'flag' | 'review_manually';
  confidenceScore: number;
  analysisAr: string;
  fallback?: boolean;
}

function ruleBasedModerationFallback(
  reportedTier: string,
  rampOk?: boolean | null,
  doorOk?: boolean | null,
  comment?: string
): ModerateReportResponse {
  const isAccessible = reportedTier.includes('كامل') || reportedTier === 'accessible';
  const hasNegativeFlags = rampOk === false || doorOk === false;
  const commentText = (comment || '').toLowerCase();
  const hasNegativeComment = commentText.includes('سيء') || commentText.includes('صعب') || commentText.includes('مكسور') || commentText.includes('مغلق');

  if (isAccessible && (hasNegativeFlags || hasNegativeComment)) {
    return {
      recommendation: 'flag',
      confidenceScore: 85,
      analysisAr: 'تنبيه تناقض محتمل: تم تصنيف المكان كمجهز بالكامل مع وجود مؤشرات سلبية في الفحص أو التعليق، يُنصح بالتدقيق قبل الاعتماد.',
      fallback: true,
    };
  }

  return {
    recommendation: 'approve',
    confidenceScore: 90,
    analysisAr: 'التقرير يبدو متناسقاً: لا توجد تناقضات واضحة بين تصنيف المكان والمؤشرات المسجلة.',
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

    const parsed = ModerateReportSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid moderation payload' }, { status: 400 });
    }

    const { placeName, reportedTier, rampOk, doorOk, parkingOk, restroomOk, comment, photoAlt } = parsed.data;

    const gemini = getGeminiClient();
    if (!gemini) {
      return NextResponse.json(ruleBasedModerationFallback(reportedTier, rampOk, doorOk, comment));
    }

    const prompt = `You are an AI moderation assistant for "طريق (Tareeq)", reviewing community accessibility field reports.
Evaluate the consistency and reliability of this report:
- Venue: "${placeName}"
- Reported Tier: "${reportedTier}"
- Ramp compliant: ${rampOk ?? 'not reported'}
- Door width compliant: ${doorOk ?? 'not reported'}
- Accessible parking compliant: ${parkingOk ?? 'not reported'}
- Accessible restroom compliant: ${restroomOk ?? 'not reported'}
- User Comment: "${comment || 'no comment'}"
- Photo Alt text: "${photoAlt || 'no photo'}"

Task:
Determine whether the reported tier aligns logically with the checklist features and comments.
Flag any contradictions (e.g. marking "fully accessible" while complaining about broken ramps or narrow steps).

Respond strictly in valid JSON:
{
  "recommendation": "approve" | "flag" | "review_manually",
  "confidenceScore": integer between 0 and 100,
  "analysisAr": concise 1-2 sentence Arabic analysis explaining your reasoning to the human moderator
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
      return NextResponse.json(ruleBasedModerationFallback(reportedTier, rampOk, doorOk, comment));
    }

    const json = JSON.parse(responseText) as Partial<ModerateReportResponse>;
    const result: ModerateReportResponse = {
      recommendation: json.recommendation || 'review_manually',
      confidenceScore: typeof json.confidenceScore === 'number' ? json.confidenceScore : 85,
      analysisAr: json.analysisAr || 'تم تحليل التقرير بواسطة الذكاء الاصطناعي.',
    };

    return NextResponse.json(result);
  } catch (error) {
    console.warn('AI moderation error, using fallback:', error);
    try {
      const body = (await request.clone().json().catch(() => ({}))) as Record<string, unknown>;
      return NextResponse.json(
        ruleBasedModerationFallback(
          String(body.reportedTier || 'partial'),
          body.rampOk as boolean | null | undefined,
          body.doorOk as boolean | null | undefined,
          body.comment as string | undefined
        )
      );
    } catch {
      return NextResponse.json(ruleBasedModerationFallback('partial'));
    }
  }
}
