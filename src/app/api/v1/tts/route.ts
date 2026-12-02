import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { z } from 'zod';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { getMongoDb, ensureTtsCacheIndexes } from '@/lib/mongodb';

export const runtime = 'nodejs';

const TtsRequestSchema = z.object({
  text: z.string().min(1, 'Text cannot be empty').max(3000, 'Text exceeds maximum length'),
  lang: z.string().optional(),
  preferredLanguage: z.string().optional(),
});

export interface TtsResponseSuccess {
  audioBase64: string;
  mimeType: 'audio/mpeg';
  source: 'edge-neural-tts';
  cached?: boolean;
}

export interface TtsResponseFallback {
  fallback: true;
  error?: string;
}

// In-memory fallback cache for fast responses even when MongoDB is offline
const memoryCache = new Map<string, { audioBase64: string; createdAt: number }>();
const MAX_MEMORY_CACHE_ITEMS = 150;

function computeCacheKey(voice: string, text: string): string {
  return crypto.createHash('sha256').update(`${voice}:${text}`).digest('hex');
}

export async function synthesizeAudio(text: string, voice: string): Promise<string> {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const { audioStream } = tts.toStream(text);

  const chunks: Buffer[] = [];
  for await (const chunk of audioStream) {
    chunks.push(Buffer.from(chunk));
  }

  const audioBuffer = Buffer.concat(chunks);
  if (audioBuffer.length === 0) {
    throw new Error('Edge TTS generated empty audio');
  }

  return audioBuffer.toString('base64');
}

export async function POST(request: Request) {
  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ fallback: true, error: 'Invalid JSON body' }, { status: 400 });
    }

    const parseResult = TtsRequestSchema.safeParse(rawBody);
    if (!parseResult.success) {
      return NextResponse.json(
        { fallback: true, error: parseResult.error.issues[0]?.message ?? 'Invalid request' },
        { status: 400 }
      );
    }

    const { text, lang, preferredLanguage } = parseResult.data;
    const selectedLang = (lang || preferredLanguage || 'ar').toLowerCase();

    // Egyptian Arabic voice for Arabic, natural English voice for English
    const voice = selectedLang.startsWith('en')
      ? 'en-US-JennyNeural'
      : 'ar-EG-SalmaNeural';

    const cacheKey = computeCacheKey(voice, text);

    // 1. Check in-memory fast cache
    const memHit = memoryCache.get(cacheKey);
    if (memHit) {
      const response: TtsResponseSuccess = {
        audioBase64: memHit.audioBase64,
        mimeType: 'audio/mpeg',
        source: 'edge-neural-tts',
        cached: true,
      };
      return NextResponse.json(response);
    }

    // 2. Check MongoDB tts_cache (if configured)
    let mongoDbAvailable = false;
    try {
      if (process.env.MONGODB_URI) {
        const db = await getMongoDb();
        mongoDbAvailable = true;
        const cachedDoc = await db.collection<{ audioBase64: string }>('tts_cache').findOne({ key: cacheKey });
        if (cachedDoc?.audioBase64) {
          // Store in memory cache for even faster subsequent reads
          memoryCache.set(cacheKey, { audioBase64: cachedDoc.audioBase64, createdAt: Date.now() });

          const response: TtsResponseSuccess = {
            audioBase64: cachedDoc.audioBase64,
            mimeType: 'audio/mpeg',
            source: 'edge-neural-tts',
            cached: true,
          };
          return NextResponse.json(response, {
            headers: {
              'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800',
            },
          });
        }
      }
    } catch {
      // Graceful fallback on MongoDB connectivity failure
    }

    // 3. Synthesize via Microsoft Edge Neural TTS
    let audioBase64: string;
    try {
      audioBase64 = await synthesizeAudio(text, voice);
    } catch (synthError) {
      console.warn('Edge Neural TTS synthesis failed, returning fallback:', synthError);
      const fallbackResponse: TtsResponseFallback = {
        fallback: true,
        error: synthError instanceof Error ? synthError.message : 'Synthesis failed',
      };
      return NextResponse.json(fallbackResponse, { status: 200 });
    }

    // 4. Save to in-memory cache
    if (memoryCache.size >= MAX_MEMORY_CACHE_ITEMS) {
      const firstKey = memoryCache.keys().next().value;
      if (firstKey) memoryCache.delete(firstKey);
    }
    memoryCache.set(cacheKey, { audioBase64, createdAt: Date.now() });

    // 5. Save to MongoDB tts_cache with 30-day TTL (if available)
    if (mongoDbAvailable) {
      try {
        const db = await getMongoDb();
        await ensureTtsCacheIndexes(db);
        await db.collection('tts_cache').updateOne(
          { key: cacheKey },
          {
            $set: {
              key: cacheKey,
              text,
              voice,
              audioBase64,
              mimeType: 'audio/mpeg',
              createdAt: new Date(),
            },
          },
          { upsert: true }
        );
      } catch {
        // Safe to ignore Mongo write errors
      }
    }

    const response: TtsResponseSuccess = {
      audioBase64,
      mimeType: 'audio/mpeg',
      source: 'edge-neural-tts',
    };

    return NextResponse.json(response);
  } catch (err) {
    console.error('Unhandled TTS route error:', err);
    const fallbackResponse: TtsResponseFallback = {
      fallback: true,
      error: err instanceof Error ? err.message : 'Internal TTS error',
    };
    return NextResponse.json(fallbackResponse, { status: 200 });
  }
}
