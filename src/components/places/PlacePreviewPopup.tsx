'use client';

import React, { useEffect } from 'react';
import { m, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Building2,
  Car,
  CheckCircle2,
  GraduationCap,
  MapPin,
  Navigation,
  ParkingSquare,
  ShoppingBag,
  Stethoscope,
  Trees,
  Utensils,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ExplorerPlace } from '@/components/MapExplorer';
import { useAccessibility } from '@/context/AccessibilityContext';
import { usePlaceSpeech } from '@/hooks/usePlaceSpeech';
import { buildGoogleMapsDirectionsUrl } from '@/lib/geo-directions';
import { handleLiquidPointerMove } from '@/lib/liquid-pointer';
import type { PlaceCategory } from '@/lib/places-filtering';

interface PlacePreviewPopupProps {
  place: ExplorerPlace;
  userLocation: { lat: number; lng: number };
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  onClose: () => void;
  onOpenDetails: (place: ExplorerPlace) => void;
}

function getCategoryIcon(category?: PlaceCategory) {
  switch (category) {
    case 'health':
      return Stethoscope;
    case 'dining':
      return Utensils;
    case 'services':
      return Building2;
    case 'shopping':
      return ShoppingBag;
    case 'parks':
      return Trees;
    case 'education':
      return GraduationCap;
    default:
      return MapPin;
  }
}

