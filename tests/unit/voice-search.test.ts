import { describe, expect, it, vi } from 'vitest';
import {
  getMicPermissionState,
  MIC_DENIED_MESSAGE_AR,
  requestMicPermissionAndStart,
  startMediaRecorderFallback,
  type SpeechRecognitionLike,
} from '@/lib/voice-search';

describe('voice-search microphone permission flow', () => {
  it('requests getUserMedia({ audio: true }) and stops all tracks before SpeechRecognition.start()', async () => {
    const callOrder: string[] = [];
    const stopMock = vi.fn(() => {
      callOrder.push('track.stop');
    });

    const getUserMediaMock = vi.fn(async () => {
      callOrder.push('getUserMedia');
      return {
        getTracks: () => [{ stop: stopMock }],
      };
    });

    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: getUserMediaMock,
      },
    });

    class MockSpeechRecognition implements SpeechRecognitionLike {
      lang = '';
      interimResults = false;
      maxAlternatives = 1;
      onresult = null;
      onerror = null;
      onend = null;
      start = vi.fn(() => {
        callOrder.push('recognition.start');
      });
      stop = vi.fn();
    }

    const rec = await requestMicPermissionAndStart(MockSpeechRecognition, 'ar');

    expect(getUserMediaMock).toHaveBeenCalledWith({ audio: true });
    expect(stopMock).toHaveBeenCalledTimes(1);
    expect(rec.lang).toBe('ar-EG');
    expect(callOrder).toEqual(['getUserMedia', 'track.stop', 'recognition.start']);

    const recEn = await requestMicPermissionAndStart(MockSpeechRecognition, 'en');
    expect(recEn.lang).toBe('en-US');

    vi.unstubAllGlobals();
  });

  it('propagates NotAllowedError so UI can display MIC_DENIED_MESSAGE_AR', async () => {
    const deniedErr = new Error('Permission denied');
    deniedErr.name = 'NotAllowedError';

    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: vi.fn().mockRejectedValue(deniedErr),
      },
    });

    class MockSpeechRecognition implements SpeechRecognitionLike {
      lang = '';
      interimResults = false;
      maxAlternatives = 1;
      onresult = null;
      onerror = null;
      onend = null;
      start = vi.fn();
      stop = vi.fn();
    }

    await expect(
      requestMicPermissionAndStart(MockSpeechRecognition, 'ar')
    ).rejects.toMatchObject({ name: 'NotAllowedError' });

    expect(MIC_DENIED_MESSAGE_AR).toContain('الميكروفون محظور في المتصفح');

    vi.unstubAllGlobals();
  });

  it('returns denied or prompt from getMicPermissionState()', async () => {
    vi.stubGlobal('navigator', {
      permissions: {
        query: vi.fn().mockResolvedValue({ state: 'denied' }),
      },
    });
    expect(await getMicPermissionState()).toBe('denied');

    vi.stubGlobal('navigator', {
      permissions: {
        query: vi.fn().mockResolvedValue({ state: 'prompt' }),
      },
    });
    expect(await getMicPermissionState()).toBe('prompt');

    vi.unstubAllGlobals();
  });

  it('records audio and posts to /api/v1/ai/transcribe in MediaRecorder fallback', async () => {
    const stopTrackMock = vi.fn();
    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [{ stop: stopTrackMock }],
        }),
      },
    });

    class MockMediaRecorder {
      static isTypeSupported = vi.fn(() => true);
      state = 'inactive';
      mimeType = 'audio/webm';
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      start() {
        this.state = 'recording';
        this.ondataavailable?.({ data: new Blob(['audio'], { type: 'audio/webm' }) });
      }
      stop() {
        this.state = 'inactive';
        this.onstop?.();
      }
    }
    vi.stubGlobal('MediaRecorder', MockMediaRecorder);

    class MockFileReader {
      result = 'data:audio/webm;codecs=opus;base64,YXVkaW8=';
      onloadend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsDataURL() {
        this.onloadend?.();
      }
    }
    vi.stubGlobal('FileReader', MockFileReader);

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ transcript: 'مستشفى سموحة' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const onTranscript = vi.fn();
    const onError = vi.fn();
    const onEnd = vi.fn();

    const session = await startMediaRecorderFallback('ar', {
      onTranscript,
      onError,
      onEnd,
    });
    session.stop();

    await vi.waitFor(() => expect(onEnd).toHaveBeenCalledTimes(1));

    expect(stopTrackMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/ai/transcribe',
      expect.objectContaining({ method: 'POST' })
    );
    expect(onTranscript).toHaveBeenCalledWith('مستشفي سموحه');
    expect(onError).not.toHaveBeenCalled();

    vi.unstubAllGlobals();
  });
});
