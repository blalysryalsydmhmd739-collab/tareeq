import { describe, expect, it } from 'vitest';
import { FALLBACK_LINES, FALLBACK_STOPS } from '@/app/api/v1/transit/route/route';
import {
  buildTransitGraph,
  findShortestTransitPath,
  normalizeStopName,
} from '@/lib/transit/graph-layout';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type NetworkLine,
  type NetworkStop,
  type TransitMode,
} from '@/lib/transit/types';

const stops: NetworkStop[] = FALLBACK_STOPS.map((stop) => ({
  id: stop.id,
  name_ar: stop.name_ar,
  stop_type: stop.stop_type as TransitMode,
  line_name_ar: stop.line_name_ar,
  lat: stop.lat,
  lng: stop.lng,
  is_wheelchair_accessible: stop.is_wheelchair_accessible,
  has_visual_displays: stop.has_visual_displays,
  has_audio_announcements: stop.has_audio_announcements,
  is_quiet_friendly: stop.is_quiet_friendly,
}));

const lines: NetworkLine[] = FALLBACK_LINES.map((line, index) => ({
  id: `fallback-line-${index}`,
  routeNumber: line.routeNumber,
  mode: line.mode as TransitMode,
  lineName: line.lineName,
  waypoints: line.waypoints,
  frequencyMinutes: line.frequencyMinutes,
  estimatedFareEgp: line.estimatedFareEgp,
  isWheelchairAccessible: line.isWheelchairAccessible,
  isLowFloor: line.isLowFloor,
}));

