'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Copy, KeyRound, RefreshCw, Share2 } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import { normalizeOtpDigits } from '@/lib/family-otp';

interface FamilyOtpLinkerProps {
  onLinked: (childName: string) => void;
}

export function FamilyOtpLinker({ onLinked }: FamilyOtpLinkerProps) {
  const [generatedOtp, setGeneratedOtp] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [verifying, setVerifying] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const getToken = async (): Promise<string | null> => {
    const supabase = getSupabaseBrowserClient();
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setStatusMsg(null);
    try {
      const token = await getToken();
      const res = await fetch('/api/v1/family/otp/generate', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const json = (await res.json()) as { otp?: string; ttlSeconds?: number; error?: string };
      if (!res.ok || !json.otp) {
        setStatusMsg({ type: 'err', text: json.error || 'تعذر إنشاء الرمز' });
      } else {
        setGeneratedOtp(json.otp);
        setSecondsLeft(json.ttlSeconds ?? 300);
      }
    } catch {
      setStatusMsg({ type: 'err', text: 'حدث خطأ في الاتصال بالخادم' });
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!generatedOtp) return;
    await navigator.clipboard.writeText(generatedOtp);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    if (!generatedOtp) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'رمز ربط طريق المؤقت',
          text: `رمز الربط المؤقت الخاص بي في تطبيق طريق: ${generatedOtp} (صالح لمدة 5 دقائق)`,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopy();
  };

  const handleDigitChange = (index: number, raw: string) => {
    const cleaned = normalizeOtpDigits(raw);
    if (cleaned.length > 1) {
      const next = [...digits];
      for (let i = 0; i < 6 && i < cleaned.length; i++) {
        next[i] = cleaned[i];
      }
      setDigits(next);
      const focusIdx = Math.min(5, cleaned.length - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }
    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);
    if (cleaned && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const otp = digits.join('');
    if (otp.length !== 6) {
      setStatusMsg({ type: 'err', text: 'يرجى إدخال الرمز المكون من 6 أرقام كاملاً' });
      return;
    }
    setVerifying(true);
    setStatusMsg(null);
    try {
      const token = await getToken();
      const res = await fetch('/api/v1/family/otp/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ otp }),
      });
      const json = (await res.json()) as {
        linked?: boolean;
        childProfile?: { name: string };
        error?: string;
      };
      if (!res.ok || !json.linked) {
        setStatusMsg({ type: 'err', text: json.error || 'تعذر التحقق من الرمز' });
      } else {
        const name = json.childProfile?.name || 'حساب عائلي مرتبط';
        setStatusMsg({ type: 'ok', text: `تم ربط الحساب بنجاح: ${name}` });
        setDigits(['', '', '', '', '', '']);
        onLinked(name);
      }
    } catch {
      setStatusMsg({ type: 'err', text: 'حدث خطأ أثناء التحقق من الرمز' });
    } finally {
      setVerifying(false);
    }
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-4" dir="rtl">
      {/* Child Account: Generate OTP */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex items-center gap-2 text-sm font-black text-slate-900">
          <KeyRound className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          <span>إنشاء رمز OTP مؤقت (5 دقائق)</span>
        </div>

        {!generatedOtp || secondsLeft === 0 ? (
          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={generating}
            className="mt-3 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-black text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${generating ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{generatedOtp ? 'إنشاء رمز جديد' : 'إنشاء رمز OTP مؤقت (5 دقائق)'}</span>
          </button>
        ) : (
          <div className="mt-3 space-y-3 text-center">
            <div
              dir="ltr"
              className="mx-auto inline-flex items-center gap-3 rounded-2xl border-2 border-emerald-600 bg-white px-5 py-3 font-mono text-2xl font-black tracking-widest text-slate-950"
            >
              <span>{generatedOtp.slice(0, 3)}</span>
              <span className="text-slate-300">-</span>
              <span>{generatedOtp.slice(3)}</span>
            </div>
            <p className="text-xs font-bold text-emerald-800">
              صالح لمدة {mm}:{ss}
            </p>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-900 hover:bg-slate-100"
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>{copied ? 'تم النسخ' : 'نسخ الرمز'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleShare()}
                className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-900 hover:bg-slate-100"
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
                <span>مشاركة الرمز</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Parent Account: Verify 6-Digit OTP */}
      <form onSubmit={(e) => void handleVerify(e)} className="rounded-2xl border border-slate-200 bg-white p-4">
        <p className="text-sm font-black text-slate-900">ربط حساب بإدخال رمز OTP</p>
        <div dir="ltr" className="mt-3 flex justify-center gap-2">
          {digits.map((digit, idx) => (
            <input
              key={idx}
              ref={(el) => {
                inputRefs.current[idx] = el;
              }}
              type="text"
              inputMode="numeric"
              autoComplete={idx === 0 ? 'one-time-code' : 'off'}
              maxLength={6}
              value={digit}
              onChange={(e) => handleDigitChange(idx, e.target.value)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              aria-label={`الرقم ${idx + 1} من رمز التحقق`}
              className="h-12 w-11 rounded-xl border-2 border-slate-400 bg-white text-center font-mono text-lg font-black text-slate-950 focus:border-emerald-700 focus:outline-none"
            />
          ))}
        </div>

        <button
          type="submit"
          disabled={verifying}
          className="mt-3 inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-black text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {verifying ? 'جاري التحقق...' : 'تأكيد وربط الحساب'}
        </button>

        {statusMsg && (
          <div
            role="status"
            aria-live="polite"
            className={`mt-3 flex items-center gap-2 rounded-xl p-3 text-xs font-bold ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-50 text-emerald-900'
                : 'bg-rose-50 text-rose-900'
            }`}
          >
            {statusMsg.type === 'ok' && <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />}
            <span>{statusMsg.text}</span>
          </div>
        )}
      </form>
    </div>
  );
}
