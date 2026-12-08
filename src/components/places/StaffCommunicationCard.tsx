'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MessageSquareText, X } from 'lucide-react';
import { useAccessibility } from '@/context/AccessibilityContext';
import { handleLiquidPointerMove } from '@/lib/liquid-pointer';

const PRESET_PHRASES = [
  'مرحباً، أستخدم الكتابة أو لغة الإشارة للتواصل. من فضلك تواصل معي كتابياً.',
  'أين المدخل المجهز أو المصعد القريب من فضلك؟',
  'ممكن تكتب لي المطلوب أو التكلفة هنا؟ شكراً لتعاونك.',
] as const;

export function StaffCommunicationCard({ placeName }: { placeName: string }) {
  const { themeMode } = useAccessibility();
  const isHighContrast = themeMode === 'high_contrast';
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState<string>(PRESET_PHRASES[0]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    else if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        onPointerMove={handleLiquidPointerMove}
        aria-label="بطاقة تواصل فوري مع الموظف للصم وضعاف السمع"
        className={`liquid-sheen inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-extrabold transition-colors ${
          isHighContrast
            ? 'border-2 border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300 hover:text-black'
            : 'liquid-glass-pill text-slate-900 hover:bg-white'
        }`}
      >
        <MessageSquareText className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>بطاقة تواصل مع الموظف</span>
      </button>

      <dialog
        ref={dialogRef}
        onClose={() => setIsOpen(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setIsOpen(false);
        }}
        aria-labelledby="staff-comm-title"
        className={`m-auto w-[calc(100%-1.5rem)] max-w-lg rounded-3xl border p-6 shadow-2xl backdrop:bg-slate-950/60 backdrop:backdrop-blur-xs ${
          isHighContrast
            ? 'border-4 border-yellow-300 bg-black text-yellow-300'
            : 'bg-white text-slate-950'
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <h2 id="staff-comm-title" className="text-lg font-black">
            بطاقة تواصل — {placeName}
          </h2>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="إغلاق النافذة"
            className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-full border border-slate-300"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div
          className={`mt-4 rounded-2xl border-2 p-5 text-center text-2xl font-black leading-relaxed ${
            isHighContrast
              ? 'border-yellow-300 bg-zinc-950 text-yellow-300'
              : 'border-[#111111] bg-slate-50 text-slate-950'
          }`}
        >
          {message}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {PRESET_PHRASES.map((phrase, idx) => (
            <button
              key={phrase}
              type="button"
              onClick={() => setMessage(phrase)}
              className="min-h-11 rounded-full border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-900 hover:bg-slate-200"
            >
              عبارة {idx + 1}
            </button>
          ))}
        </div>

        <label htmlFor="staff-custom-msg" className="mt-4 block text-xs font-bold">
          أو اكتب رسالتك للموظف:
        </label>
        <textarea
          id="staff-custom-msg"
          rows={2}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="mt-1.5 w-full rounded-2xl border border-slate-300 bg-white p-3 text-sm font-bold text-slate-950"
        />

        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="mt-4 min-h-12 w-full rounded-2xl bg-[#111111] px-4 text-sm font-extrabold text-white"
        >
          تم / إغلاق
        </button>
      </dialog>
    </>
  );
}
