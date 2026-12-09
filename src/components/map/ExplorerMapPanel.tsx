'use client';

import dynamic from 'next/dynamic';
import { AnimatePresence } from 'framer-motion';
import { MapLegend } from '@/components/map/MapLegend';
import { PlacePreviewPopup } from '@/components/places/PlacePreviewPopup';
import { TareeqWheelchairLoader } from '@/components/ui/TareeqWheelchairLoader';
import type { LatLng } from '@/hooks/useMapGeolocation';
import type { ExplorerParking, ExplorerPlace } from '@/types/explorer';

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

interface ExplorerMapPanelProps {
  center: LatLng;
  places: ExplorerPlace[];
  parkingLots: ExplorerParking[];
  selectedId: string | null;
  hoveredId: string | null;
  showTransit: boolean;
  previewPlace: ExplorerPlace | null;
  drawerOpen: boolean;
  userLocation: LatLng;
  mobileView: 'list' | 'map';
  onSelectPlace: (place: ExplorerPlace) => void;
  onSelectParking: (lot: ExplorerParking) => void;
  onHoverPlace: (place: ExplorerPlace | null) => void;
  onHoverParking: (lot: ExplorerParking | null) => void;
  onPreviewMouseEnter: () => void;
  onPreviewMouseLeave: () => void;
  onClosePreview: () => void;
  onOpenDetails: (place: ExplorerPlace) => void;
}

/** Leaflet map layer, legend, and selected-place preview popup. */
export function ExplorerMapPanel({
  center,
  places,
  parkingLots,
  selectedId,
  hoveredId,
  showTransit,
  previewPlace,
  drawerOpen,
  userLocation,
  mobileView,
  onSelectPlace,
  onSelectParking,
  onHoverPlace,
  onHoverParking,
  onPreviewMouseEnter,
  onPreviewMouseLeave,
  onClosePreview,
  onOpenDetails,
}: ExplorerMapPanelProps) {
  return (
    <div
      role="region"
      aria-label="خريطة الأماكن والمواقف"
      className={`${
        drawerOpen
          ? 'hidden'
          : mobileView === 'map'
            ? 'order-2 block h-[calc(100dvh-250px)] min-h-[420px] lg:order-none lg:block lg:h-full lg:min-h-0'
            : 'hidden lg:order-none lg:block lg:h-full lg:min-h-0'
      } relative isolate z-0 w-full`}
    >
      <LeafletFallbackMap
        center={center}
        places={places}
        parkingLots={parkingLots}
        selectedId={selectedId}
        hoveredId={hoveredId}
        showTransitStops={showTransit}
        onSelectPlace={onSelectPlace}
        onSelectParking={onSelectParking}
        onHoverPlace={onHoverPlace}
        onHoverParking={onHoverParking}
      />

      <MapLegend showTransit={showTransit} />

      <AnimatePresence>
        {previewPlace && !drawerOpen && (
          <PlacePreviewPopup
            key={previewPlace.id}
            place={previewPlace}
            userLocation={userLocation}
            onMouseEnter={onPreviewMouseEnter}
            onMouseLeave={onPreviewMouseLeave}
            onClose={onClosePreview}
            onOpenDetails={onOpenDetails}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
