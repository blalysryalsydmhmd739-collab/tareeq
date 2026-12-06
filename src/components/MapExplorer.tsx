'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, m, useReducedMotion } from 'framer-motion';
import { List, Map as MapIcon, SlidersHorizontal } from 'lucide-react';
import { MapLegend } from '@/components/map/MapLegend';
import { ParkingListCard } from '@/components/map/ParkingListCard';
import { PlaceListCard } from '@/components/map/PlaceListCard';
import { PlacePreviewPopup } from '@/components/places/PlacePreviewPopup';
import { FilterStudioPanel } from '@/components/search/FilterStudioPanel';
import { FloatingAmenitiesDock } from '@/components/search/FloatingAmenitiesDock';
import {
  SearchFilterBar,
  type CityKey,
  type ExplorerFilter,
} from '@/components/SearchFilterBar';
import { LiquidSegmentedControl } from '@/components/ui/LiquidSegmentedControl';
import { TareeqWheelchairLoader } from '@/components/ui/TareeqWheelchairLoader';
import { useAccessibility } from '@/context/AccessibilityContext';
import { matchesArabicQuery } from '@/lib/arabic-search';
import { speakPlaceReadout } from '@/lib/i18n';
import { handleLiquidPointerMove } from '@/lib/liquid-pointer';
import { parkingToExplorerPlace } from '@/lib/parking-adapter';
import {
  isKidFriendlyPlace,
  type AccessibilityFeature,
  type PlaceCategory,
} from '@/lib/places-service';
import type { AccessibilityTier } from '@/types/database';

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

const LeafletFallbackMap = dynamic(
  () => import('@/components/map/LeafletFallbackMap').then((m) => m.LeafletFallbackMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-slate-100">
        <div className="text-center">
          <TareeqWheelchairLoader />
          <p className="mt-2 text-sm font-bold text-slate-700">جاري تحميل الخريطة...</p>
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
      <div className="flex h-full w-full items-center justify-center bg-white/90 backdrop-blur-md">
        <div className="text-center">
          <TareeqWheelchairLoader />
          <p className="mt-2 text-sm font-bold text-slate-700">جاري تحميل التفاصيل...</p>
        </div>
      </div>
    ),
  }
);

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
  is_sensory_quiet?: boolean;
  category?: PlaceCategory;
  formatted_address?: string;
  parkingLot?: ExplorerParking;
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

function isQuietFriendlyPlace(place: ExplorerPlace): boolean {
  if (place.is_sensory_quiet) return true;
  if (place.category === 'parks' || place.category === 'education') return true;
  if (/مكتبة|حديقة|متحف|منتزه|هادئ|مسجد|كنيسة/.test(place.name_ar)) return true;
  return isKidFriendlyPlace(place);
}

