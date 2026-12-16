'use client';

import React, { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Award, FileText, Heart, Lock, Save, Shield, UserCheck, X } from 'lucide-react';
import { LiquidSegmentedControl } from '@/components/ui/LiquidSegmentedControl';
import { useAccessibility, type ThemeMode } from '@/context/AccessibilityContext';

// Lazy-load QR linking component (brings qrcode + jsqr) only when user reaches profile page
const FamilyQrLinker = dynamic(
  () => import('@/components/profile/FamilyQrLinker').then((m) => ({ default: m.FamilyQrLinker })),
  { ssr: false }
);
import {
  getFavorites,
  toggleFavoritePlace,
  type FavoritePlaceItem,
} from '@/lib/favorites';
import type {
  AccessibilityNeed,
  DefaultRadiusM,
  FontScale,
  PreferredLanguage,
} from '@/lib/i18n';
import {
  KIDS_BADGE_DEFINITIONS,
  loadGuestBadges,
  type KidsBadgeCode,
} from '@/lib/kids-badges';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import type {
  AccessibilityReportRow,
  UserGender,
  UserRole,
} from '@/types/database';

const ROLE_LABELS_AR: Record<UserRole, string> = {
  user: 'مستخدم',
  moderator: 'مراجع موثوق',
  admin: 'مدير النظام',
};

const MODERATION_LABELS_AR: Record<
  'pending' | 'approved' | 'rejected',
  string
> = {
  pending: 'قيد المراجعة',
  approved: 'معتمد',
  rejected: 'مرفوض',
};

