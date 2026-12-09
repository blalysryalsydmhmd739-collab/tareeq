'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Accessibility, Map as MapIcon, Network, QrCode, User, X } from 'lucide-react';
import { AuthButton } from '@/components/AuthButton';
import { LiquidSegmentedControl } from '@/components/ui/LiquidSegmentedControl';
import { TareeqLogo } from '@/components/ui/TareeqLogo';
import {
  useAccessibility,
  type ReducedMotionPref,
  type ThemeMode,
} from '@/context/AccessibilityContext';
import { handleLiquidPointerMove } from '@/lib/liquid-pointer';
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
              : 'border-slate-300 bg-slate-200 peer-checked:border-[#111111] peer-checked:bg-[#111111] peer-focus-visible:outline-[#111111]'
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

export function Navbar({ floating = false }: { floating?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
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

  const navValue: 'map' | 'transit' =
    pathname?.startsWith('/transit-map') ? 'transit' : 'map';

  return (
    <header
      className={
        floating
          ? 'sticky top-0 z-40 w-full px-1.5 pt-2 pb-1 pointer-events-none lg:fixed lg:inset-x-4 lg:top-3 lg:w-auto lg:p-0'
          : 'sticky top-0 z-40 w-full px-2 pt-2 pb-1 sm:px-4'
      }
    >
      <div
        className={`pointer-events-auto mx-auto flex min-h-14 w-full max-w-7xl items-center justify-between gap-1 rounded-full px-1.5 py-1 sm:gap-3 sm:px-3.5 ${
          isHighContrast
            ? 'border-2 border-yellow-300 bg-black text-white shadow-lg'
            : 'liquid-glass-pill text-slate-900'
        }`}
      >
        {/* Right (RTL start): Brand + Liquid Segmented Nav */}
        <div className="flex min-w-0 items-center gap-1 sm:gap-3">
          <Link
            href="/"
            aria-label="طريق — الصفحة الرئيسية"
            onPointerMove={handleLiquidPointerMove}
            className="liquid-sheen flex min-h-12 min-w-12 shrink-0 items-center justify-center gap-1.5 rounded-full px-1.5 font-extrabold sm:px-2"
          >
            <span
              aria-hidden="true"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full sm:h-9 sm:w-9 ${
                isHighContrast ? 'bg-white' : 'bg-white/90 shadow-xs'
              }`}
            >
              <TareeqLogo className="h-7 w-7 sm:h-8 sm:w-8" animatePath />
            </span>
            <span className="hidden text-lg tracking-tight min-[430px]:inline sm:text-xl">
              طريق
            </span>
          </Link>

          <nav aria-label="التنقل الرئيسي" className="flex items-center gap-1.5">
            <LiquidSegmentedControl<'map' | 'transit'>
              ariaLabel="التنقل بين الخريطة وشبكة المواصلات"
              compactMobile
              value={navValue}
              onChange={(next) => {
                router.push(next === 'transit' ? '/transit-map' : '/');
              }}
              options={[
                {
                  value: 'map',
                  label: 'الخريطة',
                  ariaLabel: 'الخريطة',
                  icon: (
                    <MapIcon
                      className="hidden h-4 w-4 sm:inline-block"
                      aria-hidden="true"
                    />
                  ),
                },
                {
                  value: 'transit',
                  label: 'شبكة المواصلات',
                  mobileLabel: 'المواصلات',
                  ariaLabel: 'شبكة المواصلات',
                  icon: (
                    <Network
                      className="hidden h-4 w-4 sm:inline-block"
                      aria-hidden="true"
                    />
                  ),
                },
              ]}
            />

            {(role === 'moderator' || role === 'admin') && (
              <Link
                href="/admin"
                className="hidden min-h-12 items-center rounded-full px-3 text-sm font-bold hover:underline md:inline-flex"
              >
                الإدارة
              </Link>
            )}
          </nav>
        </div>

        {/* Left (RTL end): Profile + Accessibility Popover + Auth */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Link
            href="/profile"
            aria-label="الملف الشخصي والإعدادات"
            onPointerMove={handleLiquidPointerMove}
            className={`liquid-sheen inline-flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border transition-colors ${
              isHighContrast
                ? 'border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300 hover:text-black'
                : 'border-white/80 bg-white/80 text-slate-900 shadow-xs hover:bg-white'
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
              onPointerMove={handleLiquidPointerMove}
              className={`liquid-sheen inline-flex h-12 w-12 items-center justify-center rounded-full border transition-colors ${
                isHighContrast
                  ? 'border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300 hover:text-black'
                  : 'border-white/80 bg-white/80 text-slate-900 shadow-xs hover:bg-white'
              }`}
            >
              <Accessibility className="h-5 w-5" aria-hidden="true" />
            </button>

            {isPopoverOpen && (
              <>
                {/* Clickable Backdrop */}
                <div
                  className="fixed inset-0 z-[1990] bg-slate-900/30 backdrop-blur-[2px]"
                  onClick={closePopover}
                  aria-hidden="true"
                />

                <div
                  role="dialog"
                  aria-label="إعدادات الوصول"
                  className={`fixed inset-x-3 top-20 z-[2000] max-h-[75dvh] overflow-y-auto rounded-3xl border p-3.5 shadow-2xl sm:absolute sm:inset-x-auto sm:top-auto sm:left-0 sm:mt-2 sm:w-68 ${
                    isHighContrast
                      ? 'border-yellow-300 bg-black text-white'
                      : 'liquid-glass text-slate-900'
                  }`}
                >
                  {/* Header Row with Title and Close Button */}
                  <div className="mb-2 flex items-center justify-between border-b border-slate-200/70 pb-2">
                    <span className="text-xs font-extrabold">إعدادات الوصول</span>
                    <button
                      type="button"
                      onClick={closePopover}
                      aria-label="إغلاق النافذة"
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-slate-300/80 bg-white/80 hover:bg-white"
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

                  {/* Family QR Linking Shortcut */}
                  <div className="mt-2 border-t border-slate-200/70 pt-2">
                    <Link
                      href="/profile#family-qr"
                      onClick={closePopover}
                      className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-bold transition-colors ${
                        isHighContrast
                          ? 'bg-yellow-300 text-black hover:bg-yellow-200'
                          : 'bg-white/90 text-slate-900 shadow-sm hover:bg-white'
                      }`}
                    >
                      <QrCode className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span className="text-right">ربط العائلة والمرافق (QR)</span>
                    </Link>
                  </div>

                  {/* Bottom Done / Close Button */}
                  <div className="mt-3 border-t border-slate-200/70 pt-2">
                    <button
                      type="button"
                      onClick={closePopover}
                      className={`inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl text-sm font-extrabold shadow-sm ${
                        isHighContrast
                          ? 'bg-yellow-300 text-black hover:bg-yellow-200'
                          : 'bg-[#111111] text-white hover:bg-black'
                      }`}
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
      </div>
    </header>
  );
}
