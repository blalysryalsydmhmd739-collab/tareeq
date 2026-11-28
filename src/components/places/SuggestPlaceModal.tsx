'use client';

import React, { useEffect, useRef, useState } from 'react';
import { FileCheck, PlusCircle, ShieldAlert, X } from 'lucide-react';
import { useAccessibility } from '@/context/AccessibilityContext';

export function SuggestPlaceModal() {
  const { themeMode } = useAccessibility();
  const isHighContrast = themeMode === 'high_contrast';

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [nameAr, setNameAr] = useState('');
  const [address, setAddress] = useState('');
  const [tier, setTier] = useState<'accessible' | 'partial'>('accessible');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [agreedPolicy, setAgreedPolicy] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    else if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim() || !agreedPolicy) return;
    setSubmittedMsg(
      'تم استلام اقتراح المكان بنجاح! سيقوم فريق طريق بمراجعة مستند الإثبات وإضافته قريباً.'
    );
    setNameAr('');
    setAddress('');
    setProofFile(null);
    setAgreedPolicy(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSubmittedMsg(null);
          setIsOpen(true);
        }}
        aria-label="اقترح مكاناً جديداً"
        className={`inline-flex h-11 min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-full border px-4 text-xs font-bold leading-none transition-colors sm:text-sm ${
          isHighContrast
            ? 'border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300 hover:text-black'
            : 'border-emerald-800 bg-emerald-50 text-emerald-900 hover:bg-emerald-800 hover:text-white'
        }`}
      >
        <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>اقترح مكاناً</span>
      </button>

      <dialog
        ref={dialogRef}
        onClose={() => setIsOpen(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setIsOpen(false);
        }}
        aria-labelledby="suggest-place-title"
        className={`m-auto w-full max-w-lg rounded-2xl border-2 p-6 backdrop:bg-slate-900/40 ${
          isHighContrast
            ? 'border-yellow-300 bg-black text-white'
            : 'border-slate-200 bg-white text-slate-900'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 id="suggest-place-title" className="text-lg font-extrabold">
            اقتراح إضافة مكان جديد
          </h2>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="إغلاق النافذة"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-300 hover:bg-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs leading-relaxed text-slate-900">
          <p className="flex items-center gap-1.5 font-extrabold text-amber-950">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>سياسة إضافة مكان جديد</span>
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pr-4">
            <li>
              يشترط إرفاق <strong>ورق إثبات</strong> (صورة لواجهة المكان/المنحدر
              أو مستند رسمي يثبت التهيئة).
            </li>
            <li>
              تُفرض <strong>رسوم رمزية كدعم لاستمرارية الموقع</strong> وتغطية
              تكاليف المراجعة الميدانية والخرائط.
            </li>
          </ul>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3.5">
          <div>
            <label htmlFor="suggest-name" className="block text-sm font-bold">
              اسم المكان
            </label>
            <input
              id="suggest-name"
              type="text"
              required
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              placeholder="مثال: مركز الإسكندرية الثقافي"
              className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-slate-300 px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="suggest-address" className="block text-sm font-bold">
              العنوان بالتفصيل
            </label>
            <input
              id="suggest-address"
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="الحي، الشارع، الإسكندرية"
              className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-slate-300 px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="suggest-tier" className="block text-sm font-bold">
              مستوى التهيئة
            </label>
            <select
              id="suggest-tier"
              value={tier}
              onChange={(e) => setTier(e.target.value as 'accessible' | 'partial')}
              className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-slate-300 px-3 text-sm font-bold"
            >
              <option value="accessible">مجهز بالكامل</option>
              <option value="partial">شبه مجهز</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="suggest-proof"
              className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl border-2 border-slate-300 px-4 text-sm font-bold"
            >
              <FileCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {proofFile ? proofFile.name : 'إرفاق ورق إثبات التهيئة / الملكية'}
              </span>
            </label>
            <input
              id="suggest-proof"
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
              className="sr-only"
            />
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-bold">
            <input
              type="checkbox"
              required
              checked={agreedPolicy}
              onChange={(e) => setAgreedPolicy(e.target.checked)}
              className="h-5 w-5"
            />
            <span>أوافق على سياسة الإضافة وتقديم ورق الإثبات والرسوم الرمزية لدعم الموقع</span>
          </label>

          {submittedMsg && (
            <p role="status" className="text-sm font-bold text-emerald-800">
              {submittedMsg}
            </p>
          )}

          <button
            type="submit"
            className="min-h-[48px] rounded-xl bg-emerald-800 px-4 font-bold text-white hover:bg-emerald-900"
          >
            إرسال اقتراح المكان
          </button>
        </form>
      </dialog>
    </>
  );
}
