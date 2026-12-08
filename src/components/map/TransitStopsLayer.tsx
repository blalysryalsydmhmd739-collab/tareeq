'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { GraphNode, TransitMode, TransitNetworkResponse } from '@/lib/transit/types';
import { buildTransitGraph } from '@/lib/transit/graph-layout';
import { cachedFetchJson } from '@/lib/services/client-cache';
import { haversineMeters } from '@/lib/geo-utils';
import { formatFareEgp } from '@/lib/transit/fare';

const MODE_COLORS: Record<TransitMode, string> = {
  tram: '#D97706',
  bus: '#0284C7',
  minibus: '#0284C7',
  microbus: '#E11D48',
  metro: '#7C3AED',
  train: '#0F766E',
};

const iconCache = new Map<string, L.DivIcon>();

function transitIcon(mode: TransitMode, accessible: boolean): L.DivIcon {
  const key = `${mode}:${accessible}`;
  const cached = iconCache.get(key);
  if (cached) return cached;
  const color = MODE_COLORS[mode] ?? '#0284C7';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="${color}" stroke="white" stroke-width="2"/><path d="M11 13h10v7h-1.5l1.5 2h-3l-1.5-2h-2l-1.5 2h-3l1.5-2H11z" fill="white"/>${accessible ? '<circle cx="25" cy="7" r="5" fill="#0EA5E9" stroke="white" stroke-width="1.5"/>' : ''}</svg>`;
  const icon = L.divIcon({ html: svg, className: 'tareeq-transit-marker', iconSize: [30, 30], iconAnchor: [15, 15] });
  iconCache.set(key, icon);
  return icon;
}

function popupHtml(node: GraphNode, distanceM: number): string {
  const lines = node.lines
    .map((line) => `<li>${escapeHtml(line.routeNumber || line.lineName)} — ${escapeHtml(line.lineName)} — ${formatFareEgp(line.fareEgp)}</li>`)
    .join('');
  return `<div dir="rtl" style="min-width:220px;font-family:sans-serif">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">
      <strong>${escapeHtml(node.name)}</strong>
      <button type="button" aria-label="إغلاق" class="leaflet-popup-close-button" style="position:static;min-width:32px;min-height:32px">✕</button>
    </div>
    <div style="font-size:12px;margin-bottom:4px">المسافة: ${Math.round(distanceM)} م • ${node.isWheelchairAccessible ? 'مجهز للكرسي المتحرك' : 'غير مجهز بالكامل'}</div>
    <ul style="font-size:12px;margin:6px 0;padding-inline-start:16px">${lines}</ul>
    <div style="display:flex;flex-direction:column;gap:6px;margin-top:6px">
      <a href="/transit-map?stop=${encodeURIComponent(node.id)}" style="min-height:40px;display:inline-flex;align-items:center;justify-content:center;border-radius:8px;background:#0B4F4A;color:white;text-decoration:none;padding:8px">عرض في شبكة المواصلات</a>
      <a href="https://www.google.com/maps/dir/?api=1&destination=${node.lat},${node.lng}&travelmode=walking" target="_blank" rel="noopener noreferrer" style="min-height:40px;display:inline-flex;align-items:center;justify-content:center;border-radius:8px;border:1px solid #cbd5e1;text-decoration:none;padding:8px;color:#0f172a">المشي للمحطة</a>
    </div>
  </div>`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
}

interface TransitStopsLayerProps {
  map: L.Map | null;
  show: boolean;
  userCenter: { lat: number; lng: number };
}

export function TransitStopsLayer({ map, show, userCenter }: TransitStopsLayerProps) {
  const groupRef = useRef<L.LayerGroup | null>(null);
  const userCenterRef = useRef(userCenter);

  useEffect(() => {
    userCenterRef.current = userCenter;
  }, [userCenter]);

  useEffect(() => {
    if (!map || !show) return;
    let cancelled = false;
    const group = L.layerGroup().addTo(map);
    groupRef.current = group;

    cachedFetchJson<TransitNetworkResponse>('transit-network-main-map', '/api/v1/transit/network')
      .then((data) => {
        if (cancelled) return;
        const { nodes } = buildTransitGraph(data.stops, data.lines);
        for (const node of nodes) {
          const mode = node.lines[0]?.mode ?? 'bus';
          const marker = L.marker([node.lat, node.lng], {
            icon: transitIcon(mode, node.isWheelchairAccessible),
            title: node.name,
          });
          const initialDist = haversineMeters(
            userCenterRef.current.lat,
            userCenterRef.current.lng,
            node.lat,
            node.lng
          );
          marker.bindPopup(popupHtml(node, initialDist), { closeButton: true });
          marker.on('popupopen', () => {
            const liveDist = haversineMeters(
              userCenterRef.current.lat,
              userCenterRef.current.lng,
              node.lat,
              node.lng
            );
            marker.setPopupContent(popupHtml(node, liveDist));
          });
          marker.addTo(group);
        }
      })
      .catch(() => {
        // Transit overlay is optional; map remains usable without it.
      });

    return () => {
      cancelled = true;
      group.remove();
      groupRef.current = null;
    };
  }, [map, show]);

  return null;
}
