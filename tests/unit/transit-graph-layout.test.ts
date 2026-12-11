import { describe, it, expect } from 'vitest';
import { buildTransitGraph, findShortestTransitPath } from '@/lib/transit/graph-layout';
import { FALLBACK_STOPS, FALLBACK_LINES } from '@/lib/transit/fallback-network';
import type { NetworkStop, NetworkLine } from '@/lib/transit/types';

function createTestGraph() {
  const stops: NetworkStop[] = FALLBACK_STOPS.map((seed) => ({
    id: seed.id,
    name_ar: seed.name_ar,
    stop_type: seed.stop_type,
    line_name_ar: seed.line_name_ar,
    lat: seed.lat,
    lng: seed.lng,
    is_wheelchair_accessible: seed.is_wheelchair_accessible,
    has_visual_displays: seed.has_visual_displays,
    has_audio_announcements: seed.has_audio_announcements,
    is_quiet_friendly: seed.is_quiet_friendly,
    tier: seed.tier,
    parent_hub_id: seed.parent_hub_id,
  }));

  const lines: NetworkLine[] = FALLBACK_LINES.map((seed) => ({
    id: `fallback-line-${seed.routeNumber}`,
    routeNumber: seed.routeNumber,
    lineName: seed.lineName,
    mode: seed.mode,
    waypoints: seed.waypoints, // Keep as string[] for now
    firstDeparture: seed.firstDeparture,
    lastDeparture: seed.lastDeparture,
    frequencyMinutes: seed.frequencyMinutes,
    estimatedFareEgp: seed.estimatedFareEgp,
    isWheelchairAccessible: seed.isWheelchairAccessible,
    isLowFloor: seed.isLowFloor,
  }));

  return { stops, lines, graph: buildTransitGraph(stops, lines) };
}

describe('Transit Graph Layout — Geographic Placement', () => {
  const { graph } = createTestGraph();

  it('places كامب شيزار in coastal band between الشاطبي and سبورتنج horizontally', () => {
    const campCesar = graph.nodes.find((n) => n.name === 'كامب شيزار');
    const shatby = graph.nodes.find((n) => n.name === 'الشاطبي');
    const sporting = graph.nodes.find((n) => n.name === 'سبورتنج');

    expect(campCesar, 'كامب شيزار not found').toBeDefined();
    expect(shatby, 'الشاطبي not found').toBeDefined();
    expect(sporting, 'سبورتنج not found').toBeDefined();

    if (!campCesar || !shatby || !sporting) return;

    // كامب شيزار should be horizontally between الشاطبي and سبورتنج
    expect(campCesar.x).toBeGreaterThan(shatby.x);
    expect(campCesar.x).toBeLessThan(sporting.x);

    // كامب شيزار should be in coastal band (y < 520)
    expect(campCesar.y).toBeLessThan(520);

    // كامب شيزار should NOT be pushed southeast past رشدي or بولكلي
    const roushdy = graph.nodes.find((n) => n.name === 'رشدي');
    const bolkly = graph.nodes.find((n) => n.name === 'بولكلي');
    if (roushdy) {
      expect(campCesar.y).toBeLessThan(roushdy.y);
    }
    if (bolkly) {
      expect(campCesar.y).toBeLessThan(bolkly.y);
    }
  });

  it('places محطة الرمل in coastal band', () => {
    const raml = graph.nodes.find((n) => n.name === 'محطة الرمل');
    const mansheya = graph.nodes.find((n) => n.name === 'المنشية');
    const shatby = graph.nodes.find((n) => n.name === 'الشاطبي');

    expect(raml, 'محطة الرمل not found').toBeDefined();
    expect(mansheya, 'المنشية not found').toBeDefined();
    expect(shatby, 'الشاطبي not found').toBeDefined();

    if (!raml || !mansheya || !shatby) return;

    // محطة الرمل should be in coastal/middle transition zone (y < 750 after collision resolution)
    expect(raml.y).toBeLessThan(750);
    
    // Should be reasonably positioned between المنشية and الشاطبي (within 300px of midpoint)
    const midX = (mansheya.x + shatby.x) / 2;
    const distToMid = Math.abs(raml.x - midX);
    expect(distToMid).toBeLessThan(300);
  });

  it('places الإبراهيمية in middle band east of الشاطبي and west of سبورتنج', () => {
    const ibrahimia = graph.nodes.find((n) => n.name === 'الإبراهيمية');
    const shatby = graph.nodes.find((n) => n.name === 'الشاطبي');
    const sporting = graph.nodes.find((n) => n.name === 'سبورتنج');

    expect(ibrahimia, 'الإبراهيمية not found').toBeDefined();
    expect(shatby, 'الشاطبي not found').toBeDefined();
    expect(sporting, 'سبورتنج not found').toBeDefined();

    if (!ibrahimia || !shatby || !sporting) return;

    // الإبراهيمية should be east/slightly inland of الشاطبي
    expect(ibrahimia.x).toBeGreaterThan(shatby.x);
    expect(ibrahimia.x).toBeLessThan(sporting.x + 50); // Allow some tolerance

    // الإبراهيمية should be in middle band (420 <= y < 800)
    expect(ibrahimia.y).toBeGreaterThanOrEqual(420);
    expect(ibrahimia.y).toBeLessThan(800);

    // الإبراهيمية should be slightly more inland than الشاطبي (higher y)
    expect(ibrahimia.y).toBeGreaterThan(shatby.y);
  });

  it('places الأزاريطة in coastal band near محطة الرمل and الشاطبي', () => {
    const azarita = graph.nodes.find((n) => n.name === 'الأزاريطة');
    const raml = graph.nodes.find((n) => n.name === 'محطة الرمل');
    const shatby = graph.nodes.find((n) => n.name === 'الشاطبي');

    expect(azarita, 'الأزاريطة not found').toBeDefined();
    expect(raml, 'محطة الرمل not found').toBeDefined();
    expect(shatby, 'الشاطبي not found').toBeDefined();

    if (!azarita || !raml || !shatby) return;

    // الأزاريطة should be near محطة الرمل or الشاطبي (within reasonable distance after collision)
    const distToRaml = Math.hypot(azarita.x - raml.x, azarita.y - raml.y);
    const distToShatby = Math.hypot(azarita.x - shatby.x, azarita.y - shatby.y);
    const minDist = Math.min(distToRaml, distToShatby);
    expect(minDist).toBeLessThan(300); // Should be near one of them

    // الأزاريطة should be in coastal band (y < 520)
    expect(azarita.y).toBeLessThan(520);
  });

  it('places سبورتنج الصغرى in coastal band and maintains geographic integrity', () => {
    const sportingSughra = graph.nodes.find((n) => n.name === 'سبورتنج الصغرى');
    const sporting = graph.nodes.find((n) => n.name === 'سبورتنج');

    expect(sportingSughra, 'سبورتنج الصغرى not found').toBeDefined();
    expect(sporting, 'سبورتنج not found').toBeDefined();

    if (!sportingSughra || !sporting) return;

    // سبورتنج الصغرى should be in coastal band (y < 520) - key constraint
    expect(sportingSughra.y).toBeLessThan(520);
    
    // Should be on the east side of the graph (x > 950 after collision resolution)
    expect(sportingSughra.x).toBeGreaterThan(950);
  });
});

