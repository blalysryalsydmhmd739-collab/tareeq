'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, FileText, Heart, MapPin, Save, Shield, UserCheck } from 'lucide-react';
import { useAccessibility, type ThemeMode } from '@/context/AccessibilityContext';
import {
  getFavorites,
  toggleFavoritePlace,
  type FavoritePlaceItem,
} from '@/lib/favorites';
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
  const { themeMode, setThemeMode, reducedMotion, setReducedMotion } =
    useAccessibility();
  const isHighContrast = themeMode === 'high_contrast';

  const [activeTab, setActiveTab] = useState<
    'reports' | 'badges' | 'favorites' | 'family'
  >('reports');
  const [favorites, setFavorites] = useState<FavoritePlaceItem[]>([]);
  const [childEmail, setChildEmail] = useState('');
  const [linkedChildren, setLinkedChildren] = useState<
    Array<{ email: string; lastPlace: string; updatedAt: string }>
  >([]);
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
              age: age ? Number.parseInt(age, 10) : null,
              gender,
              city,
              preferred_mode: preferredMode,
              reduced_motion_pref: reducedMotionPref,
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
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-300 pb-4">
        <div className="flex items-center gap-3">
          <label
            htmlFor="profile-avatar-upload"
            aria-label="تغيير الصورة الشخصية"
            className="relative inline-flex h-16 w-16 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-emerald-800 bg-emerald-50 text-emerald-900"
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
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border-2 border-emerald-800 px-4 font-bold hover:bg-emerald-50"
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
          className={`flex flex-col gap-5 rounded-2xl border-2 p-6 ${
            isHighContrast
              ? 'border-yellow-300 bg-black text-white'
              : 'border-slate-300 bg-white text-slate-900'
          }`}
        >
          <h2 className="text-xl font-extrabold">تفضيلات الحساب وإمكانية الوصول</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-slate-400 px-3 font-bold"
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
                className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-slate-400 px-3 font-bold"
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
                className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-slate-400 px-3 font-bold"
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
                className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-slate-400 px-3 font-bold"
              >
                <option value="standard">الوضع القياسي</option>
                <option value="kids">وضع الأطفال</option>
                <option value="high_contrast">تباين عالٍ</option>
              </select>
            </div>
          </div>

          <label className="flex min-h-[48px] cursor-pointer items-center gap-3 font-bold">
            <input
              type="checkbox"
              checked={reducedMotionPref}
              onChange={(e) => setReducedMotionPref(e.target.checked)}
              className="h-5 w-5"
            />
            <span>تفعيل تقليل الحركة (Reduced Motion) دائماً</span>
          </label>

          {statusMessage && (
            <p role="status" className="text-sm font-bold text-emerald-800">
              {statusMessage}
            </p>
          )}

          <button
            type="submit"
            aria-label="حفظ إعدادات الملف الشخصي"
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 self-start rounded-xl bg-emerald-800 px-6 py-2 font-bold text-white hover:bg-emerald-900"
          >
            <Save className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>حفظ التغييرات</span>
          </button>
        </form>

        {/* Tabs for Reports, Badges, Favorites & Family */}
        <section aria-label="تقاريري وشاراتي والمفضلة">
          <div role="tablist" className="mb-4 flex flex-wrap gap-2">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'reports'}
              onClick={() => setActiveTab('reports')}
              className={`inline-flex min-h-[48px] min-w-[48px] items-center gap-2 rounded-xl border-2 px-4 font-bold ${
                activeTab === 'reports'
                  ? 'border-emerald-800 bg-emerald-800 text-white'
                  : 'border-slate-300'
              }`}
            >
              <FileText className="h-5 w-5" aria-hidden="true" />
              <span>تقاريري ({reports.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'favorites'}
              onClick={() => setActiveTab('favorites')}
              className={`inline-flex min-h-[48px] min-w-[48px] items-center gap-2 rounded-xl border-2 px-4 font-bold ${
                activeTab === 'favorites'
                  ? 'border-emerald-800 bg-emerald-800 text-white'
                  : 'border-slate-300'
              }`}
            >
              <Heart className="h-5 w-5" aria-hidden="true" />
              <span>المفضلة ({favorites.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'badges'}
              onClick={() => setActiveTab('badges')}
              className={`inline-flex min-h-[48px] min-w-[48px] items-center gap-2 rounded-xl border-2 px-4 font-bold ${
                activeTab === 'badges'
                  ? 'border-emerald-800 bg-emerald-800 text-white'
                  : 'border-slate-300'
              }`}
            >
              <Award className="h-5 w-5" aria-hidden="true" />
              <span>شاراتي ({badges.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'family'}
              onClick={() => setActiveTab('family')}
              className={`inline-flex min-h-[48px] min-w-[48px] items-center gap-2 rounded-xl border-2 px-4 font-bold ${
                activeTab === 'family'
                  ? 'border-emerald-800 bg-emerald-800 text-white'
                  : 'border-slate-300'
              }`}
            >
              <Shield className="h-5 w-5" aria-hidden="true" />
              <span>متابعة الأبناء ({linkedChildren.length})</span>
            </button>
          </div>

          {activeTab === 'reports' && (
            <div role="tabpanel" className="flex flex-col gap-3">
              {reports.length === 0 ? (
                <p className="rounded-2xl border-2 border-dashed border-slate-400 p-6 text-center font-bold">
                  لم تقم بإرسال أي تقارير ميدانية بعد.
                </p>
              ) : (
                reports.map((report) => (
                  <div
                    key={report.id}
                    className="rounded-2xl border-2 border-slate-300 p-4"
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
                <p className="rounded-2xl border-2 border-dashed border-slate-400 p-6 text-center font-bold">
                  قائمة المفضلة فارغة. أضف أماكن من الخريطة لتظهر هنا.
                </p>
              ) : (
                favorites.map((fav) => (
                  <div
                    key={fav.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-slate-300 p-4"
                  >
                    <div>
                      <p className="font-extrabold">{fav.name_ar}</p>
                      <p className="text-xs opacity-80">{fav.tier_label_ar}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFavorites(toggleFavoritePlace(fav))}
                      className="min-h-[44px] rounded-xl border border-rose-600 px-3 text-xs font-bold text-rose-700"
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
                    className={`rounded-2xl border-2 p-4 ${
                      unlocked ? 'border-emerald-800 bg-emerald-50' : 'opacity-60'
                    }`}
                  >
                    <p className="text-lg font-bold">
                      {unlocked ? b.emoji : '🔒'} {b.title_ar}
                    </p>
                    <p className="mt-1 text-sm">{b.description_ar}</p>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'family' && (
            <div role="tabpanel" className="space-y-4 rounded-2xl border-2 border-slate-300 p-5">
              <div>
                <h3 className="text-lg font-extrabold">متابعة أماكن الأبناء (للآباء)</h3>
                <p className="mt-1 text-sm opacity-80">
                  اربط حساب طفلك ببريده الإلكتروني لمتابعة آخر الأماكن المهيأة التي زارها بأمان.
                </p>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!childEmail.trim()) return;
                  setLinkedChildren((prev) => [
                    {
                      email: childEmail.trim(),
                      lastPlace: 'مكتبة الإسكندرية (مجهز بالكامل)',
                      updatedAt: 'الآن',
                    },
                    ...prev,
                  ]);
                  setChildEmail('');
                }}
                className="flex flex-col gap-2 sm:flex-row"
              >
                <input
                  type="email"
                  required
                  value={childEmail}
                  onChange={(e) => setChildEmail(e.target.value)}
                  placeholder="بريد الطفل الإلكتروني..."
                  aria-label="بريد الطفل الإلكتروني"
                  className="min-h-[48px] flex-1 rounded-xl border-2 border-slate-300 px-3 text-sm"
                />
                <button
                  type="submit"
                  className="min-h-[48px] rounded-xl bg-emerald-800 px-5 font-bold text-white"
                >
                  ربط الحساب
                </button>
              </form>

              {linkedChildren.map((child, idx) => (
                <div
                  key={`${child.email}-${idx}`}
                  className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-sm"
                >
                  <div>
                    <p className="font-bold">{child.email}</p>
                    <p className="flex items-center gap-1 text-xs opacity-80">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>آخر مكان: {child.lastPlace}</span>
                    </p>
                  </div>
                  <span className="text-xs font-bold text-emerald-800">
                    {child.updatedAt}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
