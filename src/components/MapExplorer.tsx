'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { APIProvider, Map as GoogleMap, Marker } from '@vis.gl/react-google-maps';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Accessibility,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  List,
  Map as MapIcon,
  MapPin,
  ParkingSquare,
  X,
} from 'lucide-react';
import { KidsExplorer } from '@/components/kids/KidsExplorer';
import { ParkingOccupancyControl } from '@/components/parking/ParkingOccupancyControl';
import { ReportPlaceForm } from '@/components/reports/ReportPlaceForm';
import {
  SearchFilterBar,
  type CityKey,
  type ExplorerFilter,
} from '@/components/SearchFilterBar';
import { TareeqWheelchairLoader } from '@/components/ui/TareeqWheelchairLoader';
import { useAccessibility } from '@/context/AccessibilityContext';
import type { AccessibilityTier } from '@/types/database';

export interface ExplorerPlace {
  id: string;
  name_ar: string;
  lat: number;
  lng: number;
  distance_m: number;
  accessibility_tier: AccessibilityTier;
  tier_label_ar: string;
  has_ramp: boolean;
  has_restroom: boolean;
  has_parking: boolean;
  formatted_address?: string;
}

export interface ExplorerParking {
  id: string;
  name_ar: string;
  lat: number;
  lng: number;
  total_accessible_spots: number;
  available_spots_est: number;
  max_height_cm: number | null;
  is_covered: boolean;
  distance_to_main_hub_m: number | null;
  distance_m: number;
}

const CITIES = {
  alexandria: { label: 'الإسكندرية', lat: 31.2089, lng: 29.9092 },
  cairo: { label: 'القاهرة', lat: 30.0444, lng: 31.2357 },
} as const;

const DEMO_PLACES_FALLBACK: ExplorerPlace[] = [
  {
    id: 'demo-place-1',
    name_ar: 'مكتبة الإسكندرية',
    lat: 31.2089,
    lng: 29.9092,
    distance_m: 120,
    accessibility_tier: 'accessible',
    tier_label_ar: 'مجهز بالكامل',
    has_ramp: true,
    has_restroom: true,
    has_parking: true,
    formatted_address: 'الشاطبي، الإسكندرية',
  },
  {
    id: 'demo-place-2',
    name_ar: 'حدائق أنطونيادس',
    lat: 31.2036,
    lng: 29.9462,
    distance_m: 850,
    accessibility_tier: 'partial',
    tier_label_ar: 'شبه مجهز',
    has_ramp: true,
    has_restroom: false,
    has_parking: false,
    formatted_address: 'سموحة، الإسكندرية',
  },
  {
    id: 'demo-place-3',
    name_ar: 'سيتي سنتر الإسكندرية',
    lat: 31.1687,
    lng: 29.9397,
    distance_m: 1400,
    accessibility_tier: 'accessible',
    tier_label_ar: 'مجهز بالكامل',
    has_ramp: true,
    has_restroom: true,
    has_parking: true,
    formatted_address: 'الطريق الصحراوي، الإسكندرية',
  },
];

const DEMO_PARKING_FALLBACK: ExplorerParking[] = [
  {
    id: 'demo-parking-1',
    name_ar: 'جراج مكتبة الإسكندرية المخصص',
    lat: 31.2085,
    lng: 29.9084,
    total_accessible_spots: 14,
    available_spots_est: 6,
    max_height_cm: 220,
    is_covered: true,
    distance_to_main_hub_m: 65,
    distance_m: 95,
  },
  {
    id: 'demo-parking-2',
    name_ar: 'موقف سيتي سنتر الإسكندرية — البوابة الشرقية',
    lat: 31.1691,
    lng: 29.9405,
    total_accessible_spots: 20,
    available_spots_est: 9,
    max_height_cm: 240,
    is_covered: true,
    distance_to_main_hub_m: 45,
    distance_m: 1380,
  },
];