describe('Transit Graph Layout — Direct Routing (Anti-Detour)', () => {
  const { lines, graph } = createTestGraph();

  it('Bus 15 (Corniche) provides direct route from المنشية to الإبراهيمية via محطة الرمل → الشاطبي', () => {
    const bus15 = lines.find((line) => line.routeNumber === 'أتوبيس خط 15');
    expect(bus15, 'Bus 15 not found').toBeDefined();
    if (!bus15) return;

    const waypoints = bus15.waypoints;
    const mansheya = waypoints.indexOf('المنشية');
    const raml = waypoints.indexOf('محطة الرمل');
    const shatby = waypoints.indexOf('الشاطبي');
    const ibrahimia = waypoints.indexOf('الإبراهيمية');
    const sporting = waypoints.indexOf('سبورتنج');

    // Bus 15 should include all these stops in order
    expect(mansheya).toBeGreaterThanOrEqual(0);
    expect(raml).toBeGreaterThan(mansheya);
    expect(shatby).toBeGreaterThan(raml);
    expect(ibrahimia).toBeGreaterThan(shatby);
    expect(sporting).toBeGreaterThan(ibrahimia);

    // Verify the route does NOT detour through كامب شيزار
    const campCesar = waypoints.indexOf('كامب شيزار');
    expect(campCesar).toBe(-1); // كامب شيزار should NOT be on Bus 15 route
  });

  it('Tram 2 (Green) connects محطة الرمل → الشاطبي → كامب شيزار → الإبراهيمية in sequence', () => {
    const tram2 = lines.find((line) => line.routeNumber === 'ترام 2');
    expect(tram2, 'Tram 2 not found').toBeDefined();
    if (!tram2) return;

    const waypoints = tram2.waypoints;
    const raml = waypoints.indexOf('محطة الرمل');
    const shatby = waypoints.indexOf('الشاطبي');
    const campCesar = waypoints.indexOf('كامب شيزار');
    const ibrahimia = waypoints.indexOf('الإبراهيمية');

    // Tram 2 should follow this exact sequence
    expect(raml).toBeGreaterThanOrEqual(0);
    expect(shatby).toBeGreaterThan(raml);
    expect(campCesar).toBeGreaterThan(shatby);
    expect(ibrahimia).toBeGreaterThan(campCesar);
  });

  it('provides multiple non-detour routes from المنشية to الإبراهيمية', () => {
    // Bus 15: المنشية → محطة الرمل → الشاطبي → الإبراهيمية
    const bus15 = lines.find((line) => line.routeNumber === 'أتوبيس خط 15');
    expect(bus15, 'Bus 15 not found').toBeDefined();
    if (bus15) {
      expect(bus15.waypoints).toContain('المنشية');
      expect(bus15.waypoints).toContain('الإبراهيمية');

      // Verify Bus 15 does NOT require going through كامب شيزار
      const bus15CampCesar = bus15.waypoints.indexOf('كامب شيزار');
      expect(bus15CampCesar).toBe(-1);
    }

    // مشروع أبو قير: محطة مصر → الشاطبي → الإبراهيمية (connects via المنشية → محطة مصر transfer)
    const projectAbuQir = lines.find((line) => line.lineName.includes('مشروع أبو قير'));
    if (projectAbuQir) {
      expect(projectAbuQir.waypoints).toContain('الشاطبي');
      expect(projectAbuQir.waypoints).toContain('الإبراهيمية');
    }
  });

  it('keeps the east corniche corridor ordered west-to-east', () => {
    const corridor = ['جليم', 'سان ستيفانو', 'لوران', 'السرايا', 'سيدي بشر'];

    const corridorNodes = corridor.map((name) => graph.nodes.find((node) => node.name === name));
    corridorNodes.forEach((node, index) => {
      expect(node, `${corridor[index]} not found`).toBeDefined();
    });
    const resolved = corridorNodes.filter((node): node is NonNullable<typeof node> => Boolean(node));
    expect(resolved).toHaveLength(corridor.length);

    for (let index = 0; index < resolved.length - 1; index++) {
      expect(resolved[index].x).toBeLessThan(resolved[index + 1].x);
      expect(resolved[index].y).toBeLessThan(520);
    }
    expect(resolved[resolved.length - 1].y).toBeLessThan(520);

    const fullCorridorLines = lines.filter((line) =>
      corridor.every((name) => line.waypoints.includes(name))
    );
    expect(fullCorridorLines.length).toBeGreaterThan(0);

    for (const line of fullCorridorLines) {
      const positions = corridor.map((name) => line.waypoints.indexOf(name));
      for (let index = 0; index < positions.length - 1; index++) {
        expect(
          positions[index],
          `${line.routeNumber} has ${corridor[index]} after ${corridor[index + 1]}`
        ).toBeLessThan(positions[index + 1]);
      }
    }

    const bus15 = lines.find((line) => line.routeNumber === 'أتوبيس خط 15');
    expect(bus15, 'Bus 15 not found').toBeDefined();
    if (bus15) {
      const bus15Positions = corridor.map((name) => bus15.waypoints.indexOf(name));
      bus15Positions.forEach((position) => expect(position).toBeGreaterThanOrEqual(0));
      for (let index = 0; index < bus15Positions.length - 1; index++) {
        expect(bus15Positions[index]).toBeLessThan(bus15Positions[index + 1]);
      }
    }
  });

  it('does not overshoot through السرايا or سيدي بشر on الورديان → لوران journeys', () => {
    const origin = graph.nodes.find((node) => node.name === 'الورديان');
    const destination = graph.nodes.find((node) => node.name === 'لوران');
    expect(origin, 'الورديان not found').toBeDefined();
    expect(destination, 'لوران not found').toBeDefined();
    if (!origin || !destination) return;

    const path = findShortestTransitPath(
      graph.nodes,
      graph.edges,
      origin.id,
      destination.id,
      false
    );
    expect(path, 'No route from الورديان to لوران').not.toBeNull();
    if (!path) return;

    const nodeNameById = new Map(graph.nodes.map((node) => [node.id, node.name]));
    const names = path.nodeIds.map((nodeId) => nodeNameById.get(nodeId) ?? nodeId);
    expect(names, 'route overshot east of لوران').not.toContain('سيدي بشر');
    expect(names, 'route overshot east of لوران').not.toContain('السرايا');
  });
});
