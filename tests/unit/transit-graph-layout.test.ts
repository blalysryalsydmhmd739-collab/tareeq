import { describe, expect, it } from 'vitest';
import { buildTransitGraph } from '@/lib/transit/graph-layout';
import {
  computeSemanticZoomVisibility,
  getVisibleTransitTier,
  resolveStopTier,
  shouldShowNodeLabel,
} from '@/lib/transit/semantic-zoom';
import {
  FALLBACK_LINES,
  FALLBACK_STOPS,
} from '@/lib/transit/fallback-network';
import { CANVAS_WIDTH, type NetworkLine, type NetworkStop } from '@/lib/transit/types';

function makeStop(
  id: string,
  name_ar: string,
  lat: number,
  lng: number,
  overrides: Partial<NetworkStop> = {}
): NetworkStop {
  return {
    id,
    name_ar,
    stop_type: 'bus',
    line_name_ar: 'خط تجريبي',
    lat,
    lng,
    is_wheelchair_accessible: true,
    has_visual_displays: false,
    has_audio_announcements: false,
    is_quiet_friendly: false,
    ...overrides,
  };
}

function makeLine(id: string, mode: NetworkLine['mode'], waypoints: string[]): NetworkLine {
  return {
    id,
    routeNumber: id,
    mode,
    lineName: `خط ${id}`,
    waypoints,
    frequencyMinutes: 10,
    estimatedFareEgp: 5,
    isWheelchairAccessible: true,
    isLowFloor: true,
  };
}

