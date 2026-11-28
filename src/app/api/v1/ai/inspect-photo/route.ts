import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getGeminiClient, GEMINI_MODEL } from '@/lib/gemini';
import { buildPhotoInspectorPrompt, PHOTO_INSPECTOR_SCHEMA } from '@/lib/ai-prompts';
import type { AccessibilityTier } from '@/types/database';

export const runtime = 'nodejs';

const InspectPhotoRequestSchema = z.object({
  photoBase64: z.string().min(1, 'Photo data required'),
  mimeType: z.string().optional().default('image/jpeg'),
});

export interface PhotoInspectResponse {
  altText: string;
  ramp_slope_ok?: boolean | null;
  door_width_ok?: boolean | null;
  suggested_tier?: AccessibilityTier;
  reported_tier?: AccessibilityTier;
  confidenceNote?: string;
  observations_ar?: string;
  fallback?: boolean;
}

export async function POST(request: Request) {
  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = InspectPhotoRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid photo payload' }, { status: 400 });
    }

    const { photoBase64, mimeType } = parsed.data;

    // Remove data URL prefix if present
    const cleanBase64 = photoBase64.replace(/^data:[^;]+;base64,/, '');

    const gemini = getGeminiClient();
    if (!gemini) {
      const fallback: PhotoInspectResponse = {
        altText: 'صورة توضيحية لمدخل المكان والمرافق المتاحة للزوار',
        ramp_slope_ok: true,
        door_width_ok: true,
        suggested_tier: 'partial',
        reported_tier: 'partial',
        confidenceNote: 'تم ضبط القيم التقديرية (مفتاح الذكاء الاصطناعي غير مفعل).',
        observations_ar: 'تم ضبط القيم التقديرية (مفتاح الذكاء الاصطناعي غير مفعل).',
        fallback: true,
      };
      return NextResponse.json(fallback);
    }

    const { systemInstruction, prompt } = buildPhotoInspectorPrompt();

    const response = await gemini.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          inlineData: {
            data: cleanBase64,
            mimeType: mimeType || 'image/jpeg',
          },
        },
        prompt,
      ],
      config: {
        systemInstruction,
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: PHOTO_INSPECTOR_SCHEMA,
      },
    });

    const responseText = response.text?.trim();
    if (!responseText) {
      throw new Error('Empty Gemini Vision response');
    }

    const json = JSON.parse(responseText) as Partial<PhotoInspectResponse>;
    const tier = json.suggested_tier || json.reported_tier || 'partial';
    const note = json.confidenceNote || json.observations_ar || 'تم فحص صورة المكان وتوليد الوصف بنجاح.';

    const result: PhotoInspectResponse = {
      altText: json.altText || 'صورة توضيحية لمدخل ومرافق المكان',
      ramp_slope_ok: json.ramp_slope_ok !== undefined ? json.ramp_slope_ok : null,
      door_width_ok: json.door_width_ok !== undefined ? json.door_width_ok : null,
      suggested_tier: tier,
      reported_tier: tier,
      confidenceNote: note,
      observations_ar: note,
    };

    return NextResponse.json(result);
  } catch (error) {
    console.warn('AI inspect photo error, using fallback:', error);
    const fallback: PhotoInspectResponse = {
      altText: 'صورة توضيحية لمدخل ومرافق المكان',
      ramp_slope_ok: true,
      door_width_ok: true,
      suggested_tier: 'partial',
      reported_tier: 'partial',
      confidenceNote: 'تم استخدام التحليل التقديري بسبب تعذر الاتصال بالذكاء الاصطناعي.',
      observations_ar: 'تم استخدام التحليل التقديري بسبب تعذر الاتصال بالذكاء الاصطناعي.',
      fallback: true,
    };
    return NextResponse.json(fallback);
  }
}