export default function ProfilePage() {
  const {
    themeMode,
    setThemeMode,
    reducedMotion,
    setReducedMotion,
    preferredLanguage,
    setPreferredLanguage,
    fontScale,
    setFontScale,
    accessibilityNeed,
    setAccessibilityNeed,
    autoVoiceReadout,
    setAutoVoiceReadout,
    defaultRadiusM,
    setDefaultRadiusM,
  } = useAccessibility();
  const isHighContrast = themeMode === 'high_contrast';

  const [activeTab, setActiveTab] = useState<
    'reports' | 'badges' | 'favorites'
  >('reports');
  const [favorites, setFavorites] = useState<FavoritePlaceItem[]>([]);
  const [role, setRole] = useState<UserRole>('user');
  const [fullName, setFullName] = useState('ضيف طريق');
  const [email, setEmail] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<UserGender>('prefer_not_to_say');
  const [city, setCity] = useState('الإسكندرية');
  const [preferredMode, setPreferredMode] = useState<ThemeMode>(themeMode);
  const [reducedMotionPref, setReducedMotionPref] = useState(
    reducedMotion === 'always'
  );
  const [reports, setReports] = useState<AccessibilityReportRow[]>([]);
  const [badges, setBadges] = useState<KidsBadgeCode[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const deleteDialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) return;
    if (isDeleteDialogOpen && !dialog.open) dialog.showModal();
    else if (!isDeleteDialogOpen && dialog.open) dialog.close();
  }, [isDeleteDialogOpen]);

  useEffect(() => {
    setBadges(loadGuestBadges());
    setFavorites(getFavorites());
    try {
      const savedAvatar = window.localStorage.getItem('tareeq_avatar_url');
      if (savedAvatar) setAvatarUrl(savedAvatar);
    } catch {
      // Ignore storage errors
    }

    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      return;
    }

    const supabase = getSupabaseBrowserClient();
    void supabase.auth.getUser().then(async ({ data }) => {
      const user = data.user;
      if (!user) return;

      setEmail(user.email ?? null);
      const googleAvatar =
        (user.user_metadata?.avatar_url as string | undefined) ??
        (user.user_metadata?.picture as string | undefined) ??
        null;
      if (googleAvatar) {
        setAvatarUrl(googleAvatar);
      }

      const { data: profile } = await supabase
        .from('users')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (profile) {
        setRole(
          profile.role === 'admin' || profile.role === 'moderator'
            ? profile.role
            : 'user'
        );
        setFullName(profile.full_name ?? user.email ?? 'مستخدم طريق');
        if (profile.age) setAge(String(profile.age));
        if (profile.gender) setGender(profile.gender);
        if (profile.city) setCity(profile.city);
        if (profile.avatar_url) setAvatarUrl(profile.avatar_url);
        setPreferredMode(profile.preferred_mode);
        setReducedMotionPref(profile.reduced_motion_pref);
      }

      const { data: userReports } = await supabase
        .from('accessibility_reports')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (userReports) setReports(userReports);
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    setThemeMode(preferredMode);
    setReducedMotion(reducedMotionPref ? 'always' : 'user');

    if (
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      try {
        const supabase = getSupabaseBrowserClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (session?.access_token) {
          const res = await fetch('/api/v1/profile', {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({
              full_name: fullName.trim() || null,
              age: age ? Number.parseInt(age, 10) : null,
              gender,
              city,
              preferred_mode: preferredMode,
              reduced_motion_pref: reducedMotionPref,
              preferred_language: preferredLanguage,
              font_scale: fontScale,
              accessibility_need: accessibilityNeed,
              auto_voice_readout: autoVoiceReadout,
              default_radius_m: defaultRadiusM,
            }),
          });

          if (!res.ok) {
            setStatusMessage('تعذر حفظ التغييرات على الخادم.');
            return;
          }
        }
      } catch {
        setStatusMessage('تعذر الاتصال بالخادم، تم الحفظ محلياً.');
        return;
      }
    }

    setStatusMessage('تم حفظ إعدادات الملف الشخصي بنجاح.');
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-4xl flex-col px-4 py-8 sm:px-6">
      <header
        className={`mb-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl p-4 sm:px-6 ${
          isHighContrast ? 'border-2 border-yellow-300 bg-black text-white' : 'liquid-glass text-slate-950'
        }`}
      >
        <div className="flex items-center gap-3">
          <label
            htmlFor="profile-avatar-upload"
            aria-label="تغيير الصورة الشخصية"
            className={`relative inline-flex h-16 w-16 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 ${
              isHighContrast
                ? 'border-yellow-300 bg-black text-yellow-300'
                : 'border-white/90 bg-white/80 text-slate-900 shadow-sm'
            }`}
          >
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt={`الصورة الشخصية لـ ${fullName}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <UserCheck className="h-7 w-7" aria-hidden="true" />
            )}
            <input
              id="profile-avatar-upload"
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  const dataUrl = reader.result as string;
                  setAvatarUrl(dataUrl);
                  try {
                    window.localStorage.setItem('tareeq_avatar_url', dataUrl);
                  } catch {
                    // Ignore storage quota
                  }
                };
                reader.readAsDataURL(file);
              }}
            />
          </label>
          <div>
            <h1 className="text-2xl font-extrabold">الملف الشخصي — {fullName}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
              <span className="rounded-lg border border-current px-2.5 py-0.5 font-bold">
                {ROLE_LABELS_AR[role]}
              </span>
              {email && <span className="opacity-80">{email}</span>}
            </div>
          </div>
        </div>

        <nav aria-label="التنقل في الملف الشخصي" className="flex gap-2">
          <Link
            href="/"
            aria-label="العودة إلى الخريطة الرئيسية"
            className={`liquid-sheen inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full px-5 font-extrabold transition-colors ${
              isHighContrast
                ? 'border-2 border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300 hover:text-black'
                : 'bg-[#111111] text-white shadow-sm hover:bg-black'
            }`}
          >
            العودة للخريطة
          </Link>
        </nav>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex flex-1 flex-col gap-8 focus:outline-none"
      >
        <form
          onSubmit={(e) => void handleSave(e)}
          className={`flex flex-col gap-5 rounded-3xl border p-6 ${
            isHighContrast
              ? 'border-2 border-yellow-300 bg-black text-white'
              : 'liquid-glass text-slate-900'
          }`}
        >
          <h2 className="text-xl font-extrabold">تفضيلات الحساب وإمكانية الوصول</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="profile-full-name" className="block text-sm font-bold">
                الاسم الكامل
              </label>
              <input
                id="profile-full-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="أدخل اسمك..."
                className="mt-1 min-h-[48px] w-full rounded-2xl border border-slate-900/15 bg-white/85 px-3 font-bold text-slate-900 shadow-inner"
              />
            </div>

            <div>
              <label htmlFor="profile-age" className="block text-sm font-bold">
                العمر
              </label>
              <input
                id="profile-age"
                type="number"
                min={1}
                max={120}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="mt-1 min-h-[48px] w-full rounded-2xl border border-slate-900/15 bg-white/85 px-3 font-bold text-slate-900 shadow-inner"
              />
            </div>

            <div>
              <label htmlFor="profile-city" className="block text-sm font-bold">
                المدينة
              </label>
              <input
                id="profile-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 min-h-[48px] w-full rounded-2xl border border-slate-900/15 bg-white/85 px-3 font-bold text-slate-900 shadow-inner"
              />
            </div>

            <div>
              <label htmlFor="profile-gender" className="block text-sm font-bold">
                الجنس
              </label>
              <select
                id="profile-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as UserGender)}
                className="mt-1 min-h-[48px] w-full rounded-2xl border border-slate-900/15 bg-white/85 px-3 font-bold text-slate-900 shadow-inner"
              >
                <option value="male">ذكر</option>
                <option value="female">أنثى</option>
                <option value="prefer_not_to_say">أفضل عدم التحديد</option>
              </select>
            </div>

            <div>
              <label htmlFor="profile-mode" className="block text-sm font-bold">
                وضع العرض المفضل
              </label>
              <select
                id="profile-mode"
                value={preferredMode}
                onChange={(e) => setPreferredMode(e.target.value as ThemeMode)}
                className="mt-1 min-h-[48px] w-full rounded-2xl border border-slate-900/15 bg-white/85 px-3 font-bold text-slate-900 shadow-inner"
              >
                <option value="standard">الوضع القياسي</option>
                <option value="kids">وضع الأطفال</option>
                <option value="high_contrast">تباين عالٍ</option>
              </select>
            </div>
            <div>
              <label htmlFor="profile-language" className="block text-sm font-bold">
                اللغة المفضلة
              </label>
              <select
                id="profile-language"
                value={preferredLanguage}
                onChange={(e) =>
                  setPreferredLanguage(e.target.value as PreferredLanguage)
                }
                className="mt-1 min-h-[48px] w-full rounded-2xl border border-slate-900/15 bg-white/85 px-3 font-bold text-slate-900 shadow-inner"
              >
                <option value="ar">العربية (RTL)</option>
                <option value="en">English (LTR)</option>
              </select>
            </div>

            <div>
              <label htmlFor="profile-font-scale" className="block text-sm font-bold">
                حجم الخط
              </label>
              <select
                id="profile-font-scale"
                value={fontScale}
                onChange={(e) => setFontScale(e.target.value as FontScale)}
                className="mt-1 min-h-[48px] w-full rounded-2xl border border-slate-900/15 bg-white/85 px-3 font-bold text-slate-900 shadow-inner"
              >
                <option value="normal">عادي (16px)</option>
                <option value="large">كبير (18.5px)</option>
                <option value="xlarge">كبير جداً (21px)</option>
              </select>
            </div>

            <div>
              <label htmlFor="profile-need" className="block text-sm font-bold">
                الاحتياج الأساسي
              </label>
              <select
                id="profile-need"
                value={accessibilityNeed}
                onChange={(e) =>
                  setAccessibilityNeed(e.target.value as AccessibilityNeed)
                }
                className="mt-1 min-h-[48px] w-full rounded-2xl border border-slate-900/15 bg-white/85 px-3 font-bold text-slate-900 shadow-inner"
              >
                <option value="all">الكل</option>
                <option value="wheelchair">كرسي متحرك</option>
                <option value="visual">إعاقة بصرية</option>
                <option value="hearing">إعاقة سمعية</option>
                <option value="sensory">حساسية حسية</option>
              </select>
            </div>

            <div>
              <label htmlFor="profile-radius" className="block text-sm font-bold">
                نطاق البحث الافتراضي
              </label>
              <select
                id="profile-radius"
                value={defaultRadiusM}
                onChange={(e) =>
                  setDefaultRadiusM(Number(e.target.value) as DefaultRadiusM)
                }
                className="mt-1 min-h-[48px] w-full rounded-2xl border border-slate-900/15 bg-white/85 px-3 font-bold text-slate-900 shadow-inner"
              >
                <option value={1000}>1 كم</option>
                <option value={3000}>3 كم</option>
                <option value={5000}>5 كم</option>
                <option value={10000}>10 كم</option>
              </select>
            </div>
          </div>

          <label className="flex min-h-[48px] cursor-pointer items-center gap-3 font-bold">
            <input
              type="checkbox"
              checked={autoVoiceReadout}
              onChange={(e) => setAutoVoiceReadout(e.target.checked)}
              className="h-5 w-5"
            />
            <span>تفعيل القراءة الصوتية التلقائية عند اختيار مكان</span>
          </label>

          <label className="flex min-h-[48px] cursor-pointer items-center gap-3 font-bold">
            <input
              type="checkbox"
              checked={reducedMotionPref}
              onChange={(e) => setReducedMotionPref(e.target.checked)}
              className="h-5 w-5"
            />
            <span>تفعيل تقليل الحركة دائماً</span>
          </label>

          {statusMessage && (
            <p role="status" className="text-sm font-bold text-emerald-800">
              {statusMessage}
            </p>
          )}

          <button
            type="submit"
            aria-label="حفظ إعدادات الملف الشخصي"
            className={`liquid-sheen inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 self-start rounded-full px-6 py-2 font-extrabold shadow-md transition-colors ${
              isHighContrast
                ? 'bg-yellow-300 text-black hover:bg-yellow-200'
                : 'bg-[#111111] text-white hover:bg-black'
            }`}
          >
            <Save className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>حفظ التغييرات</span>
          </button>

          {email && (
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={async () => {
                  const supabase = getSupabaseBrowserClient();
                  await supabase.auth.signOut();
                  window.location.href = '/';
                }}
                className="liquid-sheen liquid-glass-pill min-h-[48px] rounded-full px-5 text-sm font-extrabold text-slate-900 hover:bg-white"
              >
                تسجيل الخروج
              </button>
              <button
                type="button"
                onClick={() => setIsDeleteDialogOpen(true)}
                className="min-h-[48px] rounded-full border-2 border-red-700 bg-white/70 px-5 text-sm font-extrabold text-red-700 hover:bg-red-50"
              >
                حذف الحساب
              </button>

              <dialog
                ref={deleteDialogRef}
                role="alertdialog"
                aria-labelledby="delete-account-title"
                onClose={() => setIsDeleteDialogOpen(false)}
                onClick={(e) => {
                  if (e.target === deleteDialogRef.current) setIsDeleteDialogOpen(false);
                }}
                className="liquid-glass m-auto w-[calc(100%-1.5rem)] max-w-md rounded-3xl border border-red-700/50 p-6 text-slate-900 shadow-2xl backdrop:bg-slate-950/45 backdrop:backdrop-blur-xs"
              >
                <div className="mb-3 flex items-center justify-between border-b border-red-200 pb-3">
                  <h3 id="delete-account-title" className="text-lg font-extrabold text-red-800">
                    تأكيد حذف الحساب نهائياً
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsDeleteDialogOpen(false)}
                    aria-label="إغلاق النافذة"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-300 hover:bg-slate-100"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
                <p className="mt-2 text-sm leading-relaxed">
                  هل أنت متأكد من رغبتك في حذف حسابك وجميع بياناتك؟ لا يمكن التراجع عن هذا الإجراء.
                </p>
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsDeleteDialogOpen(false)}
                    className="min-h-[48px] rounded-xl border border-slate-300 px-4 text-sm font-bold"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const supabase = getSupabaseBrowserClient();
                      const {
                        data: { session },
                      } = await supabase.auth.getSession();
                      if (session?.access_token) {
                        await fetch('/api/v1/profile', {
                          method: 'DELETE',
                          headers: {
                            Authorization: `Bearer ${session.access_token}`,
                          },
                        });
                      }
                      await supabase.auth.signOut();
                      window.location.href = '/';
                    }}
                    className="min-h-[48px] rounded-xl bg-red-700 px-4 text-sm font-bold text-white hover:bg-red-800"
                  >
                    تأكيد الحذف
                  </button>
                </div>
              </dialog>
            </div>
          )}
        </form>

        {/* Family QR Linking - Always Visible Section */}
        <section
          id="family-qr"
          aria-label="ربط العائلة والمرافق"
          className={`flex flex-col gap-4 scroll-mt-4 rounded-3xl border p-6 ${
            isHighContrast
              ? 'border-2 border-yellow-300 bg-black text-white'
              : 'liquid-glass text-slate-900'
          }`}
        >
          <div className="flex items-center gap-3">
            <Shield className="h-6 w-6 shrink-0" aria-hidden="true" />
            <h2 className="text-xl font-extrabold">ربط العائلة والمرافق (Family QR)</h2>
          </div>
          <p className="text-sm leading-relaxed opacity-90">
            يمكنك ربط حساب الطفل أو المرافق معك بواسطة رمز QR أو رمز مكون من 6 أرقام. سيتمكن الوالد/المرافق من متابعة الموقع والأنشطة.
          </p>
          <FamilyQrLinker
            currentUserName={fullName}
            isChildUser={
              themeMode === 'kids' ||
              (age !== '' && Number.parseInt(age, 10) < 13)
            }
          />
        </section>

        {/* Tabs for Reports, Badges, Favorites */}
        <section aria-label="تقاريري وشاراتي والمفضلة">
          <div className="mb-4">
            <LiquidSegmentedControl<'reports' | 'favorites' | 'badges'>
              ariaLabel="أقسام الملف الشخصي"
              fullWidth
              compactMobile
              value={activeTab}
              onChange={setActiveTab}
              options={[
                {
                  value: 'reports',
                  label: `تقاريري (${reports.length})`,
                  icon: <FileText className="h-4 w-4" aria-hidden="true" />,
                },
                {
                  value: 'favorites',
                  label: `المفضلة (${favorites.length})`,
                  icon: <Heart className="h-4 w-4" aria-hidden="true" />,
                },
                {
                  value: 'badges',
                  label: `شاراتي (${badges.length})`,
                  icon: <Award className="h-4 w-4" aria-hidden="true" />,
                },
              ]}
            />
          </div>

          {activeTab === 'reports' && (
            <div role="tabpanel" className="flex flex-col gap-3">
              {reports.length === 0 ? (
                <p className="liquid-glass rounded-3xl border border-dashed border-slate-900/20 p-6 text-center font-bold">
                  لم تقم بإرسال أي تقارير ميدانية بعد.
                </p>
              ) : (
                reports.map((report) => (
                  <div
                    key={report.id}
                    className="liquid-glass rounded-3xl p-4"
                  >
                    <p className="font-bold">
                      الحالة:{' '}
                      {MODERATION_LABELS_AR[report.moderation_status ?? 'pending']}
                    </p>
                    {report.notes && <p className="mt-1 text-sm">{report.notes}</p>}
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'favorites' && (
            <div role="tabpanel" className="flex flex-col gap-3">
              {favorites.length === 0 ? (
                <p className="liquid-glass rounded-3xl border border-dashed border-slate-900/20 p-6 text-center font-bold">
                  قائمة المفضلة فارغة. أضف أماكن من الخريطة لتظهر هنا.
                </p>
              ) : (
                favorites.map((fav) => (
                  <div
                    key={fav.id}
                    className="liquid-glass flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4"
                  >
                    <div>
                      <p className="font-extrabold">{fav.name_ar}</p>
                      <p className="text-xs opacity-80">{fav.tier_label_ar}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFavorites(toggleFavoritePlace(fav))}
                      className="min-h-[44px] rounded-full border border-rose-600 bg-white/80 px-4 text-xs font-bold text-rose-700 hover:bg-rose-50"
                    >
                      إزالة
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'badges' && (
            <div
              role="tabpanel"
              className="grid grid-cols-1 gap-3 sm:grid-cols-3"
            >
              {KIDS_BADGE_DEFINITIONS.map((b) => {
                const unlocked = badges.includes(b.code);
                return (
                  <div
                    key={b.code}
                    className={`rounded-2xl border p-4 ${
                      unlocked
                        ? 'border-[#111111] bg-white/90 shadow-sm'
                        : 'border-slate-900/10 bg-white/40 opacity-65'
                    }`}
                  >
                    <p className="flex items-center gap-2 text-lg font-bold">
                      {unlocked ? (
                        <Award className="h-5 w-5 shrink-0 text-[#111111]" aria-hidden="true" />
                      ) : (
                        <Lock className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
                      )}
                      <span>{b.title_ar}</span>
                    </p>
                    <p className="mt-1 text-sm">{b.description_ar}</p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
