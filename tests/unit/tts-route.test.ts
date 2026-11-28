import { describe, expect, it, vi, beforeEach } from 'vitest';
import { POST } from '@/app/api/v1/tts/route';

vi.mock('@/lib/mongodb', () => ({
  getMongoDb: vi.fn().mockRejectedValue(new Error('MongoDB simulated offline')),
  ensureTtsCacheIndexes: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('msedge-tts', () => {
  return {
    OUTPUT_FORMAT: {
      AUDIO_24KHZ_48KBITRATE_MONO_MP3: 'audio-24khz-48kbitrate-mono-mp3',
    },
    MsEdgeTTS: class MockMsEdgeTTS {
      setMetadata = vi.fn().mockResolvedValue(undefined);
      toStream = vi.fn().mockImplementation((text: string) => {
        if (text === 'TRIGGER_ERROR') {
          throw new Error('Simulated synthesis failure');
        }
        return {
          audioStream: (async function* () {
            yield Buffer.from('mock-mp3-audio-chunk-1');
            yield Buffer.from('mock-mp3-audio-chunk-2');
          })(),
        };
      });
    },
  };
});

describe('POST /api/v1/tts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects invalid or empty body with 400', async () => {
    const req = new Request('http://localhost/api/v1/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: '' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.fallback).toBe(true);
    expect(data.error).toBeDefined();
  });

  it('synthesizes Arabic text using ar-EG-SalmaNeural and returns base64 MP3', async () => {
    const req = new Request('http://localhost/api/v1/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'مرحباً بكم في طريق', preferredLanguage: 'ar' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.source).toBe('edge-neural-tts');
    expect(data.mimeType).toBe('audio/mpeg');
    expect(typeof data.audioBase64).toBe('string');
    expect(data.audioBase64.length).toBeGreaterThan(0);
  });

  it('synthesizes English text using en-US-JennyNeural', async () => {
    const req = new Request('http://localhost/api/v1/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Welcome to Tareeq accessible map', preferredLanguage: 'en' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.source).toBe('edge-neural-tts');
    expect(data.mimeType).toBe('audio/mpeg');
    expect(data.audioBase64).toBeDefined();
  });

  it('serves cached audio on subsequent identical requests', async () => {
    const text = 'نص للتأكد من عمل الذاكرة المؤقتة';
    const req1 = new Request('http://localhost/api/v1/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, preferredLanguage: 'ar' }),
    });

    const res1 = await POST(req1);
    const data1 = await res1.json();
    expect(data1.source).toBe('edge-neural-tts');

    const req2 = new Request('http://localhost/api/v1/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, preferredLanguage: 'ar' }),
    });

    const res2 = await POST(req2);
    const data2 = await res2.json();
    expect(data2.source).toBe('edge-neural-tts');
    expect(data2.cached).toBe(true);
    expect(data2.audioBase64).toBe(data1.audioBase64);
  });

  it('returns graceful fallback: true when synthesis throws an error', async () => {
    const req = new Request('http://localhost/api/v1/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'TRIGGER_ERROR', preferredLanguage: 'ar' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.fallback).toBe(true);
    expect(data.error).toContain('Simulated synthesis failure');
  });
});
