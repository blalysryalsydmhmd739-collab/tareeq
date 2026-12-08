import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getGeminiClient } from '@/lib/gemini';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

export const runtime = 'nodejs';

const MAX_AUDIO_BASE64_LENGTH = 2_800_000; // ~2 MB binary audio

const TranscribeRequestSchema = z.object({
  audioBase64: z.string().min(1, 'Audio data required'),
  mimeType: z.string().optional().default('audio/webm'),
  language: z.enum(['ar', 'en']).optional().default('ar'),
});

export async function POST(request: Request) {
  try {
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      'anonymous';
    const rate = await checkRateLimit(`ai:transcribe:${ip}`, 20, 60);
    if (!rate.allowed) {
      return rateLimitExceededResponse(rate.retryAfterSeconds);
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = TranscribeRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid audio payload' },
        { status: 400 }
      );
    }

    const { audioBase64, mimeType, language } = parsed.data;
    const cleanBase64 = audioBase64.replace(/^data:.*?;base64,/, '');
    if (cleanBase64.length > MAX_AUDIO_BASE64_LENGTH) {
      return NextResponse.json(
        { error: 'Audio clip exceeds maximum allowed size (2MB).' },
        { status: 413 }
      );
    }

    const cleanMimeType = (mimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm';

    const gemini = getGeminiClient();
    if (!gemini) {
      return NextResponse.json(
        { error: 'Speech transcription service is not configured.' },
        { status: 503 }
      );
    }

    const langHint =
      language === 'en'
        ? 'English'
        : 'Egyptian Arabic (العامية المصرية) or Modern Standard Arabic, especially Alexandria transit, streets, hospitals, cafes, and accessible places';

    const response = await gemini.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          inlineData: {
            data: cleanBase64,
            mimeType: cleanMimeType,
          },
        },
        `Transcribe the spoken ${langHint} search query in this audio clip. Return ONLY the transcribed search text with no quotes, punctuation, or extra commentary. If the audio is silent or unintelligible, return an empty string.`,
      ],
      config: {
        temperature: 0,
      },
    });

    const transcript = response.text?.trim() ?? '';
    return NextResponse.json({ transcript });
  } catch (error) {
    console.error('Audio transcription error:', error);
    return NextResponse.json(
      { error: 'Failed to transcribe audio.' },
      { status: 500 }
    );
  }
}
