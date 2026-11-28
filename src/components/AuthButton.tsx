'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogIn, LogOut, X } from 'lucide-react';
import { useAccessibility } from '@/context/AccessibilityContext';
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
    ? 'min-h-[64px] min-w-[64px] px-4 py-2 text-base'
    : 'min-h-[44px] min-w-[44px] px-3.5 py-2 text-sm';

  const btnColors = isHighContrast
    ? 'border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300 hover:text-black'
    : 'border-emerald-800 bg-emerald-800 text-white hover:bg-emerald-900';

  if (userEmail) {
    return (
      <button
        type="button"
        disabled={isLoading}
        onClick={() => void signOut()}
        aria-label={`تسجيل الخروج من الحساب ${userEmail}`}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border-2 font-bold transition-colors disabled:opacity-70 ${btnSize} ${btnColors}`}
      >
        <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>تسجيل الخروج</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsModalOpen(true)}
        aria-label="تسجيل الدخول أو إنشاء حساب"
        className={`inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border-2 font-bold transition-colors ${btnSize} ${btnColors}`}
      >
        <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="sm:hidden">دخول</span>
        <span className="hidden sm:inline">تسجيل الدخول</span>
      </button>

      <dialog
        ref={dialogRef}
        onClose={() => setIsModalOpen(false)}
        aria-labelledby="auth-dialog-title"
        className={`m-auto w-full max-w-md rounded-2xl border-2 p-6 backdrop:bg-black/60 ${
          isHighContrast
            ? 'border-yellow-300 bg-black text-white'
            : 'border-slate-200 bg-white text-slate-900'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 id="auth-dialog-title" className="text-lg font-extrabold">
            {authTab === 'login' ? 'تسجيل الدخول السريع' : 'إنشاء حساب جديد'}
          </h2>
          <button
            type="button"
            onClick={() => setIsModalOpen(false)}
            aria-label="إغلاق نافذة تسجيل الدخول"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div role="tablist" className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={authTab === 'login'}
            onClick={() => {
              setAuthTab('login');
              setErrorMsg(null);
            }}
            className={`min-h-[44px] rounded-xl border font-bold ${
              authTab === 'login'
                ? 'border-emerald-800 bg-emerald-800 text-white'
                : 'border-slate-300'
            }`}
          >
            دخول
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authTab === 'signup'}
            onClick={() => {
              setAuthTab('signup');
              setErrorMsg(null);
            }}
            className={`min-h-[44px] rounded-xl border font-bold ${
              authTab === 'signup'
                ? 'border-emerald-800 bg-emerald-800 text-white'
                : 'border-slate-300'
            }`}
          >
            حساب جديد
          </button>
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
              className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-slate-300 px-3 text-sm"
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
              className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-slate-300 px-3 text-sm"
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
            className="min-h-[48px] rounded-xl bg-emerald-800 px-4 font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
          >
            {isLoading
              ? 'جاري التنفيذ...'
              : authTab === 'login'
                ? 'دخول فوري'
                : 'إنشاء الحساب'}
          </button>
        </form>

        <div className="my-4 flex items-center gap-2 text-xs opacity-70">
          <span className="h-px flex-1 bg-slate-300" />
          <span>أو</span>
          <span className="h-px flex-1 bg-slate-300" />
        </div>

        <button
          type="button"
          disabled={isLoading}
          onClick={() => void signInWithGoogle()}
          aria-label="المتابعة بحساب Google"
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-slate-300 px-4 text-sm font-bold hover:bg-slate-50 disabled:opacity-60"
        >
          <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>المتابعة بحساب Google</span>
        </button>
      </dialog>
    </>
  );
}
