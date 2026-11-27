'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';

export type ThemeMode = 'standard' | 'high_contrast' | 'kids';
export type ReducedMotionPref = 'user' | 'always';

interface AccessibilityContextValue {
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  toggleHighContrast: () => void;
  reducedMotion: ReducedMotionPref;
  setReducedMotion: (pref: ReducedMotionPref) => void;
  toggleReducedMotion: () => void;
}

const THEME_STORAGE_KEY = 'tareeq_theme_mode';
const MOTION_STORAGE_KEY = 'tareeq_reduced_motion';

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
    } catch {
      // Ignore localStorage errors in restricted environments
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeMode);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, themeMode);
    } catch {
      // Ignore localStorage errors
    }
  }, [themeMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(MOTION_STORAGE_KEY, reducedMotion);
    } catch {
      // Ignore localStorage errors
    }
  }, [reducedMotion]);

  const setThemeMode = (mode: ThemeMode) => setThemeModeState(mode);
  const toggleHighContrast = () =>
    setThemeModeState((prev) =>
      prev === 'high_contrast' ? 'standard' : 'high_contrast'
    );

  const setReducedMotion = (pref: ReducedMotionPref) =>
    setReducedMotionState(pref);
  const toggleReducedMotion = () =>
    setReducedMotionState((prev) => (prev === 'always' ? 'user' : 'always'));

  return (
    <MotionConfig reducedMotion={reducedMotion}>
      <AccessibilityContext.Provider
        value={{
          themeMode,
          setThemeMode,
          toggleHighContrast,
          reducedMotion,
          setReducedMotion,
          toggleReducedMotion,
        }}
      >
        <div
          data-accessibility-mode={themeMode}
          className={
            themeMode === 'high_contrast'
              ? 'min-h-screen bg-black text-white'
              : themeMode === 'kids'
                ? 'min-h-screen bg-amber-50 text-slate-900'
                : 'min-h-screen bg-slate-50 text-slate-900'
          }
        >
          {children}
        </div>
      </AccessibilityContext.Provider>
    </MotionConfig>
  );
}
