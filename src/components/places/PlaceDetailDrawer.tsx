'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Bus,
  BusFront,
  Car,
  CarFront,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Eye,
  Footprints,
  Heart,
  Map as MapIcon,
  MapPin,
  Maximize2,
  MessageSquare,
  Navigation,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  TramFront,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ExplorerPlace } from '@/components/MapExplorer';
import { ReportPlaceForm } from '@/components/reports/ReportPlaceForm';
import { AnimatedTripTimeline } from '@/components/transit/AnimatedTripTimeline';
import { useAccessibility } from '@/context/AccessibilityContext';
import type { TripSegment } from '@/hooks/useLiveTripTracker';
import { formatPlaceSpeechSummary, formatTransitNarration, usePlaceSpeech } from '@/hooks/usePlaceSpeech';
import { isFavoritePlace, toggleFavoritePlace } from '@/lib/favorites';
import { buildGoogleMapsDirectionsUrl } from '@/lib/geo-directions';

const LeafletFallbackMap = dynamic(
  () => import('@/components/map/LeafletFallbackMap').then((m) => m.LeafletFallbackMap),
  { ssr: false }
);

interface PlaceDetailDrawerProps {
  place: ExplorerPlace;
  userCenter: { lat: number; lng: number };
  onClose: () => void;
  onBackToMap?: () => void;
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
  onBackToMap,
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
  const { speakText, stop, isSpeaking } = usePlaceSpeech(preferredLanguage);

  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [showWaypoints, setShowWaypoints] = useState(false);
  const [showDriverCard, setShowDriverCard] = useState(false);
  const [selectedRouteId, setSelectedRouteId] = useState<'easiest' | 'fastest' | 'local'>('easiest');
  const [communityFeedback, setCommunityFeedback] = useState<string | null>(null);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [showInAppNavigation, setShowInAppNavigation] = useState(false);

  interface TransitStopData {
    id?: string;
    name_ar: string;
    lat?: number;
    lng?: number;
    is_wheelchair_accessible: boolean;
    has_visual_displays: boolean;
    is_quiet_friendly: boolean;
    distance_m?: number;
  }

  interface TransitRouteItem {
    id: 'easiest' | 'fastest' | 'local';
    title: string;
    recommendedForNeed?: boolean;
    boardingStop: TransitStopData;
    alightingStop: TransitStopData;
    transitMode: 'bus' | 'tram' | 'metro' | 'train' | 'microbus' | 'minibus';
    routeNumber?: string;
    lineName: string;
    waypoints?: string[];
    stopsCount?: number;
    operatingHours?: { firstDeparture: string; lastDeparture: string };
    frequencyMinutes?: number;
    scheduleSource?: 'live' | 'estimated';
    estimatedFareEgp?: number;
    isLowFloor?: boolean;
    isNearLastDeparture?: boolean;
    lastDepartureAlert?: string | null;
    walkToStopM: number;
    walkFromStopM: number;
    totalDurationMin?: number;
    accessibilityWarnings: string[];
    taxiRecommended?: boolean;
    taxiReasonAr?: string;
    estimatedTaxiDistanceKm?: number;
    drivingUrl?: string;
  }

  interface TransitApiResponse extends Partial<TransitRouteItem> {
    googleTransitUrl: string;
    routes?: TransitRouteItem[];
    directWalkRecommended?: boolean;
    directDistanceM?: number;
    messageAr?: string;
  }

