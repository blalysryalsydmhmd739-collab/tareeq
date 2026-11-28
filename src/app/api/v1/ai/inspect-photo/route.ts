import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getGeminiClient, GEMINI_MODEL } from '@/lib/gemini';

export const runtime = 'nodejs';

const InspectPhotoRequestSchema = z.object({
  photoBase64: z.string().min(1, 'Photo data required'),
  mimeType: z.string().optional().default('image/jpeg'),
});

export interface PhotoInspectResponse {
  altText: string;
  ramp_slope_ok?: boolean | null;
  door_width_ok?: boolean | null;
  reported_tier?: 'accessible' | 'partial' | 'not_accessible';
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
        altText: 'صورة توضيحية لمدخل المكان والمرافق المتاحة',
        ramp_slope_ok: true,
        door_width_ok: true,
        reported_tier: 'partial',
        observations_ar: 'تم ضبط القيم التقديرية (مفتاح الذكاء الاصطناعي غير مفعل).',
        fallback: true,
      };
      return NextResponse.json(fallback);
    }

    const prompt = `You are an expert accessibility auditor for "طريق (Tareeq)", an accessible spatial map platform in Egypt.
Analyze this photo of a venue entrance, sidewalk, ramp, or interior for accessibility by People of Determination.
Provide:
1. "altText": A detailed, objective Arabic description of physical accessibility elements (e.g. ramps, curb cuts, steps, doors, parking spaces, handrails) suitable for blind screen-reader users (WCAG 1.1.1 compliant).
2. "ramp_slope_ok": boolean or null (true if ramp appears gentle <= 1:12 slope and safe, false if too steep/broken/hazardous, null if no ramp in photo).
3. "door_width_ok": boolean or null (true if doorway/gate appears >= 85cm wide for wheelchairs, false if narrow/turnstile/blocked).
4. "reported_tier": "accessible" | "partial" | "not_accessible".
5. "observations_ar": A concise 1-sentence Arabic summary of the accessibility state.

Respond strictly with valid JSON.`;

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
        responseMimeType: 'application/json',
      },
    });

    const responseText = response.text?.trim();
    if (!responseText) {
      throw new Error('Empty Gemini Vision response');
    }

    const json = JSON.parse(responseText) as PhotoInspectResponse;
    const result: PhotoInspectResponse = {
      altText: json.altText || 'صورة توضيحية لمدخل المكان ومرافقه',
      ramp_slope_ok: json.ramp_slope_ok !== undefined ? json.ramp_slope_ok : null,
      door_width_ok: json.door_width_ok !== undefined ? json.door_width_ok : null,
      reported_tier: json.reported_tier || 'partial',
      observations_ar: json.observations_ar || 'تم فحص صورة المكان وتوليد الوصف بنجاح.',
    };

    return NextResponse.json(result);
  } catch (error) {
    console.warn('AI inspect photo error, using fallback:', error);
    const fallback: PhotoInspectResponse = {
      altText: 'صورة توضيحية لمدخل ومرافق المكان',
      ramp_slope_ok: true,
      door_width_ok: true,
      reported_tier: 'partial',
      fallback: true,
    };
    return NextResponse.json(fallback);
  }
}
