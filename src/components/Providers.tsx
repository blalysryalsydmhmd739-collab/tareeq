'use client';

import React from 'react';
import {
  AccessibilityProvider,
  useAccessibility,
} from '@/context/AccessibilityContext';

export function useAccessibilityMode() {
  const { themeMode, setThemeMode } = useAccessibility();
  return { mode: themeMode, setMode: setThemeMode };
}

export function Providers({ children }: { children: React.ReactNode }) {
  return <AccessibilityProvider>{children}</AccessibilityProvider>;
}
