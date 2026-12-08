import { GoogleGenAI } from '@google/genai';

if (typeof window !== 'undefined') {
  throw new Error('Gemini API must only be imported and executed on the server side.');
}

export const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
export const GEMINI_FALLBACK_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];

let _geminiClient: GoogleGenAI | null = null;

/**
 * Returns a singleton instance of GoogleGenAI if GEMINI_API_KEY is configured.
 * Returns null if unconfigured, allowing callers to gracefully fall back.
 */
export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }

  if (!_geminiClient) {
    _geminiClient = new GoogleGenAI({ apiKey });
  }

  return _geminiClient;
}
