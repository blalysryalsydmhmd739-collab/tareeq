import { describe, expect, it, vi } from 'vitest';
import {
  MIC_DENIED_MESSAGE_AR,
  requestMicPermissionAndStart,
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

    expect(MIC_DENIED_MESSAGE_AR).toContain('تم رفض إذن الميكروفون');

    vi.unstubAllGlobals();
  });
});