function getCustomSvgPinUrl(kind: 'accessible' | 'partial' | 'parking'): string {
  const color =
    kind === 'accessible' ? '#059669' : kind === 'partial' ? '#D97706' : '#2563EB';
  const symbol =
    kind === 'accessible'
      ? '<path d="M10 16l4 4 8-8" stroke="white" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
      : kind === 'partial'
        ? '<path d="M16 10v7M16 21h.01" stroke="white" stroke-width="3" fill="none" stroke-linecap="round"/>'
        : '<text x="16" y="21" text-anchor="middle" fill="white" font-size="14" font-weight="bold" font-family="sans-serif">P</text>';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="${color}" stroke="white" stroke-width="2.5"/>${symbol}</svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function StatusPill({ kind }: { kind: 'accessible' | 'partial' | 'parking' }) {
  if (kind === 'accessible') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>مجهز بالكامل</span>
      </span>
    );
  }
  if (kind === 'partial') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-950">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>شبه مجهز</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-900">
      <Accessibility className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>جراج متاح</span>
    </span>
  );
}

export function MapExplorer() {
  const { themeMode, reducedMotion } = useAccessibility();
  const osReducedMotion = useReducedMotion();
  const shouldReduce = reducedMotion === 'always' || osReducedMotion === true;
  const isHighContrast = themeMode === 'high_contrast';
  const isKids = themeMode === 'kids';

  const [city, setCity] = useState<CityKey>('alexandria');
  const [center, setCenter] = useState<{ lat: number; lng: number }>({
    lat: CITIES.alexandria.lat,
    lng: CITIES.alexandria.lng,
  });
  const [activeFilter, setActiveFilter] = useState<ExplorerFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  // Vehicle-height UI filter was removed; keep the query param supported for API compatibility.
  const vehicleHeightCm = '';
  const [places, setPlaces] = useState<ExplorerPlace[]>([]);
  const [parkingLots, setParkingLots] = useState<ExplorerParking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawerPlace, setDrawerPlace] = useState<ExplorerPlace | null>(null);
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');

  const mapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY?.trim() ?? '';

  const fetchSpatialData = useCallback(async () => {
    setIsLoading(true);
    try {
      const heightNum = Number.parseInt(vehicleHeightCm || '0', 10) || 0;
      const [placesRes, parkingRes] = await Promise.all([
        fetch(
          `/api/v1/places/nearby?lat=${center.lat}&lng=${center.lng}&radius=15000`
        ),
        fetch(
          `/api/v1/parking/available?lat=${center.lat}&lng=${center.lng}&radius=15000&vehicleHeight=${heightNum}`
        ),
      ]);

      const placesJson = placesRes.ok
        ? ((await placesRes.json()) as { places?: ExplorerPlace[] })
        : { places: [] };
      const parkingJson = parkingRes.ok
        ? ((await parkingRes.json()) as { parking_lots?: ExplorerParking[] })
        : { parking_lots: [] };

      const fetchedPlaces = placesJson.places ?? [];
      const fetchedParking = parkingJson.parking_lots ?? [];

      setPlaces(fetchedPlaces.length > 0 ? fetchedPlaces : DEMO_PLACES_FALLBACK);
      setParkingLots(
        fetchedParking.length > 0
          ? fetchedParking
          : DEMO_PARKING_FALLBACK.filter(
              (lot) =>
                heightNum <= 0 ||
                (lot.max_height_cm !== null && lot.max_height_cm >= heightNum)
            )
      );
    } catch {
      setPlaces(DEMO_PLACES_FALLBACK);
      setParkingLots(DEMO_PARKING_FALLBACK);
    } finally {
      setIsLoading(false);
    }
  }, [center.lat, center.lng, vehicleHeightCm]);

  useEffect(() => {
    void fetchSpatialData();
  }, [fetchSpatialData]);

  const filteredPlaces = useMemo(() => {
    if (activeFilter === 'parking') return [];
    return places.filter((place) => {
      const matchesTier =
        activeFilter === 'all' || place.accessibility_tier === activeFilter;
      const matchesQuery =
        !searchQuery.trim() ||
        place.name_ar.includes(searchQuery.trim()) ||
        (place.formatted_address?.includes(searchQuery.trim()) ?? false);
      return matchesTier && matchesQuery;
    });
  }, [places, activeFilter, searchQuery]);

  const filteredParking = useMemo(() => {
    if (activeFilter === 'accessible' || activeFilter === 'partial') return [];
    const heightNum = Number.parseInt(vehicleHeightCm || '0', 10) || 0;
    return parkingLots.filter((lot) => {
      const matchesHeight =
        heightNum <= 0 ||
        (lot.max_height_cm !== null && lot.max_height_cm >= heightNum);
      const matchesQuery =
        !searchQuery.trim() || lot.name_ar.includes(searchQuery.trim());
      return matchesHeight && matchesQuery;
    });
  }, [parkingLots, activeFilter, vehicleHeightCm, searchQuery]);

  const handleCityChange = (nextCity: CityKey) => {
    setCity(nextCity);
    setCenter({ lat: CITIES[nextCity].lat, lng: CITIES[nextCity].lng });
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setCenter({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    });
  };

  const handleSelectPlace = (place: ExplorerPlace) => {
    setSelectedId(place.id);
    setCenter({ lat: place.lat, lng: place.lng });
    setDrawerPlace(place);
  };

  if (isKids) {
    return (
      <div className="mx-auto max-w-5xl p-4 sm:p-6">
        <KidsExplorer places={places} isLoading={isLoading} />
      </div>
    );
  }

  return (
    <div className="relative flex flex-1 flex-col">
      <a
        href="#places-list-panel"
        aria-label="تخطي الخريطة إلى قائمة الأماكن والمواقف"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:right-2 focus:z-[100] focus:inline-flex focus:min-h-[48px] focus:items-center focus:rounded-xl focus:bg-emerald-800 focus:px-4 focus:font-bold focus:text-white focus:shadow-lg"
      >
        تخطي الخريطة إلى القائمة
      </a>

      <SearchFilterBar
        activeFilter={activeFilter}
        onFilterChange={setActiveFilter}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        city={city}
        onCityChange={handleCityChange}
        onLocateMe={handleLocateMe}
        placesCount={filteredPlaces.length}
        parkingCount={filteredParking.length}
        isLoading={isLoading}
      />

      {/* Full-Height Split-Screen Explorer */}
      <div className="relative flex-1 lg:grid lg:h-[calc(100dvh-128px)] lg:grid-cols-[400px_1fr] lg:overflow-hidden">
        {/* Right Panel (RTL Start): Semantic List */}
        <div
          id="places-list-panel"
          role="region"
          tabIndex={-1}
          aria-label="قائمة الأماكن والجراجات"
          className={`${
            mobileView === 'list' ? 'block' : 'hidden'
          } lg:block overflow-y-auto border-l p-4 space-y-3 focus:outline-none ${
            isHighContrast
              ? 'border-yellow-300 bg-black text-white'
              : 'border-slate-200 bg-white text-slate-900'
          }`}
        >
          {isLoading && <TareeqWheelchairLoader />}

          {!isLoading &&
            filteredPlaces.map((place) => {
            const isSelected = selectedId === place.id;
            return (
              <article
                key={place.id}
                className={`rounded-2xl border p-4 transition-colors ${
                  isSelected
                    ? isHighContrast
                      ? 'border-yellow-300 bg-black text-white'
                      : 'border-emerald-800 bg-emerald-50/60'
                    : isHighContrast
                      ? 'border-white bg-black text-white'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-extrabold">{place.name_ar}</h2>
                  <StatusPill
                    kind={
                      place.accessibility_tier === 'accessible'
                        ? 'accessible'
                        : 'partial'
                    }
                  />
                </div>

                <p className="mt-1 flex items-center gap-1 text-xs opacity-75">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>على بُعد {place.distance_m} متر</span>
                </p>

                <div className="mt-2.5 flex flex-wrap gap-1.5 text-xs font-semibold">
                  {place.has_ramp && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-800">
                      منحدر
                    </span>
                  )}
                  {place.has_restroom && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-800">
                      حمام مجهز
                    </span>
                  )}
                  {place.has_parking && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-800">
                      موقف
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectPlace(place)}
                  aria-label={`التفاصيل والتقييم لمكان ${place.name_ar}`}
                  className={`mt-3 inline-flex min-h-[44px] items-center text-xs font-extrabold hover:underline ${
                    isHighContrast ? 'text-yellow-300' : 'text-emerald-800'
                  }`}
                >
                  التفاصيل والتقييم ←
                </button>
              </article>
            );
          })}

          {filteredParking.map((lot) => {
            const isSelected = selectedId === lot.id;
            return (
              <article
                key={lot.id}
                className={`rounded-2xl border p-4 transition-colors ${
                  isSelected
                    ? isHighContrast
                      ? 'border-yellow-300 bg-black text-white'
                      : 'border-blue-800 bg-blue-50/50'
                    : isHighContrast
                      ? 'border-white bg-black text-white'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(lot.id);
                      setCenter({ lat: lot.lat, lng: lot.lng });
                    }}
                    className="flex min-h-[44px] items-center gap-1.5 text-start text-base font-extrabold hover:underline"
                  >
                    <ParkingSquare
                      className={`h-4 w-4 shrink-0 ${
                        isHighContrast ? 'text-yellow-300' : 'text-blue-700'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{lot.name_ar}</span>
                  </button>
                  <StatusPill kind="parking" />
                </div>

                <div className="mt-1 flex flex-wrap gap-3 text-xs opacity-80">
                  <span>
                    المتاح: {lot.available_spots_est} / {lot.total_accessible_spots}
                  </span>
                  <span>
                    الارتفاع: {lot.max_height_cm ? `${lot.max_height_cm} سم` : 'مفتوح'}
                  </span>
                </div>

                <ParkingOccupancyControl
                  parkingId={lot.id}
                  parkingName={lot.name_ar}
                  initialAvailable={lot.available_spots_est}
                  totalSpots={lot.total_accessible_spots}
                />
              </article>
            );
          })}

          {!isLoading &&
            filteredPlaces.length === 0 &&
            filteredParking.length === 0 && (
              <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm font-bold">
                لا توجد نتائج مطابقة لخيارات البحث الحالية.
              </p>
            )}
        </div>

        {/* Left Panel (RTL End): Full-Height Map */}
        <div
          role="region"
          aria-label="خريطة الأماكن والمواقف"
          className={`${
            mobileView === 'map' ? 'block h-[calc(100dvh-160px)]' : 'hidden'
          } lg:block relative h-full w-full`}
        >
          {mapsApiKey ? (
            <APIProvider apiKey={mapsApiKey} language="ar" region="EG">
              <GoogleMap
                center={center}
                defaultZoom={13}
                gestureHandling="cooperative"
                disableDefaultUI={false}
                className="h-full w-full"
                style={{ width: '100%', height: '100%' }}
              >
                {filteredPlaces.map((place) => (
                  <Marker
                    key={place.id}
                    position={{ lat: place.lat, lng: place.lng }}
                    title={`${place.name_ar} — ${place.tier_label_ar}`}
                    icon={getCustomSvgPinUrl(
                      place.accessibility_tier === 'accessible'
                        ? 'accessible'
                        : 'partial'
                    )}
                    onClick={() => handleSelectPlace(place)}
                  />
                ))}
                {filteredParking.map((lot) => (
                  <Marker
                    key={lot.id}
                    position={{ lat: lot.lat, lng: lot.lng }}
                    title={`${lot.name_ar} — جراج متاح`}
                    icon={getCustomSvgPinUrl('parking')}
                    onClick={() => {
                      setSelectedId(lot.id);
                      setCenter({ lat: lot.lat, lng: lot.lng });
                    }}
                  />
                ))}
              </GoogleMap>
            </APIProvider>
          ) : (
            <div className="flex h-full w-full flex-col justify-center bg-slate-100 p-6 text-center">
              <p className="text-sm font-bold text-slate-700">
                خريطة تفاعلية مبسطة ({CITIES[city].label}) — وضع العرض المجاني
              </p>
            </div>
          )}

          {/* Floating Map Legend Pill */}
          <div className="pointer-events-none absolute bottom-4 left-4 z-10 flex items-center gap-3 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-slate-900 shadow-md">
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
              مجهز
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
              شبه مجهز
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
              جراج
            </span>
          </div>
        </div>

        {/* Slide-Over Place Detail & Report Drawer */}
        <AnimatePresence>
          {drawerPlace && (
            <motion.aside
              key={drawerPlace.id}
              initial={shouldReduce ? { opacity: 0 } : { opacity: 0, x: 40 }}
              animate={shouldReduce ? { opacity: 1 } : { opacity: 1, x: 0 }}
              exit={shouldReduce ? { opacity: 0 } : { opacity: 0, x: 40 }}
              transition={
                shouldReduce
                  ? { duration: 0.08 }
                  : { type: 'spring', stiffness: 260, damping: 26 }
              }
              aria-label={`تفاصيل ${drawerPlace.name_ar}`}
              className={`fixed inset-y-16 right-0 z-40 w-full max-w-md overflow-y-auto border-l p-5 shadow-2xl ${
                isHighContrast
                  ? 'border-yellow-300 bg-black text-white'
                  : 'border-slate-200 bg-white text-slate-900'
              }`}
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-xl font-extrabold">{drawerPlace.name_ar}</h3>
                  {drawerPlace.formatted_address && (
                    <p className="mt-1 text-sm opacity-80">
                      {drawerPlace.formatted_address}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerPlace(null)}
                  aria-label="إغلاق لوحة التفاصيل"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-slate-300"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4 space-y-3 text-sm">
                <StatusPill
                  kind={
                    drawerPlace.accessibility_tier === 'accessible'
                      ? 'accessible'
                      : 'partial'
                  }
                />
                <p className="font-bold">
                  المسافة: {drawerPlace.distance_m} متر
                </p>
                <div className="flex flex-wrap gap-2">
                  {drawerPlace.has_ramp && (
                    <span className="rounded-lg border border-current px-2.5 py-1 text-xs font-bold">
                      منحدر متاح
                    </span>
                  )}
                  {drawerPlace.has_restroom && (
                    <span className="rounded-lg border border-current px-2.5 py-1 text-xs font-bold">
                      حمام مجهز
                    </span>
                  )}
                  {drawerPlace.has_parking && (
                    <span className="rounded-lg border border-current px-2.5 py-1 text-xs font-bold">
                      موقف سيارات
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-3">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${drawerPlace.lat},${drawerPlace.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`فتح ${drawerPlace.name_ar} في خرائط Google`}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-emerald-800 bg-emerald-800 px-4 text-sm font-bold text-white hover:bg-emerald-900"
                >
                  <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>فتح في خرائط Google</span>
                </a>
                <ReportPlaceForm
                  placeId={drawerPlace.id}
                  placeName={drawerPlace.name_ar}
                />
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* Mobile Floating Toggle Button */}
      <div className="fixed bottom-4 left-1/2 z-30 -translate-x-1/2 lg:hidden">
        <button
          type="button"
          onClick={() =>
            setMobileView((prev) => (prev === 'list' ? 'map' : 'list'))
          }
          aria-label={
            mobileView === 'list' ? 'عرض الخريطة' : 'عرض القائمة'
          }
          className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-emerald-800 px-5 py-2.5 text-sm font-bold text-white shadow-lg"
        >
          {mobileView === 'list' ? (
            <>
              <MapIcon className="h-4 w-4" aria-hidden="true" />
              <span>عرض الخريطة</span>
            </>
          ) : (
            <>
              <List className="h-4 w-4" aria-hidden="true" />
              <span>عرض القائمة</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
