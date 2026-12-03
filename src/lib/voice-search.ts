import { normalizeArabicQuery } from '@/lib/arabic-search';

export const MIC_DENIED_MESSAGE_AR =
  'تم رفض إذن الميكروفون. يمكنك تفعيله من أيقونة الإعدادات بجانب رابط الموقع.';

export interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

/**
 * Explicitly triggers the browser's native microphone permission prompt
 * and immediately stops the MediaStream tracks so SpeechRecognition can
 * capture audio cleanly without locking the microphone.
 */
export async function requestMicPermissionAndStart(
  SpeechRecCtor: new () => SpeechRecognitionLike,
  preferredLanguage: 'ar' | 'en' = 'ar',
  configure?: (recognition: SpeechRecognitionLike) => void
): Promise<SpeechRecognitionLike> {
  if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
  }

  const recognition = new SpeechRecCtor();
  recognition.lang = preferredLanguage === 'en' ? 'en-US' : 'ar-EG';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  configure?.(recognition);
  recognition.start();
  return recognition;
}

export function normalizeVoiceTranscript(transcript: string): string {
  return normalizeArabicQuery(transcript);
}