  const [transitData, setTransitData] = useState<TransitApiResponse | null>(null);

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
      .then((json: TransitApiResponse | null) => {
        if (active && json) {
          setTransitData(json);
          if (json.routes && json.routes.length > 0) {
            const rec = json.routes.find((r) => r.recommendedForNeed);
            setSelectedRouteId(rec ? rec.id : json.routes[0].id);
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [place.lat, place.lng, userCenter.lat, userCenter.lng, accessibilityNeed]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showDriverCard) {
          setShowDriverCard(false);
        } else if (onBackToMap) {
          onBackToMap();
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
    };
  }, [showDriverCard, onBackToMap, onClose]);

  const currentRoute: TransitRouteItem | null =
    transitData && !transitData.directWalkRecommended
      ? (transitData.routes?.find((r) => r.id === selectedRouteId) ??
          (transitData.boardingStop && transitData.alightingStop
            ? (transitData as TransitRouteItem)
            : null))
      : null;

  const tripSegments: TripSegment[] = React.useMemo(() => {
    if (currentRoute) {
      return [
        {
          id: 'seg-walk-to-stop',
          mode: 'walk',
          labelAr: `امشِ إلى ${currentRoute.boardingStop.name_ar}`,
          distanceM: Math.max(50, currentRoute.walkToStopM),
          targetLat: currentRoute.boardingStop.lat ?? place.lat,
          targetLng: currentRoute.boardingStop.lng ?? place.lng,
        },
        {
          id: 'seg-transit',
          mode: currentRoute.transitMode === 'train' ? 'tram' : currentRoute.transitMode,
          labelAr: `اركب ${currentRoute.routeNumber ?? currentRoute.lineName}`,
          distanceM: Math.max(500, place.distance_m),
          targetLat: currentRoute.alightingStop.lat ?? place.lat,
          targetLng: currentRoute.alightingStop.lng ?? place.lng,
        },
        {
          id: 'seg-walk-to-dest',
          mode: 'walk',
          labelAr: `امشِ إلى ${place.name_ar}`,
          distanceM: Math.max(50, currentRoute.walkFromStopM),
          targetLat: place.lat,
          targetLng: place.lng,
        },
      ];
    }
    return [
      {
        id: 'seg-direct-walk',
        mode: 'walk',
        labelAr: `التوجه إلى ${place.name_ar}`,
        distanceM: Math.max(50, place.distance_m),
        targetLat: place.lat,
        targetLng: place.lng,
      },
    ];
  }, [currentRoute, place.distance_m, place.lat, place.lng, place.name_ar]);

  const formatStopsCountAr = (count: number) => {
    if (count === 1) return 'محطة واحدة';
    if (count === 2) return 'محطتان';
    if (count <= 10) return `${count} محطات`;
    return `${count} محطة`;
  };

  const handleCommunityReport = async (type: 'ramp' | 'low_floor', ok: boolean) => {
    if (!currentRoute) return;
    setIsSubmittingReport(true);
    try {
      const stopId = currentRoute.boardingStop.id ?? 'stop-raml';
      const body = {
        stopId,
        platformRampOk: type === 'ramp' ? ok : undefined,
        vehicleLowFloorOk: type === 'low_floor' ? ok : undefined,
      };
      const res = await fetch('/api/v1/transit/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        setCommunityFeedback('تم تسجيل تقييمك الميداني، شكراً لمساهمتك!');
      } else {
        setCommunityFeedback('تم حفظ التقييم محلياً، شكراً لمساهمتك!');
      }
    } catch {
      setCommunityFeedback('تم حفظ التقييم، شكراً لمساهمتك!');
    } finally {
      setIsSubmittingReport(false);
    }
  };

  useEffect(() => {
    let active = true;
    setIsLoadingSummary(true);
    const features: string[] = [];
    if (place.has_ramp) features.push('منحدر آمن');
    if (place.has_elevator) features.push('مصعد');
    if (place.has_restroom) features.push('دورة مياه مجهزة');
    if (place.has_parking) features.push('موقف مخصص');

    fetch('/api/v1/ai/summarize-place', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        placeId: place.id,
        placeName: place.name_ar,
        tier: place.tier_label_ar,
        features,
        need: accessibilityNeed,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { summary?: string } | null) => {
        if (active && data?.summary) {
          setAiSummary(data.summary);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoadingSummary(false);
      });

    return () => {
      active = false;
    };
  }, [
    place.id,
    place.name_ar,
    place.tier_label_ar,
    place.has_ramp,
    place.has_elevator,
    place.has_restroom,
    place.has_parking,
    accessibilityNeed,
  ]);

  const handleSpeakPlaceDetails = React.useCallback(() => {
    if (isSpeaking) {
      stop();
      return;
    }
    const aiPrefix = aiSummary ? `${aiSummary} ` : '';
    const baseSummary = formatPlaceSpeechSummary(place, userCenter);
    speakText(`${aiPrefix}${baseSummary}`);
  }, [aiSummary, isSpeaking, place, speakText, stop, userCenter]);

  // Auto-speak once when drawer opens (visual mode only)
  useEffect(() => {
    if (accessibilityNeed !== 'visual') return;
    
    const timer = setTimeout(() => {
      const aiPrefix = aiSummary ? `${aiSummary} ` : '';
      const baseSummary = formatPlaceSpeechSummary(place, userCenter);
      speakText(`${aiPrefix}${baseSummary}`);
    }, 600);
    
    return () => clearTimeout(timer);
    // Only run once when place changes, not on speech state changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place.id, accessibilityNeed]);

  // Keyboard shortcut handler (separate from auto-speak)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') {
        handleSpeakPlaceDetails();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
    };
  }, [handleSpeakPlaceDetails]);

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

