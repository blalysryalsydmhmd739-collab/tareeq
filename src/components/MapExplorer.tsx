'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useReducedMotion } from 'framer-motion';
import { ExplorerMapPanel } from '@/components/map/ExplorerMapPanel';
import { ExplorerMobileToggle } from '@/components/map/ExplorerMobileToggle';
import { ExplorerSidebar } from '@/components/map/ExplorerSidebar';
import { FloatingAmenitiesDock } from '@/components/search/FloatingAmenitiesDock';
import type { CityKey } from '@/components/SearchFilterBar';
import { TareeqWheelchairLoader } from '@/components/ui/TareeqWheelchairLoader';
import { useAccessibility } from '@/context/AccessibilityContext';
import { useCanHover } from '@/hooks/useCanHover';
import { useExplorerFilters } from '@/hooks/useExplorerFilters';
import { useExplorerResults } from '@/hooks/useExplorerResults';
import { useMapExplorerData } from '@/hooks/useMapExplorerData';
import { useMapGeolocation } from '@/hooks/useMapGeolocation';
import { speakPlaceReadout } from '@/lib/i18n';
import { parkingToExplorerPlace } from '@/lib/parking-adapter';
import type { ExplorerParking, ExplorerPlace } from '@/types/explorer';

export type { ExplorerParking, ExplorerPlace } from '@/types/explorer';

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

