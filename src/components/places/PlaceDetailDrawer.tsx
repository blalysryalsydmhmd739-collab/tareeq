'use client';

import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Bus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Eye,
  Footprints,
  Heart,
  Maximize2,
  MessageSquare,
  Navigation,
  Share2,
  ShieldCheck,
  Star,
  TramFront,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ExplorerPlace } from '@/components/MapExplorer';
import { ReportPlaceForm } from '@/components/reports/ReportPlaceForm';
import { useAccessibility } from '@/context/AccessibilityContext';
import { formatTransitNarration, usePlaceSpeech } from '@/hooks/usePlaceSpeech';
import { isFavoritePlace, toggleFavoritePlace } from '@/lib/favorites';
import { buildGoogleMapsDirectionsUrl } from '@/lib/geo-directions';

interface PlaceDetailDrawerProps {
  place: ExplorerPlace;
  userCenter: { lat: number; lng: number };
  onClose: () => void;
  onExpandMap: (place: ExplorerPlace) => void;
}

interface LocalReview {
  id: string;
  author: string;
  rating: number;
  text: string;
  date: string;
}

export function PlaceDetailDrawer({
  place,
  userCenter,
  onClose,
  onExpandMap,
}: PlaceDetailDrawerProps) {
  const {
    themeMode,
    reducedMotion,
    accessibilityNeed,
    preferredLanguage,
  } = useAccessibility();
  const osReducedMotion = useReducedMotion();
  const shouldReduce =
    accessibilityNeed === 'sensory' ||
    reducedMotion === 'always' ||
    osReducedMotion === true;
  const isHighContrast = themeMode === 'high_contrast';
  const { speakPlace, speakText, stop, isSpeaking } = usePlaceSpeech(preferredLanguage);

  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [showWaypoints, setShowWaypoints] = useState(false);
  const [transitData, setTransitData] = useState<{
    boardingStop: { name_ar: string; is_wheelchair_accessible: boolean; has_visual_displays: boolean; is_quiet_friendly: boolean };
    alightingStop: { name_ar: string; is_wheelchair_accessible: boolean; has_visual_displays: boolean; is_quiet_friendly: boolean };
    transitMode: 'bus' | 'tram' | 'metro' | 'train';
    routeNumber?: string;
    lineName: string;
    waypoints?: string[];
    stopsCount?: number;
    operatingHours?: { firstDeparture: string; lastDeparture: string };
    frequencyMinutes?: number;
    scheduleSource?: 'live' | 'estimated';
    walkToStopM: number;
    walkFromStopM: number;
    accessibilityWarnings: string[];
    googleTransitUrl: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      originLat: String(userCenter.lat),
      originLng: String(userCenter.lng),
      destLat: String(place.lat),
      destLng: String(place.lng),
      need: accessibilityNeed,
    });
    fetch(`/api/v1/transit/route?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json) setTransitData(json);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [place.lat, place.lng, userCenter.lat, userCenter.lng, accessibilityNeed]);

  useEffect(() => {
    if (accessibilityNeed === 'visual') {
      speakPlace(place, userCenter);
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') {
        speakPlace(place, userCenter);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
    };
  }, [accessibilityNeed, place, speakPlace, userCenter]);

  const DEFAULT_REVIEWS: LocalReview[] = [
    {
      id: 'rev-1',
      author: 'أحمد محمود',
      rating: 5,
      text: 'المدخل واضح والمنحدر مريح، والتعامل من الموظفين ممتاز.',
      date: 'منذ يومين',
    },
  ];

  const [reviews, setReviews] = useState<LocalReview[]>(DEFAULT_REVIEWS);
  const [newReview, setNewReview] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [favorited, setFavorited] = useState(false);

  useEffect(() => {
    setFavorited(isFavoritePlace(place.id));
    try {
      const raw = window.localStorage.getItem(`tareeq_place_reviews_${place.id}`);
      if (raw) {
        const parsed = JSON.parse(raw) as LocalReview[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setReviews(parsed);
          return;
        }
      }
    } catch {
      // Ignore storage errors
    }
    setReviews(DEFAULT_REVIEWS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place.id]);

  const handleToggleFavorite = () => {
    const next = toggleFavoritePlace({
      id: place.id,
      name_ar: place.name_ar,
      tier_label_ar: place.tier_label_ar,
      lat: place.lat,
      lng: place.lng,
    });
    setFavorited(next.some((item) => item.id === place.id));
  };

  const handleAddReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReview.trim()) return;
    const nextReviews: LocalReview[] = [
      {
        id: `rev-${Date.now()}`,
        author: 'زائر طريق',
        rating,
        text: newReview.trim(),
        date: 'الآن',
      },
      ...reviews,
    ];
    setReviews(nextReviews);
    try {
      window.localStorage.setItem(
        `tareeq_place_reviews_${place.id}`,
        JSON.stringify(nextReviews)
      );
    } catch {
      // Ignore storage errors
    }
    setNewReview('');
    setRating(5);
  };

  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`;
  const embedMapUrl = `https://maps.google.com/maps?q=${place.lat},${place.lng}&z=16&output=embed`;

  return (
    <>
      {/* Backdrop — sits just below the drawer, above the map (z-[1990]) */}
      <motion.div
        key={`backdrop-${place.id}`}
        data-testid="place-detail-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: shouldReduce ? 0.08 : 0.2 }}
        onClick={onClose}
        className="fixed inset-0 z-[1990] bg-black/30 lg:hidden"
        aria-hidden="true"
      />

      {/* Drawer panel — z-[2000] always wins over Leaflet (z-0 isolated) & navbar (z-50) */}
      <motion.aside
        key={place.id}
        data-testid="place-detail-drawer"
        initial={shouldReduce ? { opacity: 0 } : { opacity: 0, x: 40 }}
        animate={shouldReduce ? { opacity: 1 } : { opacity: 1, x: 0 }}
        exit={shouldReduce ? { opacity: 0 } : { opacity: 0, x: 40 }}
        transition={
          shouldReduce
            ? { duration: 0.08 }
            : { type: 'spring', stiffness: 260, damping: 26 }
        }
        aria-label={`تفاصيل ${place.name_ar}`}
        className={`fixed inset-0 sm:inset-auto sm:inset-y-16 sm:right-0 sm:w-full sm:max-w-md h-full z-[2000] flex flex-col overflow-y-auto sm:border-l sm:shadow-2xl ${
          isHighContrast
            ? 'border-yellow-300 bg-black text-white'
            : 'border-slate-200 bg-white text-slate-900'
        }`}
      >
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-slate-200 bg-inherit p-5">
        <div>
          <h2 className="text-xl font-extrabold leading-snug">{place.name_ar}</h2>
          <p className="mt-1 text-xs opacity-75">
            {place.formatted_address ?? 'الإسكندرية، مصر'} • على بُعد{' '}
            {place.distance_m} متر
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق لوحة التفاصيل"
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full border border-slate-300 hover:bg-slate-100"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-5 p-5">
        {/* Adaptive Visual Mode: Prominent Audio Narration Button */}
        {accessibilityNeed === 'visual' && (
          <button
            type="button"
            onClick={() => (isSpeaking ? stop() : speakPlace(place, userCenter))}
            className={`flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-base font-extrabold shadow-sm transition-colors ${
              isSpeaking
                ? 'bg-red-700 text-white hover:bg-red-800'
                : 'bg-[#0B4F4A] text-white hover:bg-[#083b37]'
            }`}
          >
            {isSpeaking ? (
              <>
                <VolumeX className="h-5 w-5" aria-hidden="true" />
                <span>إيقاف الصوت</span>
              </>
            ) : (
              <>
                <Volume2 className="h-5 w-5" aria-hidden="true" />
                <span>استمع لتفاصيل المكان</span>
              </>
            )}
          </button>
        )}

        {/* Turn-by-Turn Navigation & Companion Share */}
        <div className="space-y-2">
          <a
            href={buildGoogleMapsDirectionsUrl(place.lat, place.lng, 'walking')}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`ابدأ التوجيه الصوتي مشياً إلى ${place.name_ar} عبر خرائط جوجل`}
            className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0B4F4A] px-4 text-sm font-extrabold text-white shadow-sm hover:bg-[#083b37]"
          >
            <Navigation className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>ابدأ التوجيه الصوتي مشياً (خرائط جوجل)</span>
          </a>

          <div className="grid grid-cols-2 gap-2">
            <a
              href={buildGoogleMapsDirectionsUrl(place.lat, place.lng, 'driving')}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`توجيه بالسيارة أو للمرافق إلى ${place.name_ar}`}
              className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900 hover:bg-slate-50"
            >
              <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>توجيه بالسيارة / للمرافق</span>
            </a>

            <button
              type="button"
              onClick={async () => {
                const url = buildGoogleMapsDirectionsUrl(place.lat, place.lng, 'walking');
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
                  setShareMsg('تم نسخ رابط المكان');
                } catch {
                  setShareMsg('تعذر نسخ الرابط');
                }
              }}
              aria-label={`مشاركة موقع ${place.name_ar} مع مرافق`}
              className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900 hover:bg-slate-50"
            >
              <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>مشاركة الموقع مع مرافق</span>
            </button>
          </div>

          {shareMsg && (
            <p aria-live="polite" className="text-center text-xs font-bold text-emerald-800">
              {shareMsg}
            </p>
          )}
        </div>

        {/* Adaptive Public Transit Guide */}
        {transitData && (
          <section
            aria-label="الوصول بالمواصلات العامة"
            className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {transitData.transitMode === 'tram' ? (
                  <TramFront className="h-4 w-4 text-[#0B4F4A]" aria-hidden="true" />
                ) : (
                  <Bus className="h-4 w-4 text-[#0B4F4A]" aria-hidden="true" />
                )}
                <h3 className="text-sm font-extrabold text-slate-900">
                  الوصول بالمواصلات العامة (أتوبيس / ترام)
                </h3>
              </div>
              {transitData.routeNumber && (
                <span
                  data-testid="transit-route-number-badge"
                  className="inline-flex items-center gap-1 rounded-full bg-[#0B4F4A] px-2.5 py-0.5 text-xs font-extrabold text-white shadow-xs"
                >
                  {transitData.routeNumber}
                </span>
              )}
            </div>

            {/* Operating Schedule & Frequency */}
            {transitData.operatingHours && (
              <div
                data-testid="transit-operating-schedule"
                className="flex items-center gap-2 rounded-xl bg-white p-2.5 text-xs font-bold text-slate-700 shadow-xs"
              >
                <Clock className="h-4 w-4 shrink-0 text-[#0B4F4A]" aria-hidden="true" />
                <span>
                  يعمل من {transitData.operatingHours.firstDeparture} إلى {transitData.operatingHours.lastDeparture} · كل {transitData.frequencyMinutes ?? 10} دقائق ({transitData.scheduleSource === 'live' ? 'مباشر' : 'تقديري'})
                </span>
              </div>
            )}

            {/* Hearing Mode: High-contrast on-board stop tracking pill */}
            {accessibilityNeed === 'hearing' && (
              <div
                data-testid="transit-hearing-pill"
                role="status"
                className="rounded-xl border-2 border-[#0B4F4A] bg-emerald-50/90 p-3 text-slate-900"
              >
                <p className="text-xs font-extrabold text-[#0B4F4A]">
                  تتبع الركوب والنزول البصري على متن المركبة:
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#0B4F4A] px-2.5 py-1 text-xs font-extrabold text-white">
                    المركبة: {transitData.routeNumber ?? transitData.lineName}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-2.5 py-1 text-xs font-extrabold text-yellow-300">
                    محطة النزول: {transitData.alightingStop.name_ar}
                  </span>
                  {transitData.stopsCount && (
                    <span className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-800">
                      عدد المحطات: {transitData.stopsCount}
                    </span>
                  )}
                </div>
              </div>
            )}

            {accessibilityNeed === 'visual' && (
              <button
                type="button"
                onClick={() =>
                  speakText(
                    formatTransitNarration({
                      walkToStopM: transitData.walkToStopM,
                      boardingStopName: transitData.boardingStop.name_ar,
                      routeNumber: transitData.routeNumber,
                      lineName: transitData.lineName,
                      stopsCount: transitData.stopsCount,
                      frequencyMinutes: transitData.frequencyMinutes,
                      alightingStopName: transitData.alightingStop.name_ar,
                      walkFromStopM: transitData.walkFromStopM,
                    })
                  )
                }
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0B4F4A] px-3 text-xs font-extrabold text-white hover:bg-[#083b37]"
              >
                <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>استمع لخطوات المواصلات</span>
              </button>
            )}

            <ol className="space-y-2 text-xs font-bold text-slate-800">
              <li className="flex items-center gap-2 rounded-xl bg-white p-2.5 shadow-xs">
                <Footprints className="h-4 w-4 shrink-0 text-[#0B4F4A]" aria-hidden="true" />
                <span>
                  1. امشِ {transitData.walkToStopM} م إلى محطة{' '}
                  <strong>{transitData.boardingStop.name_ar}</strong>
                </span>
                {accessibilityNeed === 'wheelchair' && (
                  <span
                    className={`mr-auto rounded-md px-2 py-0.5 text-[11px] ${
                      transitData.boardingStop.is_wheelchair_accessible
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {transitData.boardingStop.is_wheelchair_accessible
                      ? 'محطة مجهزة بمنحدر'
                      : 'بدون منحدر مؤكد'}
                  </span>
                )}
                {accessibilityNeed === 'hearing' && transitData.boardingStop.has_visual_displays && (
                  <span className="mr-auto inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-[11px] text-blue-900">
                    <Eye className="h-3 w-3" aria-hidden="true" />
                    شاشة عرض
                  </span>
                )}
              </li>

              <li className="flex items-center gap-2 rounded-xl bg-white p-2.5 shadow-xs">
                {transitData.transitMode === 'tram' ? (
                  <TramFront className="h-4 w-4 shrink-0 text-[#0B4F4A]" aria-hidden="true" />
                ) : (
                  <Bus className="h-4 w-4 shrink-0 text-[#0B4F4A]" aria-hidden="true" />
                )}
                <span>
                  2. اركب {transitData.routeNumber ? `${transitData.routeNumber} — ` : ''}{transitData.lineName}
                </span>
              </li>

              <li className="flex items-center gap-2 rounded-xl bg-white p-2.5 shadow-xs">
                <Footprints className="h-4 w-4 shrink-0 text-[#0B4F4A]" aria-hidden="true" />
                <span>
                  3. انزل في <strong>{transitData.alightingStop.name_ar}</strong> وامشِ{' '}
                  {transitData.walkFromStopM} م
                </span>
              </li>
            </ol>

            {/* Expandable Route Stops Sequence */}
            {transitData.waypoints && transitData.waypoints.length > 2 && (
              <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-800">
                    تسلسل المحطات ({transitData.stopsCount ?? transitData.waypoints.length - 1} محطات):
                  </span>
                  <button
                    type="button"
                    data-testid="transit-waypoints-toggle"
                    onClick={() => setShowWaypoints((p) => !p)}
                    className="inline-flex min-h-[44px] items-center gap-1 font-extrabold text-[#0B4F4A] hover:underline"
                    aria-expanded={showWaypoints}
                    aria-label="عرض أو إخفاء المحطات الوسيطة"
                  >
                    <span>{showWaypoints ? 'إخفاء المحطات' : 'عرض المحطات الوسيطة'}</span>
                    {showWaypoints ? (
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-2 font-bold text-emerald-900">
                  <span className="h-2 w-2 rounded-full bg-emerald-600 shrink-0" aria-hidden="true" />
                  <span>محطة الركوب: {transitData.boardingStop.name_ar}</span>
                </div>

                {showWaypoints && (
                  <div
                    data-testid="transit-intermediate-waypoints"
                    className="my-1.5 border-r-2 border-dashed border-slate-300 pr-3 mr-1 space-y-1 font-semibold text-slate-600"
                  >
                    {transitData.waypoints.slice(1, -1).map((wp, i) => (
                      <p key={`${wp}-${i}`} className="text-[11px]">
                        • {wp}
                      </p>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2 font-bold text-blue-900">
                  <span className="h-2 w-2 rounded-full bg-blue-600 shrink-0" aria-hidden="true" />
                  <span>محطة النزول: {transitData.alightingStop.name_ar}</span>
                </div>
              </div>
            )}

            {accessibilityNeed === 'sensory' &&
              (transitData.boardingStop.is_quiet_friendly ||
                transitData.alightingStop.is_quiet_friendly) && (
                <p className="text-xs font-bold text-emerald-900">
                  محطة هادئة نسبياً ومناسبة للراحة الحسية.
                </p>
              )}

            {transitData.accessibilityWarnings.length > 0 && (
              <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-950">
                {transitData.accessibilityWarnings[0]}
              </p>
            )}

            <a
              href={transitData.googleTransitUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-slate-900 hover:bg-slate-100"
            >
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>افتح مسار المواصلات في خرائط جوجل</span>
            </a>
          </section>
        )}

        {/* Adaptive Hearing Mode: High-Clarity Visual Checklist */}
        {accessibilityNeed === 'hearing' && (
          <div
            role="status"
            className="rounded-2xl border-2 border-[#0B4F4A] bg-emerald-50/70 p-4"
          >
            <p className="mb-2 text-sm font-extrabold text-[#0B4F4A]">
              قائمة التحقق البصرية السريعة
            </p>
            <ul className="space-y-2 text-sm font-bold text-slate-900">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>{place.has_ramp ? 'مدخل مستوٍ بدون درج' : 'تحقق من وجود درج عند المدخل'}</span>
              </li>
              <li className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>تواصل كتابي / إشارة متاح</span>
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>لوحات إرشادية بصرية واضحة</span>
              </li>
            </ul>
          </div>
        )}

        {/* Adaptive Wheelchair / Sensory Banner */}
        {accessibilityNeed === 'wheelchair' && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-950">
            أولوية الكرسي المتحرك: {place.has_ramp ? 'منحدر آمن متاح' : 'لا يوجد منحدر مؤكد'} •{' '}
            {place.has_restroom ? 'دورة مياه مجهزة' : 'دورة مياه غير مؤكدة'} •{' '}
            {place.has_parking ? 'موقف مخصص قريب' : 'موقف غير مؤكد'}
          </div>
        )}
        {accessibilityNeed === 'sensory' && (
          <div className="rounded-xl border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-900">
            وضع الراحة الحسية: تم تقليل الحركة التلقائية وإبراز المرافق الهادئة.
          </div>
        )}
        {/* Status & Metadata */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-slate-900">
          <div className="flex items-center justify-between gap-2">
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
            <span className="text-xs font-semibold text-slate-600">
              {place.lat.toFixed(4)}, {place.lng.toFixed(4)}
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
        </div>

        {/* Mini Map + Route + Expand */}
        <div className="overflow-hidden rounded-2xl border border-slate-200">
          <div className="relative h-44 w-full bg-slate-100">
            <iframe
              title={`خريطة ${place.name_ar}`}
              src={embedMapUrl}
              className="h-full w-full border-0"
              loading="lazy"
            />
            <button
              type="button"
              onClick={() => onExpandMap(place)}
              aria-label="تكبير الخريطة"
              className="absolute top-2 left-2 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/95 px-3 py-1.5 text-xs font-bold text-slate-900 shadow-md hover:bg-white"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تكبير الخريطة</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2.5">
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`عرض الطريق إلى ${place.name_ar} في خرائط Google`}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-800 px-3 text-xs font-bold text-white hover:bg-emerald-900"
            >
              <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>الطريق للمكان</span>
            </a>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`فتح ${place.name_ar} في خرائط Google`}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900 hover:bg-slate-100"
            >
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>فتح في خرائط Google</span>
            </a>
          </div>
        </div>

        {/* Field Report & Favorite Buttons */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={handleToggleFavorite}
            aria-pressed={favorited}
            aria-label={
              favorited
                ? `إزالة ${place.name_ar} من المفضلة`
                : `إضافة ${place.name_ar} إلى المفضلة`
            }
            className={`inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 px-4 text-sm font-bold transition-colors ${
              favorited
                ? 'border-rose-600 bg-rose-50 text-rose-700'
                : 'border-slate-300 bg-white text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Heart
              className={`h-4 w-4 shrink-0 ${favorited ? 'fill-rose-600' : ''}`}
              aria-hidden="true"
            />
            <span>{favorited ? 'في قائمة المفضلة' : 'إضافة إلى المفضلة'}</span>
          </button>

          <ReportPlaceForm placeId={place.id} placeName={place.name_ar} />
        </div>

        {/* Reviews & Comments Section */}
        <section aria-labelledby="reviews-heading" className="space-y-3">
          <h3
            id="reviews-heading"
            className="flex items-center gap-2 text-base font-extrabold"
          >
            <MessageSquare className="h-4 w-4 text-emerald-800" aria-hidden="true" />
            <span>التعليقات والمراجعات ({reviews.length})</span>
          </h3>

          <form onSubmit={handleAddReview} className="space-y-2">
            <div
              role="radiogroup"
              aria-label="التقييم بالنجوم من 1 إلى 5"
              className="flex items-center gap-1"
            >
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  role="radio"
                  aria-checked={rating === star}
                  aria-label={`${star} نجوم`}
                  onClick={() => setRating(star)}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg hover:bg-amber-50"
                >
                  <Star
                    className={`h-5 w-5 ${
                      star <= rating
                        ? 'fill-amber-400 text-amber-500'
                        : 'text-slate-300'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <label htmlFor="place-review-input" className="sr-only">
                أضف تعليقاً أو مراجعة عن المكان
              </label>
              <input
                id="place-review-input"
                type="text"
                value={newReview}
                onChange={(e) => setNewReview(e.target.value)}
                placeholder="شارك تجربتك عن سهولة الوصول..."
                className="min-h-[44px] flex-1 rounded-xl border border-slate-300 px-3 text-sm"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-emerald-800 px-4 text-xs font-bold text-white hover:bg-emerald-900"
              >
                إرسال
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-xl border border-slate-200 p-3 text-sm"
              >
                <div className="flex items-center justify-between text-xs opacity-75">
                  <span className="font-bold">{rev.author}</span>
                  <span>{rev.date}</span>
                </div>
                <div
                  role="img"
                  className="mt-1 flex items-center gap-0.5"
                  aria-label={`التقييم ${rev.rating} من 5`}
                >
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`h-3.5 w-3.5 ${
                        s <= rev.rating
                          ? 'fill-amber-400 text-amber-500'
                          : 'text-slate-300'
                      }`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <p className="mt-1 leading-relaxed">{rev.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Community Policy */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
          <p className="flex items-center gap-1.5 font-bold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-emerald-800" aria-hidden="true" />
            <span>سياسة التعليقات والمشاركة</span>
          </p>
          <p className="mt-1">
            نلتزم بمشاركة معلومات دقيقة ومحترمة تساعد الأشخاص ذوي الإعاقة على
            التنقل بأمان. يُمنع نشر أي محتوى مسيء أو مضلل، وتُراجع التقارير
            الميدانية من قِبل فريق طريق.
          </p>
        </div>
      </div>
    </motion.aside>
    </>
  );
}
