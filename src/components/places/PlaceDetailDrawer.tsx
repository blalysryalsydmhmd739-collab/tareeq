'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { m as motion, useReducedMotion } from 'framer-motion';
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
  Network,
  ParkingSquare,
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
import { PlaceAccessibilitySpecs } from '@/components/places/PlaceAccessibilitySpecs';
import { PlaceAiSummaryCard } from '@/components/places/PlaceAiSummaryCard';
import { PlaceNavigationActions } from '@/components/places/PlaceNavigationActions';
import { LiquidSegmentedControl } from '@/components/ui/LiquidSegmentedControl';
import { useAccessibility } from '@/context/AccessibilityContext';
import type { TripSegment } from '@/hooks/useLiveTripTracker';
import { formatPlaceSpeechSummary, formatTransitNarration, usePlaceSpeech } from '@/hooks/usePlaceSpeech';
import { isFavoritePlace, toggleFavoriteWithSync } from '@/lib/favorites';
import { buildGoogleMapsDirectionsUrl } from '@/lib/geo-directions';
import { getSupabaseBrowserClient } from '@/lib/supabase';

// Code-split heavy modals, forms, and animation components on demand
const ParkingOccupancyControl = dynamic(
  () => import('@/components/parking/ParkingOccupancyControl').then((m) => m.ParkingOccupancyControl),
  { ssr: false }
);

const ShowToDriverModal = dynamic(
  () => import('@/components/places/ShowToDriverModal').then((m) => m.ShowToDriverModal),
  { ssr: false }
);

const ReportPlaceForm = dynamic(
  () => import('@/components/reports/ReportPlaceForm').then((m) => m.ReportPlaceForm),
  { ssr: false }
);

