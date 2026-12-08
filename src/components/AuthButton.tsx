'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogIn, X } from 'lucide-react';
import { LiquidSegmentedControl } from '@/components/ui/LiquidSegmentedControl';
import { useAccessibility } from '@/context/AccessibilityContext';
import { handleLiquidPointerMove } from '@/lib/liquid-pointer';
import { getSupabaseBrowserClient } from '@/lib/supabase';

export function AuthButton() {
  const router = useRouter();
  const { themeMode } = useAccessibility();
  const isHighContrast = themeMode === 'high_contrast';
  const isKids = themeMode === 'kids';

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isConfigured, setIsConfigured] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      return;
    }

    setIsConfigured(true);
    const supabase = getSupabaseBrowserClient();

    void supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isModalOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isModalOpen && dialog.open) {
      dialog.close();
    }
  }, [isModalOpen]);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConfigured || isLoading) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    setIsLoading(true);
    const supabase = getSupabaseBrowserClient();

    if (authTab === 'login') {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      setIsLoading(false);
      if (error) {
        setErrorMsg('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
        return;
      }
      setIsModalOpen(false);
      router.refresh();
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });
    setIsLoading(false);

    if (error) {
      setErrorMsg('تعذر إنشاء الحساب. تأكد من صحة البريد وكلمة المرور (6 أحرف على الأقل).');
      return;
    }

    if (data.session) {
      setIsModalOpen(false);
      router.push('/onboarding');
      return;
    }

    setSuccessMsg(
      'تم إنشاء الحساب بنجاح! يرجى تأكيد بريدك الإلكتروني ثم تسجيل الدخول.'
    );
  };

  const signInWithGoogle = async () => {
    if (!isConfigured || isLoading) return;
    setIsLoading(true);
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) {
      setIsLoading(false);
      setErrorMsg('تعذر الاتصال بحساب Google.');
    }
  };

  const signOut = async () => {
    if (!isConfigured || isLoading) return;
    setIsLoading(true);
    const supabase = getSupabaseBrowserClient();
    await supabase.auth.signOut();
    setUserEmail(null);
    setIsLoading(false);
    router.refresh();
  };

  const btnSize = isKids
    ? 'min-h-16 min-w-16 px-4 py-2 text-base'
    : 'min-h-12 min-w-12 px-2 py-2 text-xs min-[400px]:px-2.5 sm:px-4 sm:text-sm';

  const btnColors = isHighContrast
    ? 'border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300 hover:text-black'
    : 'border-[#111111] bg-[#111111] text-white hover:bg-black shadow-sm';

  if (userEmail) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsModalOpen(true)}
        aria-label="دخول — تسجيل الدخول أو إنشاء حساب"
        className={`liquid-sheen inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border font-bold transition-colors ${btnSize} ${btnColors}`}
      >
        <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="hidden min-[400px]:inline sm:hidden">دخول</span>
        <span className="hidden sm:inline">تسجيل الدخول</span>
      </button>

      <dialog
        ref={dialogRef}
        onClose={() => setIsModalOpen(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setIsModalOpen(false);
        }}
        aria-labelledby="auth-dialog-title"
        className={`m-auto w-[calc(100%-1.5rem)] max-w-md rounded-3xl border p-6 shadow-2xl backdrop:bg-slate-950/45 backdrop:backdrop-blur-xs ${
          isHighContrast
            ? 'border-2 border-yellow-300 bg-black text-white'
            : 'liquid-glass text-slate-950'
        }`}
      >
        <div
          className={`flex items-center justify-between border-b pb-3 ${
            isHighContrast ? 'border-yellow-300/40' : 'border-slate-900/10'
          }`}
        >
          <h2 id="auth-dialog-title" className="text-lg font-extrabold">
            {authTab === 'login' ? 'تسجيل الدخول السريع' : 'إنشاء حساب جديد'}
          </h2>
          <button
            type="button"
            onClick={() => setIsModalOpen(false)}
            onPointerMove={handleLiquidPointerMove}
            aria-label="إغلاق نافذة تسجيل الدخول"
            className={`liquid-sheen inline-flex h-12 w-12 items-center justify-center rounded-full border transition-colors ${
              isHighContrast
                ? 'border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300 hover:text-black'
                : 'liquid-glass-pill text-slate-900 hover:bg-white'
            }`}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4">
          <LiquidSegmentedControl<'login' | 'signup'>
            ariaLabel="اختيار نوع المصادقة"
            fullWidth
            value={authTab}
            onChange={(nextTab) => {
              setAuthTab(nextTab);
              setErrorMsg(null);
            }}
            options={[
              { value: 'login', label: 'دخول' },
              { value: 'signup', label: 'حساب جديد' },
            ]}
          />
        </div>

        <form onSubmit={(e) => void handleEmailAuth(e)} className="mt-4 flex flex-col gap-3">
          <div>
            <label htmlFor="auth-email" className="block text-sm font-bold">
              البريد الإلكتروني
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className={`mt-1 min-h-[48px] w-full rounded-2xl border px-3.5 text-sm font-medium focus:outline-none focus:ring-2 ${
                isHighContrast
                  ? 'border-yellow-300 bg-black text-white focus:ring-yellow-300'
                  : 'border-slate-900/15 bg-white/85 text-slate-950 shadow-inner focus:border-[#111111] focus:ring-[#111111]/15'
              }`}
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-sm font-bold">
              كلمة المرور
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              className={`mt-1 min-h-[48px] w-full rounded-2xl border px-3.5 text-sm font-medium focus:outline-none focus:ring-2 ${
                isHighContrast
                  ? 'border-yellow-300 bg-black text-white focus:ring-yellow-300'
                  : 'border-slate-900/15 bg-white/85 text-slate-950 shadow-inner focus:border-[#111111] focus:ring-[#111111]/15'
              }`}
            />
          </div>

          {errorMsg && (
            <p role="alert" className="text-sm font-bold text-red-700">
              {errorMsg}
            </p>
          )}

          {successMsg && (
            <p role="status" className="text-sm font-bold text-emerald-800">
              {successMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={isLoading}
            onPointerMove={handleLiquidPointerMove}
            className={`liquid-sheen min-h-[48px] rounded-2xl px-4 font-extrabold shadow-md transition-colors disabled:opacity-60 ${
              isHighContrast
                ? 'bg-yellow-300 text-black hover:bg-yellow-200'
                : 'bg-[#111111] text-white hover:bg-black'
            }`}
          >
            {isLoading
              ? 'جاري التنفيذ...'
              : authTab === 'login'
                ? 'دخول فوري'
                : 'إنشاء الحساب'}
          </button>
        </form>

        <div className="my-4 flex items-center gap-2 text-xs font-bold opacity-70">
          <span className="h-px flex-1 bg-slate-900/15" />
          <span>أو</span>
          <span className="h-px flex-1 bg-slate-900/15" />
        </div>

        <button
          type="button"
          disabled={isLoading}
          onClick={() => void signInWithGoogle()}
          onPointerMove={handleLiquidPointerMove}
          aria-label="المتابعة بحساب Google"
          className={`liquid-sheen flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-extrabold transition-colors disabled:opacity-60 ${
            isHighContrast
              ? 'border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300 hover:text-black'
              : 'liquid-glass-pill text-slate-900 hover:bg-white'
          }`}
        >
          <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>المتابعة بحساب Google</span>
        </button>
      </dialog>
    </>
  );
}
