import { haversineMeters } from '@/lib/geo-utils';
import type { NetworkLine } from '@/lib/transit/types';
import {
  normalizeStopName,
  simplifyStopName,
  type WorkingStop,
} from '@/lib/transit/graph-normalize';

export interface LineSequence {
  line: NetworkLine;
  nodeIds: string[];
}

function scoreMatch(node: WorkingStop, waypoint: string): number {
  const full = normalizeStopName(waypoint);
  const simple = simplifyStopName(waypoint);
  let score = 0;
  for (const alias of node.aliases) {
    if (alias === full) score = Math.max(score, 4);
    else if (alias === simple) score = Math.max(score, 2.5);
    else if (full.length >= 3 && (alias.includes(full) || full.includes(alias))) {
      score = Math.max(score, 1.6);
    } else if (simple.length >= 3 && (alias.includes(simple) || simple.includes(alias))) {
      score = Math.max(score, 1);
    }
  }
  return score;
}

function resolveWaypoint(
  waypoint: string,
  stops: WorkingStop[],
  previous: WorkingStop | null
): WorkingStop | null {
  let best: WorkingStop | null = null;
  let bestScore = 0;
  let bestDistance = Infinity;

  for (const stop of stops) {
    const score = scoreMatch(stop, waypoint);
    if (score === 0) continue;
    const distance = previous
      ? haversineMeters(previous.lat, previous.lng, stop.lat, stop.lng)
      : 0;
    if (score > bestScore || (score === bestScore && distance < bestDistance)) {
      best = stop;
      bestScore = score;
      bestDistance = distance;
    }
  }
  return best;
}

function syntheticCoordinate(
  idx: number,
  resolvedIdx: number[],
  coords: Array<{ lat: number; lng: number }>,
  fallback: { lat: number; lng: number }
): { lat: number; lng: number } {
  if (resolvedIdx.length === 0) return fallback;
  let before = -1;
  let after = -1;
  for (const resolved of resolvedIdx) {
    if (resolved < idx) before = resolved;
    if (resolved > idx && after === -1) after = resolved;
  }

  if (before >= 0 && after >= 0) {
    const t = (idx - before) / (after - before);
    return {
      lat: coords[before].lat + (coords[after].lat - coords[before].lat) * t,
      lng: coords[before].lng + (coords[after].lng - coords[before].lng) * t,
    };
  }

  if (before >= 0) {
    const previousIdx = resolvedIdx[Math.max(0, resolvedIdx.indexOf(before) - 1)] ?? before;
    const dLat = coords[before].lat - coords[previousIdx].lat;
    const dLng = coords[before].lng - coords[previousIdx].lng;
    return {
      lat: coords[before].lat + dLat * (idx - before),
      lng: coords[before].lng + dLng * (idx - before),
    };
  }

  const nextIdx =
    resolvedIdx[Math.min(resolvedIdx.length - 1, resolvedIdx.indexOf(after) + 1)] ?? after;
  const dLat = coords[after].lat - coords[nextIdx].lat;
  const dLng = coords[after].lng - coords[nextIdx].lng;
  return {
    lat: coords[after].lat + dLat * (idx - after),
    lng: coords[after].lng + dLng * (idx - after),
  };
}

/**
 * Resolves each line's ordered Arabic waypoints to real stops, creating an
 * interpolated stop only when a route name has no matching stop row.
 */
export function buildLineSequences(
  lines: NetworkLine[],
  stops: WorkingStop[],
  fallback: { lat: number; lng: number }
): LineSequence[] {
  const sequences: LineSequence[] = [];
  const syntheticByKey = new Map<string, WorkingStop>();

  for (const line of lines) {
    const waypoints = line.waypoints.filter(
      (waypoint) => typeof waypoint === 'string' && waypoint.trim().length > 0
    );
    if (waypoints.length < 2) continue;

    const resolved: Array<WorkingStop | null> = [];
    let previous: WorkingStop | null = null;
    for (const waypoint of waypoints) {
      const match = resolveWaypoint(waypoint, stops, previous);
      resolved.push(match);
      if (match) previous = match;
    }
    const resolvedIdx = resolved
      .map((stop, idx) => (stop ? idx : -1))
      .filter((idx) => idx >= 0);
    const coords = resolved.map((stop) =>
      stop ? { lat: stop.lat, lng: stop.lng } : fallback
    );

    const nodeIds: string[] = [];
    waypoints.forEach((waypoint, idx) => {
      let stop = resolved[idx];
      if (!stop) {
        const key = simplifyStopName(waypoint);
        stop = syntheticByKey.get(key) ?? null;
        if (!stop) {
          const coord = syntheticCoordinate(idx, resolvedIdx, coords, fallback);
          stop = {
            id: `synthetic-${key.replace(/[^\p{L}\p{N}]+/gu, '-')}`,
            name: waypoint.trim(),
            lat: Number.isFinite(coord.lat) ? coord.lat : fallback.lat,
            lng: Number.isFinite(coord.lng) ? coord.lng : fallback.lng,
            key,
            aliases: new Set([normalizeStopName(waypoint), key]),
            isWheelchairAccessible: false,
            hasVisualDisplays: false,
            hasAudioAnnouncements: false,
            isQuietFriendly: false,
            synthetic: true,
            tier: undefined,
            parentHubId: null,
          };
          syntheticByKey.set(key, stop);
          stops.push(stop);
        }
      }
      if (nodeIds[nodeIds.length - 1] !== stop.id) nodeIds.push(stop.id);
    });

    if (nodeIds.length >= 2) sequences.push({ line, nodeIds });
  }

  return sequences;
}
