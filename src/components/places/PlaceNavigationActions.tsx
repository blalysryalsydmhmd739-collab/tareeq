'use client';

import React from 'react';
import { MapPin, Navigation, Share2 } from 'lucide-react';
import dynamic from 'next/dynamic';
import type { ExplorerPlace } from '@/components/MapExplorer';
import type { TripSegment } from '@/hooks/useLiveTripTracker';
import { buildGoogleMapsDirectionsUrl } from '@/lib/geo-directions';

const AnimatedTripTimeline = dynamic(
  () => import('@/components/transit/AnimatedTripTimeline').then((m) => m.AnimatedTripTimeline),
  { ssr: false }
);

interface PlaceNavigationActionsProps {
  place: ExplorerPlace;
  userCenter: { lat: number; lng: number };
  isAtDestination: boolean;
  showInAppNavigation: boolean;
  onToggleInAppNavigation: () => void;
  isSpeaking: boolean;
  onSpeakPlaceDetails: () => void;
  tripSegments: TripSegment[];
  shareMsg: string | null;
  onShareMsg: (msg: string) => void;
  directWalkRecommended?: boolean;
  directWalkMessageAr?: string;
}

export function PlaceNavigationActions({
  place,
  userCenter,
  isAtDestination,
  showInAppNavigation,
  onToggleInAppNavigation,
  isSpeaking,
  onSpeakPlaceDetails,
  tripSegments,
  shareMsg,
  onShareMsg,
  directWalkRecommended,
  directWalkMessageAr,
}: PlaceNavigationActionsProps) {
  return (
    <>
      {isAtDestination ? (
        <div
          role="status"
          className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-teal-50 border-2 border-teal-500 px-4 py-3 text-sm font-extrabold text-teal-900"
        >
          <MapPin className="h-5 w-5 shrink-0 text-teal-700" aria-hidden="true" />
          <span>أنت في هذا المكان حالياً</span>
        </div>
      ) : (
        <div className="space-y-2.5">
          <button
            type="button"
            data-testid="start-inapp-navigation-btn"
            onClick={() => {
              onToggleInAppNavigation();
              if (!showInAppNavigation && !isSpeaking) {
                onSpeakPlaceDetails();
              }
            }}
            aria-expanded={showInAppNavigation}
            aria-label={`ابدأ التوجيه الصوتي والتتبع داخل طريق إلى ${place.name_ar}`}
            className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0B4F4A] px-4 text-sm font-extrabold text-white shadow-sm hover:bg-[#083b37]"
          >
            <Navigation className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>
              {showInAppNavigation
                ? 'إخفاء التتبع المباشر داخل طريق'
                : 'ابدأ التوجيه الصوتي والتتبع داخل طريق'}
            </span>
          </button>

          {showInAppNavigation && (
            <div
              data-testid="inapp-navigation-panel"
              className="rounded-2xl border border-teal-200 bg-teal-50/50 p-3.5"
            >
              <AnimatedTripTimeline segments={tripSegments} />
            </div>
          )}

          <button
            type="button"
            onClick={async () => {
              const url = buildGoogleMapsDirectionsUrl(place.lat, place.lng, 'walking', userCenter.lat, userCenter.lng);
              if (navigator.share) {
                try {
                  await navigator.share({
                    title: place.name_ar,
                    text: `${place.name_ar} — ${place.tier_label_ar}`,
                    url,
                  });
                  return;
                } catch {
                  // Fallback to clipboard
                }
              }
              try {
                await navigator.clipboard?.writeText(url);
                onShareMsg('تم نسخ رابط المكان');
              } catch {
                onShareMsg('تعذر نسخ الرابط');
              }
            }}
            aria-label={`مشاركة موقع ${place.name_ar} مع مرافق`}
            className="flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900 hover:bg-slate-50"
          >
            <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>مشاركة الموقع مع مرافق</span>
          </button>

          {shareMsg && (
            <p aria-live="polite" className="text-center text-xs font-bold text-emerald-800">
              {shareMsg}
            </p>
          )}
        </div>
      )}

      {directWalkRecommended && directWalkMessageAr && (
        <div
          role="status"
          data-testid="direct-walk-recommendation"
          className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs font-bold text-emerald-950"
        >
          {directWalkMessageAr}
        </div>
      )}
    </>
  );
}