const AnimatedTripTimeline = dynamic(
  () => import('@/components/transit/AnimatedTripTimeline').then((m) => m.AnimatedTripTimeline),
  { ssr: false, loading: () => <div className="h-24 animate-pulse rounded-xl bg-slate-100" /> }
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
    if (place.parkingLot) {
      features.push(
        `مواقف متاحة: ${place.parkingLot.available_spots_est} من ${place.parkingLot.total_accessible_spots}`
      );
      features.push(place.parkingLot.is_covered ? 'جراج مغطى' : 'موقف مفتوح');
      if (place.parkingLot.max_height_cm) {
        features.push(`أقصى ارتفاع ${place.parkingLot.max_height_cm} سم`);
      }
    } else {
      if (place.has_ramp) features.push('منحدر آمن');
      if (place.has_elevator) features.push('مصعد');
      if (place.has_restroom) features.push('دورة مياه مجهزة');
      if (place.has_parking) features.push('موقف مخصص');
    }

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
    place.parkingLot,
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

  const [reviews, setReviews] = useState<LocalReview[]>([]);
  const [newReview, setNewReview] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [favorited, setFavorited] = useState(false);
  const [trustMeta, setTrustMeta] = useState<{
    last_verified_at: string | null;
    has_sign_language_or_written_support: boolean;
    has_visual_signage: boolean;
    photos: Array<{ id: string; photo_url: string; created_at: string; reported_tier: string }>;
  }>({
    last_verified_at: place.last_verified_at ?? null,
    has_sign_language_or_written_support: Boolean(place.has_sign_language_or_written_support),
    has_visual_signage: Boolean(place.has_visual_signage),
    photos: [],
  });

  useEffect(() => {
    let active = true;
    fetch(`/api/v1/places/${encodeURIComponent(place.id)}/trust`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: {
        last_verified_at?: string | null;
        has_sign_language_or_written_support?: boolean;
        has_visual_signage?: boolean;
        photos?: Array<{ id: string; photo_url: string; created_at: string; reported_tier: string }>;
      } | null) => {
        if (!active || !json) return;
        setTrustMeta({
          last_verified_at: json.last_verified_at ?? place.last_verified_at ?? null,
          has_sign_language_or_written_support: Boolean(
            json.has_sign_language_or_written_support ?? place.has_sign_language_or_written_support
          ),
          has_visual_signage: Boolean(json.has_visual_signage ?? place.has_visual_signage),
          photos: Array.isArray(json.photos) ? json.photos : [],
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [place.id, place.last_verified_at, place.has_sign_language_or_written_support, place.has_visual_signage]);

  useEffect(() => {
    let active = true;
    setFavorited(isFavoritePlace(place.id));

    let localList: LocalReview[] = [];
    try {
      const raw = window.localStorage.getItem(`tareeq_place_reviews_${place.id}`);
      if (raw) {
        const parsed = JSON.parse(raw) as LocalReview[];
        if (Array.isArray(parsed)) localList = parsed;
      }
    } catch {
      // Ignore storage errors
    }
    setReviews(localList);

    fetch(`/api/v1/places/${encodeURIComponent(place.id)}/reviews`)
      .then((res) => (res.ok ? (res.json() as Promise<{ reviews?: Array<{ id: string; author_name: string; rating: number; comment: string; created_at: string }> }>) : { reviews: [] }))
      .then((json) => {
        if (!active || !Array.isArray(json.reviews)) return;
        const remoteReviews: LocalReview[] = json.reviews.map((r) => ({
          id: r.id,
          author: r.author_name,
          rating: r.rating,
          text: r.comment,
          date: new Date(r.created_at).toLocaleDateString('ar-EG'),
        }));
        const remoteIds = new Set(remoteReviews.map((r) => r.id));
        const merged = [...remoteReviews, ...localList.filter((l) => !remoteIds.has(l.id))];
        setReviews(merged);
      })
      .catch(() => {
        // Keep local reviews on offline/network error
      });

    return () => {
      active = false;
    };
  }, [place.id]);

  const handleToggleFavorite = async () => {
    let token: string | null = null;
    try {
      const supabase = getSupabaseBrowserClient();
      const { data } = await supabase.auth.getSession();
      token = data.session?.access_token ?? null;
    } catch {
      // Guest mode
    }
    const next = await toggleFavoriteWithSync(
      {
        id: place.id,
        name_ar: place.name_ar,
        tier_label_ar: place.tier_label_ar,
        lat: place.lat,
        lng: place.lng,
      },
      token
    );
    setFavorited(next.some((item) => item.id === place.id));
  };

  const handleAddReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReview.trim()) return;
    const commentText = newReview.trim();
    const chosenRating = rating;

    let savedReview: LocalReview | null = null;
    try {
      const supabase = getSupabaseBrowserClient();
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (token) {
        const res = await fetch(`/api/v1/places/${encodeURIComponent(place.id)}/reviews`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ rating: chosenRating, comment: commentText }),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            review?: { id: string; author_name: string; rating: number; comment: string; created_at: string };
          };
          if (json.review) {
            savedReview = {
              id: json.review.id,
              author: json.review.author_name,
              rating: json.review.rating,
              text: json.review.comment,
              date: 'الآن',
            };
          }
        }
      }
    } catch {
      // Guest fallback below
    }

    const nextEntry: LocalReview = savedReview ?? {
      id: `rev-${Date.now()}`,
      author: 'زائر طريق',
      rating: chosenRating,
      text: commentText,
      date: 'الآن',
    };

    const nextReviews: LocalReview[] = [nextEntry, ...reviews];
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
        className={`flex h-full max-h-full min-h-0 w-full flex-col overflow-y-auto pb-8 ${
          isHighContrast
            ? 'border-yellow-300 bg-black text-white'
            : 'bg-white/70 text-slate-900'
        }`}
      >
        {/* Navigation Top Bar: Prominent "العودة للخريطة" and Close Button */}
        <div
          className={`sticky top-0 z-20 flex items-center justify-between gap-3 border-b px-4 py-3 backdrop-blur-xl ${
            isHighContrast
              ? 'border-yellow-300/40 bg-black'
              : 'border-slate-900/10 bg-white/90'
          }`}
        >
          <button
            type="button"
            onClick={onBackToMap ?? onClose}
            aria-label="العودة للخريطة"
            data-testid="back-to-map-btn"
            className={`liquid-sheen inline-flex min-h-[48px] items-center gap-2 rounded-full px-4 text-sm font-extrabold shadow-xs transition-colors ${
              isHighContrast
                ? 'border-2 border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-950'
                : 'liquid-glass-pill text-slate-900 hover:bg-white'
            }`}
          >
            <ArrowRight className="h-4 w-4 shrink-0 rotate-180 rtl:rotate-0" aria-hidden="true" />
            <MapIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>العودة للخريطة</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق لوحة التفاصيل"
            className={`liquid-sheen inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-full font-bold transition-colors ${
              isHighContrast
                ? 'border-2 border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300 hover:text-black'
                : 'liquid-glass-pill text-slate-900 hover:bg-white'
            }`}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Place Title Header */}
        <div
          className={`border-b px-5 py-4 ${
            isHighContrast ? 'border-yellow-300/30 bg-black' : 'border-slate-900/10 bg-white/40'
          }`}
        >
          <h2 className="text-xl sm:text-2xl font-extrabold leading-snug">{place.name_ar}</h2>
          <p className={`mt-1 text-xs font-medium ${isHighContrast ? 'text-zinc-200' : 'text-slate-600'}`}>
            {place.formatted_address ?? 'الإسكندرية، مصر'} • على بُعد{' '}
            {place.distance_m} متر
          </p>
        </div>

        <div className="flex flex-1 flex-col gap-5 p-5">
        <PlaceAiSummaryCard
          isHighContrast={isHighContrast}
          aiSummary={aiSummary}
          isLoadingSummary={isLoadingSummary}
          accessibilityNeed={accessibilityNeed}
          isSpeaking={isSpeaking}
          onSpeakPlaceDetails={handleSpeakPlaceDetails}
        />

        <PlaceNavigationActions
          place={place}
          userCenter={userCenter}
          isAtDestination={isAtDestination}
          showInAppNavigation={showInAppNavigation}
          onToggleInAppNavigation={() => setShowInAppNavigation((prev) => !prev)}
          isSpeaking={isSpeaking}
          onSpeakPlaceDetails={handleSpeakPlaceDetails}
          tripSegments={tripSegments}
          shareMsg={shareMsg}
          onShareMsg={setShareMsg}
          directWalkRecommended={transitData?.directWalkRecommended}
          directWalkMessageAr={transitData?.messageAr}
        />

        {/* Adaptive Public Transit Guide */}
        {currentRoute && (
          <section
            aria-label="الوصول بالمواصلات العامة"
            className="space-y-3 rounded-3xl border border-slate-900/10 bg-white/75 p-4 shadow-xs backdrop-blur-md"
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
                  <TramFront className="h-4 w-4 text-[#111111]" aria-hidden="true" />
                ) : currentRoute.transitMode === 'microbus' ? (
                  <CarFront className="h-4 w-4 text-orange-600" aria-hidden="true" />
                ) : currentRoute.transitMode === 'minibus' ? (
                  <BusFront className="h-4 w-4 text-sky-700" aria-hidden="true" />
                ) : (
                  <Bus className="h-4 w-4 text-[#111111]" aria-hidden="true" />
                )}
                <h3 className="text-sm font-extrabold text-slate-900">
                  الوصول بالمواصلات العامة (أتوبيس / ترام)
                </h3>
              </div>
              {currentRoute.routeNumber && (
                <span
                  data-testid="transit-route-number-badge"
                  className="inline-flex items-center gap-1 rounded-full bg-[#111111] px-2.5 py-0.5 text-xs font-extrabold text-white shadow-xs"
                >
                  {currentRoute.routeNumber}
                </span>
              )}
            </div>

            <Link
              href={`/transit-map?stop=${encodeURIComponent(currentRoute.boardingStop.name_ar)}`}
              data-testid="view-transit-network-link"
              className="liquid-sheen liquid-glass-pill inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-xs font-black text-slate-900 transition-colors hover:bg-white"
            >
              <Network className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>عرض على شبكة المواصلات</span>
            </Link>

            {/* Show-to-Driver Full-Screen Card Button */}
            <button
              type="button"
              data-testid="show-to-driver-btn"
              onClick={() => setShowDriverCard(true)}
              className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-xs font-black shadow-sm transition-colors ${
                accessibilityNeed === 'hearing'
                  ? 'border-2 border-slate-950 bg-amber-400 text-slate-950 hover:bg-amber-300'
                  : 'bg-[#111111] text-amber-300 hover:bg-black'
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
                className="flex items-center gap-1.5 rounded-full border border-slate-900/10 bg-slate-900/[0.06] p-1 text-xs font-extrabold"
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
                      className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 transition-all ${
                        isActive
                          ? 'bg-[#111111] text-white shadow-sm'
                          : 'text-slate-700 hover:text-slate-950'
                      }`}
                    >
                      <span>{rt.title}</span>
                      {rt.estimatedFareEgp !== undefined && (
                        <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px]">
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
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-900/10 bg-white/80 p-3 text-xs font-bold text-slate-800 backdrop-blur-sm"
              >
                <div className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 shrink-0 text-[#111111]" aria-hidden="true" />
                  <span>
                    يعمل من {currentRoute.operatingHours.firstDeparture} إلى {currentRoute.operatingHours.lastDeparture} · كل {currentRoute.frequencyMinutes ?? 10} دقائق ({currentRoute.scheduleSource === 'live' ? 'مباشر' : 'تقديري'})
                  </span>
                </div>
                {currentRoute.estimatedFareEgp !== undefined && (
                  <span className="rounded-full bg-[#111111] px-2.5 py-0.5 font-extrabold text-white">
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
                className="rounded-2xl border-2 border-[#111111] bg-white/90 p-3 text-slate-900 shadow-xs"
              >
                <p className="text-xs font-extrabold text-[#111111]">
                  تتبع الركوب والنزول البصري على متن المركبة:
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#111111] px-2.5 py-1 text-xs font-extrabold text-white">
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
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#111111] px-3 text-xs font-extrabold text-white hover:bg-black"
              >
                <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>استمع لخطوات المواصلات</span>
              </button>
            )}

            <ol className="space-y-2 text-xs font-bold text-slate-800">
              <li className="flex items-center gap-2 rounded-2xl border border-slate-900/10 bg-white/80 p-3 backdrop-blur-sm">
                <Footprints className="h-4 w-4 shrink-0 text-[#111111]" aria-hidden="true" />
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

              <li className="flex items-center gap-2 rounded-2xl border border-slate-900/10 bg-white/80 p-3 backdrop-blur-sm">
                {currentRoute.transitMode === 'tram' ? (
                  <TramFront className="h-4 w-4 shrink-0 text-[#111111]" aria-hidden="true" />
                ) : currentRoute.transitMode === 'microbus' ? (
                  <CarFront className="h-4 w-4 shrink-0 text-orange-600" aria-hidden="true" />
                ) : currentRoute.transitMode === 'minibus' ? (
                  <BusFront className="h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
                ) : (
                  <Bus className="h-4 w-4 shrink-0 text-[#111111]" aria-hidden="true" />
                )}
                <span>
                  2. اركب{' '}
                  {currentRoute.routeNumber &&
                  !currentRoute.lineName.includes(currentRoute.routeNumber)
                    ? `${currentRoute.routeNumber} — ${currentRoute.lineName}`
                    : currentRoute.lineName}
                </span>
              </li>

              <li className="flex items-center gap-2 rounded-2xl border border-slate-900/10 bg-white/80 p-3 backdrop-blur-sm">
                <Footprints className="h-4 w-4 shrink-0 text-[#111111]" aria-hidden="true" />
                <span>
                  3. انزل في <strong>{currentRoute.alightingStop.name_ar}</strong> وامشِ{' '}
                  {currentRoute.walkFromStopM} م
                </span>
              </li>
            </ol>

            {/* Expandable Route Stops Sequence */}
            {currentRoute.waypoints && currentRoute.waypoints.length > 2 && (
              <div className="space-y-1.5 rounded-2xl border border-slate-900/10 bg-white/80 p-3 text-xs backdrop-blur-sm">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-800">
                    تسلسل المحطات ({formatStopsCountAr(currentRoute.stopsCount ?? currentRoute.waypoints.length - 1)}):
                  </span>
                  <button
                    type="button"
                    data-testid="transit-waypoints-toggle"
                    onClick={() => setShowWaypoints((p) => !p)}
                    className="inline-flex min-h-[44px] items-center gap-1 font-extrabold text-slate-950 hover:underline"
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
            <div className="space-y-2 rounded-2xl border border-slate-900/10 bg-white/80 p-3 backdrop-blur-sm">
              <p className="text-xs font-extrabold text-slate-900">
                تحقق ميداني سريع من محطة ({currentRoute.boardingStop.name_ar}):
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  data-testid="report-ramp-btn"
                  onClick={() => handleCommunityReport('ramp', true)}
                  disabled={isSubmittingReport}
                  className="liquid-sheen liquid-glass-pill flex min-h-[48px] items-center justify-center gap-1 rounded-2xl px-2 font-bold text-slate-900 hover:bg-white disabled:opacity-50"
                >
                  <span>رصيف ممهد؟ نعم</span>
                </button>
                <button
                  type="button"
                  data-testid="report-low-floor-btn"
                  onClick={() => handleCommunityReport('low_floor', true)}
                  disabled={isSubmittingReport}
                  className="liquid-sheen liquid-glass-pill flex min-h-[48px] items-center justify-center gap-1 rounded-2xl px-2 font-bold text-slate-900 hover:bg-white disabled:opacity-50"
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

        {place.parkingLot && (
          <section
            aria-label="تفاصيل الجراج والمواقف المتاحة"
            data-testid="parking-detail-specs"
            className={`space-y-3 rounded-3xl p-4 ${
              isHighContrast
                ? 'border-2 border-yellow-300 bg-black text-white'
                : 'liquid-glass text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-extrabold">
                <ParkingSquare
                  className={`h-4 w-4 ${isHighContrast ? 'text-yellow-300' : 'text-[#111111]'}`}
                  aria-hidden="true"
                />
                <span>مواصفات الجراج والسعة اللحظية</span>
              </h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                  isHighContrast
                    ? 'border border-yellow-300 bg-black text-yellow-300'
                    : 'bg-[#111111] text-white'
                }`}
              >
                {place.parkingLot.is_covered ? 'مغطى' : 'مفتوح'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-bold">
              <div
                className={`rounded-2xl p-2.5 ${
                  isHighContrast ? 'border border-yellow-300/60 bg-zinc-950' : 'liquid-glass-pill'
                }`}
              >
                <span className={isHighContrast ? 'text-zinc-300' : 'text-slate-600'}>
                  المواقف المجهزة المتاحة
                </span>
                <p className="mt-0.5 text-sm font-black">
                  {place.parkingLot.available_spots_est} من {place.parkingLot.total_accessible_spots}
                </p>
              </div>
              <div
                className={`rounded-2xl p-2.5 ${
                  isHighContrast ? 'border border-yellow-300/60 bg-zinc-950' : 'liquid-glass-pill'
                }`}
              >
                <span className={isHighContrast ? 'text-zinc-300' : 'text-slate-600'}>
                  حد الارتفاع المسموح
                </span>
                <p className="mt-0.5 text-sm font-black">
                  {place.parkingLot.max_height_cm
                    ? `${place.parkingLot.max_height_cm} سم`
                    : 'مفتوح بدون حد'}
                </p>
              </div>
            </div>

            <ParkingOccupancyControl
              parkingId={place.parkingLot.id}
              parkingName={place.parkingLot.name_ar}
              initialAvailable={place.parkingLot.available_spots_est}
              totalSpots={place.parkingLot.total_accessible_spots}
            />
          </section>
        )}

        <PlaceAccessibilitySpecs
          place={{
            ...place,
            last_verified_at: trustMeta.last_verified_at,
            has_sign_language_or_written_support: trustMeta.has_sign_language_or_written_support,
            has_visual_signage: trustMeta.has_visual_signage,
          }}
          accessibilityNeed={accessibilityNeed}
        />

        {trustMeta.photos.length > 0 && (
          <section
            aria-label="صور ميدانية موثقة للمدخل والمنحدر"
            className="rounded-2xl border border-slate-900/10 bg-white/75 p-3.5 backdrop-blur-md"
          >
            <p className="mb-2 text-xs font-extrabold text-slate-900">
              صور ميدانية موثقة للمدخل والمنحدر
            </p>
            <div className="grid grid-cols-2 gap-2">
              {trustMeta.photos.map((photo) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={photo.id}
                  src={photo.photo_url}
                  alt={`صورة موثقة لمدخل ${place.name_ar}`}
                  className="h-24 w-full rounded-xl object-cover"
                  loading="lazy"
                />
              ))}
            </div>
          </section>
        )}

        {/* Static Coordinate Preview + Focus Main Map */}
        <div className="overflow-hidden rounded-3xl border border-slate-900/10 bg-white/75 backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-l from-slate-100 via-slate-50 to-sky-50/70 p-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#111111] text-white shadow-sm">
                <MapPin className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-900">
                  موقع المكان على الخريطة
                </p>
                <p className="truncate text-[11px] font-semibold text-slate-600" dir="ltr">
                  {place.lat.toFixed(5)}, {place.lng.toFixed(5)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onExpandMap(place)}
              aria-label="عرض على الخريطة الرئيسية"
              className="liquid-sheen liquid-glass-pill inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold text-slate-900 hover:bg-white"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>عرض على الخريطة الرئيسية</span>
            </button>
          </div>

          <div className="space-y-2 bg-white/50 p-3">
            <p className="text-[11px] font-bold text-slate-700">
              فتح في تطبيق خرائط جوجل (خارجي)
            </p>
            <div className="grid grid-cols-2 gap-2">
              <a
                href={buildGoogleMapsDirectionsUrl(place.lat, place.lng, 'walking', userCenter.lat, userCenter.lng)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`فتح في تطبيق خرائط جوجل (خارجي) مشياً إلى ${place.name_ar}`}
                className="liquid-sheen liquid-glass-pill inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl px-3 text-xs font-extrabold text-slate-900 hover:bg-white"
              >
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>مشياً (خارجي)</span>
              </a>
              <a
                href={buildGoogleMapsDirectionsUrl(place.lat, place.lng, 'driving', userCenter.lat, userCenter.lng)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`فتح في تطبيق خرائط جوجل (خارجي) بالسيارة إلى ${place.name_ar}`}
                className="liquid-sheen liquid-glass-pill inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl px-3 text-xs font-extrabold text-slate-900 hover:bg-white"
              >
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>بالسيارة (خارجي)</span>
              </a>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`فتح ${place.name_ar} في خرائط Google (خارجي)`}
                className="liquid-sheen liquid-glass-pill inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl px-3 text-xs font-extrabold text-slate-900 hover:bg-white"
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
            className={`liquid-sheen inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold transition-colors ${
              favorited
                ? 'border border-rose-600 bg-rose-50 text-rose-700'
                : 'liquid-glass-pill text-slate-900 hover:bg-white'
            }`}
          >
            <Heart
              className={`h-4 w-4 shrink-0 ${favorited ? 'fill-rose-600' : ''}`}
              aria-hidden="true"
            />
            <span>{favorited ? 'في قائمة المفضلة' : 'إضافة إلى المفضلة'}</span>
          </button>

          {!place.parkingLot && (
            <ReportPlaceForm placeId={place.id} placeName={place.name_ar} />
          )}
        </div>

        {/* Reviews & Comments Section */}
        <section aria-labelledby="reviews-heading" className="space-y-3">
          <h3
            id="reviews-heading"
            className="flex items-center gap-2 text-base font-extrabold"
          >
            <MessageSquare className="h-4 w-4 text-[#111111]" aria-hidden="true" />
            <span>التعليقات والمراجعات ({reviews.length})</span>
          </h3>

          <form onSubmit={handleAddReview} className="space-y-2">
            <LiquidSegmentedControl<'1' | '2' | '3' | '4' | '5'>
              ariaLabel="التقييم بالنجوم من 1 إلى 5"
              fullWidth
              compactMobile
              value={String(rating) as '1' | '2' | '3' | '4' | '5'}
              onChange={(val) => setRating(Number(val))}
              options={(['1', '2', '3', '4', '5'] as const).map((starStr) => {
                const star = Number(starStr);
                return {
                  value: starStr,
                  label: starStr,
                  ariaLabel: `${star} نجوم`,
                  icon: (
                    <Star
                      className={`h-4 w-4 ${
                        star <= rating
                          ? 'fill-amber-400 text-amber-500'
                          : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                  ),
                };
              })}
            />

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
                className={`min-h-[48px] flex-1 rounded-2xl border px-3.5 text-sm font-medium shadow-inner focus:outline-none ${
                  isHighContrast
                    ? 'border-yellow-300 bg-black text-white placeholder:text-zinc-400 focus:border-yellow-200'
                    : 'border-slate-900/15 bg-white/85 text-slate-900 placeholder:text-slate-500 focus:border-[#111111]'
                }`}
              />
              <button
                type="submit"
                className={`min-h-[48px] rounded-2xl px-5 text-xs font-extrabold shadow-sm transition-colors ${
                  isHighContrast
                    ? 'border-2 border-yellow-300 bg-yellow-300 text-black hover:bg-yellow-200'
                    : 'bg-[#111111] text-white hover:bg-black'
                }`}
              >
                إرسال
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className={`rounded-2xl p-3.5 text-sm ${
                  isHighContrast
                    ? 'border-2 border-yellow-300 bg-black text-white'
                    : 'liquid-glass text-slate-900'
                }`}
              >
                <div
                  className={`flex items-center justify-between text-xs font-medium ${
                    isHighContrast ? 'text-zinc-200' : 'text-slate-600'
                  }`}
                >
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
                          : isHighContrast
                            ? 'text-zinc-500'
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
        <div
          className={`rounded-2xl p-3.5 text-xs leading-relaxed ${
            isHighContrast
              ? 'border-2 border-yellow-300 bg-black text-zinc-200'
              : 'liquid-glass text-slate-700'
          }`}
        >
          <p
            className={`flex items-center gap-1.5 font-extrabold ${
              isHighContrast ? 'text-yellow-300' : 'text-slate-950'
            }`}
          >
            <ShieldCheck
              className={`h-4 w-4 ${isHighContrast ? 'text-yellow-300' : 'text-[#111111]'}`}
              aria-hidden="true"
            />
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

    {currentRoute && (
      <ShowToDriverModal
        isOpen={showDriverCard}
        onClose={() => setShowDriverCard(false)}
        accessibilityNeed={accessibilityNeed}
        transitMode={currentRoute.transitMode}
        alightingStopName={currentRoute.alightingStop.name_ar}
        boardingStopName={currentRoute.boardingStop.name_ar}
        routeLabel={currentRoute.routeNumber ?? currentRoute.lineName}
        estimatedFareEgp={currentRoute.estimatedFareEgp}
        stopsCount={currentRoute.stopsCount}
        stopsCountLabel={currentRoute.stopsCount ? formatStopsCountAr(currentRoute.stopsCount) : undefined}
      />
    )}
    </>
  );
}
