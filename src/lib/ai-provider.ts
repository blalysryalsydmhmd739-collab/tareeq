import { getGeminiClient, GEMINI_MODEL } from '@/lib/gemini';

export type AIProviderName = 'gemini' | 'groq' | 'rule-based';

export interface StructuredFallbackOptions<T> {
  systemInstruction: string;
  prompt: string;
  contents?: unknown;
  skipGroq?: boolean;
  rawText?: boolean;
  responseSchema?: unknown;
  temperature?: number;
  timeoutMs?: number;
  ruleBasedFallback: () => T;
}

export interface StructuredFallbackResult<T> {
  data: T;
  provider: AIProviderName;
  fallback: boolean;
}

function assertServerOnly() {
  if (typeof window !== 'undefined') {
    throw new Error('ai-provider.ts must only be executed on the server');
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function callGroqStructured<T>(
  systemInstruction: string,
  prompt: string,
  temperature: number,
  timeoutMs: number,
  rawText = false
): Promise<T | null> {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (!groqKey) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature,
        ...(rawText ? {} : { response_format: { type: 'json_object' } }),
        messages: [
          {
            role: 'system',
            content: rawText ? systemInstruction : `${systemInstruction}\nReturn valid JSON only.`,
          },
          { role: 'user', content: prompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Groq API error ${res.status}`);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content?.trim();
    if (!content) return null;
    return (rawText ? content : JSON.parse(content)) as T;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Unified server-only AI fallback chain:
 * 1. Google Gemini (@google/genai)
 * 2. Groq Free Tier (llama-3.3-70b-versatile)
 * 3. Deterministic rule-based fallback
 */
export async function generateStructuredWithFallback<T>(
  options: StructuredFallbackOptions<T>
): Promise<StructuredFallbackResult<T>> {
  assertServerOnly();

  const timeoutMs = options.timeoutMs ?? 4000;
  const temperature = options.temperature ?? 0.2;

  const gemini = getGeminiClient();
  if (gemini) {
    try {
      const response = await withTimeout(
        gemini.models.generateContent({
          model: GEMINI_MODEL,
          contents: (options.contents ?? options.prompt) as string,
          config: {
            systemInstruction: options.systemInstruction,
            temperature,
            ...(options.rawText ? {} : { responseMimeType: 'application/json' }),
            ...(options.responseSchema ? { responseSchema: options.responseSchema } : {}),
          },
        }),
        timeoutMs,
        'Gemini'
      );
      const text = response.text?.trim();
      if (text) {
        return {
          data: (options.rawText ? text : JSON.parse(text)) as T,
          provider: 'gemini',
          fallback: false,
        };
      }
    } catch (err) {
      console.warn('Gemini failed, failing over to Groq:', err instanceof Error ? err.message : err);
    }
  }

  if (!options.skipGroq) {
    try {
      const groqData = await callGroqStructured<T>(
        options.systemInstruction,
        options.prompt,
        temperature,
        timeoutMs,
        options.rawText
      );
      if (groqData !== null) {
        return {
          data: groqData,
          provider: 'groq',
          fallback: false,
        };
      }
    } catch (err) {
      console.warn('Groq failed, falling back to rule-based:', err instanceof Error ? err.message : err);
    }
  }

  return {
    data: options.ruleBasedFallback(),
    provider: 'rule-based',
    fallback: true,
  };
}
