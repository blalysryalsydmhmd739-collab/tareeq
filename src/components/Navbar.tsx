'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Accessibility, Network, User, X } from 'lucide-react';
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
  const popoverTriggerRef = useRef<HTMLButtonElement | null>(null);

  const closePopover = () => {
    setIsPopoverOpen(false);
    popoverTriggerRef.current?.focus();
  };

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
        closePopover();
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverContainerRef.current &&
        !popoverContainerRef.current.contains(e.target as Node)
      ) {
        closePopover();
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
      className={`sticky top-0 z-50 flex h-16 w-full max-w-full items-center justify-between gap-2 overflow-x-clip border-b px-3 backdrop-blur-md sm:px-6 ${
        isHighContrast
          ? 'border-yellow-300 bg-black/95 text-white'
          : 'border-slate-200/80 bg-white/95 text-slate-900 shadow-xs'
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
            className="hidden min-h-[44px] items-center rounded-lg px-2.5 text-xs font-bold hover:underline sm:inline-flex sm:px-3 sm:text-sm"
          >
            الخريطة
          </Link>
          <Link
            href="/transit-map"
            aria-label="شبكة المواصلات"
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold hover:underline sm:px-3 sm:text-sm ${
              isHighContrast ? 'text-yellow-300' : 'text-slate-800'
            }`}
          >
            <Network className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">شبكة المواصلات</span>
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
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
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
            ref={popoverTriggerRef}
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
            <>
              {/* Clickable Backdrop */}
              <div
                className="fixed inset-0 z-[1990] bg-slate-900/30"
                onClick={closePopover}
                aria-hidden="true"
              />

              <div
                role="dialog"
                aria-label="إعدادات الوصول"
                className={`fixed inset-x-3 top-20 z-[2000] max-h-[75dvh] overflow-y-auto rounded-2xl border p-3 shadow-lg sm:absolute sm:inset-x-auto sm:top-auto sm:left-0 sm:mt-2 sm:w-64 ${
                  isHighContrast
                    ? 'border-yellow-300 bg-black text-white'
                    : 'border-slate-200 bg-white text-slate-900'
                }`}
              >
                {/* Header Row with Title and Close Button */}
                <div className="mb-2 flex items-center justify-between border-b border-slate-200 pb-2">
                  <span className="text-xs font-extrabold opacity-80">إعدادات الوصول</span>
                  <button
                    type="button"
                    onClick={closePopover}
                    aria-label="إغلاق النافذة"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-300 hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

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

                {/* Bottom Done / Close Button */}
                <div className="mt-3 border-t border-slate-200 pt-2">
                  <button
                    type="button"
                    onClick={closePopover}
                    className="inline-flex min-h-[48px] w-full items-center justify-center rounded-lg bg-[#0B4F4A] text-sm font-bold text-white shadow-sm hover:bg-[#083b37]"
                  >
                    تم / إغلاق
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        <AuthButton />
      </div>
    </header>
  );
}
