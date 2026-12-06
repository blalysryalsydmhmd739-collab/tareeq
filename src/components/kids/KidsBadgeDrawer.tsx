'use client';

import React, { useState } from 'react';
import { AnimatePresence, m as motion, useReducedMotion } from 'framer-motion';
import { Award, ChevronDown, ChevronUp, Lock, Sparkles } from 'lucide-react';
import { useAccessibility } from '@/context/AccessibilityContext';
import {
  KIDS_BADGE_DEFINITIONS,
  type KidsBadgeCode,
} from '@/lib/kids-badges';

interface KidsBadgeDrawerProps {
  unlockedBadges: KidsBadgeCode[];
}

export function KidsBadgeDrawer({ unlockedBadges }: KidsBadgeDrawerProps) {
  const { reducedMotion } = useAccessibility();
  const osReducedMotion = useReducedMotion();
  const shouldReduce = reducedMotion === 'always' || osReducedMotion === true;

  const [isOpen, setIsOpen] = useState(true);

  return (
    <section
      aria-labelledby="kids-badges-heading"
      className="liquid-glass rounded-3xl p-4 text-slate-900"
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-label="عرض أو إخفاء لوحة نجوم الاستكشاف"
        onClick={() => setIsOpen((prev) => !prev)}
        className="liquid-glass-pill flex min-h-[64px] min-w-[64px] w-full items-center justify-between gap-3 rounded-2xl border border-amber-300/80 bg-amber-100/85 px-4 py-3 text-start font-extrabold text-slate-950"
      >
        <span id="kids-badges-heading" className="flex items-center gap-2 text-lg">
          <Award className="h-6 w-6 shrink-0" aria-hidden="true" />
          <span>
            نجوم الاستكشاف ({unlockedBadges.length} / {KIDS_BADGE_DEFINITIONS.length})
          </span>
          <AnimatePresence>
            {unlockedBadges.length > 0 && !shouldReduce && (
              <motion.span
                key={unlockedBadges.length}
                aria-hidden="true"
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: [1.3, 1], opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
                className="inline-flex text-[#111111]"
              >
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </motion.span>
            )}
          </AnimatePresence>
        </span>
        {isOpen ? (
          <ChevronUp className="h-6 w-6 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-6 w-6 shrink-0" aria-hidden="true" />
        )}
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="badges-content"
            initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
            animate={shouldReduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={
              shouldReduce
                ? { duration: 0.08 }
                : { type: 'spring', stiffness: 240, damping: 24 }
            }
            className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3"
          >
            {KIDS_BADGE_DEFINITIONS.map((badge) => {
              const unlocked = unlockedBadges.includes(badge.code);
              return (
                <div
                  key={badge.code}
                  className={`flex min-h-[64px] items-center gap-3 rounded-2xl border p-3 ${
                    unlocked
                      ? 'border-[#111111] bg-white/90 text-slate-950 shadow-sm'
                      : 'border-slate-900/10 bg-white/50 text-slate-800'
                  }`}
                >
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-xs" aria-hidden="true">
                    {unlocked ? (
                      <Award className="h-5 w-5 text-[#111111]" aria-hidden="true" />
                    ) : (
                      <Lock className="h-5 w-5 text-slate-500" aria-hidden="true" />
                    )}
                  </span>
                  <div>
                    <p className="font-extrabold">{badge.title_ar}</p>
                    <p className="text-xs font-bold">{badge.description_ar}</p>
                  </div>
                </div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
