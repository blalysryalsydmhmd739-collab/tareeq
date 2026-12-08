import { normalizeArabicQuery } from '@/lib/arabic-search';

export const MIC_DENIED_MESSAGE_AR =
  'الميكروفون محظور في المتصفح — اضغط على أيقونة الإعدادات بجانب رابط الموقع بالأعلى وفعّل الميكروفون ثم أعد المحاولة.';

export async function getMicPermissionState(): Promise<'granted' | 'denied' | 'prompt'> {
  try {
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      const status = await navigator.permissions.query({
        name: 'microphone' as PermissionName,
      });
      if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') {
        return status.state;
      }
    }
  } catch {
    // Ignore unsupported permissions.query('microphone') in Safari/Firefox
  }
  return 'prompt';
}

export const AUDIO_CONSTRAINTS: MediaStreamConstraints = {
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  },
};

export interface WhisperSegment {
  text?: string;
  no_speech_prob?: number;
  avg_logprob?: number;
}

export interface WhisperVerboseResponse {
  text?: string;
  segments?: WhisperSegment[];
}

const ARABIC_HALLUCINATION_RE = /^(ترجمة|ترجمه|اشترك في القناة|شكراً للمشاهدة)/;

export function isWhisperHallucination(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  return ARABIC_HALLUCINATION_RE.test(trimmed);
}

export function filterWhisperResponse(
  data: WhisperVerboseResponse
): { transcript: string; noSpeech: boolean } {
  if (Array.isArray(data.segments) && data.segments.length > 0) {
    const validSegments = data.segments.filter((seg) => {
      if (typeof seg.no_speech_prob === 'number' && seg.no_speech_prob > 0.6) {
        return false;
      }
      if (typeof seg.avg_logprob === 'number' && seg.avg_logprob < -1.0) {
        return false;
      }
      const segText = seg.text?.trim() ?? '';
      return segText.length > 0 && !isWhisperHallucination(segText);
    });

    const joined = validSegments.map((s) => s.text?.trim() ?? '').join(' ').trim();
    if (!joined || isWhisperHallucination(joined)) {
      return { transcript: '', noSpeech: true };
    }
    return { transcript: joined, noSpeech: false };
  }

  const raw = data.text?.trim() ?? '';
  if (!raw || isWhisperHallucination(raw)) {
    return { transcript: '', noSpeech: true };
  }
  return { transcript: raw, noSpeech: false };
}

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
  const perm = await getMicPermissionState();
  if (perm === 'denied') {
    const err = new Error('Microphone permission denied');
    err.name = 'NotAllowedError';
    throw err;
  }

  if (
    perm !== 'granted' &&
    typeof navigator !== 'undefined' &&
    navigator.mediaDevices?.getUserMedia
  ) {
    const stream = await navigator.mediaDevices.getUserMedia(AUDIO_CONSTRAINTS);
    stream.getTracks().forEach((track) => track.stop());
    await new Promise((resolve) => setTimeout(resolve, 150));
  }

  const recognition = new SpeechRecCtor();
  recognition.lang = preferredLanguage === 'en' ? 'en-US' : 'ar-EG';
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  configure?.(recognition);
  recognition.start();
  return recognition;
}

export function normalizeVoiceTranscript(transcript: string): string {
  return normalizeArabicQuery(transcript);
}

export interface MediaRecorderSession {
  stop: () => void;
}

/**
 * Fallback voice capture using MediaRecorder + /api/v1/ai/transcribe
 * when browser SpeechRecognition is unavailable or fails with a network error.
 */
export async function startMediaRecorderFallback(
  preferredLanguage: 'ar' | 'en' = 'ar',
  callbacks: {
    onTranscript: (transcript: string) => void;
    onError: (message: string) => void;
    onEnd: () => void;
  },
  maxDurationMs = 5000
): Promise<MediaRecorderSession> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices?.getUserMedia ||
    typeof MediaRecorder === 'undefined'
  ) {
    throw new Error('MediaRecorderNotSupported');
  }

  const stream = await navigator.mediaDevices.getUserMedia(AUDIO_CONSTRAINTS);
  const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
  const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  const chunks: BlobPart[] = [];

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  let stopped = false;
  const timeoutId = setTimeout(() => {
    if (!stopped && recorder.state === 'recording') {
      recorder.stop();
    }
  }, maxDurationMs);

  recorder.onstop = async () => {
    stopped = true;
    clearTimeout(timeoutId);
    stream.getTracks().forEach((track) => track.stop());

    try {
      const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
      if (blob.size < 3072) {
        callbacks.onError('لم يتم سماع صوت، حاول التحدث بوضوح مرة أخرى.');
        callbacks.onEnd();
        return;
      }

      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('FileReaderError'));
        reader.readAsDataURL(blob);
      });

      const res = await fetch('/api/v1/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType: recorder.mimeType || 'audio/webm',
          language: preferredLanguage,
        }),
      });

      if (!res.ok) {
        callbacks.onError('تعذر الاتصال بخدمة التعرف على الصوت، تحقق من الإنترنت.');
        callbacks.onEnd();
        return;
      }

      const data = (await res.json()) as { transcript?: string; noSpeech?: boolean };
      const text = data.transcript?.trim() ?? '';
      if (text && !data.noSpeech) {
        callbacks.onTranscript(normalizeVoiceTranscript(text));
      } else {
        callbacks.onError('لم يتم سماع صوت، حاول التحدث بوضوح مرة أخرى.');
      }
    } catch {
      callbacks.onError('تعذر التعرف على الصوت، حاول مرة أخرى.');
    } finally {
      callbacks.onEnd();
    }
  };

  recorder.start();
  return {
    stop: () => {
      if (!stopped && recorder.state === 'recording') {
        recorder.stop();
      }
    },
  };
}
