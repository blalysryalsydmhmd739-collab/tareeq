'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { domAnimation, LazyMotion, MotionConfig } from 'framer-motion';
import {
  getDirectionForLanguage,
  type AccessibilityNeed,
  type DefaultRadiusM,
  type FontScale,
  type PreferredLanguage,
} from '@/lib/i18n';

export type ThemeMode = 'standard' | 'high_contrast' | 'kids';
export type ReducedMotionPref = 'user' | 'always';

interface AccessibilityContextValue {
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  toggleHighContrast: () => void;
  reducedMotion: ReducedMotionPref;
  setReducedMotion: (pref: ReducedMotionPref) => void;
  toggleReducedMotion: () => void;
  preferredLanguage: PreferredLanguage;
  setPreferredLanguage: (lang: PreferredLanguage) => void;
  fontScale: FontScale;
  setFontScale: (scale: FontScale) => void;
  accessibilityNeed: AccessibilityNeed;
  setAccessibilityNeed: (need: AccessibilityNeed) => void;
  autoVoiceReadout: boolean;
  setAutoVoiceReadout: (enabled: boolean) => void;
  defaultRadiusM: DefaultRadiusM;
  setDefaultRadiusM: (radius: DefaultRadiusM) => void;
}

const THEME_STORAGE_KEY = 'tareeq_theme_mode';
const MOTION_STORAGE_KEY = 'tareeq_reduced_motion';
const LANG_STORAGE_KEY = 'tareeq_preferred_language';
const FONT_SCALE_STORAGE_KEY = 'tareeq_font_scale';
const NEED_STORAGE_KEY = 'tareeq_accessibility_need';
const VOICE_STORAGE_KEY = 'tareeq_auto_voice_readout';
const RADIUS_STORAGE_KEY = 'tareeq_default_radius_m';

const AccessibilityContext = createContext<AccessibilityContextValue | undefined>(
  undefined
);

export function useAccessibility(): AccessibilityContextValue {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) {
    throw new Error('useAccessibility must be used within AccessibilityProvider');
  }
  return ctx;
}

