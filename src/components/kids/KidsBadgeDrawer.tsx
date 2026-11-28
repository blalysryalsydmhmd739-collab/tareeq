'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Award, ChevronDown, ChevronUp } from 'lucide-react';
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
      className="rounded-3xl border-4 border-slate-900 bg-white p-4 text-slate-950"
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-label="عرض أو إخفاء لوحة نجوم الاستكشاف"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex min-h-[64px] min-w-[64px] w-full items-center justify-between gap-3 rounded-2xl bg-amber-200 px-4 py-3 text-start font-extrabold text-slate-950"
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
                className="text-xl"
              >
                ✨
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
                  className={`flex min-h-[64px] items-center gap-3 rounded-2xl border-2 p-3 ${
                    unlocked
                      ? 'border-emerald-900 bg-emerald-100 text-slate-950'
                      : 'border-slate-400 bg-slate-100 text-slate-800'
                  }`}
                >
                  <span className="text-2xl" aria-hidden="true">
                    {unlocked ? badge.emoji : '🔒'}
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
