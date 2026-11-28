'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Accessibility, User } from 'lucide-react';
import { AuthButton } from '@/components/AuthButton';
import { TareeqLogo } from '@/components/ui/TareeqLogo';
import {
  useAccessibility,
  type ReducedMotionPref,
  type ThemeMode,
} from '@/context/AccessibilityContext';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import type { UserRole } from '@/types/database';

function PillSwitch({
  id,
  label,
  ariaLabel,
  checked,
  onChange,
  isHighContrast,
}: {
  id: string;
  label: string;
  ariaLabel: string;
  checked: boolean;
  onChange: () => void;
  isHighContrast: boolean;
}) {
  return (
    <label
      htmlFor={id}
      className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-2 py-1.5 text-sm font-bold select-none"
    >
      <span>{label}</span>
      <span className="relative inline-flex items-center">
        <input
          id={id}
          type="checkbox"
          role="switch"
          aria-checked={checked}
          aria-label={ariaLabel}
          checked={checked}
          onChange={onChange}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className={`h-6 w-11 rounded-full border-2 transition-colors peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 ${
            isHighContrast
              ? 'border-yellow-300 bg-black peer-checked:bg-yellow-300 peer-focus-visible:outline-yellow-300'
              : 'border-slate-300 bg-slate-200 peer-checked:border-emerald-800 peer-checked:bg-emerald-800 peer-focus-visible:outline-emerald-800'
          }`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute right-0.5 h-4 w-4 rounded-full transition-transform peer-checked:-translate-x-5 ${
            isHighContrast
              ? 'bg-yellow-300 peer-checked:bg-black'
              : 'bg-white shadow-sm'
          }`}
        />
      </span>
    </label>
  );
}

export function Navbar() {
  const {
    themeMode,
    setThemeMode,
    toggleHighContrast,
    reducedMotion,
    toggleReducedMotion,
  } = useAccessibility();

  const isHighContrast = themeMode === 'high_contrast';
  const isKids = themeMode === 'kids';
  const isReducedMotion = reducedMotion === 'always';

  const [role, setRole] = useState<UserRole>('user');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const popoverContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      return;
    }

    const supabase = getSupabaseBrowserClient();
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const googleAvatar =
        (data.user.user_metadata?.avatar_url as string | undefined) ??
        (data.user.user_metadata?.picture as string | undefined) ??
        null;
      if (googleAvatar) setAvatarUrl(googleAvatar);
      const { data: profile } = await supabase
        .from('users')
        .select('role, avatar_url')
        .eq('id', data.user.id)
        .maybeSingle();
      if (profile?.avatar_url) setAvatarUrl(profile.avatar_url);
      if (profile?.role === 'admin' || profile?.role === 'moderator') {
        setRole(profile.role);
      }
    });
  }, []);

  useEffect(() => {
    if (!isPopoverOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPopoverOpen(false);
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverContainerRef.current &&
        !popoverContainerRef.current.contains(e.target as Node)
      ) {
        setIsPopoverOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isPopoverOpen]);

  const syncPreferencesToProfile = async (
    nextMode: ThemeMode,
    nextMotion: ReducedMotionPref
  ) => {
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      return;
    }
    try {
      const supabase = getSupabaseBrowserClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) return;

      await fetch('/api/v1/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          preferred_mode: nextMode,
          reduced_motion_pref: nextMotion === 'always',
        }),
      });
    } catch {
      // Non-fatal; localStorage still persists guest/offline state
    }
  };

  return (
    <header
      className={`sticky top-0 z-50 flex h-16 items-center justify-between gap-3 border-b px-4 backdrop-blur-md lg:px-6 ${
        isHighContrast
          ? 'border-yellow-300 bg-black/95 text-white'
          : 'border-slate-200 bg-white/95 text-slate-900'
      }`}
    >
      {/* Right (RTL start): Brand + Primary Nav Links */}
      <div className="flex items-center gap-4">
        <Link
          href="/"
          aria-label="طريق — الصفحة الرئيسية"
          className="flex min-h-[44px] items-center gap-2 font-extrabold"
        >
          <span
            aria-hidden="true"
            className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${
              isHighContrast ? 'bg-white' : 'bg-slate-50'
            }`}
          >
            <TareeqLogo className="h-9 w-9" animatePath />
          </span>
          <span className="text-xl tracking-tight">طريق</span>
        </Link>

        <nav
          aria-label="التنقل الرئيسي"
          className="flex items-center gap-1"
        >
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center rounded-lg px-2.5 text-xs font-bold hover:underline sm:px-3 sm:text-sm"
          >
            الخريطة
          </Link>
          <Link
            href="/profile"
            className="inline-flex min-h-[44px] items-center rounded-lg px-2.5 text-xs font-bold hover:underline sm:px-3 sm:text-sm"
          >
            ملفي
          </Link>
          {(role === 'moderator' || role === 'admin') && (
            <Link
              href="/admin"
              className="inline-flex min-h-[44px] items-center rounded-lg px-3 text-sm font-bold hover:underline"
            >
              الإدارة
            </Link>
          )}
        </nav>
      </div>

      {/* Left (RTL end): Profile Icon + Accessibility Popover Button + Auth Button */}
      <div className="flex items-center gap-2">
        <Link
          href="/profile"
          aria-label="الملف الشخصي والإعدادات"
          className={`inline-flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border-2 transition-colors ${
            isHighContrast
              ? 'border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300 hover:text-black'
              : 'border-slate-800 bg-slate-100 text-slate-900 hover:border-emerald-800 hover:bg-emerald-50'
          }`}
        >
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt="الصورة الشخصية"
              className="h-full w-full object-cover"
            />
          ) : (
            <User className="h-5 w-5" aria-hidden="true" />
          )}
        </Link>

        <div ref={popoverContainerRef} className="relative">
          <button
            type="button"
            aria-label="إعدادات الوصول السريعة"
            aria-expanded={isPopoverOpen}
            aria-haspopup="dialog"
            onClick={() => setIsPopoverOpen((prev) => !prev)}
            className={`inline-flex h-12 w-12 items-center justify-center rounded-xl border transition-colors ${
              isHighContrast
                ? 'border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300 hover:text-black'
                : 'border-slate-300 bg-white text-slate-900 hover:border-emerald-800 hover:bg-emerald-50'
            }`}
          >
            <Accessibility className="h-5 w-5" aria-hidden="true" />
          </button>

          {isPopoverOpen && (
            <div
              role="dialog"
              aria-label="إعدادات الوصول"
              className={`absolute left-0 mt-2 w-64 rounded-2xl border p-3 shadow-lg ${
                isHighContrast
                  ? 'border-yellow-300 bg-black text-white'
                  : 'border-slate-200 bg-white text-slate-900'
              }`}
            >
              <p className="mb-2 border-b border-slate-200 pb-2 text-xs font-extrabold opacity-80">
                إعدادات الوصول
              </p>
              <div className="flex flex-col gap-1">
                <PillSwitch
                  id="switch-high-contrast"
                  label="تباين عالٍ"
                  ariaLabel="تبديل وضع التباين العالي 7 إلى 1"
                  checked={isHighContrast}
                  onChange={() => {
                    const nextMode: ThemeMode = isHighContrast
                      ? 'standard'
                      : 'high_contrast';
                    toggleHighContrast();
                    void syncPreferencesToProfile(nextMode, reducedMotion);
                  }}
                  isHighContrast={isHighContrast}
                />
                <PillSwitch
                  id="switch-reduced-motion"
                  label="تقليل الحركة"
                  ariaLabel="تبديل تقليل الحركة"
                  checked={isReducedMotion}
                  onChange={() => {
                    const nextMotion: ReducedMotionPref = isReducedMotion
                      ? 'user'
                      : 'always';
                    toggleReducedMotion();
                    void syncPreferencesToProfile(themeMode, nextMotion);
                  }}
                  isHighContrast={isHighContrast}
                />
                <PillSwitch
                  id="switch-kids-mode"
                  label="وضع الأطفال"
                  ariaLabel="تبديل وضع الأطفال"
                  checked={isKids}
                  onChange={() => {
                    const nextMode: ThemeMode = isKids ? 'standard' : 'kids';
                    setThemeMode(nextMode);
                    void syncPreferencesToProfile(nextMode, reducedMotion);
                  }}
                  isHighContrast={isHighContrast}
                />
              </div>
            </div>
          )}
        </div>

        <AuthButton />
      </div>
    </header>
  );
}
