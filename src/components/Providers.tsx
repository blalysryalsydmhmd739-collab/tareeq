'use client';

import React from 'react';
import { LazyMotion, domAnimation, MotionConfig } from 'framer-motion';
import {
  AccessibilityProvider,
  useAccessibility,
} from '@/context/AccessibilityContext';

export function useAccessibilityMode() {
  const { themeMode, setThemeMode } = useAccessibility();
  return { mode: themeMode, setMode: setThemeMode };
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <AccessibilityProvider>{children}</AccessibilityProvider>
      </MotionConfig>
    </LazyMotion>
  );
}