export function PlacePreviewPopup({
  place,
  userLocation,
  onMouseEnter,
  onMouseLeave,
  onClose,
  onOpenDetails,
}: PlacePreviewPopupProps) {
  const { themeMode, reducedMotion, accessibilityNeed, preferredLanguage } =
    useAccessibility();
  const osReducedMotion = useReducedMotion();
  const isHighContrast = themeMode === 'high_contrast';
  const isKids = themeMode === 'kids';
  const shouldReduce =
    osReducedMotion === true ||
    reducedMotion === 'always' ||
    accessibilityNeed === 'sensory';

  const { speakPlace, stop, isSpeaking } = usePlaceSpeech(preferredLanguage);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stop();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      stop();
    };
  }, [onClose, stop]);

  const parkingLot = place.parkingLot;
  const isAccessible = place.accessibility_tier === 'accessible';
  const CategoryIcon = parkingLot ? ParkingSquare : getCategoryIcon(place.category);
  const directionsUrl = buildGoogleMapsDirectionsUrl(
    place.lat,
    place.lng,
    parkingLot ? 'driving' : 'walking',
    userLocation.lat,
    userLocation.lng
  );
  const touchBtnSize = isKids ? 'min-h-16 min-w-16' : 'min-h-12 min-w-12';

  return (
    <m.section
      key={place.id}
      role="region"
      aria-label={`معاينة سريعة: ${place.name_ar}`}
      data-testid="place-preview-popup"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 14 }}
      animate={shouldReduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
      exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: 10 }}
      transition={
        shouldReduce
          ? { duration: 0.14 }
          : { type: 'spring', stiffness: 420, damping: 28 }
      }
      className={`liquid-glass-obsidian pointer-events-auto fixed bottom-20 inset-x-3 z-30 mx-auto max-w-[420px] rounded-[24px] p-4 text-white lg:absolute lg:bottom-28 lg:inset-x-auto lg:left-[calc((100%-432px)/2)] lg:z-20 lg:w-[420px] lg:-translate-x-1/2 ${
        isHighContrast ? 'border-2 border-yellow-300 bg-black' : ''
      }`}
    >
      <div className="flex items-start gap-3.5">
        {/* Architectural category tile */}
        <div
          aria-hidden="true"
          className={`relative flex h-20 w-20 shrink-0 flex-col items-center justify-center overflow-hidden rounded-2xl border ${
            isHighContrast
              ? 'border-yellow-300 bg-zinc-950 text-yellow-300'
              : 'border-white/15 bg-gradient-to-br from-white/15 via-white/5 to-transparent text-white shadow-inner'
          }`}
        >
          <CategoryIcon className="h-7 w-7" aria-hidden="true" />
          <span className="mt-1 text-[11px] font-bold text-zinc-200">
            {place.distance_m} م
          </span>
        </div>

        {/* Title, status badge & close button */}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                isHighContrast
                  ? 'border border-yellow-300 bg-black text-yellow-300'
                  : parkingLot
                    ? 'bg-sky-400/20 text-sky-200 ring-1 ring-sky-300/40'
                    : isAccessible
                      ? 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/40'
                      : 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/40'
              }`}
            >
              {parkingLot ? (
                <ParkingSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : isAccessible ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>
                {parkingLot
                  ? 'موقف سيارات مجهز'
                  : isAccessible
                    ? 'مجهز بالكامل'
                    : 'شبه مجهز'}
              </span>
            </span>

            <button
              type="button"
              onClick={() => {
                stop();
                onClose();
              }}
              onPointerMove={handleLiquidPointerMove}
              aria-label="إغلاق نافذة المعاينة"
              className={`liquid-sheen inline-flex ${touchBtnSize} shrink-0 items-center justify-center rounded-full border transition-colors ${
                isHighContrast
                  ? 'border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300 hover:text-black'
                  : 'border-white/20 bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <h2 className="mt-1.5 line-clamp-2 text-base font-extrabold leading-snug text-white">
            {place.name_ar}
          </h2>
          <p className="mt-0.5 truncate text-xs font-medium text-zinc-200">
            {place.formatted_address ?? 'الإسكندرية، مصر'} • على بُعد {place.distance_m} متر
          </p>
        </div>
      </div>

      {/* Compact Accessibility / Parking Feature Pills */}
      <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-bold">
        {parkingLot ? (
          <>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-zinc-100">
              <Car className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
              <span>
                متاح {parkingLot.available_spots_est} من{' '}
                {parkingLot.total_accessible_spots} موقف
              </span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-zinc-100">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              <span>{parkingLot.is_covered ? 'جراج مغطى' : 'موقف مفتوح'}</span>
            </span>
            {parkingLot.max_height_cm && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-zinc-100">
                <span>ارتفاع حتى {parkingLot.max_height_cm} سم</span>
              </span>
            )}
          </>
        ) : (
          <>
            {place.has_ramp && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-zinc-100">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                <span>منحدر</span>
              </span>
            )}
            {place.has_restroom && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-zinc-100">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                <span>حمام مجهز</span>
              </span>
            )}
            {place.has_parking && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-zinc-100">
                <Car className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                <span>موقف قريب</span>
              </span>
            )}
            {!place.has_ramp && !place.has_restroom && !place.has_parking && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-zinc-200">
                <span>اضغط لعرض تفاصيل التهيئة الكاملة</span>
              </span>
            )}
          </>
        )}
      </div>

      {/* Primary CTA + Quick 48x48px Action Buttons */}
      <div className="mt-3.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            stop();
            onOpenDetails(place);
          }}
          onPointerMove={handleLiquidPointerMove}
          className={`liquid-sheen inline-flex ${isKids ? 'min-h-16' : 'min-h-12'} flex-1 items-center justify-center rounded-2xl px-4 text-sm font-extrabold shadow-md transition-colors ${
            isHighContrast
              ? 'bg-yellow-300 text-black hover:bg-yellow-200'
              : 'bg-white text-zinc-950 hover:bg-zinc-100'
          }`}
        >
          عرض التفاصيل والتقييم
        </button>

        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          onPointerMove={handleLiquidPointerMove}
          aria-label={
            parkingLot
              ? `الاتجاهات بالسيارة إلى ${place.name_ar}`
              : `الاتجاهات مشياً إلى ${place.name_ar}`
          }
          className={`liquid-sheen inline-flex ${touchBtnSize} shrink-0 items-center justify-center rounded-2xl border transition-colors ${
            isHighContrast
              ? 'border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300 hover:text-black'
              : 'border-white/20 bg-white/10 text-white hover:bg-white/20'
          }`}
        >
          <Navigation className="h-5 w-5" aria-hidden="true" />
        </a>

        <button
          type="button"
          onClick={() => {
            if (isSpeaking) stop();
            else speakPlace(place, userLocation);
          }}
          onPointerMove={handleLiquidPointerMove}
          aria-pressed={isSpeaking}
          aria-label={
            isSpeaking
              ? 'إيقاف القراءة الصوتية'
              : `قراءة تفاصيل ${place.name_ar} صوتياً`
          }
          className={`liquid-sheen inline-flex ${touchBtnSize} shrink-0 items-center justify-center rounded-2xl border transition-colors ${
            isSpeaking
              ? 'border-red-400 bg-red-600 text-white hover:bg-red-700'
              : isHighContrast
                ? 'border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300 hover:text-black'
                : 'border-white/20 bg-white/10 text-white hover:bg-white/20'
          }`}
        >
          {isSpeaking ? (
            <VolumeX className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Volume2 className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>
    </m.section>
  );
}
