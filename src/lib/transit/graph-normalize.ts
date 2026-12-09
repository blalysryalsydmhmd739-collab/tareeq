import { haversineMeters } from '@/lib/geo-utils';
import type { NetworkStop, TransitTier, TransitZone } from '@/lib/transit/types';

const MERGE_DISTANCE_M = 260;

export interface WorkingStop {
  id: string;
  name: string;
  lat: number;
  lng: number;
  key: string;
  aliases: Set<string>;
  isWheelchairAccessible: boolean;
  hasVisualDisplays: boolean;
  hasAudioAnnouncements: boolean;
  isQuietFriendly: boolean;
  synthetic: boolean;
  tier?: TransitTier;
  parentHubId?: string | null;
}

export function normalizeStopName(name: string): string {
  return name
    .trim()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[ـ\u064B-\u0652]/g, '')
    .replace(/\s+/g, ' ');
}

export function simplifyStopName(name: string): string {
  const stripped = name
    .replace(/\([^)]*\)/g, ' ')
    .replace(
      /^(?:موقف|محطة|شارع|ميدان|كوبري)\s+(?:ترام|أتوبيس|مترو|ميكروباص|ميني باص)\s+/u,
      ''
    )
    .replace(/^(?:موقف|محطة|شارع|ميدان|كوبري)\s+/u, '')
    .replace(/\s+(?:المحطة|محطة)$/u, '')
    .replace(/\s+/g, ' ')
    .trim();
  return normalizeStopName(stripped || name);
}

export function getTransitZone(lng: number): TransitZone {
  if (lng < 29.89) return 'west';
  if (lng <= 29.913) return 'central';
  return 'east';
}

export function finiteCoord(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) < 90 &&
    Math.abs(lng) < 180
  );
}

function toWorkingStop(stop: NetworkStop): WorkingStop {
  const key = simplifyStopName(stop.name_ar);
  return {
    id: stop.id,
    name: stop.name_ar.trim(),
    lat: stop.lat,
    lng: stop.lng,
    key,
    aliases: new Set([normalizeStopName(stop.name_ar), key]),
    isWheelchairAccessible: stop.is_wheelchair_accessible,
    hasVisualDisplays: stop.has_visual_displays,
    hasAudioAnnouncements: stop.has_audio_announcements,
    isQuietFriendly: stop.is_quiet_friendly,
    synthetic: false,
    tier: stop.tier,
    parentHubId: stop.parent_hub_id ?? null,
  };
}

/**
 * Merges stops that share a simplified Arabic name and are close enough to be
 * the same physical interchange (e.g. tram + bus + microbus stands).
 */
export function mergeDuplicateStops(stops: NetworkStop[]): WorkingStop[] {
  const merged: WorkingStop[] = [];
  for (const stop of stops) {
    if (!finiteCoord(stop.lat, stop.lng)) continue;
    const candidate = toWorkingStop(stop);
    const existing = merged.find(
      (item) =>
        item.key === candidate.key &&
        haversineMeters(item.lat, item.lng, candidate.lat, candidate.lng) <=
          MERGE_DISTANCE_M
    );

    if (!existing) {
      merged.push(candidate);
      continue;
    }

    if (candidate.name.length < existing.name.length) existing.name = candidate.name;
    existing.lat = (existing.lat + candidate.lat) / 2;
    existing.lng = (existing.lng + candidate.lng) / 2;
    existing.isWheelchairAccessible ||= candidate.isWheelchairAccessible;
    existing.hasVisualDisplays ||= candidate.hasVisualDisplays;
    existing.hasAudioAnnouncements ||= candidate.hasAudioAnnouncements;
    existing.isQuietFriendly ||= candidate.isQuietFriendly;
    existing.parentHubId ||= candidate.parentHubId;
    if (candidate.tier !== undefined) {
      existing.tier =
        existing.tier === undefined
          ? candidate.tier
          : Math.min(existing.tier, candidate.tier) as TransitTier;
    }
    candidate.aliases.forEach((alias) => existing.aliases.add(alias));
  }
  return merged;
}
