'use client';

import React, { useEffect, useRef, useState, useMemo } from 'react';
import dynamic from 'next/dynamic';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useCanHover } from '@/hooks/useCanHover';
import { haversineMeters } from '@/lib/geo-utils';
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
  selectedId?: string | null;
  hoveredId?: string | null;
  onSelectPlace: (place: ExplorerPlace) => void;
  onSelectParking: (lot: ExplorerParking) => void;
  onHoverPlace?: (place: ExplorerPlace | null) => void;
  onHoverParking?: (lot: ExplorerParking | null) => void;
  showTransitStops?: boolean;
}

const MARKER_COLORS = {
  accessible: '#059669',
  partial: '#D97706',
  parking: '#2563EB',
} as const;

export function LeafletFallbackMap({
  center,
  places,
  parkingLots,
  selectedId = null,
  hoveredId = null,
  onSelectPlace,
  onSelectParking,
  onHoverPlace,
  onHoverParking,
  showTransitStops = false,
}: LeafletFallbackMapProps) {
  const canHover = useCanHover();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const markerRefs = useRef<Map<string, L.CircleMarker>>(new Map());
  const activeIdsRef = useRef<Set<string>>(new Set());
  const initialCenterRef = useRef(center);
  const prevCenterRef = useRef(center);
  const [mapInstance, setMapInstance] = useState<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [initialCenterRef.current.lat, initialCenterRef.current.lng],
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
    const initTimer = setTimeout(() => map.invalidateSize(), 150);

    return () => {
      clearTimeout(initTimer);
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      markerRefs.current.clear();
      setMapInstance(null);
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    
    // Only update map view if center changed significantly (>10m threshold)
    // This prevents unnecessary tile reloads and animation churn on minor state updates
    const distanceMeters = haversineMeters(
      prevCenterRef.current.lat,
      prevCenterRef.current.lng,
      center.lat,
      center.lng
    );
    
    if (distanceMeters > 10) {
      map.setView([center.lat, center.lng], map.getZoom(), { animate: true });
      prevCenterRef.current = center;
    }
  }, [center]);

  // Memoize marker creation to avoid expensive re-renders
  const placeMarkers = useMemo(() => {
    return places.map((place) => ({
      id: place.id,
      position: [place.lat, place.lng] as [number, number],
      fillColor:
        place.accessibility_tier === 'accessible'
          ? MARKER_COLORS.accessible
          : MARKER_COLORS.partial,
      title: `${place.name_ar} — ${place.tier_label_ar}`,
      data: place,
    }));
  }, [places]);

  const parkingMarkers = useMemo(() => {
    return parkingLots.map((lot) => ({
      id: lot.id,
      position: [lot.lat, lot.lng] as [number, number],
      fillColor: MARKER_COLORS.parking,
      title: `${lot.name_ar} — جراج متاح`,
      data: lot,
    }));
  }, [parkingLots]);

  useEffect(() => {
    const layerGroup = layerGroupRef.current;
    if (!layerGroup) return;
    layerGroup.clearLayers();
    markerRefs.current.clear();
    activeIdsRef.current.clear();

    for (const item of placeMarkers) {
      const marker = L.circleMarker(item.position, {
        radius: 8,
        fillColor: item.fillColor,
        color: '#ffffff',
        weight: 2.5,
        opacity: 1,
        fillOpacity: 0.92,
      });
      marker.bindTooltip(item.title, { direction: 'top', offset: [0, -8] });
      marker.on('click', () => onSelectPlace(item.data));
      if (onHoverPlace && canHover) {
        marker.on('mouseover', () => onHoverPlace(item.data));
        marker.on('mouseout', () => onHoverPlace(null));
      }
      marker.addTo(layerGroup);
      markerRefs.current.set(item.id, marker);
    }

    for (const item of parkingMarkers) {
      const marker = L.circleMarker(item.position, {
        radius: 8,
        fillColor: item.fillColor,
        color: '#ffffff',
        weight: 2.5,
        opacity: 1,
        fillOpacity: 0.92,
      });
      marker.bindTooltip(item.title, { direction: 'top', offset: [0, -8] });
      marker.on('click', () => onSelectParking(item.data));
      if (onHoverParking && canHover) {
        marker.on('mouseover', () => onHoverParking(item.data));
        marker.on('mouseout', () => onHoverParking(null));
      }
      marker.addTo(layerGroup);
      markerRefs.current.set(item.id, marker);
    }
  }, [canHover, placeMarkers, parkingMarkers, onSelectPlace, onSelectParking, onHoverPlace, onHoverParking]);

  // O(1) targeted highlight via markerRefs without DOM scanning
  useEffect(() => {
    for (const prevId of activeIdsRef.current) {
      if (prevId !== hoveredId && prevId !== selectedId) {
        markerRefs.current.get(prevId)?.setStyle({
          radius: 8,
          weight: 2.5,
          color: '#ffffff',
        });
      }
    }
    const nextActive = new Set<string>();
    if (selectedId) {
      const m = markerRefs.current.get(selectedId);
      if (m) {
        m.setStyle({ radius: 11, weight: 3.5, color: '#0F172A' });
        m.bringToFront();
        nextActive.add(selectedId);
      }
    }
    if (hoveredId && hoveredId !== selectedId) {
      const m = markerRefs.current.get(hoveredId);
      if (m) {
        m.setStyle({ radius: 11, weight: 3, color: '#0F172A' });
        m.bringToFront();
        nextActive.add(hoveredId);
      }
    }
    activeIdsRef.current = nextActive;
  }, [hoveredId, selectedId, placeMarkers, parkingMarkers]);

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