export function MapExplorer() {
  const {
    themeMode,
    defaultRadiusM,
    autoVoiceReadout,
    preferredLanguage,
    reducedMotion,
    accessibilityNeed,
  } = useAccessibility();
  const osReducedMotion = useReducedMotion();
  const isHighContrast = themeMode === 'high_contrast';
  const isKids = themeMode === 'kids';
  const shouldReduce =
    osReducedMotion === true ||
    reducedMotion === 'always' ||
    accessibilityNeed === 'sensory';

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
  const [selectedCategory, setSelectedCategory] = useState<PlaceCategory | 'all'>('all');
  const [selectedFeatures, setSelectedFeatures] = useState<AccessibilityFeature[]>([]);
  const [quietOnly, setQuietOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(24);
  const [radiusMeters, setRadiusMeters] = useState<number>(defaultRadiusM);

  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [coveredOnly, setCoveredOnly] = useState(false);
  const [minHeight220, setMinHeight220] = useState(false);
  const [maxHub150, setMaxHub150] = useState(false);
  const [places, setPlaces] = useState<ExplorerPlace[]>([]);
  const [parkingLots, setParkingLots] = useState<ExplorerParking[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedPlace, setSelectedPlace] = useState<ExplorerPlace | null>(null);
  const [hoveredPlaceId, setHoveredPlaceId] = useState<string | null>(null);
  const lastHoveredMarkerIdRef = useRef<string | null>(null);
  const [drawerPlace, setDrawerPlace] = useState<ExplorerPlace | null>(null);
  const [sidebarTab, setSidebarTab] = useState<'places' | 'filters'>('places');
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');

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
      () => {},
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  }, []);

  useEffect(() => {
    if (mobileView === 'map') {
      window.dispatchEvent(new Event('resize'));
    }
  }, [mobileView]);

  const fetchSpatialData = useCallback(async () => {
    setIsLoading(true);
    try {
      const parkingParams = new URLSearchParams({
        lat: String(center.lat),
        lng: String(center.lng),
        radius: String(radiusMeters),
        vehicleHeight: '0',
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
      setParkingLots(fetchedParking.length > 0 ? fetchedParking : DEMO_PARKING_FALLBACK);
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
      const matchesQuiet = !quietOnly || isQuietFriendlyPlace(place);
      return matchesTier && matchesQuery && matchesFeatures && matchesQuiet;
    });
  }, [places, activeFilter, searchQuery, selectedFeatures, quietOnly]);

  useEffect(() => {
    setVisibleCount(24);
  }, [searchQuery, activeFilter, selectedCategory, selectedFeatures, quietOnly]);

  const filteredParking = useMemo(() => {
    if (activeFilter === 'accessible' || activeFilter === 'partial' || activeFilter === 'transit') {
      return [];
    }
    if (
      activeFilter !== 'parking' &&
      (selectedFeatures.length > 0 || selectedCategory !== 'all' || quietOnly)
    ) {
      return [];
    }
    return parkingLots.filter(
      (lot) => !searchQuery.trim() || matchesArabicQuery(lot.name_ar, searchQuery)
    );
  }, [parkingLots, activeFilter, selectedFeatures, selectedCategory, quietOnly, searchQuery]);

  const visiblePlaces = useMemo(
    () => filteredPlaces.slice(0, visibleCount),
    [filteredPlaces, visibleCount]
  );

  // List <-> Map hover and selection sync without touching LeafletFallbackMap.tsx
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const hoveredItem =
      places.find((p) => p.id === hoveredPlaceId) ??
      parkingLots.find((lot) => lot.id === hoveredPlaceId);
    const activeSelected =
      places.find((p) => p.id === selectedId) ??
      parkingLots.find((lot) => lot.id === selectedId);
    const markerEls = document.querySelectorAll<HTMLElement>(
      '.leaflet-marker-icon.tareeq-leaflet-marker'
    );
    markerEls.forEach((el) => {
      const title = el.getAttribute('title') ?? '';
      const isHovered = Boolean(hoveredItem && title.startsWith(`${hoveredItem.name_ar} —`));
      const isSelected = Boolean(activeSelected && title.startsWith(`${activeSelected.name_ar} —`));
      el.classList.toggle('tareeq-marker-hovered', isHovered);
      el.classList.toggle('tareeq-marker-selected', isSelected);
    });
  }, [hoveredPlaceId, selectedId, places, parkingLots, filteredPlaces.length, filteredParking.length, mobileView, drawerPlace]);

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

  const toggleFeature = useCallback((feat: AccessibilityFeature) => {
    setSelectedFeatures((prev) =>
      prev.includes(feat) ? prev.filter((f) => f !== feat) : [...prev, feat]
    );
  }, []);

  const handleResetFilters = useCallback(() => {
    setActiveFilter('all');
    setSelectedCategory('all');
    setSelectedFeatures([]);
    setQuietOnly(false);
    setOnlyAvailable(false);
    setCoveredOnly(false);
    setMinHeight220(false);
    setMaxHub150(false);
    setRadiusMeters(3000);
    setSearchQuery('');
  }, []);

  const handleMapSelectPlace = useCallback(
    (place: ExplorerPlace) => {
      lastHoveredMarkerIdRef.current = place.id;
      setSelectedId(place.id);
      setSelectedPlace(place);
      setHoveredPlaceId(place.id);
      setCenter({ lat: place.lat, lng: place.lng });
      if (autoVoiceReadout) {
        speakPlaceReadout(`${place.name_ar}، ${place.tier_label_ar}`, preferredLanguage);
      }
    },
    [autoVoiceReadout, preferredLanguage]
  );

  const handleMapSelectParking = useCallback(
    (lot: ExplorerParking) => {
      const mapped = parkingToExplorerPlace(lot);
      lastHoveredMarkerIdRef.current = lot.id;
      setSelectedId(lot.id);
      setSelectedPlace(mapped);
      setHoveredPlaceId(lot.id);
      setCenter({ lat: lot.lat, lng: lot.lng });
      if (autoVoiceReadout) {
        speakPlaceReadout(
          `${lot.name_ar}، متاح ${lot.available_spots_est} من ${lot.total_accessible_spots} موقف`,
          preferredLanguage
        );
      }
    },
    [autoVoiceReadout, preferredLanguage]
  );

  const handleClosePreview = useCallback(() => {
    lastHoveredMarkerIdRef.current = null;
    setSelectedPlace(null);
  }, []);

  const handleMapMarkerHover = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      const markerEl = target?.closest?.('.tareeq-leaflet-marker') as HTMLElement | null;
      if (!markerEl) {
        if (!target?.closest?.('[data-testid="place-preview-popup"]')) {
          lastHoveredMarkerIdRef.current = null;
          setHoveredPlaceId(null);
        }
        return;
      }
      const title = markerEl.getAttribute('title') ?? '';
      if (!title) return;

      if (title.endsWith(' — جراج متاح')) {
        const lotName = title.slice(0, -' — جراج متاح'.length);
        const matchedParking =
          filteredParking.find((lot) => lot.name_ar === lotName) ??
          parkingLots.find((lot) => lot.name_ar === lotName);
        if (matchedParking) {
          if (lastHoveredMarkerIdRef.current === matchedParking.id) return;
          lastHoveredMarkerIdRef.current = matchedParking.id;
          setSelectedId(matchedParking.id);
          setSelectedPlace(parkingToExplorerPlace(matchedParking));
          setHoveredPlaceId(matchedParking.id);
          return;
        }
      }

      const matchedPlace = filteredPlaces.find(
        (p) => title === `${p.name_ar} — ${p.tier_label_ar}` || title.startsWith(`${p.name_ar} —`)
      );
      if (matchedPlace) {
        if (lastHoveredMarkerIdRef.current === matchedPlace.id) return;
        lastHoveredMarkerIdRef.current = matchedPlace.id;
        setSelectedId(matchedPlace.id);
        setSelectedPlace(matchedPlace);
        setHoveredPlaceId(matchedPlace.id);
        return;
      }

      const matchedParking = filteredParking.find((lot) =>
        title.startsWith(`${lot.name_ar} —`)
      );
      if (matchedParking) {
        if (lastHoveredMarkerIdRef.current === matchedParking.id) return;
        lastHoveredMarkerIdRef.current = matchedParking.id;
        setSelectedId(matchedParking.id);
        setSelectedPlace(parkingToExplorerPlace(matchedParking));
        setHoveredPlaceId(matchedParking.id);
      }
    },
    [filteredPlaces, filteredParking, parkingLots]
  );

  const handleOpenDetails = useCallback(
    (place: ExplorerPlace) => {
      setSelectedId(place.id);
      setSelectedPlace(place);
      setDrawerPlace(place);
      if (autoVoiceReadout) {
        speakPlaceReadout(`${place.name_ar}، ${place.tier_label_ar}`, preferredLanguage);
      }
    },
    [autoVoiceReadout, preferredLanguage]
  );

  if (isKids) {
    return (
      <div className="mx-auto max-w-5xl p-4 sm:p-6 lg:pt-24">
        <KidsExplorer places={places} isLoading={isLoading} />
      </div>
    );
  }

  const filterSignature = `${activeFilter}-${selectedCategory}-${selectedFeatures.join(',')}-${quietOnly}-${searchQuery}`;
  const listVariants = {
    hidden: {},
    visible: {
      transition: { staggerChildren: shouldReduce ? 0 : 0.03 },
    },
  };
  const itemVariants = shouldReduce
    ? { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { duration: 0.1 } } }
    : {
        hidden: { opacity: 0, y: 8 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.2 } },
      };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col lg:h-[100dvh] lg:overflow-hidden">
      <h1 className="sr-only">طريق — خريطة الوصول الشامل</h1>
      <a
        href="#places-list-panel"
        aria-label="تخطي الخريطة إلى قائمة الأماكن والمواقف"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:right-4 focus:z-[100] focus:inline-flex focus:min-h-[48px] focus:items-center focus:rounded-xl focus:bg-[#111111] focus:px-4 focus:font-bold focus:text-white focus:shadow-lg"
      >
        تخطي الخريطة إلى القائمة
      </a>

      {/* Full-Viewport Map Layer + In-Flow Detail Drawer */}
      {drawerPlace && (
        <div
          role="region"
          aria-label={`تفاصيل مكان ${drawerPlace.name_ar}`}
          className={`flex-1 w-full h-[calc(100dvh-76px)] max-h-[calc(100dvh-76px)] min-h-0 overflow-hidden lg:fixed lg:top-[84px] lg:bottom-4 lg:left-4 lg:right-[432px] lg:z-30 lg:h-auto lg:max-h-none lg:w-auto lg:rounded-[28px] lg:shadow-2xl ${
            isHighContrast ? 'border-2 border-yellow-300 bg-black' : 'liquid-glass bg-white'
          }`}
        >
          <PlaceDetailDrawer
            place={drawerPlace}
            userCenter={userLocation}
            onClose={() => {
              setDrawerPlace(null);
              setSelectedPlace(null);
              setMobileView('map');
            }}
            onBackToMap={() => {
              setDrawerPlace(null);
              setSelectedPlace(null);
              setMobileView('map');
            }}
            onExpandMap={(p) => {
              setCenter({ lat: p.lat, lng: p.lng });
              setMobileView('map');
              setDrawerPlace(null);
              setSelectedPlace(null);
            }}
          />
        </div>
      )}

      <div
        role="region"
        aria-label="خريطة الأماكن والمواقف"
        onMouseOver={handleMapMarkerHover}
        onMouseLeave={() => {
          lastHoveredMarkerIdRef.current = null;
        }}
        className={`${
          drawerPlace
            ? 'hidden'
            : mobileView === 'map'
              ? 'order-2 block h-[calc(100dvh-250px)] min-h-[420px] lg:order-none lg:block lg:h-full lg:min-h-0'
              : 'hidden lg:order-none lg:block lg:h-full lg:min-h-0'
        } relative isolate z-0 w-full`}
      >
        <LeafletFallbackMap
          center={center}
          places={filteredPlaces}
          parkingLots={filteredParking}
          showTransitStops={activeFilter === 'transit' || showTransitStops}
          onSelectPlace={handleMapSelectPlace}
          onSelectParking={handleMapSelectParking}
        />

        <MapLegend showTransit={activeFilter === 'transit' || showTransitStops} />

        <AnimatePresence>
          {selectedPlace && !drawerPlace && (
            <PlacePreviewPopup
              key={selectedPlace.id}
              place={selectedPlace}
              userLocation={userLocation}
              onClose={handleClosePreview}
              onOpenDetails={handleOpenDetails}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Floating Right-Side Glass Panel (RTL) / Mobile List + Search Panel */}
      <aside
        aria-label="لوحة البحث والأماكن"
        className={`${
          drawerPlace
            ? 'hidden lg:flex'
            : mobileView === 'list'
              ? 'order-1 flex flex-1'
              : 'order-1 flex'
        } flex-col min-w-0 lg:fixed lg:top-[84px] lg:right-4 lg:bottom-4 lg:z-20 lg:w-[400px] lg:rounded-[28px] lg:overflow-hidden ${
          isHighContrast
            ? 'border-yellow-300 bg-black text-white lg:border-2'
            : 'liquid-glass text-slate-900'
        }`}
      >
          {/* Sidebar View Switcher: التصفية | الأماكن */}
          <div
            className={`${
              mobileView === 'map' && !drawerPlace ? 'hidden lg:flex' : 'flex'
            } items-center justify-between gap-2 border-b px-3.5 py-2.5 ${
              isHighContrast ? 'border-yellow-300/40' : 'border-slate-900/10'
            }`}
          >
            <LiquidSegmentedControl<'places' | 'filters'>
              ariaLabel="تبديل عرض اللوحة الجانبية"
              fullWidth
              value={sidebarTab}
              onChange={setSidebarTab}
              options={[
                {
                  value: 'places',
                  label: 'الأماكن',
                  ariaLabel: 'عرض قائمة الأماكن والبحث',
                  icon: <List className="h-4 w-4" aria-hidden="true" />,
                },
                {
                  value: 'filters',
                  label: 'التصفية',
                  ariaLabel: 'عرض لوحة التصفية المتقدمة',
                  icon: <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />,
                },
              ]}
            />
          </div>

          {sidebarTab === 'filters' ? (
            <div className="min-h-0 flex-1 overflow-y-auto">
              <FilterStudioPanel
                isHighContrast={isHighContrast}
                activeFilter={activeFilter}
                onFilterChange={setActiveFilter}
                radiusMeters={radiusMeters}
                onRadiusChange={setRadiusMeters}
                selectedCategory={selectedCategory}
                onCategoryChange={setSelectedCategory}
                selectedFeatures={selectedFeatures}
                onToggleFeature={toggleFeature}
                quietOnly={quietOnly}
                onToggleQuietOnly={() => setQuietOnly((v) => !v)}
                onlyAvailable={onlyAvailable}
                onOnlyAvailableChange={setOnlyAvailable}
                coveredOnly={coveredOnly}
                onCoveredOnlyChange={setCoveredOnly}
                resultsCount={filteredPlaces.length + filteredParking.length}
                onResetAll={handleResetFilters}
                onApplyAndShowList={() => {
                  setSidebarTab('places');
                  setMobileView('list');
                }}
              />
            </div>
          ) : (
            <>
              <SearchFilterBar
                compactSidebar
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

              <div
                id="places-list-panel"
                role="region"
                tabIndex={-1}
                aria-label="قائمة الأماكن والجراجات"
                className={`${
                  mobileView === 'list' ? 'block' : 'hidden'
                } lg:block min-h-0 flex-1 overflow-y-auto px-3.5 pt-1 pb-24 space-y-3 focus:outline-none lg:pb-4`}
              >
                {isLoading && <TareeqWheelchairLoader />}

                {!isLoading && (
                  <m.div
                    key={filterSignature}
                    variants={listVariants}
                    initial="hidden"
                    animate="visible"
                    className="space-y-3"
                  >
                    {visiblePlaces.map((place) => (
                      <m.div
                        key={place.id}
                        variants={itemVariants}
                        onMouseEnter={() => setHoveredPlaceId(place.id)}
                        onMouseLeave={() =>
                          setHoveredPlaceId((curr) => (curr === place.id ? null : curr))
                        }
                      >
                        <PlaceListCard
                          place={place}
                          isSelected={selectedId === place.id}
                          isHighContrast={isHighContrast}
                          onSelect={handleOpenDetails}
                        />
                      </m.div>
                    ))}
                  </m.div>
                )}

                {!isLoading && filteredPlaces.length > visibleCount && (
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleCount((prev) => Math.min(prev + 20, filteredPlaces.length))
                    }
                    className="min-h-12 w-full rounded-2xl border border-slate-300 bg-white/90 px-6 py-3 text-sm font-bold text-slate-900 transition-colors hover:bg-white"
                    aria-label={`عرض المزيد من الأماكن — ${filteredPlaces.length - visibleCount} متبقية`}
                  >
                    عرض المزيد ({filteredPlaces.length - visibleCount} أماكن)
                  </button>
                )}

                {filteredParking.map((lot) => (
                  <div
                    key={lot.id}
                    onMouseEnter={() => setHoveredPlaceId(lot.id)}
                    onMouseLeave={() =>
                      setHoveredPlaceId((curr) => (curr === lot.id ? null : curr))
                    }
                  >
                    <ParkingListCard
                      lot={lot}
                      isSelected={selectedId === lot.id}
                      isHighContrast={isHighContrast}
                      onSelect={(selectedLot) =>
                        handleOpenDetails(parkingToExplorerPlace(selectedLot))
                      }
                    />
                  </div>
                ))}

                {!isLoading &&
                  filteredPlaces.length === 0 &&
                  filteredParking.length === 0 && (
                    <p className="rounded-2xl border border-dashed border-slate-400/70 bg-white/60 p-6 text-center text-sm font-bold text-slate-800">
                      لا توجد أماكن مطابقة لخيارات التصفية الحالية. جرّب توسيع نطاق البحث أو إزالة بعض الفلاتر.
                    </p>
                  )}
              </div>
            </>
          )}
      </aside>

      {/* Floating Bottom-Left Amenities Dock (Desktop) */}
      {!drawerPlace && (
        <FloatingAmenitiesDock
          selectedFeatures={selectedFeatures}
          onToggleFeature={toggleFeature}
          quietOnly={quietOnly}
          onToggleQuietOnly={() => setQuietOnly((v) => !v)}
        />
      )}

      {/* Mobile Floating Toggle Button */}
      {!drawerPlace && (
        <div className="fixed bottom-4 left-1/2 z-30 -translate-x-1/2 lg:hidden">
          <button
            type="button"
            onClick={() =>
              setMobileView((prev) => {
                const next = prev === 'list' ? 'map' : 'list';
                if (next === 'map') setSidebarTab('places');
                return next;
              })
            }
            onPointerMove={handleLiquidPointerMove}
            aria-label={mobileView === 'list' ? 'عرض الخريطة' : 'عرض القائمة'}
            className={`liquid-sheen inline-flex min-h-12 items-center gap-2 rounded-full px-5 py-2.5 text-sm font-extrabold shadow-xl transition-colors ${
              isHighContrast
                ? 'border-2 border-yellow-300 bg-yellow-300 text-black'
                : 'bg-[#111111] text-white hover:bg-black'
            }`}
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