describe('transit graph layout', () => {
  it('places الورديان / موقف الورديان West of المنشية < سيدي جابر < فيكتوريا with zero stray nodes', () => {
    const stops: NetworkStop[] = [
      makeStop('s1', 'موقف الورديان', 31.185, 29.875),
      makeStop('s2', 'المنشية', 31.200, 29.895),
      makeStop('s3', 'محطة سيدي جابر', 31.219, 29.942),
      makeStop('s4', 'فيكتوريا', 31.248, 29.978),
      makeStop('s5', 'محطة غير معروفة بالمنتصف', 31.205, 29.930),
    ];

    const lines: NetworkLine[] = [
      makeLine('l1', 'bus', ['موقف الورديان', 'المنشية', 'محطة سيدي جابر', 'فيكتوريا']),
      makeLine('l2', 'tram', ['المنشية', 'محطة غير معروفة بالمنتصف', 'فيكتوريا']),
    ];

    const { nodes, edges } = buildTransitGraph(stops, lines);

    const wardiyan = nodes.find((n) => n.name.includes('الورديان'));
    const mansheya = nodes.find((n) => n.name.includes('المنشية'));
    const sidiGaber = nodes.find((n) => n.name.includes('سيدي جابر'));
    const victoria = nodes.find((n) => n.name.includes('فيكتوريا'));

    expect(wardiyan).toBeDefined();
    expect(mansheya).toBeDefined();
    expect(sidiGaber).toBeDefined();
    expect(victoria).toBeDefined();

    expect(wardiyan!.x).toBeLessThan(mansheya!.x);
    expect(mansheya!.x).toBeLessThan(sidiGaber!.x);
    expect(sidiGaber!.x).toBeLessThan(victoria!.x);

    for (const node of nodes) {
      expect(node.x).toBeGreaterThanOrEqual(8);
      expect(node.x).toBeLessThanOrEqual(CANVAS_WIDTH - 8);
      expect(node.name).not.toContain('?');
    }

    for (const edge of edges) {
      expect(edge.lineName).not.toContain('?');
    }

    let minPairwiseDistance = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
        if (d < minPairwiseDistance) minPairwiseDistance = d;
      }
    }
    expect(minPairwiseDistance).toBeGreaterThanOrEqual(135);

    expect(edges.length).toBeGreaterThan(0);
  });

  it('assigns Tier 1/2/3 and links Marc Anthony and Sporting feeders to Sidi Gaber', () => {
    const stops: NetworkStop[] = [
      makeStop('hub-egypt', 'محطة مصر', 31.1928, 29.9056),
      makeStop('district-gianaclis', 'جناكليس', 31.234, 29.958),
      makeStop('hub-sidi-gaber', 'سيدي جابر', 31.2192, 29.942),
      makeStop('feeder-mustafa', 'مصطفى كامل', 31.226, 29.949),
      makeStop('feeder-sporting', 'سبورتنج', 31.2145, 29.9325),
    ];
    const lines: NetworkLine[] = [
      makeLine('tram-tier-test', 'tram', [
        'محطة مصر',
        'جناكليس',
        'سيدي جابر',
        'مصطفى كامل',
        'سبورتنج',
      ]),
    ];

    const { nodes, edges, semanticEdges } = buildTransitGraph(stops, lines);
    const byName = (name: string) => nodes.find((node) => node.name === name)!;

    expect(resolveStopTier('محطة مصر')).toBe(1);
    expect(resolveStopTier('جناكليس')).toBe(2);
    expect(resolveStopTier('مصطفى كامل')).toBe(3);

    expect(byName('محطة مصر').tier).toBe(1);
    expect(byName('جناكليس').tier).toBe(2);
    expect(byName('سيدي جابر').tier).toBe(1);
    expect(byName('مصطفى كامل').tier).toBe(3);
    expect(byName('سبورتنج').tier).toBe(3);

    expect(byName('مصطفى كامل').parentHubId).toBe(byName('سيدي جابر').id);
    expect(byName('سبورتنج').parentHubId).toBe(byName('سيدي جابر').id);
    expect(byName('سيدي جابر').hiddenChildCount).toBe(2);

    // Level 1 must bypass district/feeder stops and connect mega-hubs directly.
    const level1Edges = semanticEdges.filter((edge) => edge.lodTier === 1);
    expect(
      level1Edges.some(
        (edge) =>
          [edge.sourceId, edge.targetId].includes(byName('محطة مصر').id) &&
          [edge.sourceId, edge.targetId].includes(byName('سيدي جابر').id)
      )
    ).toBe(true);

    // Level 2 keeps the district but still bypasses Tier 3 feeders.
    const level2Edges = semanticEdges.filter((edge) => edge.lodTier === 2);
    expect(
      level2Edges.some(
        (edge) =>
          [edge.sourceId, edge.targetId].includes(byName('جناكليس').id) &&
          [edge.sourceId, edge.targetId].includes(byName('سيدي جابر').id)
      )
    ).toBe(true);

    // Level 3 is the full detailed network and keeps the original edge IDs.
    const detailIds = new Set(edges.map((edge) => edge.id));
    const level3Edges = semanticEdges.filter((edge) => edge.lodTier === 3);
    expect(level3Edges).toHaveLength(edges.length);
    for (const edge of level3Edges) expect(detailIds.has(edge.id)).toBe(true);
  });

  it('filters nodes and edges by scale and force-reveals search/route overrides', () => {
    const stops: NetworkStop[] = [
      makeStop('hub-egypt', 'محطة مصر', 31.1928, 29.9056),
      makeStop('district-gianaclis', 'جناكليس', 31.234, 29.958),
      makeStop('hub-sidi-gaber', 'سيدي جابر', 31.2192, 29.942),
      makeStop('feeder-mustafa', 'مصطفى كامل', 31.226, 29.949),
      makeStop('feeder-sporting', 'سبورتنج', 31.2145, 29.9325),
    ];
    const lines: NetworkLine[] = [
      makeLine('tram-tier-test', 'tram', [
        'محطة مصر',
        'جناكليس',
        'سيدي جابر',
        'مصطفى كامل',
        'سبورتنج',
      ]),
    ];

    const { nodes, semanticEdges } = buildTransitGraph(stops, lines);
    const byName = (name: string) => nodes.find((node) => node.name === name)!;

    expect(getVisibleTransitTier(0.55)).toBe(1);
    expect(getVisibleTransitTier(0.8)).toBe(2);
    expect(getVisibleTransitTier(1.249)).toBe(2);
    expect(getVisibleTransitTier(1.25)).toBe(3);

    const low = computeSemanticZoomVisibility({
      nodes,
      edges: semanticEdges,
      scale: 0.7,
    });
    expect(low.visibleNodeIds.has(byName('محطة مصر').id)).toBe(true);
    expect(low.visibleNodeIds.has(byName('سيدي جابر').id)).toBe(true);
    expect(low.visibleNodeIds.has(byName('جناكليس').id)).toBe(false);
    expect(low.visibleNodeIds.has(byName('مصطفى كامل').id)).toBe(false);

    const medium = computeSemanticZoomVisibility({
      nodes,
      edges: semanticEdges,
      scale: 0.8,
    });
    expect(medium.visibleNodeIds.has(byName('جناكليس').id)).toBe(true);
    expect(medium.visibleNodeIds.has(byName('مصطفى كامل').id)).toBe(false);

    const deep = computeSemanticZoomVisibility({
      nodes,
      edges: semanticEdges,
      scale: 1.25,
    });
    expect(deep.visibleNodeIds.has(byName('مصطفى كامل').id)).toBe(true);
    expect(deep.visibleNodeIds.has(byName('سبورتنج').id)).toBe(true);

    // Searching/selecting a Tier 3 stop must reveal it and its parent hub.
    const forced = computeSemanticZoomVisibility({
      nodes,
      edges: semanticEdges,
      scale: 0.7,
      overrideNodeIds: [byName('مصطفى كامل').id],
    });
    expect(forced.visibleNodeIds.has(byName('مصطفى كامل').id)).toBe(true);
    expect(forced.visibleNodeIds.has(byName('سيدي جابر').id)).toBe(true);
    const feederDetailEdge = semanticEdges.find(
      (edge) =>
        edge.lodTier === 3 &&
        [edge.sourceId, edge.targetId].includes(byName('مصطفى كامل').id) &&
        [edge.sourceId, edge.targetId].includes(byName('سيدي جابر').id)
    );
    expect(feederDetailEdge).toBeDefined();
    expect(forced.visibleEdgeIds.has(feederDetailEdge!.id)).toBe(true);

    expect(shouldShowNodeLabel(1, 0.7)).toBe(true);
    expect(shouldShowNodeLabel(2, 0.7)).toBe(false);
    expect(shouldShowNodeLabel(2, 1)).toBe(true);
    expect(shouldShowNodeLabel(3, 1.25)).toBe(true);

    // New neighbourhood names are classified by the offline fallback too.
    expect(resolveStopTier('كفر عبده')).toBe(3);
    expect(resolveStopTier('أبو يوسف')).toBe(3);
    expect(resolveStopTier('السيوف')).toBe(2);
    expect(resolveStopTier('الموقف الجديد')).toBe(2);
  });

  it('keeps the offline fallback network complete, inland, and connected', () => {
    const stopById = new Map(FALLBACK_STOPS.map((stop) => [stop.id, stop]));
    expect(FALLBACK_STOPS.length).toBeGreaterThanOrEqual(60);
    expect(FALLBACK_LINES.length).toBeGreaterThanOrEqual(15);

    // The visible backbone is exactly the ten agreed mega-hubs/district anchors.
    expect(
      FALLBACK_STOPS.filter((stop) => stop.tier === 1)
        .map((stop) => stop.name_ar)
        .sort()
    ).toEqual(
      [
        'البيطاش',
        'المندرة',
        'المنشية',
        'الورديان',
        'سموحة',
        'سيدي جابر',
        'فيكتوريا',
        'محرم بك',
        'محطة الرمل',
        'محطة مصر',
      ].sort()
    );

    // Every stop that previously had an uncertain coordinate is present.
    for (const name of ['ونجت', 'الطابية', 'ميرامار', 'أبو يوسف', 'صفر']) {
      expect(FALLBACK_STOPS.some((stop) => stop.name_ar === name)).toBe(true);
    }

    const referencedWaypoints = new Set(
      FALLBACK_LINES.flatMap((line) => line.waypoints)
    );

    for (const stop of FALLBACK_STOPS) {
      expect(stop.lat).toBeGreaterThan(31.0);
      expect(stop.lat).toBeLessThan(31.33);
      expect(stop.lng).toBeGreaterThan(29.7);
      expect(stop.lng).toBeLessThan(30.11);
      expect(referencedWaypoints.has(stop.name_ar)).toBe(true);

      if (stop.tier === 3) {
        expect(stop.parent_hub_id).toBeTruthy();
        const parent = stopById.get(stop.parent_hub_id!);
        expect(parent).toBeDefined();
        expect(parent!.tier).toBeLessThanOrEqual(2);
      }
    }

    const tiers = new Set(FALLBACK_STOPS.map((stop) => stop.tier));
    expect(tiers).toEqual(new Set([1, 2, 3]));
  });
});
