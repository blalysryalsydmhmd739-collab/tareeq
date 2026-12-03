'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { isKidFriendlyPlace } from '@/lib/places-service';
import dynamic from 'next/dynamic';
import {
  Accessibility,
  AlertTriangle,
  CheckCircle2,
  List,
  Map as MapIcon,
  MapPin,
  ParkingSquare,
} from 'lucide-react';
import { ParkingOccupancyControl } from '@/components/parking/ParkingOccupancyControl';
import { MapLegend } from '@/components/map/MapLegend';
import { ParkingListCard } from '@/components/map/ParkingListCard';
import { PlaceListCard } from '@/components/map/PlaceListCard';
import {
  SearchFilterBar,
  type CityKey,
  type ExplorerFilter,
} from '@/components/SearchFilterBar';
import { TareeqWheelchairLoader } from '@/components/ui/TareeqWheelchairLoader';

// Lazy load Kids mode to reduce initial bundle size (~120KB)
const KidsExplorer = dynamic(
  () => import('@/components/kids/KidsExplorer').then((m) => ({ default: m.KidsExplorer })),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-screen items-center justify-center">
        <TareeqWheelchairLoader />
      </div>
    ),
  }
);
import { useAccessibility } from '@/context/AccessibilityContext';
import { speakPlaceReadout } from '@/lib/i18n';
import type { AccessibilityFeature, PlaceCategory } from '@/lib/places-service';
import { matchesArabicQuery } from '@/lib/arabic-search';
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
  kids_friendly?: boolean;
  kid_friendly?: boolean;
  category?: PlaceCategory;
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

// Code-split heavy map & detail components to improve LCP and reduce main thread blocking
const LeafletFallbackMap = dynamic(
  () => import('@/components/map/LeafletFallbackMap').then((m) => m.LeafletFallbackMap),
  { 
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-slate-50">
        <div className="text-center">
          <TareeqWheelchairLoader />
          <p className="mt-2 text-sm text-slate-600">جاري تحميل الخريطة...</p>
        </div>
      </div>
    ),
  }
);