const CITIES = {
  alexandria: { label: 'الإسكندرية', lat: 31.2089, lng: 29.9092 },
} as const;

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
  const [radiusMeters, setRadiusMeters] = useState<number>(defaultRadiusM);
  const [showTransitStops, setShowTransitStops] = useState(false);

  const {
    center,
    setCenter,
    fetchCenter,
    userLocation,
    geoReady,
    moveTo,
    locateMe,
  } = useMapGeolocation({ initialCenter: CITIES.alexandria });

  const filters = useExplorerFilters();
  const {
    activeFilter,
    setActiveFilter,
    selectedCategory,
    setSelectedCategory,
    selectedFeatures,
    setSelectedFeatures,
    quietOnly,
    setQuietOnly,
    searchQuery,
    setSearchQuery,
    onlyAvailable,
    setOnlyAvailable,
    coveredOnly,
    setCoveredOnly,
    minHeight220,
    setMinHeight220,
    maxHub150,
    setMaxHub150,
    toggleFeature,
    resetFilters,
  } = filters;

  const { places, parkingLots, combinedPlaces, isLoading } = useMapExplorerData({
    fetchCenter,
    radiusMeters,
    geoReady,
    searchQuery,
  });

  const { filteredPlaces, filteredParking, visiblePlaces, remainingPlaces, loadMore } =
    useExplorerResults({
      places: combinedPlaces,
      parkingLots,
      filters,
    });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedPlace, setSelectedPlace] = useState<ExplorerPlace | null>(null);
  const [hoveredPlace, setHoveredPlace] = useState<ExplorerPlace | null>(null);
  const [hoveredPlaceId, setHoveredPlaceId] = useState<string | null>(null);
  const [drawerPlace, setDrawerPlace] = useState<ExplorerPlace | null>(null);
  const canHover = useCanHover();
  const hoverCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoveredPlaceRef = useRef<ExplorerPlace | null>(null);

  useEffect(() => {
    hoveredPlaceRef.current = hoveredPlace;
  }, [hoveredPlace]);

  const clearHoverCloseTimer = useCallback(() => {
    if (hoverCloseTimerRef.current !== null) {
      clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearHoverCloseTimer();
  }, [clearHoverCloseTimer]);

  const scheduleHoverClose = useCallback(() => {
    if (!canHover) return;

    clearHoverCloseTimer();
    const idToClear = hoveredPlaceRef.current?.id ?? null;
    hoverCloseTimerRef.current = setTimeout(() => {
      hoverCloseTimerRef.current = null;
      setHoveredPlace(null);
      setHoveredPlaceId((current) => (current === idToClear ? null : current));
    }, 250);
  }, [canHover, clearHoverCloseTimer]);
  const [sidebarTab, setSidebarTab] = useState<'places' | 'filters'>('places');
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');

  useEffect(() => {
    setRadiusMeters(defaultRadiusM);
  }, [defaultRadiusM]);

  useEffect(() => {
    if (mobileView === 'map') {
      window.dispatchEvent(new Event('resize'));
    }
  }, [mobileView]);

  const handleCityChange = (nextCity: CityKey) => {
    setCity(nextCity);
    moveTo(CITIES[nextCity]);
  };

  const handleResetFilters = useCallback(() => {
    resetFilters();
    setRadiusMeters(3000);
  }, [resetFilters]);

  const handleMapSelectPlace = useCallback(
    (place: ExplorerPlace) => {
      clearHoverCloseTimer();
      setSelectedId(place.id);
      setSelectedPlace(place);
      setHoveredPlaceId(place.id);
      setCenter({ lat: place.lat, lng: place.lng });
      if (autoVoiceReadout) {
        speakPlaceReadout(`${place.name_ar}، ${place.tier_label_ar}`, preferredLanguage);
      }
    },
    [autoVoiceReadout, clearHoverCloseTimer, preferredLanguage, setCenter]
  );

  const handleMapSelectParking = useCallback(
    (lot: ExplorerParking) => {
      clearHoverCloseTimer();
      const mapped = parkingToExplorerPlace(lot);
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
    [autoVoiceReadout, clearHoverCloseTimer, preferredLanguage, setCenter]
  );

  const handleClosePreview = useCallback(() => {
    clearHoverCloseTimer();
    setHoveredPlace(null);
    setSelectedPlace(null);
    setHoveredPlaceId(null);
  }, [clearHoverCloseTimer]);

  const handleToggleMobileView = useCallback(() => {
    setMobileView((prev) => {
      const next = prev === 'list' ? 'map' : 'list';
      if (next === 'map') setSidebarTab('places');
      return next;
    });
  }, []);

  const handleMapHoverPlace = useCallback(
    (place: ExplorerPlace | null) => {
      if (!canHover) return;

      if (!place) {
        scheduleHoverClose();
        return;
      }

      clearHoverCloseTimer();
      setHoveredPlace(place);
      setHoveredPlaceId(place.id);
    },
    [canHover, clearHoverCloseTimer, scheduleHoverClose]
  );

  const handleMapHoverParking = useCallback(
    (lot: ExplorerParking | null) => {
      if (!canHover) return;

      if (!lot) {
        scheduleHoverClose();
        return;
      }

      clearHoverCloseTimer();
      setHoveredPlace(parkingToExplorerPlace(lot));
      setHoveredPlaceId(lot.id);
    },
    [canHover, clearHoverCloseTimer, scheduleHoverClose]
  );

  const handlePreviewMouseEnter = useCallback(() => {
    if (!canHover) return;
    clearHoverCloseTimer();
  }, [canHover, clearHoverCloseTimer]);

  const handlePreviewMouseLeave = useCallback(() => {
    if (!canHover) return;
    scheduleHoverClose();
  }, [canHover, scheduleHoverClose]);

  const handleOpenDetails = useCallback(
    (place: ExplorerPlace) => {
      clearHoverCloseTimer();
      setHoveredPlace(null);
      setSelectedId(place.id);
      setSelectedPlace(place);
      setDrawerPlace(place);
      if (autoVoiceReadout) {
        speakPlaceReadout(`${place.name_ar}، ${place.tier_label_ar}`, preferredLanguage);
      }
    },
    [autoVoiceReadout, clearHoverCloseTimer, preferredLanguage]
  );
  if (isKids) {
    return (
      <div className="mx-auto max-w-5xl p-4 sm:p-6 lg:pt-24">
        <KidsExplorer places={places} isLoading={isLoading} />
      </div>
    );
  }

  const previewPlace = hoveredPlace ?? selectedPlace;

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

      <ExplorerMapPanel
        center={center}
        places={filteredPlaces}
        parkingLots={filteredParking}
        selectedId={selectedId}
        hoveredId={hoveredPlaceId}
        showTransit={activeFilter === 'transit' || showTransitStops}
        previewPlace={previewPlace}
        drawerOpen={Boolean(drawerPlace)}
        userLocation={userLocation}
        mobileView={mobileView}
        onSelectPlace={handleMapSelectPlace}
        onSelectParking={handleMapSelectParking}
        onHoverPlace={handleMapHoverPlace}
        onHoverParking={handleMapHoverParking}
        onPreviewMouseEnter={handlePreviewMouseEnter}
        onPreviewMouseLeave={handlePreviewMouseLeave}
        onClosePreview={handleClosePreview}
        onOpenDetails={handleOpenDetails}
      />

      <ExplorerSidebar
        isHighContrast={isHighContrast}
        shouldReduce={shouldReduce}
        drawerOpen={Boolean(drawerPlace)}
        mobileView={mobileView}
        sidebarTab={sidebarTab}
        onSidebarTabChange={setSidebarTab}
        activeFilter={activeFilter}
        onActiveFilterChange={setActiveFilter}
        radiusMeters={radiusMeters}
        onRadiusChange={setRadiusMeters}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        selectedFeatures={selectedFeatures}
        onFeaturesChange={setSelectedFeatures}
        onToggleFeature={toggleFeature}
        quietOnly={quietOnly}
        onToggleQuietOnly={() => setQuietOnly((v) => !v)}
        onlyAvailable={onlyAvailable}
        onOnlyAvailableChange={setOnlyAvailable}
        coveredOnly={coveredOnly}
        onCoveredOnlyChange={setCoveredOnly}
        minHeight220={minHeight220}
        onMinHeight220Change={setMinHeight220}
        maxHub150={maxHub150}
        onMaxHub150Change={setMaxHub150}
        resultsCount={filteredPlaces.length + filteredParking.length}
        placesCount={filteredPlaces.length}
        parkingCount={filteredParking.length}
        isLoading={isLoading}
        filteredPlaces={filteredPlaces}
        visiblePlaces={visiblePlaces}
        filteredParking={filteredParking}
        remainingPlaces={remainingPlaces}
        onLoadMore={loadMore}
        selectedId={selectedId}
        onHoverId={setHoveredPlaceId}
        onOpenDetails={handleOpenDetails}
        onResetAll={handleResetFilters}
        onApplyAndShowList={() => {
          setSidebarTab('places');
          setMobileView('list');
        }}
        city={city}
        onCityChange={handleCityChange}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onLocateMe={locateMe}
        showTransitStops={showTransitStops}
        onToggleTransitStops={() => setShowTransitStops((v) => !v)}
      />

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
        <ExplorerMobileToggle
          isHighContrast={isHighContrast}
          mobileView={mobileView}
          onToggle={handleToggleMobileView}
        />
      )}
    </div>
  );
}
