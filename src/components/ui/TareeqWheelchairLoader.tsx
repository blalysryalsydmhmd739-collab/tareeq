'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useAccessibility } from '@/context/AccessibilityContext';

interface TareeqWheelchairLoaderProps {
  label?: string;
}

export function TareeqWheelchairLoader({
  label = 'جاري البحث عن أماكن مجهزة في طريقك...',
}: TareeqWheelchairLoaderProps) {
  const { reducedMotion } = useAccessibility();
  const osReducedMotion = useReducedMotion();
  const shouldReduce = reducedMotion === 'always' || osReducedMotion === true;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="tareeq-wheelchair-loader"
      className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white/90 p-6 text-center text-slate-900"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 160 96"
        className="h-24 w-40"
        fill="none"
      >
        {/* Road surface */}
        <line
          x1="8"
          y1="82"
          x2="152"
          y2="82"
          stroke="#0B4F4A"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* Scrolling dashed road */}
        <motion.line
          x1="12"
          y1="88"
          x2="148"
          y2="88"
          stroke="#1E3A8A"
          strokeWidth="2.5"
          strokeDasharray="10 8"
          strokeLinecap="round"
          animate={
            shouldReduce
              ? undefined
              : { strokeDashoffset: [0, -36] }
          }
          transition={
            shouldReduce
              ? undefined
              : { duration: 1.1, repeat: Infinity, ease: 'linear' }
          }
        />

        {/* Character + Wheelchair */}
        <motion.g
          animate={shouldReduce ? undefined : { y: [0, -2, 0] }}
          transition={
            shouldReduce
              ? undefined
              : { duration: 1.2, repeat: Infinity, ease: 'easeInOut' }
          }
        >
          {/* Smiling child head */}
          <circle cx="80" cy="24" r="9" fill="#FDE68A" stroke="#0F172A" strokeWidth="2.5" />
          <circle cx="83" cy="23" r="1.3" fill="#0F172A" />
          <path d="M78 27C80 29 83 29 85 27" stroke="#0F172A" strokeWidth="1.8" strokeLinecap="round" />

          {/* Body & seat */}
          <path
            d="M78 33V49H94L100 63"
            stroke="#1E3A8A"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M78 39H90"
            stroke="#0B4F4A"
            strokeWidth="3.5"
            strokeLinecap="round"
          />

          {/* Front caster wheel */}
          <circle cx="102" cy="71" r="5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.5" />

          {/* Main wheelchair wheel with rotating spokes */}
          <circle cx="76" cy="64" r="14" fill="#FFFFFF" stroke="#0B4F4A" strokeWidth="3.5" />
          <motion.g
            style={{ originX: '76px', originY: '64px' }}
            animate={shouldReduce ? undefined : { rotate: 360 }}
            transition={
              shouldReduce
                ? undefined
                : { duration: 1.6, repeat: Infinity, ease: 'linear' }
            }
          >
            <line x1="76" y1="51" x2="76" y2="77" stroke="#1E3A8A" strokeWidth="2" />
            <line x1="63" y1="64" x2="89" y2="64" stroke="#1E3A8A" strokeWidth="2" />
          </motion.g>
        </motion.g>
      </svg>

      <p className="text-sm font-bold text-slate-900">{label}</p>
    </div>
  );
}
