'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeArabicForSpeech } from '@/lib/arabic-speech-normalizer';
import { getDirectionSummary } from '@/lib/geo-directions';
import type { PreferredLanguage } from '@/lib/i18n';

export interface SpeechPlaceInput {
  name_ar: string;
  distance_m: number;
  tier_label_ar: string;
  formatted_address?: string;
  lat?: number;
  lng?: number;
  has_ramp?: boolean;
  has_restroom?: boolean;
  has_parking?: boolean;
  has_elevator?: boolean;
  has_sign_language_or_written_support?: boolean;
  has_visual_signage?: boolean;
  is_sensory_quiet?: boolean;
}

export function formatPlaceSpeechSummary(
  place: SpeechPlaceInput,
  userLocation?: { lat: number; lng: number }
): string {
  const features: string[] = [];
  if (place.has_ramp) features.push('منحدر آمن');
  if (place.has_elevator) features.push('مصعد');
  if (place.has_restroom) features.push('دورة مياه مجهزة');
  if (place.has_parking) features.push('موقف مخصص');
  if (place.has_sign_language_or_written_support) features.push('تواصل كتابي أو لغة إشارة');
  if (place.has_visual_signage) features.push('لوحات إرشادية واضحة');
  if (place.is_sensory_quiet) features.push('بيئة هادئة');

  const featuresText = features.length > 0 ? features.join('، ') : 'لا توجد مرافق مسجلة';
  const addressPart = place.formatted_address ? ` العنوان: ${place.formatted_address}.` : '';

  if (userLocation && place.lat !== undefined && place.lng !== undefined) {
    const dir = getDirectionSummary(userLocation.lat, userLocation.lng, place.lat, place.lng);
    return `${place.name_ar}، يقع في اتجاه ${dir.compassDirectionAr} على بُعد ${dir.distanceMeters} متر، حوالي ${dir.walkingMinutes} دقائق مشياً.${addressPart} الحالة: ${place.tier_label_ar}. المرافق: ${featuresText}.`;
  }

  return `${place.name_ar}، على بعد ${Math.round(place.distance_m)} متر.${addressPart} الحالة: ${place.tier_label_ar}. المرافق: ${featuresText}.`;
}

export function formatTransitNarration(transit: {
  walkToStopM: number;
  boardingStopName: string;
  routeNumber?: string;
  lineName: string;
  stopsCount?: number;
  frequencyMinutes?: number;
  alightingStopName: string;
  walkFromStopM: number;
  estimatedFareEgp?: number;
  lastDepartureAlert?: string | null;
  routeTitle?: string;
  taxiRecommended?: boolean;
  taxiReasonAr?: string;
  estimatedTaxiDistanceKm?: number;
}): string {
  // Taxi recommendation takes priority
  if (transit.taxiRecommended && transit.taxiReasonAr) {
    const distancePart = transit.estimatedTaxiDistanceKm 
      ? ` المسافة حوالي ${transit.estimatedTaxiDistanceKm} كيلومتر.` 
      : '';
    return `${transit.taxiReasonAr}${distancePart} يُفضل ركوب تاكسي أو سيارة توصيل مباشرة للوصول بأمان وراحة.`;
  }

  const lineDetails = transit.routeNumber
    ? transit.lineName.includes(transit.routeNumber)
      ? transit.lineName
      : `${transit.routeNumber} (${transit.lineName})`
    : transit.lineName;
  const routePrefix = transit.routeTitle ? `المسار الموصى به: ${transit.routeTitle}. ` : '';
  const stopsPart = transit.stopsCount
    ? transit.stopsCount === 1
      ? 'لمسافة محطة واحدة'
      : transit.stopsCount === 2
        ? 'لمسافة محطتين'
        : transit.stopsCount <= 10
          ? `لمسافة ${transit.stopsCount} محطات`
          : `لمسافة ${transit.stopsCount} محطة`
    : '';
  const freqPart = transit.frequencyMinutes ? `بمعدل كل ${transit.frequencyMinutes} دقائق` : '';
  const farePart = transit.estimatedFareEgp ? ` الأجرة التقديرية: ${transit.estimatedFareEgp} جنيه.` : '';
  const alertPart = transit.lastDepartureAlert ? ` ${transit.lastDepartureAlert}` : '';

  return `${routePrefix}امشِ ${transit.walkToStopM} متر إلى محطة ${transit.boardingStopName}، ثم اركب ${lineDetails} ${stopsPart} ${freqPart}، وانزل في محطة ${transit.alightingStopName}، ثم امشِ ${transit.walkFromStopM} متر إلى وجهتك.${farePart}${alertPart}`;
}

