'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { APIProvider, Map as GoogleMap, Marker } from '@vis.gl/react-google-maps';
import {
  Accessibility,
  AlertTriangle,
  CheckCircle2,
  List,
  Map as MapIcon,
  MapPin,
  ParkingSquare,
} from 'lucide-react';
import { KidsExplorer } from '@/components/kids/KidsExplorer';
import { ParkingOccupancyControl } from '@/components/parking/ParkingOccupancyControl';
import { PlaceDetailDrawer } from '@/components/places/PlaceDetailDrawer';
import {
  SearchFilterBar,
  type CityKey,
  type ExplorerFilter,
} from '@/components/SearchFilterBar';
import { TareeqWheelchairLoader } from '@/components/ui/TareeqWheelchairLoader';
import { useAccessibility } from '@/context/AccessibilityContext';
import { speakPlaceReadout } from '@/lib/i18n';
import type { AccessibilityFeature, PlaceCategory } from '@/lib/places-service';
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
  has_elevator?: boolean;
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
} as const;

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

const LeafletFallbackMap = dynamic(
  () => import('@/components/map/LeafletFallbackMap').then((m) => m.LeafletFallbackMap),
  { ssr: false }
);

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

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
  const {
    themeMode,
    defaultRadiusM,
    autoVoiceReadout,
    preferredLanguage,
  } = useAccessibility();
  const isHighContrast = themeMode === 'high_contrast';
  const isKids = themeMode === 'kids';

  const [city, setCity] = useState<CityKey>('alexandria');
  const [center, setCenter] = useState<{ lat: number; lng: number }>({
    lat: CITIES.alexandria.lat,
    lng: CITIES.alexandria.lng,
  });
  const [activeFilter, setActiveFilter] = useState<ExplorerFilter>('all');
  const [selectedCategory, setSelectedCategory] = useState<
    PlaceCategory | 'all'
  >('all');
  const [selectedFeatures, setSelectedFeatures] = useState<
    AccessibilityFeature[]
  >([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [radiusMeters, setRadiusMeters] = useState<number>(defaultRadiusM);

  useEffect(() => {
    setRadiusMeters(defaultRadiusM);
  }, [defaultRadiusM]);

  useEffect(() => {
    if (typeof window === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCenter({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        // Keep default city center if geolocation is denied or unavailable
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  }, []);
  // Vehicle-height UI filter was removed; keep the query param supported for API compatibility.
  const vehicleHeightCm = '';
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [coveredOnly, setCoveredOnly] = useState(false);
  const [minHeight220, setMinHeight220] = useState(false);
  const [maxHub150, setMaxHub150] = useState(false);
  const [places, setPlaces] = useState<ExplorerPlace[]>([]);
  const [parkingLots, setParkingLots] = useState<ExplorerParking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawerPlace, setDrawerPlace] = useState<ExplorerPlace | null>(null);
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');
  const [mapAuthFailed, setMapAuthFailed] = useState(false);

  useEffect(() => {
    const win = window as unknown as { gm_authFailure?: () => void };
    win.gm_authFailure = () => {
      if (process.env.NODE_ENV !== 'production') {
        console.warn('[MapExplorer] Google Maps auth failed, switching to Leaflet fallback.');
      }
      setMapAuthFailed(true);
    };
    return () => {
      delete win.gm_authFailure;
    };
  }, []);

  useEffect(() => {
    if (mobileView === 'map') {
      window.dispatchEvent(new Event('resize'));
    }
  }, [mobileView]);

  const mapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY?.trim() ?? '';

  const fetchSpatialData = useCallback(async () => {
    setIsLoading(true);
    try {
      const heightNum = Number.parseInt(vehicleHeightCm || '0', 10) || 0;
      const parkingParams = new URLSearchParams({
        lat: String(center.lat),
        lng: String(center.lng),
        radius: String(radiusMeters),
        vehicleHeight: String(heightNum),
      });
      if (onlyAvailable) parkingParams.set('onlyAvailable', 'true');
      if (coveredOnly) parkingParams.set('coveredOnly', 'true');
      if (minHeight220) parkingParams.set('minHeightCm', '220');
      if (maxHub150) parkingParams.set('maxHubDistanceM', '150');

      const placesParams = new URLSearchParams({
        lat: String(center.lat),
        lng: String(center.lng),
        radius: String(radiusMeters),
      });
      if (activeFilter === 'accessible' || activeFilter === 'partial') {
        placesParams.set('status', activeFilter);
      }
      if (selectedCategory !== 'all') {
        placesParams.set('category', selectedCategory);
      }
      if (selectedFeatures.length > 0) {
        placesParams.set('features', selectedFeatures.join(','));
      }
      if (searchQuery.trim()) {
        placesParams.set('q', searchQuery.trim());
      }

      const [placesRes, parkingRes] = await Promise.all([
        fetch(`/api/v1/places/nearby?${placesParams.toString()}`),
        fetch(`/api/v1/parking/available?${parkingParams.toString()}`),
      ]);

      const placesJson = placesRes.ok
        ? ((await placesRes.json()) as { places?: ExplorerPlace[] })
        : { places: [] };
      const parkingJson = parkingRes.ok
        ? ((await parkingRes.json()) as { parking_lots?: ExplorerParking[] })
        : { parking_lots: [] };

      const fetchedPlaces = (placesJson.places ?? [])
        .map((p) => ({
          ...p,
          distance_m: haversineMeters(center.lat, center.lng, p.lat, p.lng),
        }))
        .sort((a, b) => a.distance_m - b.distance_m);
      const fetchedParking = (parkingJson.parking_lots ?? [])
        .map((pk) => ({
          ...pk,
          distance_m: haversineMeters(center.lat, center.lng, pk.lat, pk.lng),
        }))
        .sort((a, b) => a.distance_m - b.distance_m);

      setPlaces(fetchedPlaces);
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
      setPlaces([]);
      setParkingLots(DEMO_PARKING_FALLBACK);
    } finally {
      setIsLoading(false);
    }
  }, [
    center.lat,
    center.lng,
    radiusMeters,
    vehicleHeightCm,
    activeFilter,
    selectedCategory,
    selectedFeatures,
    searchQuery,
    onlyAvailable,
    coveredOnly,
    minHeight220,
    maxHub150,
  ]);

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
      const matchesFeatures =
        selectedFeatures.length === 0 ||
        ((!selectedFeatures.includes('ramp') || place.has_ramp) &&
          (!selectedFeatures.includes('restroom') || place.has_restroom) &&
          (!selectedFeatures.includes('parking') || place.has_parking));
      return matchesTier && matchesQuery && matchesFeatures;
    });
  }, [places, activeFilter, searchQuery, selectedFeatures]);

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
    if (autoVoiceReadout) {
      speakPlaceReadout(
        `${place.name_ar}، ${place.tier_label_ar}`,
        preferredLanguage
      );
    }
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
      <h1 className="sr-only">طريق — خريطة الوصول الشامل</h1>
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
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        selectedFeatures={selectedFeatures}
        onFeaturesChange={setSelectedFeatures}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        city={city}
        onCityChange={handleCityChange}
        radiusMeters={radiusMeters}
        onRadiusChange={setRadiusMeters}
        onLocateMe={handleLocateMe}
        placesCount={filteredPlaces.length}
        parkingCount={filteredParking.length}
        isLoading={isLoading}
        onlyAvailable={onlyAvailable}
        onOnlyAvailableChange={setOnlyAvailable}
        coveredOnly={coveredOnly}
        onCoveredOnlyChange={setCoveredOnly}
        minHeight220={minHeight220}
        onMinHeight220Change={setMinHeight220}
        maxHub150={maxHub150}
        onMaxHub150Change={setMaxHub150}
      />

      {/* Full-Height Split-Screen Explorer */}
      <div className="relative flex-1 lg:grid lg:h-[calc(100dvh-128px)] lg:max-h-[calc(100dvh-128px)] lg:grid-cols-[400px_1fr] lg:grid-rows-[1fr] lg:overflow-hidden">
        {/* Right Panel (RTL Start): Semantic List */}
        <div
          id="places-list-panel"
          role="region"
          tabIndex={-1}
          aria-label="قائمة الأماكن والجراجات"
          className={`${
            drawerPlace
              ? 'hidden lg:block'
              : mobileView === 'list'
                ? 'block'
                : 'hidden'
          } lg:block lg:w-[400px] lg:h-full lg:max-h-full lg:shrink-0 min-h-0 overflow-y-auto border-l p-4 pb-24 space-y-3 focus:outline-none lg:pb-4 ${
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

                <div className="mt-2 flex flex-wrap gap-1.5 text-xs font-semibold">
                  <span className="rounded-md bg-blue-50 px-2 py-0.5 text-blue-900">
                    متاح {lot.available_spots_est} من {lot.total_accessible_spots} موقف
                  </span>
                  {lot.is_covered && (
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-900">
                      مغطى
                    </span>
                  )}
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-800">
                    {lot.max_height_cm ? `ارتفاع حتى ${lot.max_height_cm} سم` : 'مفتوح'}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-800">
                    {lot.distance_m} م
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

        {/* Left Panel (RTL End): Map OR Place Detail Card */}
        {drawerPlace ? (
          <div
            role="region"
            aria-label={`تفاصيل مكان ${drawerPlace.name_ar}`}
            className="flex-1 w-full h-[calc(100dvh-260px)] max-h-[calc(100dvh-260px)] lg:h-full lg:max-h-full min-h-0 bg-white overflow-hidden"
          >
            <PlaceDetailDrawer
              place={drawerPlace}
              userCenter={center}
              onClose={() => {
                setDrawerPlace(null);
                setMobileView('map');
              }}
              onBackToMap={() => {
                setDrawerPlace(null);
                setMobileView('map');
              }}
              onExpandMap={(p) => {
                setCenter({ lat: p.lat, lng: p.lng });
                setMobileView('map');
                setDrawerPlace(null);
              }}
            />
          </div>
        ) : (
          <div
            role="region"
            aria-label="خريطة الأماكن والمواقف"
            className={`${
              mobileView === 'map'
                ? 'block h-[calc(100dvh-230px)] min-h-[420px]'
                : 'hidden'
            } relative isolate z-0 w-full lg:block lg:h-full lg:min-h-0`}
          >
            {mapsApiKey && !mapAuthFailed ? (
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
              <LeafletFallbackMap
                center={center}
                places={filteredPlaces}
                parkingLots={filteredParking}
                onSelectPlace={handleSelectPlace}
                onSelectParking={(lot) => {
                  setSelectedId(lot.id);
                  setCenter({ lat: lot.lat, lng: lot.lng });
                }}
              />
            )}

            {/* Floating Map Legend Pill */}
            <div
              data-testid="map-legend"
              className="pointer-events-none absolute bottom-20 right-3 z-10 flex items-center gap-3 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-slate-900 shadow-md lg:bottom-4 lg:right-4"
            >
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
        )}
      </div>

      {/* Mobile Floating Toggle Button - hidden when place is selected */}
      {!drawerPlace && (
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
      )}
    </div>
  );
}
