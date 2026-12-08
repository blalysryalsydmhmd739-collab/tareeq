'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import type { ExplorerPlace } from '@/components/MapExplorer';
import { StaffCommunicationCard } from '@/components/places/StaffCommunicationCard';
import {
  formatLastVerifiedAr,
  getHearingSupportStatus,
} from '@/lib/accessibility-specs';

interface PlaceAccessibilitySpecsProps {
  place: ExplorerPlace;
  accessibilityNeed: string;
}

export function PlaceAccessibilitySpecs({
  place,
  accessibilityNeed,
}: PlaceAccessibilitySpecsProps) {
  const hearingStatus = getHearingSupportStatus(place);
  const verifiedLabel = formatLastVerifiedAr(place.last_verified_at);

  return (
    <>
      {accessibilityNeed === 'hearing' && (
        <div
          role="status"
          className="space-y-3 rounded-2xl border border-slate-900/15 bg-white/80 p-4 shadow-xs backdrop-blur-md"
        >
          <p className="text-sm font-extrabold text-slate-950">
            قائمة التحقق البصرية السريعة
          </p>
          <ul className="space-y-2 text-sm font-bold text-slate-900">
            <li className="flex items-center gap-2">
              {place.has_ramp ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
              )}
              <span>{place.has_ramp ? 'مدخل مستوٍ بدون درج' : 'تحقق من وجود درج عند المدخل'}</span>
            </li>
            <li className="flex items-center gap-2">
              <MessageSquare
                className={`h-5 w-5 shrink-0 ${
                  hearingStatus.signLanguageConfirmed ? 'text-emerald-700' : 'text-amber-600'
                }`}
                aria-hidden="true"
              />
              <span>{hearingStatus.signLanguageLabel}</span>
            </li>
            <li className="flex items-center gap-2">
              <ShieldCheck
                className={`h-5 w-5 shrink-0 ${
                  hearingStatus.visualSignageConfirmed ? 'text-emerald-700' : 'text-amber-600'
                }`}
                aria-hidden="true"
              />
              <span>{hearingStatus.visualSignageLabel}</span>
            </li>
          </ul>
          <StaffCommunicationCard placeName={place.name_ar} />
        </div>
      )}

      {accessibilityNeed === 'wheelchair' && (
        <div className="rounded-2xl border border-slate-900/10 bg-white/75 px-3.5 py-2.5 text-xs font-bold text-slate-900 backdrop-blur-md">
          أولوية الكرسي المتحرك: {place.has_ramp ? 'منحدر آمن متاح' : 'لا يوجد منحدر مؤكد'} •{' '}
          {place.has_restroom ? 'دورة مياه مجهزة' : 'دورة مياه غير مؤكدة'} •{' '}
          {place.has_parking ? 'موقف مخصص قريب' : 'موقف غير مؤكد'}
        </div>
      )}
      {accessibilityNeed === 'sensory' && (
        <div className="rounded-2xl border border-slate-900/15 bg-white/80 px-3.5 py-2.5 text-xs font-bold text-slate-900 backdrop-blur-md">
          وضع الراحة الحسية: تم تقليل الحركة التلقائية وإبراز المرافق الهادئة.
        </div>
      )}

      <div className="rounded-2xl border border-slate-900/10 bg-white/75 p-4 text-slate-900 shadow-xs backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {place.accessibility_tier === 'accessible' ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>مجهز بالكامل</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-950">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <span>شبه مجهز</span>
            </span>
          )}
          <span
            data-testid="place-last-verified"
            className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700"
          >
            <Clock3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{verifiedLabel}</span>
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
          <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 shadow-xs">
            {place.has_ramp ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
            )}
            <span>{place.has_ramp ? 'منحدر متاح' : 'لا يوجد منحدر مؤكد'}</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 shadow-xs">
            {place.has_restroom && (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            )}
            <span>{place.has_restroom ? 'حمام مجهز' : 'حمام غير مؤكد'}</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 shadow-xs">
            {place.has_parking && (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            )}
            <span>{place.has_parking ? 'موقف مخصص' : 'موقف غير مؤكد'}</span>
          </span>
        </div>

        {accessibilityNeed !== 'hearing' && (
          <div className="mt-3">
            <StaffCommunicationCard placeName={place.name_ar} />
          </div>
        )}
      </div>
    </>
  );
}
