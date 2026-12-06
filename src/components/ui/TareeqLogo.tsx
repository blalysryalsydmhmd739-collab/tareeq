'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

interface TareeqLogoProps {
  className?: string;
  animatePath?: boolean;
}

export function TareeqLogo({
  className = 'h-9 w-9',
  animatePath = false,
}: TareeqLogoProps) {
  const osReducedMotion = useReducedMotion();
  const shouldAnimate = animatePath && !osReducedMotion;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
    >
      {/* Map pin flowing into winding road */}
      <motion.path
        d="M32 8C21.5 8 13 16.5 13 27C13 38.5 26 48 32 54C38 48 51 38.5 51 27C51 16.5 42.5 8 32 8Z"
        stroke="#111111"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={shouldAnimate ? { pathLength: 0 } : false}
        animate={shouldAnimate ? { pathLength: 1 } : undefined}
        transition={{ duration: 0.9, ease: 'easeInOut' }}
      />
      <motion.path
        d="M12 56C18 46 28 45 36 42C43 39 48 35 52 30"
        stroke="#334155"
        strokeWidth="3.5"
        strokeLinecap="round"
        initial={shouldAnimate ? { pathLength: 0 } : false}
        animate={shouldAnimate ? { pathLength: 1 } : undefined}
        transition={{ duration: 0.9, delay: 0.15, ease: 'easeInOut' }}
      />
      {/* Accessibility wheelchair icon inside */}
      <circle cx="32" cy="20" r="3" fill="#111111" />
      <path
        d="M32 25V31H38L41 37"
        stroke="#111111"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M29 29A5.5 5.5 0 1 0 36 35"
        stroke="#111111"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
