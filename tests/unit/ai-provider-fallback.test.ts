import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateStructuredWithFallback } from '@/lib/ai-provider';
import * as geminiModule from '@/lib/gemini';

describe('generateStructuredWithFallback', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    delete process.env.GROQ_API_KEY;
  });

  it('fails over to Groq when Gemini throws 429 RESOURCE_EXHAUSTED', async () => {
    vi.spyOn(geminiModule, 'getGeminiClient').mockReturnValue({
      models: {
        generateContent: vi.fn().mockRejectedValue(new Error('429 RESOURCE_EXHAUSTED')),
      },
    } as unknown as ReturnType<typeof geminiModule.getGeminiClient>);

    process.env.GROQ_API_KEY = 'test-groq-key';
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify({ query: 'مستشفى', ok: true }) } }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateStructuredWithFallback({
      systemInstruction: 'Return JSON',
      prompt: 'test',
      ruleBasedFallback: () => ({ query: 'fallback', ok: false }),
    });

    expect(result.provider).toBe('groq');
    expect(result.fallback).toBe(false);
    expect(result.data).toEqual({ query: 'مستشفى', ok: true });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.groq.com/openai/v1/chat/completions',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('falls back to deterministic rule-based output when both Gemini and Groq fail', async () => {
    vi.spyOn(geminiModule, 'getGeminiClient').mockReturnValue({
      models: {
        generateContent: vi.fn().mockRejectedValue(new Error('429 quota exceeded')),
      },
    } as unknown as ReturnType<typeof geminiModule.getGeminiClient>);

    process.env.GROQ_API_KEY = 'test-groq-key';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
      })
    );

    const result = await generateStructuredWithFallback({
      systemInstruction: 'Return JSON',
      prompt: 'test',
      ruleBasedFallback: () => ({ query: 'rule-based', ok: true }),
    });

    expect(result.provider).toBe('rule-based');
    expect(result.fallback).toBe(true);
    expect(result.data).toEqual({ query: 'rule-based', ok: true });
  });
});
