import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getGeminiClient } from '@/lib/gemini';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';
import {
  filterWhisperResponse,
  isWhisperHallucination,
  type WhisperVerboseResponse,
} from '@/lib/voice-search';

export const runtime = 'nodejs';

const MAX_AUDIO_BASE64_LENGTH = 2_800_000; // ~2 MB binary audio

const ALEXANDRIA_WHISPER_PROMPT =
  'بحث في خريطة الإسكندرية: بنك مصر، البنك الأهلي، مستشفى، صيدلية، سوبرماركت، مطعم، كافيه، محطة الرمل، سيدي جابر، الورديان، المنشية، سموحة، ترام، أتوبيس، ميكروباص، جراج.';

const TranscribeRequestSchema = z.object({
  audioBase64: z.string().min(1, 'Audio data required'),
  mimeType: z.string().optional().default('audio/webm'),
  language: z.enum(['ar', 'en']).optional().default('ar'),
});

async function transcribeWithGroqWhisper(
  cleanBase64: string,
  cleanMimeType: string,
  language: 'ar' | 'en'
): Promise<{ transcript: string; noSpeech: boolean } | null> {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (!groqKey) return null;

  const buffer = Buffer.from(cleanBase64, 'base64');
  const ext = cleanMimeType.includes('mp4') ? 'mp4' : 'webm';
  const blob = new Blob([buffer], { type: cleanMimeType });

  const form = new FormData();
  form.append('file', blob, `audio.${ext}`);
  form.append('model', 'whisper-large-v3-turbo');
  form.append('language', language);
  form.append('temperature', '0');
  form.append('response_format', 'verbose_json');
  if (language === 'ar') {
    form.append('prompt', ALEXANDRIA_WHISPER_PROMPT);
  }

  const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${groqKey}` },
    body: form,
  });

  if (!res.ok) {
    throw new Error(`Groq Whisper error ${res.status}`);
  }

  const data = (await res.json()) as WhisperVerboseResponse;
  return filterWhisperResponse(data);
}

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

    // Provider 1: Groq Whisper (whisper-large-v3-turbo)
    try {
      const groqResult = await transcribeWithGroqWhisper(cleanBase64, cleanMimeType, language);
      if (groqResult !== null) {
        return NextResponse.json({
          transcript: groqResult.transcript,
          noSpeech: groqResult.noSpeech,
          provider: 'groq',
        });
      }
    } catch (err) {
      console.warn('Groq Whisper failed, falling back to Gemini:', err instanceof Error ? err.message : err);
    }

    // Provider 2: Gemini (gemini-2.5-flash)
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

    const rawTranscript = response.text?.trim() ?? '';
    const noSpeech = !rawTranscript || isWhisperHallucination(rawTranscript);
    const transcript = noSpeech ? '' : rawTranscript;
    return NextResponse.json({ transcript, noSpeech, provider: 'gemini' });
  } catch (error) {
    console.error('Audio transcription error:', error);
    return NextResponse.json(
      { error: 'Failed to transcribe audio.' },
      { status: 500 }
    );
  }
}