const PlaceDetailDrawer = dynamic(
  () => import('@/components/places/PlaceDetailDrawer').then((m) => m.PlaceDetailDrawer),
  { 
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-white">
        <div className="text-center">
          <TareeqWheelchairLoader />
          <p className="mt-2 text-sm text-slate-600">جاري تحميل التفاصيل...</p>
        </div>
      </div>
    ),
  }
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
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number }>({
    lat: CITIES.alexandria.lat,
    lng: CITIES.alexandria.lng,
  });
  const [activeFilter, setActiveFilter] = useState<ExplorerFilter>('all');
  const [showTransitStops, setShowTransitStops] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<
    PlaceCategory | 'all'
  >('all');
  const [selectedFeatures, setSelectedFeatures] = useState<
    AccessibilityFeature[]
  >([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(24);
  const [radiusMeters, setRadiusMeters] = useState<number>(defaultRadiusM);

  useEffect(() => {
    setRadiusMeters(defaultRadiusM);
  }, [defaultRadiusM]);

  useEffect(() => {
    if (typeof window === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCenter(coords);
        setUserLocation(coords);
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

  useEffect(() => {
    if (mobileView === 'map') {
      window.dispatchEvent(new Event('resize'));
    }
  }, [mobileView]);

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
    if (activeFilter === 'parking' || activeFilter === 'transit') return [];
    return places.filter((place) => {
      const matchesTier =
        activeFilter === 'all' || place.accessibility_tier === activeFilter;
      const matchesQuery =
        !searchQuery.trim() ||
        matchesArabicQuery(place.name_ar, searchQuery) ||
        matchesArabicQuery(place.formatted_address ?? '', searchQuery);
      const matchesFeatures =
        selectedFeatures.length === 0 ||
        ((!selectedFeatures.includes('ramp') || place.has_ramp) &&
          (!selectedFeatures.includes('restroom') || place.has_restroom) &&
          (!selectedFeatures.includes('parking') || place.has_parking) &&
          (!selectedFeatures.includes('kids') || isKidFriendlyPlace(place)));
      return matchesTier && matchesQuery && matchesFeatures;
    });
  }, [places, activeFilter, searchQuery, selectedFeatures]);

  useEffect(() => {
    setVisibleCount(24);
  }, [searchQuery, activeFilter, selectedCategory, selectedFeatures]);

  const filteredParking = useMemo(() => {
    if (activeFilter === 'accessible' || activeFilter === 'partial' || activeFilter === 'transit') return [];
    // Hide generic parking garages when user is filtering places by attributes or category
    if (
      activeFilter !== 'parking' &&
      (selectedFeatures.length > 0 || selectedCategory !== 'all')
    ) {
      return [];
    }
    const heightNum = Number.parseInt(vehicleHeightCm || '0', 10) || 0;
    return parkingLots.filter((lot) => {
      const matchesHeight =
        heightNum <= 0 ||
        (lot.max_height_cm !== null && lot.max_height_cm >= heightNum);
      const matchesQuery =
        !searchQuery.trim() || matchesArabicQuery(lot.name_ar, searchQuery);
      return matchesHeight && matchesQuery;
    });
  }, [parkingLots, activeFilter, selectedFeatures, selectedCategory, vehicleHeightCm, searchQuery]);

  const visiblePlaces = useMemo(() => filteredPlaces.slice(0, visibleCount), [filteredPlaces, visibleCount]);

  const handleCityChange = (nextCity: CityKey) => {
    setCity(nextCity);
    const nextCoords = { lat: CITIES[nextCity].lat, lng: CITIES[nextCity].lng };
    setCenter(nextCoords);
    setUserLocation(nextCoords);
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setCenter(coords);
      setUserLocation(coords);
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
        showTransitStops={showTransitStops}
        onToggleTransitStops={() => setShowTransitStops((v) => !v)}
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
            visiblePlaces.map((place) => (
              <PlaceListCard
                key={place.id}
                place={place}
                isSelected={selectedId === place.id}
                isHighContrast={isHighContrast}
                onSelect={handleSelectPlace}
              />
            ))}

          {/* Show More button for places list (performance optimization) */}
          {!isLoading && filteredPlaces.length > visibleCount && (
            <button
              onClick={() => setVisibleCount((prev) => Math.min(prev + 20, filteredPlaces.length))}
              className="mx-4 my-2 rounded-xl border-2 border-slate-300 bg-white px-6 py-3 text-sm font-bold text-slate-700 transition-colors hover:border-emerald-600 hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
              aria-label={`عرض المزيد من الأماكن — ${filteredPlaces.length - visibleCount} متبقية`}
            >
              عرض المزيد ({filteredPlaces.length - visibleCount} أماكن)
            </button>
          )}

          {filteredParking.map((lot) => (
            <ParkingListCard
              key={lot.id}
              lot={lot}
              isSelected={selectedId === lot.id}
              isHighContrast={isHighContrast}
              onSelect={(selectedLot) => {
                setSelectedId(selectedLot.id);
                setCenter({ lat: selectedLot.lat, lng: selectedLot.lng });
              }}
            />
          ))}

          {!isLoading &&
            filteredPlaces.length === 0 &&
            filteredParking.length === 0 && (
              <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm font-bold text-slate-600">
                لا توجد أماكن مطابقة لخيارات التصفية الحالية. جرّب توسيع نطاق البحث أو إزالة بعض الفلاتر.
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
              userCenter={userLocation}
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
            <LeafletFallbackMap
              center={center}
              places={filteredPlaces}
              parkingLots={filteredParking}
              showTransitStops={activeFilter === 'transit' || showTransitStops}
              onSelectPlace={handleSelectPlace}
              onSelectParking={(lot) => {
                setSelectedId(lot.id);
                setCenter({ lat: lot.lat, lng: lot.lng });
              }}
            />

            <MapLegend showTransit={activeFilter === 'transit' || showTransitStops} />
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
