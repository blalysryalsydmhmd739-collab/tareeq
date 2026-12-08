'use client';

import React, { useEffect, useRef, useState } from 'react';
import { FileCheck, PlusCircle, ShieldAlert, X } from 'lucide-react';
import { LiquidSegmentedControl } from '@/components/ui/LiquidSegmentedControl';
import { useAccessibility } from '@/context/AccessibilityContext';
import { handleLiquidPointerMove } from '@/lib/liquid-pointer';
import { getSupabaseBrowserClient } from '@/lib/supabase';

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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    else if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim() || !address.trim() || !agreedPolicy || isSubmitting) return;
    setIsSubmitting(true);
    setErrorMsg(null);
    setSubmittedMsg(null);

    try {
      const supabase = getSupabaseBrowserClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;

      if (!token) {
        setErrorMsg('يرجى تسجيل الدخول أولاً لإرسال اقتراح مكان جديد.');
        setIsSubmitting(false);
        return;
      }

      let photoUrl: string | null = null;
      if (proofFile) {
        const formData = new FormData();
        formData.append('file', proofFile);
        const uploadRes = await fetch('/api/v1/reports/upload', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });
        if (uploadRes.ok) {
          const uploadJson = (await uploadRes.json()) as { url?: string };
          photoUrl = uploadJson.url ?? null;
        }
      }

      const res = await fetch('/api/v1/places/suggest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name_ar: nameAr.trim(),
          address_ar: address.trim(),
          accessibility_tier: tier,
          has_ramp: tier === 'accessible',
          photo_url: photoUrl,
        }),
      });

      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setErrorMsg(json.error ?? 'تعذر إرسال اقتراح المكان.');
        return;
      }

      setSubmittedMsg(
        json.message ?? 'تم استلام اقتراح المكان بنجاح! سيقوم فريق طريق بمراجعته وإضافته قريباً.'
      );
      setNameAr('');
      setAddress('');
      setProofFile(null);
      setAgreedPolicy(false);
    } catch {
      setErrorMsg('حدث خطأ في الاتصال بالخادم.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSubmittedMsg(null);
          setIsOpen(true);
        }}
        onPointerMove={handleLiquidPointerMove}
        aria-label="اقترح مكاناً جديداً"
        className={`liquid-sheen inline-flex min-h-12 shrink-0 items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold leading-none transition-colors sm:text-sm ${
          isHighContrast
            ? 'border-2 border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300 hover:text-black'
            : 'liquid-glass-pill text-slate-900 hover:bg-white'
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
        className={`m-auto w-[calc(100%-1.5rem)] max-w-lg rounded-3xl border p-6 shadow-2xl backdrop:bg-slate-950/45 backdrop:backdrop-blur-xs ${
          isHighContrast
            ? 'border-2 border-yellow-300 bg-black text-white'
            : 'liquid-glass text-slate-950'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-900/10 pb-3">
          <h2 id="suggest-place-title" className="text-lg font-extrabold">
            اقتراح إضافة مكان جديد
          </h2>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="إغلاق النافذة"
            className="liquid-sheen liquid-glass-pill inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full hover:bg-white"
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
              تتم مراجعة كل اقتراح ميدانياً من فريق طريق مجاناً لضمان دقة
              بيانات الإتاحة للمستخدمين.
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
              className="mt-1 min-h-[48px] w-full rounded-2xl border border-slate-900/15 bg-white/85 px-3.5 text-sm shadow-inner"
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
              className="mt-1 min-h-[48px] w-full rounded-2xl border border-slate-900/15 bg-white/85 px-3.5 text-sm shadow-inner"
            />
          </div>

          <div>
            <p className="mb-1.5 block text-sm font-bold">مستوى التهيئة</p>
            <LiquidSegmentedControl<'accessible' | 'partial'>
              ariaLabel="مستوى التهيئة للمكان المقترح"
              fullWidth
              value={tier}
              onChange={setTier}
              options={[
                { value: 'accessible', label: 'مجهز بالكامل' },
                { value: 'partial', label: 'شبه مجهز' },
              ]}
            />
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
            <span>أوافق على سياسة الإضافة وتقديم بيانات حقيقية وصورة إثبات التهيئة</span>
          </label>

          {errorMsg && (
            <p role="alert" className="text-sm font-bold text-red-700">
              {errorMsg}
            </p>
          )}

          {submittedMsg && (
            <p role="status" className="text-sm font-bold text-emerald-800">
              {submittedMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="liquid-sheen min-h-[48px] rounded-2xl bg-[#111111] px-4 font-extrabold text-white shadow-md hover:bg-black disabled:opacity-60"
          >
            {isSubmitting ? 'جاري الإرسال...' : 'إرسال اقتراح المكان'}
          </button>
        </form>
      </dialog>
    </>
  );
}
