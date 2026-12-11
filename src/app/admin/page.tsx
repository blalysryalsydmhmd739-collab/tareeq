'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, ShieldAlert, ShieldCheck, Sparkles, X } from 'lucide-react';
import { PRIMARY_ADMIN_EMAIL } from '@/lib/auth-constants';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import type {
  AccessibilityReportRow,
  UserRole,
  UserRow,
} from '@/types/database';

export default function AdminDashboardPage() {
  const [role, setRole] = useState<UserRole | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingReports, setPendingReports] = useState<
    AccessibilityReportRow[]
  >([]);
  const [usersList, setUsersList] = useState<UserRow[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [aiModeration, setAiModeration] = useState<
    Record<string, { verdict?: string; reasonAr?: string; recommendation: string; confidenceScore: number; analysisAr: string }>
  >({});
  const [isAnalyzingId, setIsAnalyzingId] = useState<string | null>(null);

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
          const { data: reports } = await supabase
            .from('accessibility_reports')
            .select('*')
            .eq('moderation_status', 'pending')
            .order('created_at', { ascending: false });
          if (reports && Array.isArray(reports)) {
            setPendingReports(reports);
          } else {
            setPendingReports([]);
          }
        }

        if (resolvedRole === 'admin') {
          const { data: users } = await supabase
            .from('users')
            .select('*')
            .order('created_at', { ascending: false });
          if (users && Array.isArray(users)) {
            setUsersList(users);
          } else {
            setUsersList([]);
          }
        }
      } catch (error) {
        console.error('Admin page data fetch error:', error);
        setFetchError('حدث خطأ أثناء جلب البيانات');
      } finally {
        setIsLoading(false);
      }
    });
  }, []);

  const handleModerate = async (
    reportId: string,
    status: 'approved' | 'rejected'
  ) => {
    if (!accessToken) return;
    setFeedback(null);
    setFetchError(null);
    
    try {
      const res = await fetch(`/api/v1/admin/reports/${reportId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ moderation_status: status }),
      });

      if (res.ok) {
        setPendingReports((prev) => prev.filter((r) => r.id !== reportId));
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
      console.error('Moderation error:', error);
      setFetchError('تعذر الاتصال بالخادم');
    }
  };

  const handleAiModerate = async (report: AccessibilityReportRow) => {
    setIsAnalyzingId(report.id);
    try {
      const res = await fetch('/api/v1/ai/analyze-report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          reportId: report.id,
          placeName: `مكان #${report.place_id.slice(0, 8)}`,
          reportedTier: report.reported_tier,
          rampOk: report.ramp_slope_ok,
          doorOk: report.door_width_ok,
          comment: report.notes || '',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setAiModeration((prev) => ({
          ...prev,
          [report.id]: data,
        }));
      }
    } catch {
      // Ignore AI moderation error
    } finally {
      setIsAnalyzingId(null);
    }
  };

  const handleRoleChange = async (
    userId: string,
    nextRole: 'user' | 'moderator'
  ) => {
    if (!accessToken) return;
    setFeedback(null);
    setFetchError(null);
    
    try {
      const res = await fetch(`/api/v1/admin/users/${userId}/role`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ role: nextRole }),
      });

      if (res.ok) {
        setUsersList((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, role: nextRole } : u))
        );
        setFeedback('تم تحديث صلاحية المستخدم بنجاح.');
      } else if (res.status === 401 || res.status === 403) {
        setFetchError('انتهت صلاحية الجلسة أو ليس لديك صلاحية كافية');
      } else {
        setFetchError('حدث خطأ أثناء تحديث الصلاحية');
      }
    } catch (error) {
      console.error('Role change error:', error);
      setFetchError('تعذر الاتصال بالخادم');
    }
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
          غير مصرح بالوصول إلى لوحة المراجعة
        </h1>
        <p className="text-base opacity-85">
          هذه الصفحة مخصصة للمراجعين الموثوقين ومديري النظام فقط.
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
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-8 sm:px-6">
      <header className="liquid-glass mb-6 flex items-center justify-between rounded-3xl p-4 sm:px-6">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-8 w-8 text-[#111111]" aria-hidden="true" />
          <h1 className="text-2xl font-extrabold">لوحة المراجعة والإدارة — طريق</h1>
        </div>
        <Link
          href="/"
          className="liquid-sheen liquid-glass-pill inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full px-5 font-extrabold text-slate-900 hover:bg-white"
        >
          العودة للخريطة
        </Link>
      </header>

      <main id="main-content" className="flex flex-1 flex-col gap-8">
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

        <section aria-labelledby="moderation-queue-heading">
          <h2 id="moderation-queue-heading" className="mb-4 text-xl font-extrabold">
            تقارير بانتظار المراجعة ({Array.isArray(pendingReports) ? pendingReports.length : 0})
          </h2>
          {!Array.isArray(pendingReports) || pendingReports.length === 0 ? (
            <p className="rounded-2xl border-2 border-dashed border-slate-400 p-6 text-center font-bold">
              لا توجد تقارير معلقة حالياً.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {pendingReports.map((report) => (
                <div
                  key={report.id}
                  className="liquid-glass flex flex-col gap-3 rounded-3xl p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="font-bold">التصنيف المقترح: {report.reported_tier}</p>
                      {report.notes && <p className="text-sm opacity-90">{report.notes}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleAiModerate(report)}
                        disabled={isAnalyzingId === report.id}
                        aria-label={`تحليل التقرير ${report.id} بالذكاء الاصطناعي`}
                        className="liquid-sheen liquid-glass-pill inline-flex min-h-[48px] items-center gap-1.5 rounded-full px-4 text-xs font-extrabold text-slate-900 hover:bg-white disabled:opacity-50"
                      >
                        <Sparkles className="h-4 w-4 text-[#111111]" aria-hidden="true" />
                        <span>
                          {isAnalyzingId === report.id ? 'جاري التحليل...' : 'تحليل التقرير بالذكاء الاصطناعي'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleModerate(report.id, 'approved')}
                        aria-label={`اعتماد التقرير ${report.id}`}
                        className="liquid-sheen inline-flex min-h-[48px] min-w-[48px] items-center gap-1 rounded-full bg-[#111111] px-4 font-extrabold text-white hover:bg-black"
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>اعتماد</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleModerate(report.id, 'rejected')}
                        aria-label={`رفض التقرير ${report.id}`}
                        className="inline-flex min-h-[48px] min-w-[48px] items-center gap-1 rounded-xl border-2 border-red-700 px-4 font-bold text-red-800"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                        <span>رفض</span>
                      </button>
                    </div>
                  </div>

                  {aiModeration[report.id] && (
                    <div
                      className={`rounded-xl border p-3 text-xs font-bold ${
                        aiModeration[report.id].verdict === 'consistent' || aiModeration[report.id].recommendation === 'approve'
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                          : 'border-amber-300 bg-amber-50 text-amber-950'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-1 font-extrabold text-sm">
                        <Sparkles className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                        <span>
                          تقييم المساعد الذكي ({aiModeration[report.id].verdict === 'consistent' ? 'تقرير متسق' : aiModeration[report.id].verdict === 'likely_spam' ? 'اشتباه سبام' : 'تنبيه تدقيق'} — ثقة {aiModeration[report.id].confidenceScore}%):
                        </span>
                      </div>
                      <p className="font-medium text-slate-800 leading-relaxed">
                        {aiModeration[report.id].reasonAr || aiModeration[report.id].analysisAr}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {role === 'admin' && (
          <section aria-labelledby="admin-places-heading" className="space-y-4">
            <h2 id="admin-places-heading" className="text-xl font-extrabold">
              صلاحيات الإدارة: إضافة أو حذف مكان / إزالة تعليق
            </h2>
            <p className="text-sm opacity-80">
              يمكن لمدير النظام إضافة أماكن جديدة مباشرة أو حذف الأماكن والتعليقات المخالفة من قاعدة البيانات.
            </p>
          </section>
        )}

        {role === 'admin' && (
          <section aria-labelledby="users-role-heading">
            <h2 id="users-role-heading" className="mb-4 text-xl font-extrabold">
              إدارة صلاحيات المستخدمين
            </h2>
            {!Array.isArray(usersList) || usersList.length === 0 ? (
              <p className="rounded-2xl border-2 border-dashed border-slate-400 p-6 text-center font-bold">
                لا توجد مستخدمين مسجلين
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {usersList.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-slate-300 p-4"
                  >
                    <div>
                      <p className="font-bold">{u.full_name ?? u.email}</p>
                      <p className="text-sm opacity-80">{u.email}</p>
                    </div>
                    {u.role !== 'admin' && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleRoleChange(
                            u.id,
                            u.role === 'moderator' ? 'user' : 'moderator'
                          )
                        }
                        className="liquid-sheen liquid-glass-pill inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full px-4 font-extrabold text-slate-900 hover:bg-white"
                      >
                        {u.role === 'moderator'
                          ? 'إعادة إلى مستخدم'
                          : 'ترقية إلى مراجع موثوق'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
