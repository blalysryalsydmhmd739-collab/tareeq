'use client';

import React, { useEffect, useRef, useState, useMemo } from 'react';
import dynamic from 'next/dynamic';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { ExplorerParking, ExplorerPlace } from '@/components/MapExplorer';

// Lazy-load transit layer only when user toggles it ON
const TransitStopsLayer = dynamic(
  () => import('@/components/map/TransitStopsLayer').then((m) => m.TransitStopsLayer),
  { ssr: false }
);

interface LeafletFallbackMapProps {
  center: { lat: number; lng: number };
  places: ExplorerPlace[];
  parkingLots: ExplorerParking[];
  onSelectPlace: (place: ExplorerPlace) => void;
  onSelectParking: (lot: ExplorerParking) => void;
  showTransitStops?: boolean;
}

// Module-level icon cache (persistent across re-renders, reduces DOM thrashing)
const markerIconCache = new Map<string, L.DivIcon>();

function createMarkerIcon(kind: 'accessible' | 'partial' | 'parking'): L.DivIcon {
  // Check cache first to avoid rebuilding identical icons
  const cached = markerIconCache.get(kind);
  if (cached) return cached;
  
  const color =
    kind === 'accessible' ? '#059669' : kind === 'partial' ? '#D97706' : '#2563EB';
  const symbol =
    kind === 'accessible'
      ? '<path d="M10 16l4 4 8-8" stroke="white" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
      : kind === 'partial'
        ? '<path d="M16 10v7M16 21h.01" stroke="white" stroke-width="3" fill="none" stroke-linecap="round"/>'
        : '<text x="16" y="21" text-anchor="middle" fill="white" font-size="14" font-weight="bold" font-family="sans-serif">P</text>';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="${color}" stroke="white" stroke-width="2.5"/>${symbol}</svg>`;

  const icon = L.divIcon({
    html: svg,
    className: 'tareeq-leaflet-marker',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
  markerIconCache.set(kind, icon);
  return icon;
}

export function LeafletFallbackMap({
  center,
  places,
  parkingLots,
  onSelectPlace,
  onSelectParking,
  showTransitStops = false,
}: LeafletFallbackMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const [mapInstance, setMapInstance] = useState<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom: 13,
      zoomControl: true,
      preferCanvas: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = layerGroup;
    setMapInstance(map);

    const handleResize = () => map.invalidateSize();
    window.addEventListener('resize', handleResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && containerRef.current
        ? new ResizeObserver(() => map.invalidateSize())
        : null;
    if (resizeObserver && containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }
    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      setMapInstance(null);
    };
  }, [center.lat, center.lng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setView([center.lat, center.lng], map.getZoom());
    map.invalidateSize();
  }, [center.lat, center.lng]);

  // Memoize marker creation to avoid expensive re-renders
  // Only recreate when places/parkingLots arrays change length or specific IDs change
  const placeMarkers = useMemo(() => {
    return places.map((place) => ({
      position: [place.lat, place.lng] as [number, number],
      icon: createMarkerIcon(
        place.accessibility_tier === 'accessible' ? 'accessible' : 'partial'
      ),
      title: `${place.name_ar} — ${place.tier_label_ar}`,
      data: place,
    }));
  }, [places.length, places.map(p => p.id).join(',')]);

  const parkingMarkers = useMemo(() => {
    return parkingLots.map((lot) => ({
      position: [lot.lat, lot.lng] as [number, number],
      icon: createMarkerIcon('parking'),
      title: `${lot.name_ar} — جراج متاح`,
      data: lot,
    }));
  }, [parkingLots.length, parkingLots.map(p => p.id).join(',')]);

  useEffect(() => {
    const layerGroup = layerGroupRef.current;
    if (!layerGroup) return;
    layerGroup.clearLayers();

    // Add place markers from memoized data
    for (const markerData of placeMarkers) {
      const marker = L.marker(markerData.position, {
        icon: markerData.icon,
        title: markerData.title,
      });
      marker.on('click', () => onSelectPlace(markerData.data));
      marker.addTo(layerGroup);
    }

    // Add parking markers from memoized data
    for (const markerData of parkingMarkers) {
      const marker = L.marker(markerData.position, {
        icon: markerData.icon,
        title: markerData.title,
      });
      marker.on('click', () => onSelectParking(markerData.data));
      marker.addTo(layerGroup);
    }
  }, [placeMarkers, parkingMarkers, onSelectPlace, onSelectParking]);

  return (
    /*
     * isolation: isolate + z-index: 0 creates a new stacking context so
     * Leaflet's internal panes (z-200..1000) are strictly TRAPPED inside
     * this container and can never paint over drawers, popovers, or modals.
     */
    <div
      style={{ isolation: 'isolate', zIndex: 0, position: 'relative' }}
      className="h-full w-full"
    >
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label="خريطة تفاعلية للأماكن والمواقف"
      />
      <TransitStopsLayer
        map={mapInstance}
        show={showTransitStops}
        userCenter={{ lat: center.lat, lng: center.lng }}
      />
    </div>
  );
}
