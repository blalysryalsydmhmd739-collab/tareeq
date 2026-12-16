'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Check,
  CheckCircle,
  Eye,
  FileText,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  X,
} from 'lucide-react';
import { LiquidSegmentedControl } from '@/components/ui/LiquidSegmentedControl';
import { PRIMARY_ADMIN_EMAIL } from '@/lib/auth-constants';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import type {
  AccessibilityReportRow,
  UserRole,
} from '@/types/database';

interface PlaceSuggestion {
  id: string;
  user_id: string | null;
  name_ar: string;
  address_ar: string;
  category: string;
  district: string | null;
  lat: number | null;
  lng: number | null;
  accessibility_tier: string;
  has_ramp: boolean;
  has_restroom: boolean;
  has_parking: boolean;
  notes: string | null;
  photo_url: string | null;
  status: 'pending' | 'approved' | 'rejected';
  reviewed_by: string | null;
  created_at: string;
}

interface ModerationLog {
  id: string;
  moderator_id: string;
  action: string;
  target_type: string;
  target_id: string;
  reason: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

interface KpiStats {
  pending_reports: number;
  pending_suggestions: number;
  reviewed_today: number;
  reviewed_total: number;
  verified_places_count: number;
}

type QueueTab = 'تقارير الوصول' | 'أماكن مقترحة' | 'سجل المراجعات';

const REJECTION_REASONS = [
  'الصورة غير واضحة',
  'الموقع غير مطابق',
  'معلومات ناقصة',
  'مكرر',
  'معلومات مضللة',
  'خارج النطاق الجغرافي',
] as const;

export default function ReviewerPortalPage() {
  const [role, setRole] = useState<UserRole | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<QueueTab>('تقارير الوصول');
  const [pendingReports, setPendingReports] = useState<AccessibilityReportRow[]>([]);
  const [pendingSuggestions, setPendingSuggestions] = useState<PlaceSuggestion[]>([]);
  const [moderationLogs, setModerationLogs] = useState<ModerationLog[]>([]);
  const [kpiStats, setKpiStats] = useState<KpiStats>({
    pending_reports: 0,
    pending_suggestions: 0,
    reviewed_today: 0,
    reviewed_total: 0,
    verified_places_count: 0,
  });
  const [feedback, setFeedback] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [guidelinesOpen, setGuidelinesOpen] = useState(false);
  const [selectedReasons, setSelectedReasons] = useState<Record<string, string[]>>({});
  const [customNotes, setCustomNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      setRole(null);
      setIsLoading(false);
      setFetchError('تعذر الاتصال بقاعدة البيانات');
      return;
    }

    const supabase = getSupabaseBrowserClient();
    void supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session?.user) {
        setRole(null);
        setIsLoading(false);
        return;
      }

      setAccessToken(session.access_token);
      setUserId(session.user.id);