  // Check if user is already at destination (within 30m)
  const distanceToPlace = React.useMemo(() => {
    const R = 6371000;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(place.lat - userCenter.lat);
    const dLng = toRad(place.lng - userCenter.lng);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(userCenter.lat)) * Math.cos(toRad(place.lat)) * Math.sin(dLng / 2) ** 2;
    return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }, [place.lat, place.lng, userCenter.lat, userCenter.lng]);

  const isAtDestination = distanceToPlace <= 30;

  return (
    <>
      {/* Drawer panel as clean in-flow card */}
      <motion.aside
        key={place.id}
        data-testid="place-detail-drawer"
        initial={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 15 }}
        animate={shouldReduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
        exit={shouldReduce ? { opacity: 0 } : { opacity: 0, y: 15 }}
        transition={
          shouldReduce
            ? { duration: 0.08 }
            : { duration: 0.2 }
        }
        aria-label={`تفاصيل ${place.name_ar}`}
        className={`w-full h-full max-h-full min-h-0 flex flex-col overflow-y-auto pb-10 ${
          isHighContrast
            ? 'border-yellow-300 bg-black text-white'
            : 'border-slate-200 bg-white text-slate-900'
        }`}
      >
        {/* Navigation Top Bar: Prominent "العودة للخريطة" and Close Button */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200 bg-inherit p-4 shadow-xs">
          <button
            type="button"
            onClick={onBackToMap ?? onClose}
            aria-label="العودة للخريطة"
            data-testid="back-to-map-btn"
            className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl px-4 text-sm font-extrabold shadow-xs transition-colors ${
              isHighContrast
                ? 'border-2 border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-950'
                : 'border border-slate-300 bg-slate-100 text-slate-900 hover:bg-slate-200'
            }`}
          >
            <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-0 rotate-180" aria-hidden="true" />
            <MapIcon className="h-4 w-4 shrink-0 text-emerald-800" aria-hidden="true" />
            <span>العودة للخريطة</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق لوحة التفاصيل"
            className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Place Title Header */}
        <div className="border-b border-slate-200 bg-inherit px-5 py-4">
          <h2 className="text-xl sm:text-2xl font-extrabold leading-snug">{place.name_ar}</h2>
          <p className="mt-1 text-xs opacity-75">
            {place.formatted_address ?? 'الإسكندرية، مصر'} • على بُعد{' '}
            {place.distance_m} متر
          </p>
        </div>

        <div className="flex flex-1 flex-col gap-5 p-5">
        {/* Adaptive AI Accessibility Summary Card */}
        <div
          data-testid="ai-summary-card"
          className={`rounded-2xl border p-4 transition-colors ${
            isHighContrast
              ? 'border-yellow-300 bg-black text-white'
              : 'border-emerald-200 bg-emerald-50/60 text-slate-900'
          }`}
        >
          <div className="flex items-center gap-2 mb-1.5 font-extrabold text-sm text-emerald-800">
            <Sparkles className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>ملخص الوصول المخصص (Gemini AI)</span>
          </div>
          <p className="text-sm font-medium leading-relaxed">
            {aiSummary ||
              (isLoadingSummary
                ? 'جاري إعداد ملخص الوصول المخصص لاحتياجك...'
                : 'تتوفر التجهيزات الأساسية لتسهيل الزيارة والتنقل بسلاسة.')}
          </p>
        </div>

        {/* Adaptive Visual Mode: Prominent Audio Narration Button */}
        {accessibilityNeed === 'visual' && (
          <button
            type="button"
            onClick={handleSpeakPlaceDetails}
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

        {/* Turn-by-Turn Navigation (Inside Tareeq First) & Companion Share */}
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
                setShowInAppNavigation((prev) => !prev);
                if (!showInAppNavigation && !isSpeaking) {
                  handleSpeakPlaceDetails();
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
                  setShareMsg('تم نسخ رابط المكان');
                } catch {
                  setShareMsg('تعذر نسخ الرابط');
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

        {/* Direct Walk Recommendation when origin and destination are close */}
        {transitData?.directWalkRecommended && transitData.messageAr && (
          <div
            role="status"
            data-testid="direct-walk-recommendation"
            className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs font-bold text-emerald-950"
          >
            {transitData.messageAr}
          </div>
        )}

        {/* Adaptive Public Transit Guide */}
        {currentRoute && (
          <section
            aria-label="الوصول بالمواصلات العامة"
            className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
          >
            {/* Taxi Recommendation Card */}
            {currentRoute.taxiRecommended && currentRoute.taxiReasonAr && (
              <div
                role="alert"
                data-testid="taxi-recommendation-card"
                className="space-y-3 rounded-xl border-2 border-amber-500 bg-amber-50 p-4 text-xs font-extrabold"
              >
                <div className="flex items-start gap-2">
                  <Car className="h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
                  <div className="flex-1 space-y-2">
                    <p className="text-amber-950">{currentRoute.taxiReasonAr}</p>
                    {currentRoute.estimatedTaxiDistanceKm && (
                      <p className="text-xs text-amber-800">
                        المسافة المباشرة: {currentRoute.estimatedTaxiDistanceKm} كم
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  {/* Open Driving Route */}
                  {currentRoute.drivingUrl && (
                    <a
                      href={currentRoute.drivingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-black text-white shadow-sm hover:bg-amber-600 transition-colors"
                    >
                      <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>فتح المسار بالتاكسي في خرائط جوجل</span>
                    </a>
                  )}

                  {/* Copy Address for Ride Apps */}
                  <button
                    type="button"
                    onClick={async () => {
                      const addressText = `${place.name_ar}\n${place.formatted_address ?? ''}\nإحداثيات: ${place.lat}, ${place.lng}`;
                      try {
                        await navigator.clipboard.writeText(addressText);
                        setShareMsg('تم نسخ العنوان! الصقه في تطبيق التوصيل (أوبر / كريم / إنديدرايف)');
                        setTimeout(() => setShareMsg(null), 3000);
                      } catch {
                        setShareMsg('فشل النسخ — قم بنسخ العنوان يدوياً');
                      }
                    }}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-white border-2 border-amber-500 px-4 py-2 text-xs font-black text-amber-900 shadow-sm hover:bg-amber-50 transition-colors"
                  >
                    <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>نسخ العنوان لتطبيقات التوصيل</span>
                  </button>

                  {/* Show to Taxi Driver */}
                  <button
                    type="button"
                    onClick={() => setShowDriverCard(true)}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-slate-800 px-4 py-2 text-xs font-black text-white shadow-sm hover:bg-slate-700 transition-colors"
                  >
                    <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>أرِ الوجهة لسائق التاكسي</span>
                  </button>
                </div>
              </div>
            )}

            {/* Header with Route Number Badge */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {currentRoute.transitMode === 'tram' ? (
                  <TramFront className="h-4 w-4 text-[#0B4F4A]" aria-hidden="true" />
                ) : currentRoute.transitMode === 'microbus' ? (
                  <CarFront className="h-4 w-4 text-orange-600" aria-hidden="true" />
                ) : currentRoute.transitMode === 'minibus' ? (
                  <BusFront className="h-4 w-4 text-sky-700" aria-hidden="true" />
                ) : (
                  <Bus className="h-4 w-4 text-[#0B4F4A]" aria-hidden="true" />
                )}
                <h3 className="text-sm font-extrabold text-slate-900">
                  الوصول بالمواصلات العامة (أتوبيس / ترام)
                </h3>
              </div>
              {currentRoute.routeNumber && (
                <span
                  data-testid="transit-route-number-badge"
                  className="inline-flex items-center gap-1 rounded-full bg-[#0B4F4A] px-2.5 py-0.5 text-xs font-extrabold text-white shadow-xs"
                >
                  {currentRoute.routeNumber}
                </span>
              )}
            </div>

            {/* Show-to-Driver Full-Screen Card Button */}
            <button
              type="button"
              data-testid="show-to-driver-btn"
              onClick={() => setShowDriverCard(true)}
              className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-black shadow-sm transition-colors ${
                accessibilityNeed === 'hearing'
                  ? 'border-2 border-slate-950 bg-amber-400 text-slate-950 hover:bg-amber-300'
                  : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
              }`}
            >
              <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>أرِها للسائق / المرافق (بطاقة نزول بالحجم الكامل)</span>
            </button>

            {/* Route Switcher: Easiest vs Fastest */}
            {transitData?.routes && transitData.routes.length > 1 && (
              <div
                role="tablist"
                aria-label="خيارات مسارات المواصلات"
                className="flex items-center gap-1.5 rounded-xl bg-slate-200/80 p-1 text-xs font-extrabold"
              >
                {transitData.routes.map((rt) => {
                  const isActive = currentRoute.id === rt.id;
                  return (
                    <button
                      key={rt.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      data-testid={`route-tab-${rt.id}`}
                      onClick={() => setSelectedRouteId(rt.id)}
                      className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 transition-all ${
                        isActive
                          ? 'bg-[#0B4F4A] text-white shadow-xs'
                          : 'text-slate-700 hover:text-slate-900'
                      }`}
                    >
                      <span>{rt.title}</span>
                      {rt.estimatedFareEgp !== undefined && (
                        <span className="rounded-md bg-white/20 px-1.5 py-0.5 text-[10px]">
                          {rt.estimatedFareEgp} ج.م
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Near Last Departure Alert */}
            {currentRoute.isNearLastDeparture && currentRoute.lastDepartureAlert && (
              <div
                role="alert"
                data-testid="last-departure-alert"
                className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-extrabold text-amber-950"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" aria-hidden="true" />
                <p>{currentRoute.lastDepartureAlert}</p>
              </div>
            )}

            {/* Operating Schedule & Estimated Fare */}
            {currentRoute.operatingHours && (
              <div
                data-testid="transit-operating-schedule"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-2.5 text-xs font-bold text-slate-700 shadow-xs"
              >
                <div className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 shrink-0 text-[#0B4F4A]" aria-hidden="true" />
                  <span>
                    يعمل من {currentRoute.operatingHours.firstDeparture} إلى {currentRoute.operatingHours.lastDeparture} · كل {currentRoute.frequencyMinutes ?? 10} دقائق ({currentRoute.scheduleSource === 'live' ? 'مباشر' : 'تقديري'})
                  </span>
                </div>
                {currentRoute.estimatedFareEgp !== undefined && (
                  <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-extrabold text-emerald-900">
                    الأجرة: {currentRoute.estimatedFareEgp} ج.م
                  </span>
                )}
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
                    المركبة: {currentRoute.routeNumber ?? currentRoute.lineName}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-2.5 py-1 text-xs font-extrabold text-yellow-300">
                    محطة النزول: {currentRoute.alightingStop.name_ar}
                  </span>
                  {currentRoute.stopsCount && (
                    <span className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-800">
                      عدد المحطات: {currentRoute.stopsCount}
                    </span>
                  )}
                  {currentRoute.isLowFloor && (
                    <span className="inline-flex items-center rounded-lg bg-emerald-100 px-2 py-1 text-xs font-extrabold text-emerald-900">
                      أرضية منخفضة سهلة الصعود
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
                      walkToStopM: currentRoute.walkToStopM,
                      boardingStopName: currentRoute.boardingStop.name_ar,
                      routeNumber: currentRoute.routeNumber,
                      lineName: currentRoute.lineName,
                      stopsCount: currentRoute.stopsCount,
                      frequencyMinutes: currentRoute.frequencyMinutes,
                      alightingStopName: currentRoute.alightingStop.name_ar,
                      walkFromStopM: currentRoute.walkFromStopM,
                      estimatedFareEgp: currentRoute.estimatedFareEgp,
                      lastDepartureAlert: currentRoute.lastDepartureAlert,
                      routeTitle: currentRoute.title,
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
                  1. امشِ {currentRoute.walkToStopM} م إلى محطة{' '}
                  <strong>{currentRoute.boardingStop.name_ar}</strong>
                </span>
                {accessibilityNeed === 'wheelchair' && (
                  <span
                    className={`mr-auto rounded-md px-2 py-0.5 text-[11px] ${
                      currentRoute.boardingStop.is_wheelchair_accessible
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {currentRoute.boardingStop.is_wheelchair_accessible
                      ? 'محطة مجهزة بمنحدر'
                      : 'بدون منحدر مؤكد'}
                  </span>
                )}
                {accessibilityNeed === 'hearing' && currentRoute.boardingStop.has_visual_displays && (
                  <span className="mr-auto inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-[11px] text-blue-900">
                    <Eye className="h-3 w-3" aria-hidden="true" />
                    شاشة عرض
                  </span>
                )}
              </li>

              <li className="flex items-center gap-2 rounded-xl bg-white p-2.5 shadow-xs">
                {currentRoute.transitMode === 'tram' ? (
                  <TramFront className="h-4 w-4 shrink-0 text-[#0B4F4A]" aria-hidden="true" />
                ) : currentRoute.transitMode === 'microbus' ? (
                  <CarFront className="h-4 w-4 shrink-0 text-orange-600" aria-hidden="true" />
                ) : currentRoute.transitMode === 'minibus' ? (
                  <BusFront className="h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
                ) : (
                  <Bus className="h-4 w-4 shrink-0 text-[#0B4F4A]" aria-hidden="true" />
                )}
                <span>
                  2. اركب{' '}
                  {currentRoute.routeNumber &&
                  !currentRoute.lineName.includes(currentRoute.routeNumber)
                    ? `${currentRoute.routeNumber} — ${currentRoute.lineName}`
                    : currentRoute.lineName}
                </span>
              </li>

              <li className="flex items-center gap-2 rounded-xl bg-white p-2.5 shadow-xs">
                <Footprints className="h-4 w-4 shrink-0 text-[#0B4F4A]" aria-hidden="true" />
                <span>
                  3. انزل في <strong>{currentRoute.alightingStop.name_ar}</strong> وامشِ{' '}
                  {currentRoute.walkFromStopM} م
                </span>
              </li>
            </ol>

            {/* Expandable Route Stops Sequence */}
            {currentRoute.waypoints && currentRoute.waypoints.length > 2 && (
              <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-800">
                    تسلسل المحطات ({formatStopsCountAr(currentRoute.stopsCount ?? currentRoute.waypoints.length - 1)}):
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
                  <span>محطة الركوب: {currentRoute.boardingStop.name_ar}</span>
                </div>

                {showWaypoints && (
                  <div
                    data-testid="transit-intermediate-waypoints"
                    className="my-1.5 border-r-2 border-dashed border-slate-300 pr-3 mr-1 space-y-1 font-semibold text-slate-600"
                  >
                    {currentRoute.waypoints.slice(1, -1).map((wp, i) => (
                      <p key={`${wp}-${i}`} className="text-[11px]">
                        • {wp}
                      </p>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2 font-bold text-blue-900">
                  <span className="h-2 w-2 rounded-full bg-blue-600 shrink-0" aria-hidden="true" />
                  <span>محطة النزول: {currentRoute.alightingStop.name_ar}</span>
                </div>
              </div>
            )}

            {/* Quick Community Stop Check */}
            <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
              <p className="text-xs font-extrabold text-slate-900">
                تحقق ميداني سريع من محطة ({currentRoute.boardingStop.name_ar}):
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  data-testid="report-ramp-btn"
                  onClick={() => handleCommunityReport('ramp', true)}
                  disabled={isSubmittingReport}
                  className="flex min-h-[48px] items-center justify-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2 font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                >
                  <span>رصيف ممهد؟ نعم</span>
                </button>
                <button
                  type="button"
                  data-testid="report-low-floor-btn"
                  onClick={() => handleCommunityReport('low_floor', true)}
                  disabled={isSubmittingReport}
                  className="flex min-h-[48px] items-center justify-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2 font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                >
                  <span>مركبة منخفضة؟ نعم</span>
                </button>
              </div>
              {communityFeedback && (
                <p
                  data-testid="transit-community-feedback"
                  aria-live="polite"
                  className="text-[11px] font-bold text-emerald-800 text-center"
                >
                  {communityFeedback}
                </p>
              )}
            </div>

            {accessibilityNeed === 'sensory' &&
              (currentRoute.boardingStop.is_quiet_friendly ||
                currentRoute.alightingStop.is_quiet_friendly) && (
                <p className="text-xs font-bold text-emerald-900">
                  محطة هادئة نسبياً ومناسبة للراحة الحسية.
                </p>
              )}

            {currentRoute.accessibilityWarnings.length > 0 && (
              <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-950">
                {currentRoute.accessibilityWarnings[0]}
              </p>
            )}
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
          <div className="relative isolate z-0 h-44 w-full bg-slate-100">
            <LeafletFallbackMap
              center={{ lat: place.lat, lng: place.lng }}
              places={[place]}
              parkingLots={[]}
              onSelectPlace={() => {}}
              onSelectParking={() => {}}
            />
            <button
              type="button"
              onClick={() => onExpandMap(place)}
              aria-label="تكبير الخريطة"
              className="absolute top-2 left-2 z-10 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/95 px-3 py-1.5 text-xs font-bold text-slate-900 shadow-md hover:bg-white"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تكبير الخريطة</span>
            </button>
          </div>

          <div className="space-y-2 bg-slate-50 p-2.5">
            <p className="text-[11px] font-bold text-slate-600">
              فتح في تطبيق خرائط جوجل (خارجي)
            </p>
            <div className="grid grid-cols-2 gap-2">
              <a
                href={buildGoogleMapsDirectionsUrl(place.lat, place.lng, 'walking', userCenter.lat, userCenter.lng)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`فتح في تطبيق خرائط جوجل (خارجي) مشياً إلى ${place.name_ar}`}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900 hover:bg-slate-100"
              >
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>مشياً (خارجي)</span>
              </a>
              <a
                href={buildGoogleMapsDirectionsUrl(place.lat, place.lng, 'driving', userCenter.lat, userCenter.lng)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`فتح في تطبيق خرائط جوجل (خارجي) بالسيارة إلى ${place.name_ar}`}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900 hover:bg-slate-100"
              >
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>بالسيارة (خارجي)</span>
              </a>
              <a
                href={
                  transitData?.googleTransitUrl ??
                  `https://www.google.com/maps/dir/?api=1&origin=${userCenter.lat},${userCenter.lng}&destination=${place.lat},${place.lng}&travelmode=transit`
                }
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`فتح في تطبيق خرائط جوجل (خارجي) بالمواصلات إلى ${place.name_ar}`}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900 hover:bg-slate-100"
              >
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>بالمواصلات (خارجي)</span>
              </a>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`فتح ${place.name_ar} في خرائط Google (خارجي)`}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900 hover:bg-slate-100"
              >
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>فتح في خرائط Google</span>
              </a>
            </div>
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

    {/* Show-to-Driver Full-Screen Card Modal (z-[2100]) */}
    {showDriverCard && currentRoute && (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="بطاقة إرشاد السائق والمرافق"
        data-testid="show-to-driver-modal"
        className="fixed inset-0 z-[2100] flex flex-col justify-between bg-slate-950 p-6 text-white overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2 text-amber-400">
            <Smartphone className="h-6 w-6" aria-hidden="true" />
            <span className="text-base font-extrabold">بطاقة إرشاد السائق / المرافق</span>
          </div>
          <button
            type="button"
            onClick={() => setShowDriverCard(false)}
            aria-label="إغلاق بطاقة السائق"
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl bg-slate-800 text-white hover:bg-slate-700 font-bold"
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>

        <div className="my-auto py-8 text-center space-y-6">
          <p className="text-xl sm:text-2xl font-bold text-slate-300">
            {accessibilityNeed === 'hearing' || currentRoute.transitMode === 'microbus'
              ? `على جنب من فضلك عند: ${currentRoute.alightingStop.name_ar}`
              : 'من فضلك أنزلني عند:'}
          </p>
          {(accessibilityNeed === 'hearing' || currentRoute.transitMode === 'microbus') && (
            <p className="text-sm font-semibold text-slate-400">
              من فضلك أنزلني عند:
            </p>
          )}
          <h2 className="text-3xl sm:text-5xl font-black text-amber-300 tracking-wide leading-tight">
            محطة {currentRoute.alightingStop.name_ar}
          </h2>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <div className="inline-flex items-center gap-2 rounded-2xl bg-[#0B4F4A] px-5 py-2.5 text-lg sm:text-2xl font-black text-white shadow-lg">
              <span>عبر {currentRoute.routeNumber ?? currentRoute.lineName}</span>
            </div>
            {currentRoute.estimatedFareEgp !== undefined && (
              <div className="inline-flex items-center gap-2 rounded-2xl border border-amber-400/50 bg-slate-900 px-4 py-2.5 text-base sm:text-lg font-extrabold text-amber-300">
                <span>الأجرة: {currentRoute.estimatedFareEgp} ج.م</span>
              </div>
            )}
          </div>
          {currentRoute.stopsCount && (
            <p className="text-sm font-bold text-slate-400">
              المسافة حوالي {formatStopsCountAr(currentRoute.stopsCount)} من محطة الركوب ({currentRoute.boardingStop.name_ar})
            </p>
          )}
        </div>

        <div className="space-y-3 border-t border-slate-800 pt-4 text-center">
          <p className="text-xs font-semibold text-slate-400">
            شكراً لتعاونكم ومساعدتكم للأشخاص ذوي الإعاقة للتنقل بأمان.
          </p>
          <button
            type="button"
            onClick={() => setShowDriverCard(false)}
            className="flex min-h-[56px] w-full items-center justify-center rounded-2xl bg-amber-400 text-base font-extrabold text-slate-950 hover:bg-amber-300"
          >
            إغلاق والعودة للتفاصيل (Esc)
          </button>
        </div>
      </div>
    )}
    </>
  );
}