export function AccessibilityProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>('standard');
  const [reducedMotion, setReducedMotionState] =
    useState<ReducedMotionPref>('user');
  const [preferredLanguage, setPreferredLanguageState] =
    useState<PreferredLanguage>('ar');
  const [fontScale, setFontScaleState] = useState<FontScale>('normal');
  const [accessibilityNeed, setAccessibilityNeedState] =
    useState<AccessibilityNeed>('all');
  const [autoVoiceReadout, setAutoVoiceReadoutState] = useState(false);
  const [defaultRadiusM, setDefaultRadiusMState] =
    useState<DefaultRadiusM>(3000);

  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (
        savedTheme === 'standard' ||
        savedTheme === 'high_contrast' ||
        savedTheme === 'kids'
      ) {
        setThemeModeState(savedTheme);
      }

      const savedMotion = window.localStorage.getItem(MOTION_STORAGE_KEY);
      if (savedMotion === 'user' || savedMotion === 'always') {
        setReducedMotionState(savedMotion);
      }

      const savedLang = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (savedLang === 'ar' || savedLang === 'en') {
        setPreferredLanguageState(savedLang);
      }

      const savedScale = window.localStorage.getItem(FONT_SCALE_STORAGE_KEY);
      if (
        savedScale === 'normal' ||
        savedScale === 'large' ||
        savedScale === 'xlarge'
      ) {
        setFontScaleState(savedScale);
      }

      const savedNeed = window.localStorage.getItem(NEED_STORAGE_KEY);
      if (
        savedNeed === 'all' ||
        savedNeed === 'wheelchair' ||
        savedNeed === 'visual' ||
        savedNeed === 'hearing' ||
        savedNeed === 'sensory'
      ) {
        setAccessibilityNeedState(savedNeed);
      }

      const savedVoice = window.localStorage.getItem(VOICE_STORAGE_KEY);
      if (savedVoice === 'true' || savedVoice === 'false') {
        setAutoVoiceReadoutState(savedVoice === 'true');
      }

      const savedRadius = Number(window.localStorage.getItem(RADIUS_STORAGE_KEY));
      if (
        savedRadius === 1000 ||
        savedRadius === 3000 ||
        savedRadius === 5000 ||
        savedRadius === 10000
      ) {
        setDefaultRadiusMState(savedRadius);
      }
    } catch {
      // Ignore localStorage errors in restricted environments
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeMode);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, themeMode);
    } catch {
      // Ignore
    }
  }, [themeMode]);

  useEffect(() => {
    const effective =
      reducedMotion === 'always' || accessibilityNeed === 'sensory'
        ? 'always'
        : 'user';
    document.documentElement.setAttribute('data-reduced-motion', effective);
    try {
      window.localStorage.setItem(MOTION_STORAGE_KEY, reducedMotion);
    } catch {
      // Ignore
    }
  }, [reducedMotion, accessibilityNeed]);

  useEffect(() => {
    document.documentElement.lang = preferredLanguage;
    document.documentElement.dir = getDirectionForLanguage(preferredLanguage);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, preferredLanguage);
    } catch {
      // Ignore
    }
  }, [preferredLanguage]);

  useEffect(() => {
    document.documentElement.setAttribute('data-font-scale', fontScale);
    try {
      window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, fontScale);
    } catch {
      // Ignore
    }
  }, [fontScale]);

  useEffect(() => {
    try {
      window.localStorage.setItem(NEED_STORAGE_KEY, accessibilityNeed);
    } catch {
      // Ignore
    }
  }, [accessibilityNeed]);

  useEffect(() => {
    try {
      window.localStorage.setItem(VOICE_STORAGE_KEY, String(autoVoiceReadout));
    } catch {
      // Ignore
    }
  }, [autoVoiceReadout]);

  useEffect(() => {
    try {
      window.localStorage.setItem(RADIUS_STORAGE_KEY, String(defaultRadiusM));
    } catch {
      // Ignore
    }
  }, [defaultRadiusM]);

  const effectiveReducedMotion: ReducedMotionPref =
    reducedMotion === 'always' || accessibilityNeed === 'sensory'
      ? 'always'
      : 'user';

  return (
    <MotionConfig reducedMotion={effectiveReducedMotion}>
      <LazyMotion features={domAnimation}>
        <AccessibilityContext.Provider
          value={{
          themeMode,
          setThemeMode: setThemeModeState,
          toggleHighContrast: () =>
            setThemeModeState((prev) =>
              prev === 'high_contrast' ? 'standard' : 'high_contrast'
            ),
          reducedMotion,
          setReducedMotion: setReducedMotionState,
          toggleReducedMotion: () =>
            setReducedMotionState((prev) =>
              prev === 'always' ? 'user' : 'always'
            ),
          preferredLanguage,
          setPreferredLanguage: setPreferredLanguageState,
          fontScale,
          setFontScale: setFontScaleState,
          accessibilityNeed,
          setAccessibilityNeed: setAccessibilityNeedState,
          autoVoiceReadout,
          setAutoVoiceReadout: setAutoVoiceReadoutState,
          defaultRadiusM,
          setDefaultRadiusM: setDefaultRadiusMState,
        }}
      >
        <div
          data-accessibility-mode={themeMode}
          className={
            themeMode === 'high_contrast'
              ? 'min-h-screen bg-black text-white'
              : themeMode === 'kids'
                ? 'min-h-screen bg-[radial-gradient(circle_at_15%_10%,#fef3c7_0%,#f3f4f6_45%,#e0f2fe_100%)] text-slate-900'
                : 'min-h-screen bg-[radial-gradient(circle_at_15%_10%,#e2e8f0_0%,#f3f4f6_45%,#eef2ff_100%)] text-slate-900'
          }
        >
          {children}
        </div>
        </AccessibilityContext.Provider>
      </LazyMotion>
    </MotionConfig>
  );
}