      try {
        const { data: profile } = await supabase
          .from('users')
          .select('role')
          .eq('id', session.user.id)
          .maybeSingle();

        const userEmail = (session.user.email ?? '').toLowerCase();
        const resolvedRole: UserRole =
          userEmail === PRIMARY_ADMIN_EMAIL
            ? 'admin'
            : profile?.role === 'moderator'
              ? 'moderator'
              : 'user';
        setRole(resolvedRole);

        if (resolvedRole === 'moderator' || resolvedRole === 'admin') {
          // Fetch pending reports
          const { data: reports } = await supabase
            .from('accessibility_reports')
            .select('*')
            .eq('moderation_status', 'pending')
            .order('created_at', { ascending: false });
          if (reports && Array.isArray(reports)) {
            setPendingReports(reports);
          }

          // Fetch pending place suggestions
          const { data: suggestions } = await supabase
            .from('place_suggestions')
            .select('*')
            .eq('status', 'pending')
            .order('created_at', { ascending: false });
          if (suggestions && Array.isArray(suggestions)) {
            setPendingSuggestions(suggestions as PlaceSuggestion[]);
          }

          // Fetch moderation logs (reviewer's own history)
          const { data: logs } = await supabase
            .from('moderation_logs')
            .select('*')
            .eq('moderator_id', session.user.id)
            .order('created_at', { ascending: false })
            .limit(50);
          if (logs && Array.isArray(logs)) {
            setModerationLogs(logs as ModerationLog[]);
          }

          // Fetch KPI stats
          const { data: stats } = await supabase.rpc('get_reviewer_pending_counts', {
            reviewer_user_id: session.user.id,
          });
          if (stats) {
            setKpiStats(stats as KpiStats);
          }
        }
      } catch (error) {
        console.error('Reviewer page data fetch error:', error);
        setFetchError('حدث خطأ أثناء جلب البيانات');
      } finally {
        setIsLoading(false);
      }
    });
  }, []);

  const handleModerateReport = async (
    reportId: string,
    status: 'approved' | 'rejected'
  ) => {
    if (!accessToken) return;
    setFeedback(null);
    setFetchError(null);

    const rejectionReason =
      status === 'rejected'
        ? [
            ...(selectedReasons[reportId] || []),
            customNotes[reportId] || '',
          ]
            .filter(Boolean)
            .join(' • ')
        : null;

    try {
      const res = await fetch(`/api/v1/reviewer/reports/${reportId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          moderation_status: status,
          rejection_reason: rejectionReason,
        }),
      });

      if (res.ok) {
        setPendingReports((prev) => prev.filter((r) => r.id !== reportId));
        setSelectedReasons((prev) => {
          const copy = { ...prev };
          delete copy[reportId];
          return copy;
        });
        setCustomNotes((prev) => {
          const copy = { ...prev };
          delete copy[reportId];
          return copy;
        });
        setKpiStats((prev) => ({
          ...prev,
          pending_reports: Math.max(0, prev.pending_reports - 1),
          reviewed_today: prev.reviewed_today + 1,
          reviewed_total: prev.reviewed_total + 1,
        }));
        setFeedback(
          status === 'approved'
            ? 'تم اعتماد التقرير وتحديث حالة المكان.'
            : 'تم رفض التقرير.'
        );
      } else if (res.status === 401 || res.status === 403) {
        setFetchError('انتهت صلاحية الجلسة أو ليس لديك صلاحية كافية');
      } else {
        setFetchError('حدث خطأ أثناء معالجة الطلب');
      }
    } catch (error) {
      console.error('Report moderation error:', error);
      setFetchError('تعذر الاتصال بالخادم');
    }
  };

  const handleModerateSuggestion = async (
    suggestionId: string,
    status: 'approved' | 'rejected'
  ) => {
    if (!accessToken) return;
    setFeedback(null);
    setFetchError(null);

    const rejectionReason =
      status === 'rejected'
        ? [
            ...(selectedReasons[suggestionId] || []),
            customNotes[suggestionId] || '',
          ]
            .filter(Boolean)
            .join(' • ')
        : null;

    try {
      const res = await fetch(`/api/v1/reviewer/suggestions/${suggestionId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          status,
          rejection_reason: rejectionReason,
        }),
      });

      if (res.ok) {
        setPendingSuggestions((prev) => prev.filter((s) => s.id !== suggestionId));
        setSelectedReasons((prev) => {
          const copy = { ...prev };
          delete copy[suggestionId];
          return copy;
        });
        setCustomNotes((prev) => {
          const copy = { ...prev };
          delete copy[suggestionId];
          return copy;
        });
        setKpiStats((prev) => ({
          ...prev,
          pending_suggestions: Math.max(0, prev.pending_suggestions - 1),
          reviewed_today: prev.reviewed_today + 1,
          reviewed_total: prev.reviewed_total + 1,
        }));
        setFeedback(
          status === 'approved'
            ? 'تم اعتماد المكان المقترح.'
            : 'تم رفض المكان المقترح.'
        );
      } else if (res.status === 401 || res.status === 403) {
        setFetchError('انتهت صلاحية الجلسة أو ليس لديك صلاحية كافية');
      } else {
        setFetchError('حدث خطأ أثناء معالجة الطلب');
      }
    } catch (error) {
      console.error('Suggestion moderation error:', error);
      setFetchError('تعذر الاتصال بالخادم');
    }
  };

  const toggleRejectionReason = (itemId: string, reason: string) => {
    setSelectedReasons((prev) => {
      const current = prev[itemId] || [];
      const updated = current.includes(reason)
        ? current.filter((r) => r !== reason)
        : [...current, reason];
      return { ...prev, [itemId]: updated };
    });
  };

  if (isLoading) {
    return (
      <main id="main-content" className="mx-auto max-w-4xl px-4 py-12">
        <p role="status" className="text-lg font-bold">
          جاري التحقق من الصلاحيات...
        </p>
      </main>
    );
  }

  if (role !== 'moderator' && role !== 'admin') {
    return (
      <main
        id="main-content"
        className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-4 px-4 text-center"
      >
        <ShieldAlert className="h-12 w-12 text-red-700" aria-hidden="true" />
        <h1 className="text-2xl font-extrabold">
          غير مصرح بالوصول إلى لوحة المراجع
        </h1>
        <p className="text-base opacity-85">
          هذه الصفحة مخصصة للمراجعين الموثوقين ومديري النظام فقط. يمكنك التقديم
          للحصول على دور "مراجع موثوق" من خلال التواصل مع فريق طريق.
        </p>
        <Link
          href="/"
          aria-label="العودة إلى الصفحة الرئيسية"
          className="liquid-sheen inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full bg-[#111111] px-6 font-extrabold text-white shadow-md hover:bg-black"
        >
          العودة إلى الرئيسية
        </Link>
      </main>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-8 sm:px-6">
      <header className="liquid-glass mb-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl p-4 sm:px-6">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-8 w-8 text-[#111111]" aria-hidden="true" />
          <div>
            <h1 className="text-2xl font-extrabold">لوحة المراجع الموثوق — طريق</h1>
            <p className="text-sm opacity-80">
              {role === 'admin' ? 'مدير النظام' : 'مراجع موثوق'}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {role === 'admin' && (
            <Link
              href="/admin"
              className="liquid-sheen liquid-glass-pill inline-flex min-h-[48px] items-center justify-center rounded-full px-5 font-extrabold text-slate-900 hover:bg-white"
            >
              لوحة الإدارة
            </Link>
          )}
          <Link
            href="/"
            className="liquid-sheen liquid-glass-pill inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full px-5 font-extrabold text-slate-900 hover:bg-white"
          >
            العودة للخريطة
          </Link>
        </div>
      </header>

      <main id="main-content" className="flex flex-1 flex-col gap-8">
        {/* Guidelines Banner */}
        <section
          aria-labelledby="guidelines-heading"
          className="liquid-glass rounded-3xl border-2 border-[#111111] p-5"
        >
          <button
            type="button"
            onClick={() => setGuidelinesOpen(!guidelinesOpen)}
            className="flex w-full items-center justify-between gap-3 text-right"
          >
            <div className="flex items-center gap-3">
              <FileText className="h-6 w-6 shrink-0 text-[#111111]" aria-hidden="true" />
              <h2 id="guidelines-heading" className="text-xl font-extrabold">
                دور المراجع الموثوق ومسؤولياته
              </h2>
            </div>
            <span className="text-sm font-bold">
              {guidelinesOpen ? 'إخفاء' : 'عرض'}
            </span>
          </button>
          {guidelinesOpen && (
            <div className="mt-4 space-y-3 text-sm leading-relaxed">
              <div className="rounded-2xl bg-emerald-50 p-4">
                <h3 className="mb-2 flex items-center gap-2 font-extrabold text-emerald-900">
                  <CheckCircle className="h-5 w-5" aria-hidden="true" />
                  ما يمكن للمراجع الموثوق فعله:
                </h3>
                <ul className="list-inside list-disc space-y-1 font-medium text-emerald-800">
                  <li>مراجعة واعتماد أو رفض تقارير الوصول المقدمة من المستخدمين</li>
                  <li>التحقق من دقة بيانات الأماكن المقترحة (الموقع، الصور، الوصف)</li>
                  <li>تحديث تصنيف الوصول (accessible / partial / not_accessible) للأماكن المعتمدة</li>
                  <li>إخفاء التعليقات المسيئة أو المخالفة من المستخدمين</li>
                  <li>عرض سجل المراجعات الشخصي وإحصائيات الأداء</li>
                </ul>
              </div>
              <div className="rounded-2xl bg-red-50 p-4">
                <h3 className="mb-2 flex items-center gap-2 font-extrabold text-red-900">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                  ما لا يمكن للمراجع فعله (محصور بمدير النظام):
                </h3>
                <ul className="list-inside list-disc space-y-1 font-medium text-red-800">
                  <li>ترقية أو تخفيض صلاحيات المستخدمين</li>
                  <li>حذف الأماكن نهائياً من قاعدة البيانات</li>
                  <li>الوصول إلى قائمة البريد الإلكتروني الكاملة للمستخدمين</li>
                </ul>
              </div>
              <div className="rounded-2xl bg-amber-50 p-4">
                <h3 className="mb-2 flex items-center gap-2 font-extrabold text-amber-900">
                  <Eye className="h-5 w-5" aria-hidden="true" />
                  معايير التحقق:
                </h3>
                <ul className="list-inside list-disc space-y-1 font-medium text-amber-800">
                  <li>
                    <strong>الموقع:</strong> تحقق من دقة الإحداثيات على الخريطة (يجب
                    أن تطابق الموقع الحقيقي)
                  </li>
                  <li>
                    <strong>المدخل والمنحدر:</strong> راجع الصور والوصف للتأكد من
                    وجود منحدر آمن أو مدخل واسع
                  </li>
                  <li>
                    <strong>الوصف:</strong> يجب أن يكون الوصف واضحاً وغير مضلل (رفض
                    التقارير الغامضة أو المكررة)
                  </li>
                </ul>
              </div>
            </div>
          )}
        </section>

        {/* KPI Cards */}
        <section
          aria-labelledby="kpi-heading"
          className="grid grid-cols-2 gap-3 sm:grid-cols-5"
        >
          <h2 id="kpi-heading" className="sr-only">
            إحصائيات الأداء
          </h2>
          <div className="liquid-glass flex flex-col items-center justify-center gap-2 rounded-3xl p-4 text-center">
            <TrendingUp className="h-6 w-6 text-[#111111]" aria-hidden="true" />
            <p className="text-2xl font-extrabold">{kpiStats.pending_reports}</p>
            <p className="text-xs font-bold opacity-80">تقارير معلقة</p>
          </div>
          <div className="liquid-glass flex flex-col items-center justify-center gap-2 rounded-3xl p-4 text-center">
            <MapPin className="h-6 w-6 text-[#111111]" aria-hidden="true" />
            <p className="text-2xl font-extrabold">{kpiStats.pending_suggestions}</p>
            <p className="text-xs font-bold opacity-80">أماكن مقترحة</p>
          </div>
          <div className="liquid-glass flex flex-col items-center justify-center gap-2 rounded-3xl p-4 text-center">
            <Check className="h-6 w-6 text-emerald-700" aria-hidden="true" />
            <p className="text-2xl font-extrabold text-emerald-700">
              {kpiStats.reviewed_today}
            </p>
            <p className="text-xs font-bold opacity-80">مراجعات اليوم</p>
          </div>
          <div className="liquid-glass flex flex-col items-center justify-center gap-2 rounded-3xl p-4 text-center">
            <ShieldCheck className="h-6 w-6 text-blue-700" aria-hidden="true" />
            <p className="text-2xl font-extrabold text-blue-700">
              {kpiStats.reviewed_total}
            </p>
            <p className="text-xs font-bold opacity-80">إجمالي المراجعات</p>
          </div>
          <div className="liquid-glass flex flex-col items-center justify-center gap-2 rounded-3xl p-4 text-center">
            <CheckCircle className="h-6 w-6 text-purple-700" aria-hidden="true" />
            <p className="text-2xl font-extrabold text-purple-700">
              {kpiStats.verified_places_count}
            </p>
            <p className="text-xs font-bold opacity-80">أماكن محققة</p>
          </div>
        </section>

        {fetchError && (
          <div
            role="alert"
            className="rounded-2xl border-2 border-red-600 bg-red-50 p-4 font-bold text-red-900"
          >
            <p className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              {fetchError}
            </p>
          </div>
        )}

        {feedback && (
          <p
            role="status"
            className="liquid-glass-pill rounded-2xl border border-[#111111] p-3.5 font-bold text-slate-950"
          >
            {feedback}
          </p>
        )}

        {/* Moderation Queue Tabs */}
        <section aria-labelledby="queue-heading">
          <h2 id="queue-heading" className="sr-only">
            طابور المراجعة
          </h2>
          <div className="mb-4">
            <LiquidSegmentedControl<QueueTab>
              ariaLabel="أقسام طابور المراجعة"
              fullWidth
              compactMobile
              value={activeTab}
              onChange={setActiveTab}
              options={[
                {
                  value: 'تقارير الوصول',
                  label: `تقارير الوصول (${pendingReports.length})`,
                },
                {
                  value: 'أماكن مقترحة',
                  label: `أماكن مقترحة (${pendingSuggestions.length})`,
                },
                {
                  value: 'سجل المراجعات',
                  label: `سجل المراجعات (${moderationLogs.length})`,
                },
              ]}
            />
          </div>

          {activeTab === 'تقارير الوصول' && (
            <div role="tabpanel" className="flex flex-col gap-3">
              {pendingReports.length === 0 ? (
                <p className="rounded-2xl border-2 border-dashed border-slate-400 p-6 text-center font-bold">
                  لا توجد تقارير وصول معلقة حالياً. أحسنت العمل! 🎉
                </p>
              ) : (
                pendingReports.map((report) => (
                  <div
                    key={report.id}
                    className="liquid-glass flex flex-col gap-4 rounded-3xl p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex-1">
                        <p className="text-lg font-extrabold">
                          التصنيف المقترح: {report.reported_tier}
                        </p>
                        <p className="mt-1 text-sm opacity-80">
                          رقم التقرير: {report.id.slice(0, 8)}
                        </p>
                        {report.notes && (
                          <p className="mt-2 rounded-xl bg-slate-50 p-3 text-sm font-medium leading-relaxed">
                            {report.notes}
                          </p>
                        )}
                        <div className="mt-3 flex flex-wrap gap-2 text-xs">
                          {report.ramp_slope_ok !== null && (
                            <span
                              className={`rounded-lg px-2.5 py-1 font-bold ${
                                report.ramp_slope_ok
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              منحدر: {report.ramp_slope_ok ? '✓ جيد' : '✗ غير مناسب'}
                            </span>
                          )}
                          {report.door_width_ok !== null && (
                            <span
                              className={`rounded-lg px-2.5 py-1 font-bold ${
                                report.door_width_ok
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              باب: {report.door_width_ok ? '✓ واسع' : '✗ ضيق'}
                            </span>
                          )}
                        </div>
                      </div>
                      {report.photo_url && (
                        <div className="shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={report.photo_url}
                            alt="صورة التقرير"
                            className="h-28 w-28 rounded-2xl border-2 border-slate-200 object-cover shadow-sm"
                          />
                        </div>
                      )}
                    </div>

                    {/* Rejection Reason Chips */}
                    <div className="flex flex-col gap-2">
                      <p className="text-xs font-bold opacity-80">
                        اختر سبب الرفض (اختياري):
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {REJECTION_REASONS.map((reason) => (
                          <button
                            key={reason}
                            type="button"
                            onClick={() => toggleRejectionReason(report.id, reason)}
                            className={`rounded-full border-2 px-3 py-1.5 text-xs font-bold transition-colors ${
                              selectedReasons[report.id]?.includes(reason)
                                ? 'border-red-700 bg-red-100 text-red-900'
                                : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                            }`}
                          >
                            {reason}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        placeholder="ملاحظة إضافية (اختياري)..."
                        value={customNotes[report.id] || ''}
                        onChange={(e) =>
                          setCustomNotes((prev) => ({
                            ...prev,
                            [report.id]: e.target.value,
                          }))
                        }
                        className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleModerateReport(report.id, 'approved')}
                        aria-label={`اعتماد التقرير ${report.id}`}
                        className="liquid-sheen inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#111111] px-5 font-extrabold text-white hover:bg-black"
                      >
                        <Check className="h-5 w-5" aria-hidden="true" />
                        <span>اعتماد</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleModerateReport(report.id, 'rejected')}
                        aria-label={`رفض التقرير ${report.id}`}
                        className="inline-flex min-h-[48px] items-center gap-2 rounded-full border-2 border-red-700 bg-white px-5 font-bold text-red-800 hover:bg-red-50"
                      >
                        <X className="h-5 w-5" aria-hidden="true" />
                        <span>رفض</span>
                      </button>
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${report.place_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="liquid-glass-pill inline-flex min-h-[48px] items-center gap-2 rounded-full px-4 text-sm font-bold text-slate-900 hover:bg-white"
                      >
                        <MapPin className="h-4 w-4" aria-hidden="true" />
                        <span>فتح الموقع</span>
                      </a>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'أماكن مقترحة' && (
            <div role="tabpanel" className="flex flex-col gap-3">
              {pendingSuggestions.length === 0 ? (
                <p className="rounded-2xl border-2 border-dashed border-slate-400 p-6 text-center font-bold">
                  لا توجد أماكن مقترحة معلقة حالياً.
                </p>
              ) : (
                pendingSuggestions.map((suggestion) => (
                  <div
                    key={suggestion.id}
                    className="liquid-glass flex flex-col gap-4 rounded-3xl p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex-1">
                        <p className="text-lg font-extrabold">{suggestion.name_ar}</p>
                        <p className="mt-1 text-sm opacity-80">{suggestion.address_ar}</p>
                        {suggestion.district && (
                          <p className="text-xs opacity-70">المنطقة: {suggestion.district}</p>
                        )}
                        <p className="mt-2 text-sm font-bold">
                          التصنيف: {suggestion.accessibility_tier}
                        </p>
                        {suggestion.notes && (
                          <p className="mt-2 rounded-xl bg-slate-50 p-3 text-sm font-medium leading-relaxed">
                            {suggestion.notes}
                          </p>
                        )}
                        <div className="mt-3 flex flex-wrap gap-2 text-xs">
                          {suggestion.has_ramp && (
                            <span className="rounded-lg bg-emerald-100 px-2.5 py-1 font-bold text-emerald-800">
                              منحدر متوفر
                            </span>
                          )}
                          {suggestion.has_restroom && (
                            <span className="rounded-lg bg-blue-100 px-2.5 py-1 font-bold text-blue-800">
                              دورة مياه متاحة
                            </span>
                          )}
                          {suggestion.has_parking && (
                            <span className="rounded-lg bg-purple-100 px-2.5 py-1 font-bold text-purple-800">
                              مواقف متاحة
                            </span>
                          )}
                        </div>
                      </div>
                      {suggestion.photo_url && (
                        <div className="shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={suggestion.photo_url}
                            alt="صورة المكان المقترح"
                            className="h-28 w-28 rounded-2xl border-2 border-slate-200 object-cover shadow-sm"
                          />
                        </div>
                      )}
                    </div>

                    {/* Rejection Reason Chips */}
                    <div className="flex flex-col gap-2">
                      <p className="text-xs font-bold opacity-80">
                        اختر سبب الرفض (اختياري):
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {REJECTION_REASONS.map((reason) => (
                          <button
                            key={reason}
                            type="button"
                            onClick={() =>
                              toggleRejectionReason(suggestion.id, reason)
                            }
                            className={`rounded-full border-2 px-3 py-1.5 text-xs font-bold transition-colors ${
                              selectedReasons[suggestion.id]?.includes(reason)
                                ? 'border-red-700 bg-red-100 text-red-900'
                                : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                            }`}
                          >
                            {reason}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        placeholder="ملاحظة إضافية (اختياري)..."
                        value={customNotes[suggestion.id] || ''}
                        onChange={(e) =>
                          setCustomNotes((prev) => ({
                            ...prev,
                            [suggestion.id]: e.target.value,
                          }))
                        }
                        className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void handleModerateSuggestion(suggestion.id, 'approved')
                        }
                        aria-label={`اعتماد المكان المقترح ${suggestion.id}`}
                        className="liquid-sheen inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#111111] px-5 font-extrabold text-white hover:bg-black"
                      >
                        <Check className="h-5 w-5" aria-hidden="true" />
                        <span>اعتماد</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleModerateSuggestion(suggestion.id, 'rejected')
                        }
                        aria-label={`رفض المكان المقترح ${suggestion.id}`}
                        className="inline-flex min-h-[48px] items-center gap-2 rounded-full border-2 border-red-700 bg-white px-5 font-bold text-red-800 hover:bg-red-50"
                      >
                        <X className="h-5 w-5" aria-hidden="true" />
                        <span>رفض</span>
                      </button>
                      {suggestion.lat && suggestion.lng && (
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${suggestion.lat},${suggestion.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="liquid-glass-pill inline-flex min-h-[48px] items-center gap-2 rounded-full px-4 text-sm font-bold text-slate-900 hover:bg-white"
                        >
                          <MapPin className="h-4 w-4" aria-hidden="true" />
                          <span>عرض الموقع</span>
                        </a>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'سجل المراجعات' && (
            <div role="tabpanel" className="flex flex-col gap-3">
              {moderationLogs.length === 0 ? (
                <p className="rounded-2xl border-2 border-dashed border-slate-400 p-6 text-center font-bold">
                  لم تقم بأي مراجعات بعد.
                </p>
              ) : (
                moderationLogs.map((log) => (
                  <div
                    key={log.id}
                    className="liquid-glass rounded-2xl p-4 text-sm"
                  >
                    <p className="font-extrabold">
                      {log.action === 'approve_report' && '✓ اعتماد تقرير'}
                      {log.action === 'reject_report' && '✗ رفض تقرير'}
                      {log.action === 'approve_suggestion' && '✓ اعتماد مكان مقترح'}
                      {log.action === 'reject_suggestion' && '✗ رفض مكان مقترح'}
                      {log.action === 'hide_review' && '⊘ إخفاء تعليق'}
                      {log.action === 'verify_place' && '✓ التحقق من مكان'}
                    </p>
                    <p className="mt-1 text-xs opacity-70">
                      {new Date(log.created_at).toLocaleString('ar-EG')}
                    </p>
                    {log.reason && (
                      <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs font-medium text-amber-900">
                        السبب: {log.reason}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
