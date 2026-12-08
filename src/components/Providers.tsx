'use client';

import React, { useEffect } from 'react';
import { LazyMotion, domAnimation, MotionConfig } from 'framer-motion';
import {
  AccessibilityProvider,
  useAccessibility,
} from '@/context/AccessibilityContext';

export function useAccessibilityMode() {
  const { themeMode, setThemeMode } = useAccessibility();
  return { mode: themeMode, setMode: setThemeMode };
}

// Smooth convex pill-lens displacement map (R = X bevel curvature, G = Y bevel curvature)
const LIQUID_LENS_NORMAL_MAP_URI = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 80" preserveAspectRatio="none">
    <defs>
      <linearGradient id="gx" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="rgb(255,0,128)"/>
        <stop offset="14%" stop-color="rgb(175,0,128)"/>
        <stop offset="50%" stop-color="rgb(128,0,128)"/>
        <stop offset="86%" stop-color="rgb(81,0,128)"/>
        <stop offset="100%" stop-color="rgb(0,0,128)"/>
      </linearGradient>
      <linearGradient id="gy" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="rgb(0,255,0)"/>
        <stop offset="18%" stop-color="rgb(0,175,0)"/>
        <stop offset="50%" stop-color="rgb(0,128,0)"/>
        <stop offset="82%" stop-color="rgb(0,81,0)"/>
        <stop offset="100%" stop-color="rgb(0,0,0)"/>
      </linearGradient>
    </defs>
    <rect width="200" height="80" fill="url(#gx)"/>
    <rect width="200" height="80" fill="url(#gy)" style="mix-blend-mode:screen"/>
  </svg>`
)}`;

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      process.env.NODE_ENV === 'production'
    ) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        {/* Global visually-hidden SVG optical lens refraction filter for iOS 26 Liquid Glass */}
        <svg
          aria-hidden="true"
          width="0"
          height="0"
          className="pointer-events-none absolute h-0 w-0 overflow-hidden"
        >
          <defs>
            <filter
              id="liquid-glass-refraction"
              x="-15%"
              y="-15%"
              width="130%"
              height="130%"
              colorInterpolationFilters="sRGB"
            >
              <feImage
                href={LIQUID_LENS_NORMAL_MAP_URI}
                result="rawLensMap"
                preserveAspectRatio="none"
              />
              <feGaussianBlur
                in="rawLensMap"
                stdDeviation="4"
                result="smoothLensMap"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="smoothLensMap"
                scale="18"
                xChannelSelector="R"
                yChannelSelector="G"
              />
            </filter>
          </defs>
        </svg>
        <AccessibilityProvider>{children}</AccessibilityProvider>
      </MotionConfig>
    </LazyMotion>
  );
}
