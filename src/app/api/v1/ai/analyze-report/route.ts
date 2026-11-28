import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getGeminiClient, GEMINI_MODEL } from '@/lib/gemini';
import { buildReportAnalyzerPrompt, REPORT_ANALYZER_SCHEMA } from '@/lib/ai-prompts';

export const runtime = 'nodejs';

export const AnalyzeReportSchema = z.object({
  reportId: z.string().optional(),
  placeName: z.string().min(1, 'Place name required'),
  currentTier: z.string().optional(),
  currentAttributes: z.record(z.string(), z.unknown()).optional(),
  reportedTier: z.string().min(1, 'Reported tier required'),
  rampOk: z.boolean().nullable().optional(),
  doorOk: z.boolean().nullable().optional(),
  parkingOk: z.boolean().nullable().optional(),
  restroomOk: z.boolean().nullable().optional(),
  comment: z.string().optional().default(''),
  photoAlt: z.string().optional().default(''),
  recentApprovedReportsSummary: z.string().optional(),
});

export interface AnalyzeReportResponse {
  verdict: 'consistent' | 'needs_review' | 'likely_spam';
  reasonAr: string;
  confidenceScore: number;
  recommendation: 'approve' | 'flag' | 'review_manually';
  analysisAr: string;
  fallback?: boolean;
}

export function ruleBasedAnalysisFallback(
  reportedTier: string,
  rampOk?: boolean | null,
  doorOk?: boolean | null,
  comment?: string,
  photoAlt?: string
): AnalyzeReportResponse {
  const isAccessible = reportedTier.includes('كامل') || reportedTier === 'accessible';
  const isNotAccessible = reportedTier.includes('غير') || reportedTier === 'not_accessible';
  const hasNegativeFlags = rampOk === false || doorOk === false;
  const hasPositiveFlags = rampOk === true && doorOk === true;
  const commentText = (comment || '').toLowerCase().trim();
  const photoText = (photoAlt || '').toLowerCase();

  // Spam / gibberish checks
  if (commentText.length > 0 && /^[a-z0-9\s]{1,5}$/i.test(commentText) && !commentText.includes('ok')) {
    return {
      verdict: 'likely_spam',
      reasonAr: 'تعليق مقتضب أو غير ذي مغزى للإتاحة، يُرجح أن يكون عشوائياً.',
      confidenceScore: 80,
      recommendation: 'flag',
      analysisAr: 'تعليق مقتضب أو غير ذي مغزى للإتاحة، يُرجح أن يكون عشوائياً.',
      fallback: true,
    };
  }

  // Contradiction: accessible with negative flags or negative comment
  const hasNegativeWords =
    commentText.includes('درج') ||
    commentText.includes('سلم') ||
    commentText.includes('مكسور') ||
    commentText.includes('ضيق') ||
    commentText.includes('مستحيل') ||
    commentText.includes('صعب');

  if (isAccessible && (hasNegativeFlags || hasNegativeWords)) {
    return {
      verdict: 'needs_review',
      reasonAr: 'تناقض واضح: تم اختيار مجهز بالكامل مع الإشارة إلى وجود عوائق أو سلالم حادة أو تعليق سلبي.',
      confidenceScore: 88,
      recommendation: 'flag',
      analysisAr: 'تنبيه تناقض محتمل: تم تصنيف المكان كمجهز بالكامل مع وجود مؤشرات سلبية في الفحص أو التعليق، يُنصح بالتدقيق قبل الاعتماد.',
      fallback: true,
    };
  }

  // Contradiction: not accessible but user praises ramp or all checks are true
  if (isNotAccessible && (hasPositiveFlags || commentText.includes('ممتاز') || photoText.includes('منحدر سليم'))) {
    return {
      verdict: 'needs_review',
      reasonAr: 'تناقض محتمل: تم اختيار غير مجهز بينما الفحوصات أو الملاحظات تشير إلى توفر المنحدر واتساع الباب.',
      confidenceScore: 82,
      recommendation: 'review_manually',
      analysisAr: 'تناقض محتمل: تم اختيار غير مجهز بينما الفحوصات أو الملاحظات تشير إلى توفر عناصر الإتاحة.',
      fallback: true,
    };
  }

  return {
    verdict: 'consistent',
    reasonAr: 'التقرير منطقي ومتسق ذاتياً ولا تظهر به أي تناقضات بين الخيارات والملاحظات المرفقة.',
    confidenceScore: 92,
    recommendation: 'approve',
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

    const parsed = AnalyzeReportSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid report analysis payload' },
        { status: 400 }
      );
    }

    const {
      placeName,
      currentTier,
      currentAttributes,
      reportedTier,
      rampOk,
      doorOk,
      parkingOk,
      restroomOk,
      comment,
      photoAlt,
      recentApprovedReportsSummary,
    } = parsed.data;

    const gemini = getGeminiClient();
    if (!gemini) {
      return NextResponse.json(ruleBasedAnalysisFallback(reportedTier, rampOk, doorOk, comment, photoAlt));
    }

    const { systemInstruction, prompt } = buildReportAnalyzerPrompt({
      placeName,
      currentTier,
      currentAttributes,
      reportedTier,
      rampOk,
      doorOk,
      parkingOk,
      restroomOk,
      comment,
      photoAlt,
      recentApprovedReportsSummary,
    });

    const response = await gemini.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: REPORT_ANALYZER_SCHEMA,
      },
    });

    const responseText = response.text?.trim();
    if (!responseText) {
      return NextResponse.json(ruleBasedAnalysisFallback(reportedTier, rampOk, doorOk, comment, photoAlt));
    }

    const json = JSON.parse(responseText) as Partial<AnalyzeReportResponse>;
    const verdict = json.verdict || 'needs_review';
    const reasonAr = json.reasonAr || 'تم تحليل التقرير بالذكاء الاصطناعي.';
    const confidenceScore = typeof json.confidenceScore === 'number' ? json.confidenceScore : 85;

    const recommendation =
      verdict === 'consistent' ? 'approve' : verdict === 'likely_spam' ? 'flag' : 'review_manually';

    const result: AnalyzeReportResponse = {
      verdict,
      reasonAr,
      confidenceScore,
      recommendation,
      analysisAr: reasonAr,
    };

    return NextResponse.json(result);
  } catch (error) {
    console.warn('AI report analysis error, using fallback:', error);
    try {
      const body = (await request.clone().json().catch(() => ({}))) as Record<string, unknown>;
      return NextResponse.json(
        ruleBasedAnalysisFallback(
          String(body.reportedTier || 'partial'),
          body.rampOk as boolean | null | undefined,
          body.doorOk as boolean | null | undefined,
          body.comment as string | undefined,
          body.photoAlt as string | undefined
        )
      );
    } catch {
      return NextResponse.json(ruleBasedAnalysisFallback('partial'));
    }
  }
}
