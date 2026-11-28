'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Flag, Sparkles, Upload, X } from 'lucide-react';
import { AuthButton } from '@/components/AuthButton';
import { useAccessibility } from '@/context/AccessibilityContext';
import { persistKidsBadge } from '@/lib/kids-badges';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import type { AccessibilityTier } from '@/types/database';

interface ReportPlaceFormProps {
  placeId: string;
  placeName: string;
}

export function ReportPlaceForm({ placeId, placeName }: ReportPlaceFormProps) {
  const { themeMode } = useAccessibility();
  const isHighContrast = themeMode === 'high_contrast';
  const isKids = themeMode === 'kids';

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  const [tier, setTier] = useState<AccessibilityTier>('accessible');
  const [rampOk, setRampOk] = useState(true);
  const [doorOk, setDoorOk] = useState(true);
  const [hasRestroom, setHasRestroom] = useState(false);
  const [kidsFriendly, setKidsFriendly] = useState(false);
  const [notes, setNotes] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [altText, setAltText] = useState('');
  const [isInspectingPhoto, setIsInspectingPhoto] = useState(false);
  const [aiVisionNotice, setAiVisionNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleFileChange = async (file: File | null) => {
    setSelectedFile(file);
    if (!file) {
      setAiVisionNotice(null);
      return;
    }

    setIsInspectingPhoto(true);
    setAiVisionNotice('جاري تحليل الصورة بالذكاء الاصطناعي (Gemini Vision)...');
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = reader.result as string;
        try {
          const res = await fetch('/api/v1/ai/inspect-photo', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ photoBase64: base64, mimeType: file.type }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data.altText) {
              setAltText(data.altText);
            }
            if (typeof data.ramp_slope_ok === 'boolean') {
              setRampOk(data.ramp_slope_ok);
            }
            if (typeof data.door_width_ok === 'boolean') {
              setDoorOk(data.door_width_ok);
            }
            if (data.reported_tier) {
              setTier(data.reported_tier);
            }
            setAiVisionNotice(data.observations_ar || 'تم تحليل الصورة واقتراح بيانات الإتاحة ووصف الشاشة تلقائياً.');
          }
        } catch {
          setAiVisionNotice(null);
        } finally {
          setIsInspectingPhoto(false);
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setIsInspectingPhoto(false);
      setAiVisionNotice(null);
    }
  };

  useEffect(() => {
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      return;
    }

    const supabase = getSupabaseBrowserClient();
    void supabase.auth.getSession().then(({ data: { session } }) => {
      setAccessToken(session?.access_token ?? null);
    });
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (selectedFile && !altText.trim()) {
      setErrorMsg('يرجى كتابة وصف الصورة لقارئات الشاشة عند إرفاق صورة.');
      return;
    }

    if (!accessToken) {
      setErrorMsg('يجب تسجيل الدخول لإرسال التقييم الميداني.');
      return;
    }

    setIsSubmitting(true);
    let photoUrl: string | null = null;

    if (selectedFile) {
      const formData = new FormData();
      formData.append('file', selectedFile);
      const uploadRes = await fetch('/api/v1/reports/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: formData,
      });

      if (!uploadRes.ok) {
        setErrorMsg('تعذر رفع الصورة المرفقة.');
        setIsSubmitting(false);
        return;
      }
      const uploadJson = (await uploadRes.json()) as { photo_url?: string };
      photoUrl = uploadJson.photo_url ?? null;
    }

    const res = await fetch('/api/v1/reports', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        place_id: placeId,
        reported_tier: tier,
        ramp_slope_ok: rampOk,
        door_width_ok: doorOk,
        has_restroom: hasRestroom,
        kids_friendly: kidsFriendly,
        notes: notes.trim() || null,
        photo_url: photoUrl,
        alt_text: altText.trim() || null,
      }),
    });

    setIsSubmitting(false);

    if (!res.ok) {
      setErrorMsg('تعذر إرسال التقرير. يرجى المحاولة مرة أخرى.');
      return;
    }

    if (isKids) {
      void persistKidsBadge('TAREEQ_EXPLORER');
    }

    setSuccessMsg('شكراً لك! تم إرسال التقييم الميداني للمراجعة.');
    setNotes('');
    setSelectedFile(null);
    setAltText('');
  };

  const btnSize = isKids ? 'min-h-[64px] min-w-[64px]' : 'min-h-[48px] min-w-[48px]';

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={`تقييم ميداني أو إبلاغ عن حالة المكان ${placeName}`}
        className={`mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 px-4 text-sm font-bold ${btnSize} ${
          isHighContrast
            ? 'border-white bg-black text-white hover:border-yellow-300 hover:text-yellow-300'
            : 'border-slate-700 bg-white text-slate-900 hover:bg-slate-100'
        }`}
      >
        <Flag className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>تقييم ميداني / إبلاغ عن حالة المكان</span>
      </button>

      <dialog
        ref={dialogRef}
        onClose={() => setIsOpen(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setIsOpen(false);
        }}
        aria-labelledby={`report-title-${placeId}`}
        className={`m-auto w-full max-w-lg rounded-2xl border-2 p-6 backdrop:bg-slate-900/40 z-[2000] ${
          isHighContrast
            ? 'border-yellow-300 bg-black text-white'
            : 'border-slate-300 bg-white text-slate-900'
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-300 pb-3">
          <h3 id={`report-title-${placeId}`} className="text-lg font-extrabold">
            تقييم ميداني: {placeName}
          </h3>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="إغلاق النافذة"
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border-2 border-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {!accessToken ? (
          <div className="mt-5 flex flex-col items-center gap-4 text-center">
            <p className="font-bold">
              يرجى تسجيل الدخول بحساب Google لإرسال تقييم ميداني موثوق.
            </p>
            <AuthButton />
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 flex flex-col gap-4">
            <fieldset>
              <legend className="text-sm font-bold">مستوى التهيئة</legend>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'accessible', label: 'مجهز بالكامل' },
                    { id: 'partial', label: 'شبه مجهز' },
                    { id: 'not_accessible', label: 'غير مجهز' },
                  ] as const
                ).map((opt) => (
                  <label
                    key={opt.id}
                    className={`flex min-h-[48px] cursor-pointer items-center justify-center rounded-xl border-2 px-2 text-center text-xs font-bold ${
                      tier === opt.id ? 'border-emerald-800 bg-emerald-50 text-slate-950' : 'border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`tier-${placeId}`}
                      value={opt.id}
                      checked={tier === opt.id}
                      onChange={() => setTier(opt.id)}
                      className="sr-only"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="grid grid-cols-2 gap-2 text-sm font-bold">
              <label className="flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 px-3">
                <input
                  type="checkbox"
                  checked={rampOk}
                  onChange={(e) => setRampOk(e.target.checked)}
                  className="h-5 w-5"
                />
                <span>منحدر آمن</span>
              </label>
              <label className="flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 px-3">
                <input
                  type="checkbox"
                  checked={doorOk}
                  onChange={(e) => setDoorOk(e.target.checked)}
                  className="h-5 w-5"
                />
                <span>عرض الباب مناسب</span>
              </label>
              <label className="flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 px-3">
                <input
                  type="checkbox"
                  checked={hasRestroom}
                  onChange={(e) => setHasRestroom(e.target.checked)}
                  className="h-5 w-5"
                />
                <span>حمام مجهز</span>
              </label>
              <label className="flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 px-3">
                <input
                  type="checkbox"
                  checked={kidsFriendly}
                  onChange={(e) => setKidsFriendly(e.target.checked)}
                  className="h-5 w-5"
                />
                <span>صديق للأطفال</span>
              </label>
              <label className="flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 px-3">
                <input type="checkbox" className="h-5 w-5" />
                <span>تواصل كتابي / لغة إشارة</span>
              </label>
              <label className="flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 px-3">
                <input type="checkbox" className="h-5 w-5" />
                <span>لوحات إرشادية واضحة</span>
              </label>
              <label className="flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 px-3">
                <input type="checkbox" className="h-5 w-5" />
                <span>مصعد</span>
              </label>
            </div>

            <div>
              <label htmlFor={`notes-${placeId}`} className="block text-sm font-bold">
                ملاحظات إضافية
              </label>
              <textarea
                id={`notes-${placeId}`}
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 w-full rounded-xl border-2 border-slate-400 p-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor={`photo-${placeId}`}
                className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl border-2 border-slate-400 px-4 text-sm font-bold"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>{selectedFile ? selectedFile.name : 'إرفاق صورة (اختياري)'}</span>
              </label>
              <input
                id={`photo-${placeId}`}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handleFileChange(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </div>

            {isInspectingPhoto && (
              <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 animate-pulse">
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>جاري فحص الصورة بالذكاء الاصطناعي وتوليد الوصف...</span>
              </p>
            )}
            {aiVisionNotice && !isInspectingPhoto && (
              <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{aiVisionNotice}</span>
              </p>
            )}

            {selectedFile && (
              <div>
                <label htmlFor={`alt-${placeId}`} className="block text-sm font-bold">
                  وصف الصورة لقارئات الشاشة (إلزامي)
                </label>
                <input
                  id={`alt-${placeId}`}
                  type="text"
                  required
                  value={altText}
                  onChange={(e) => setAltText(e.target.value)}
                  placeholder="مثال: منحدر خرساني عند المدخل الرئيسي"
                  className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-slate-400 px-3 text-sm"
                />
              </div>
            )}

            <div aria-live="polite" className="text-sm font-bold">
              {errorMsg && <p className="text-red-700">{errorMsg}</p>}
              <AnimatePresence>
                {successMsg && (
                  <motion.p
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center gap-1.5 text-emerald-800"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{successMsg}</span>
                  </motion.p>
                )}
              </AnimatePresence>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[48px] rounded-xl bg-emerald-800 px-4 font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
            >
              {isSubmitting ? 'جاري الإرسال...' : 'إرسال التقييم الميداني'}
            </button>
          </form>
        )}
      </dialog>
    </>
  );
}