export function usePlaceSpeech(preferredLanguage: PreferredLanguage = 'ar') {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioBlockedHint, setAudioBlockedHint] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);

  const stop = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {
        // Ignore audio stop errors
      }
      audioRef.current = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore in restricted environments
      }
    }

    if (isMountedRef.current) {
      setIsSpeaking(false);
    }
  }, []);

  const fallbackToWebSpeech = useCallback(
    (textToSpeak: string) => {
      if (!isMountedRef.current) return;
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setIsSpeaking(false);
        return;
      }
      try {
        const synth = window.speechSynthesis;
        synth.cancel();
        synth.resume();

        const utterance = new SpeechSynthesisUtterance(textToSpeak);
        const targetLang = preferredLanguage === 'en' ? 'en-US' : 'ar-EG';
        utterance.lang = targetLang;
        utterance.rate = 0.9;

        const voices = synth.getVoices();
        if (voices.length > 0) {
          const matched =
            preferredLanguage === 'en'
              ? voices.find((v) => v.lang.toLowerCase() === 'en-us') ??
                voices.find((v) => v.lang.toLowerCase().startsWith('en'))
              : voices.find((v) => v.lang.toLowerCase() === 'ar-eg') ??
                voices.find((v) => v.lang.toLowerCase() === 'ar-sa') ??
                voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
          if (matched) {
            utterance.voice = matched;
            utterance.lang = matched.lang;
          }
        }

        utterance.onstart = () => {
          if (isMountedRef.current) setIsSpeaking(true);
        };
        utterance.onend = () => {
          if (isMountedRef.current) setIsSpeaking(false);
        };
        utterance.onerror = () => {
          if (isMountedRef.current) setIsSpeaking(false);
        };

        setIsSpeaking(true);
        synth.speak(utterance);
      } catch {
        if (isMountedRef.current) setIsSpeaking(false);
      }
    },
    [preferredLanguage]
  );

  const speakText = useCallback(
    async (rawText: string) => {
      if (!isMountedRef.current) return;
      stop();

      const text =
        preferredLanguage === 'en' ? rawText : normalizeArabicForSpeech(rawText);

      if (typeof window === 'undefined') return;

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsSpeaking(true);
      setAudioBlockedHint(false);

      try {
        const timeoutId = setTimeout(() => controller.abort(), 2000);
        
        const response = await fetch('/api/v1/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, preferredLanguage }),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          fallbackToWebSpeech(text);
          return;
        }

        const data = await response.json();
        if (data.fallback || !data.audioBase64) {
          fallbackToWebSpeech(text);
          return;
        }

        if (typeof Audio === 'undefined') {
          fallbackToWebSpeech(text);
          return;
        }

        const audio = new Audio(`data:${data.mimeType || 'audio/mpeg'};base64,${data.audioBase64}`);
        audioRef.current = audio;

        audio.onplay = () => {
          if (isMountedRef.current) setIsSpeaking(true);
        };
        audio.onended = () => {
          if (isMountedRef.current) {
            setIsSpeaking(false);
            audioRef.current = null;
          }
        };
        audio.onerror = () => {
          audioRef.current = null;
          if (isMountedRef.current) {
            fallbackToWebSpeech(text);
          }
        };

        try {
          await audio.play();
        } catch (playErr: unknown) {
          // NotAllowedError on mobile - autoplay blocked
          if (playErr instanceof Error && playErr.name === 'NotAllowedError') {
            if (isMountedRef.current) {
              setAudioBlockedHint(true);
              setIsSpeaking(false);
            }
          } else {
            fallbackToWebSpeech(text);
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') {
          fallbackToWebSpeech(text);
          return;
        }
        if (isMountedRef.current) {
          fallbackToWebSpeech(text);
        }
      }
    },
    [stop, preferredLanguage, fallbackToWebSpeech]
  );

  const speakPlace = useCallback(
    (place: SpeechPlaceInput, userLocation?: { lat: number; lng: number }) => {
      speakText(formatPlaceSpeechSummary(place, userLocation));
    },
    [speakText]
  );

  useEffect(() => {
    isMountedRef.current = true;
    
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stop();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    
    return () => {
      isMountedRef.current = false;
      window.removeEventListener('keydown', handleKeyDown);
      stop();
    };
  }, [stop]);

  return { speakPlace, speakText, stop, isSpeaking, audioBlockedHint };
}