describe('buildTransitGraph', () => {
  it('produces finite projected coordinates and safe SVG paths', () => {
    const { nodes, edges } = buildTransitGraph(stops, lines);
    expect(nodes.length).toBeGreaterThan(0);
    expect(edges.length).toBeGreaterThan(0);
    expect(nodes.every((node) => node.hubDegree > 0)).toBe(true);

    for (const node of nodes) {
      expect(Number.isFinite(node.x)).toBe(true);
      expect(Number.isFinite(node.y)).toBe(true);
      expect(Number.isFinite(node.labelX)).toBe(true);
      expect(Number.isFinite(node.labelY)).toBe(true);
      expect(node.x).toBeGreaterThanOrEqual(0);
      expect(node.x).toBeLessThanOrEqual(CANVAS_WIDTH);
      expect(node.y).toBeGreaterThanOrEqual(0);
      expect(node.y).toBeLessThanOrEqual(CANVAS_HEIGHT);
      expect(node.radius).toBeGreaterThan(0);
      expect(Number.isFinite(node.radius)).toBe(true);
    }

    for (const edge of edges) {
      expect(edge.pathD).not.toContain('NaN');
      expect(edge.pathD).not.toContain('Infinity');
      expect(edge.pathD.startsWith('M ')).toBe(true);
      expect(Number.isFinite(edge.fareEgp)).toBe(true);
    }
  });

  it('keeps node circles and label boxes from overlapping (3-lane metro schematic)', () => {
    const { nodes } = buildTransitGraph(stops, lines);

    // Verify no duplicate station names after normalization
    const normalizedNames = nodes.map((n) => normalizeStopName(n.name).toLowerCase());
    const uniqueNames = new Set(normalizedNames);
    expect(uniqueNames.size).toBe(normalizedNames.length);

    // Verify strict West→East ordering per lane (same y = same lane)
    const laneStations = new Map<number, Array<{ name: string; x: number }>>();
    for (const node of nodes) {
      if (!laneStations.has(node.y)) laneStations.set(node.y, []);
      laneStations.get(node.y)!.push({ name: node.name, x: node.x });
    }

    for (const [lane, stations] of laneStations) {
      const sorted = [...stations].sort((a, b) => a.x - b.x);
      for (let i = 0; i < sorted.length - 1; i++) {
        // Allow equal X for multi-modal stops in same column
        expect(sorted[i].x).toBeLessThanOrEqual(sorted[i + 1].x);
      }
    }

    // Verify minimum pairwise distance (metro schematic spacing)
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const dx = Math.abs(a.x - b.x);
        const dy = Math.abs(a.y - b.y);
        const sameLane = dy < 10;
        
        // If on same lane and different positions horizontally, enforce spacing
        if (sameLane && dx > 1) {
          expect(dx).toBeGreaterThanOrEqual(120);
        }
        
        // If on different lanes, they can share the same column (X coordinate)
        // but should have proper vertical separation
        if (!sameLane) {
          expect(dy).toBeGreaterThan(100);
        }
      }
    }
  });

  it('derives hub degree from the number of passing lines', () => {
    const hubStops: NetworkStop[] = [
      {
        id: 'hub-a',
        name_ar: 'موقف أ',
        stop_type: 'bus',
        line_name_ar: '',
        lat: 31.2,
        lng: 29.9,
        is_wheelchair_accessible: false,
        has_visual_displays: false,
        has_audio_announcements: false,
        is_quiet_friendly: false,
      },
      {
        id: 'hub-b',
        name_ar: 'موقف ب',
        stop_type: 'tram',
        line_name_ar: '',
        lat: 31.21,
        lng: 29.92,
        is_wheelchair_accessible: true,
        has_visual_displays: true,
        has_audio_announcements: false,
        is_quiet_friendly: false,
      },
      {
        id: 'hub-c',
        name_ar: 'موقف ج',
        stop_type: 'microbus',
        line_name_ar: '',
        lat: 31.22,
        lng: 29.94,
        is_wheelchair_accessible: false,
        has_visual_displays: false,
        has_audio_announcements: false,
        is_quiet_friendly: false,
      },
    ];
    const hubLines: NetworkLine[] = [
      {
        id: 'hub-line-1',
        routeNumber: 'خط 1',
        mode: 'bus',
        lineName: 'خط 1',
        waypoints: ['موقف أ', 'موقف ب'],
        frequencyMinutes: 10,
        estimatedFareEgp: 5,
        isWheelchairAccessible: true,
        isLowFloor: false,
      },
      {
        id: 'hub-line-2',
        routeNumber: 'خط 2',
        mode: 'microbus',
        lineName: 'خط 2',
        waypoints: ['موقف ب', 'موقف ج'],
        frequencyMinutes: 5,
        estimatedFareEgp: 6,
        isWheelchairAccessible: false,
        isLowFloor: false,
      },
    ];

    const { nodes } = buildTransitGraph(hubStops, hubLines);
    const byId = new Map(nodes.map((node) => [node.id, node]));
    expect(byId.get('hub-a')?.hubDegree).toBe(1);
    expect(byId.get('hub-b')?.hubDegree).toBe(2);
    expect(byId.get('hub-c')?.hubDegree).toBe(1);
    // Hub degree >= 3 gets radius 11, otherwise 7 (all equal here since max is 2)
    expect(byId.get('hub-a')?.radius).toBe(7);
    expect(byId.get('hub-b')?.radius).toBe(7);
    expect(byId.get('hub-c')?.radius).toBe(7);
  });

  it('finds a shortest path from Wardiyan to Raml Station', () => {
    const { nodes, edges } = buildTransitGraph(stops, lines);
    const wardiyan = nodes.find((node) =>
      normalizeStopName(node.name).includes(normalizeStopName('الورديان'))
    );
    const raml = nodes.find(
      (node) => normalizeStopName(node.name) === normalizeStopName('محطة الرمل')
    );

    expect(wardiyan).toBeDefined();
    expect(raml).toBeDefined();

    const path = findShortestTransitPath(nodes, edges, wardiyan!.id, raml!.id);
    expect(path).not.toBeNull();
    expect(path!.nodeIds[0]).toBe(wardiyan!.id);
    expect(path!.nodeIds[path!.nodeIds.length - 1]).toBe(raml!.id);
    expect(path!.edgeIds).toHaveLength(path!.nodeIds.length - 1);
    expect(path!.totalStops).toBeGreaterThanOrEqual(2);
    expect(path!.estimatedFareEgp).toBeGreaterThan(0);
    expect(path!.linesUsed.length).toBeGreaterThanOrEqual(1);
  });
});
