import { haversineMeters } from '@/lib/geo-utils';
import {
  getTransitZone,
  mergeDuplicateStops,
  type WorkingStop,
} from '@/lib/transit/graph-normalize';
import { buildLineSequences } from '@/lib/transit/graph-waypoints';
import { estimateLabel } from '@/lib/transit/graph-labels';
import {
  nodeMatchesTierKey,
  resolveParentHubKey,
  resolveStopTier,
} from '@/lib/transit/semantic-zoom';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type GraphEdge,
  type GraphLineSummary,
  type GraphNode,
  type NetworkLine,
  type NetworkStop,
  type TransitMode,
  type TransitTier,
} from '@/lib/transit/types';

export { findShortestTransitPath } from '@/lib/transit/graph-path';
export {
  getTransitZone,
  normalizeStopName,
  simplifyStopName,
} from '@/lib/transit/graph-normalize';

const MIN_NODE_DISTANCE = 152;
const MARGIN_X = 110;
const MARGIN_TOP = 155;
const MARGIN_BOTTOM = 110;

const MAJOR_INTERCHANGES = new Set([
  'المنشيه',
  'محطه الرمل',
  'محطه مصر',
  'الورديان',
  'سيدي جابر',
  'فيكتوريا',
  'سموحه',
  'الموقف الجديد',
]);

// Spacious organic Graphify-style anchor positions on 2200x1250 canvas
// Preserves West (left) -> Central (middle) -> East (right) and Sea (top) -> Inland (bottom)
const HUB_ANCHORS: Record<string, { x: number; y: number }> = {
  // غرب الإسكندرية (West: x 140..630)
  'الكيلو 21': { x: 150, y: 760 },
  'العامريه': { x: 240, y: 1020 },
  'الهانوفيل': { x: 180, y: 310 },
  'البيطاش': { x: 320, y: 230 },
  'الدخيله': { x: 420, y: 400 },
  'المكس': { x: 520, y: 270 },
  'الورديان': { x: 560, y: 540 },
  'القباري': { x: 520, y: 740 },
  'كرموز': { x: 610, y: 920 },

  // وسط الإسكندرية (Central: x 730..1270)
  'بحري': { x: 750, y: 200 },
  'المنشيه': { x: 800, y: 450 }, // Moved down to avoid pushing محطة الرمل out of coastal band
  'محطه الرمل': { x: 940, y: 290 }, // Adjusted to stay firmly in coastal band
  'محطه مصر': { x: 860, y: 610 },
  'محرم بك': { x: 820, y: 830 },
  'الموقف الجديد': { x: 930, y: 1030 },
  'الازاريطه': { x: 1000, y: 310 }, // Between محطة الرمل (940, 290) and الشاطبي (1070, 340)
  'الشاطبي': { x: 1070, y: 340 },
  'كامب شيزار': { x: 1150, y: 290 }, // Between الشاطبي (1070, 340) and سبورتنج (1220, 250) on coastal band
  'الابراهيميه': { x: 1180, y: 460 }, // East of الشاطبي, slightly inland (middle band)
  'سبورتنج': { x: 1220, y: 250 },
  'سبورتنج الصغرى': { x: 1230, y: 280 }, // Very close to سبورتنج (~30px)
  'سيدي جابر': { x: 1250, y: 660 },
  'سموحه': { x: 1120, y: 880 },

  // شرق الإسكندرية (East: x 1360..2060)
  'النزهه': { x: 1360, y: 1040 },
  'ستانلي': { x: 1390, y: 220 },
  'جليم': { x: 1510, y: 340 },
  'بولكلي': { x: 1450, y: 530 },
  'فلمنج': { x: 1570, y: 690 },
  'سان ستيفانو': { x: 1640, y: 230 },
  'باكوس': { x: 1680, y: 470 },
  'العوايد': { x: 1590, y: 950 },
  'لوران': { x: 1710, y: 240 }, // Between سان ستيفانو and السرايا
  'السرايا': { x: 1750, y: 250 }, // Between لوران and سيدي بشر
  'سيدي بشر': { x: 1790, y: 220 },
  'فيكتوريا': { x: 1810, y: 630 },
  'الساعه': { x: 1820, y: 860 },
  'ميامي': { x: 1920, y: 330 },
  'العصافره': { x: 1970, y: 510 },
  'المندره': { x: 2040, y: 710 },
  'المنتزه': { x: 2050, y: 220 },
  'ابوقير': { x: 2060, y: 950 },
};

function normalizeKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/^(محطه|موقف|ترام|اتوبيس|ميدان|شارع)\s+/g, '')
    .trim();
}

/**
 * Geographic bands for Alexandria stops (North/Coastal on top, Inland below).
 * Y positions increase downward, so Coastal < Middle < Inland.
 */
const GEOGRAPHIC_BANDS: Record<string, 'coastal' | 'middle' | 'inland'> = {
  // Coastal (corniche / seafront) – lowest Y values
  'بحري': 'coastal',
  'الانفوشي': 'coastal',
  'راس التين': 'coastal',
  'المنشيه': 'coastal',
  'محطه الرمل': 'coastal',
  'الشاطبي': 'coastal',
  'كامب شيزار': 'coastal', // Between الشاطبي and سبورتنج on corniche tram
  'ستانلي': 'coastal',
  'جليم': 'coastal',
  'سان ستيفانو': 'coastal',
  'لوران': 'coastal',
  'السرايا': 'coastal',
  'سيدي بشر': 'coastal',
  'ميامي': 'coastal',
  'المنتزه': 'coastal',
  'ابوقير': 'coastal',
  'الازاريطه': 'coastal', // Between محطة الرمل and الشاطبي

  // Middle (district hubs, secondary interchanges)
  'سبورتنج': 'middle',
  'فيكتوريا': 'middle',
  'سيدي جابر': 'middle',
  'فلمنج': 'middle',
  'باكوس': 'middle',
  'المندره': 'middle',
  'العصافره': 'middle',
  'رشدي': 'middle',
  'زيزينيا': 'middle',
  'بولكلي': 'middle',
  'الابراهيميه': 'middle', // Moved from inland — sits between الشاطبي and سبورتنج on tram line

  // Inland (deep neighborhoods, transit terminals)
  'الورديان': 'inland',
  'القباري': 'inland',
  'محرم بك': 'inland',
  'كرموز': 'inland',
  'محطه مصر': 'inland',
  'الموقف الجديد': 'inland',
  'سموحه': 'inland',
  'النزهه': 'inland',
  'العوايد': 'inland',
  'الساعه': 'inland',
  'الدخيله': 'inland',
  'المكس': 'inland',
};

const BAND_Y_RANGES: Record<'coastal' | 'middle' | 'inland', [number, number]> = {
  coastal: [MARGIN_TOP, 520], // Extended to allow some collision resolution flexibility
  middle: [420, 800],
  inland: [720, CANVAS_HEIGHT - MARGIN_BOTTOM],
};

function getNodeBand(node: GraphNode): 'coastal' | 'middle' | 'inland' | null {
  const key = normalizeKey(node.name);
  return GEOGRAPHIC_BANDS[key] ?? null;
}

function clampNodePosition(
  x: number,
  y: number,
  band: 'coastal' | 'middle' | 'inland' | null = null
): { x: number; y: number } {
  let clampedY = Math.max(MARGIN_TOP, Math.min(CANVAS_HEIGHT - MARGIN_BOTTOM, y));

  // Enforce geographic band constraints
  if (band) {
    const [minY, maxY] = BAND_Y_RANGES[band];
    clampedY = Math.max(minY, Math.min(maxY, clampedY));
  }

  return {
    x: Math.max(MARGIN_X, Math.min(CANVAS_WIDTH - MARGIN_X, x)),
    y: clampedY,
  };
}

function enforceMinDistance(nodes: GraphNode[], minDistance: number): void {
  for (let iter = 0; iter < 40; iter++) {
    let moved = false;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const bandA = getNodeBand(a);
        const bandB = getNodeBand(b);

        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);

        if (dist < 1) {
          dx = 1;
          dy = 0.5;
          dist = Math.hypot(dx, dy);
        }

        if (dist < minDistance) {
          const push = (minDistance - dist) / 2 + 1;
          const ux = dx / dist;
          const uy = dy / dist;

          // If nodes are in different bands, prefer horizontal separation
          if (bandA && bandB && bandA !== bandB) {
            const nextA = clampNodePosition(a.x - ux * push * 1.4, a.y - uy * push * 0.6, bandA);
            const nextB = clampNodePosition(b.x + ux * push * 1.4, b.y + uy * push * 0.6, bandB);
            a.x = nextA.x;
            a.y = nextA.y;
            b.x = nextB.x;
            b.y = nextB.y;
          } else {
            const nextA = clampNodePosition(a.x - ux * push, a.y - uy * push, bandA);
            const nextB = clampNodePosition(b.x + ux * push, b.y + uy * push, bandB);
            a.x = nextA.x;
            a.y = nextA.y;
            b.x = nextB.x;
            b.y = nextB.y;
          }
          moved = true;
        }
      }
    }
    if (!moved) break;
  }
}

function buildCurvedEdgePath(
  source: GraphNode,
  target: GraphNode,
  parallelIndex: number,
  parallelCount: number
): string {
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;

  // Base gentle Graphify curve + neat separation when multiple modes share the same pair
  const baseBend = Math.min(42, dist * 0.1);
  const spread = parallelCount > 1 ? (parallelIndex - (parallelCount - 1) / 2) * 28 : 0;
  const offset = (parallelIndex % 2 === 0 ? 1 : -1) * baseBend + spread;

  const cx = (source.x + target.x) / 2 + nx * offset;
  const cy = (source.y + target.y) / 2 + ny * offset;

  const startAngle = Math.atan2(cy - source.y, cx - source.x);
  const endAngle = Math.atan2(target.y - cy, target.x - cx);
  const sx = source.x + Math.cos(startAngle) * (source.radius + 3);
  const sy = source.y + Math.sin(startAngle) * (source.radius + 3);
  const ex = target.x - Math.cos(endAngle) * (target.radius + 5);
  const ey = target.y - Math.sin(endAngle) * (target.radius + 5);

  return `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
}

export interface TransitGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  semanticEdges: GraphEdge[];
}

/**
 * Assigns each Tier 3 feeder stop to an explicit parent hub, then to a known
 * name-based hub, and finally to the nearest Tier 1/2 hub by distance.
 */
function assignFeederParents(nodes: GraphNode[], stops: WorkingStop[]): void {
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const stopById = new Map(stops.map((stop) => [stop.id, stop]));
  const hubNodes = nodes.filter((node) => node.tier <= 2);

  for (const node of nodes) {
    node.parentHubId = null;
    if (node.tier !== 3) continue;

    const explicitParentId = stopById.get(node.id)?.parentHubId;
    if (explicitParentId) {
      const explicitParent = nodeById.get(explicitParentId);
      if (explicitParent && explicitParent.id !== node.id && explicitParent.tier <= 2) {
        node.parentHubId = explicitParent.id;
        continue;
      }
    }

    const parentKey = resolveParentHubKey(node.name);
    if (parentKey) {
      const namedParent = hubNodes.find((candidate) =>
        nodeMatchesTierKey(candidate.name, parentKey)
      );
      if (namedParent) {
        node.parentHubId = namedParent.id;
        continue;
      }
    }

    let nearestHub: GraphNode | null = null;
    let nearestDistance = Infinity;
    for (const candidate of hubNodes) {
      if (candidate.id === node.id) continue;
      const distance = haversineMeters(node.lat, node.lng, candidate.lat, candidate.lng);
      if (distance < nearestDistance) {
        nearestHub = candidate;
        nearestDistance = distance;
      }
    }
    if (nearestHub) node.parentHubId = nearestHub.id;
  }

  for (const node of nodes) node.hiddenChildCount = 0;
  for (const node of nodes) {
    if (!node.parentHubId) continue;
    const parent = nodeById.get(node.parentHubId);
    if (parent) parent.hiddenChildCount += 1;
  }
}

/**
 * Builds one edge set per level of detail. Level 1 connects consecutive Tier 1
 * hubs along each line (skipping hidden districts), Level 2 connects Tier 1/2
 * stops, and Level 3 is the full detailed edge set.
 */
function buildSemanticEdges(
  nodes: GraphNode[],
  lineSequences: ReturnType<typeof buildLineSequences>,
  detailEdges: GraphEdge[]
): GraphEdge[] {
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const detailByKey = new Map<string, GraphEdge>();
  for (const edge of detailEdges) {
    const pairKey = [edge.sourceId, edge.targetId].sort().join('--');
    detailByKey.set(`${edge.lineId}::${pairKey}::${edge.mode}`, edge);
  }

  const semanticEdges: GraphEdge[] = [];
  const seen = new Set<string>();

  for (const level of [1, 2, 3] as TransitTier[]) {
    for (const { line, nodeIds } of lineSequences) {
      const visibleNodes: GraphNode[] = [];
      for (const nodeId of nodeIds) {
        const node = nodeById.get(nodeId);
        if (node && node.tier <= level) visibleNodes.push(node);
      }

      const consecutiveNodes: GraphNode[] = [];
      for (const node of visibleNodes) {
        if (consecutiveNodes[consecutiveNodes.length - 1]?.id !== node.id) {
          consecutiveNodes.push(node);
        }
      }

      for (let i = 0; i < consecutiveNodes.length - 1; i++) {
        const source = consecutiveNodes[i];
        const target = consecutiveNodes[i + 1];
        if (source.id === target.id) continue;

        const pairKey = [source.id, target.id].sort().join('--');
        const seenKey = `${level}::${line.id}::${pairKey}`;
        if (seen.has(seenKey)) continue;
        seen.add(seenKey);

        const detailKey = `${line.id}::${pairKey}::${line.mode}`;
        const detailEdge = detailByKey.get(detailKey);
        if (level === 3 && detailEdge) {
          semanticEdges.push({ ...detailEdge, lodTier: 3 });
          continue;
        }

        semanticEdges.push({
          id: `edge-lod-${level}-${line.id}-${source.id}-${target.id}`,
          lineId: line.id,
          routeNumber: line.routeNumber,
          lineName: line.lineName,
          mode: line.mode,
          sourceId: source.id,
          targetId: target.id,
          pathD: buildCurvedEdgePath(source, target, 0, 1),
          fareEgp: line.estimatedFareEgp,
          frequencyMinutes: line.frequencyMinutes,
          isWheelchairAccessible: line.isWheelchairAccessible,
          lodTier: level,
        });
      }
    }
  }

  return semanticEdges;
}

export function buildTransitGraph(
  stops: NetworkStop[],
  lines: NetworkLine[],
  width = CANVAS_WIDTH,
  height = CANVAS_HEIGHT
): TransitGraph {
  const mergedStops = mergeDuplicateStops(stops);
  const lineSequences = buildLineSequences(lines, mergedStops, { lat: 31.2001, lng: 29.9187 });

  const linesByStopId = new Map<string, Map<string, GraphLineSummary>>();
  for (const stop of mergedStops) {
    linesByStopId.set(stop.id, new Map());
  }

  for (const { line, nodeIds } of lineSequences) {
    const summary: GraphLineSummary = {
      id: line.id,
      routeNumber: line.routeNumber,
      lineName: line.lineName,
      mode: line.mode,
      fareEgp: line.estimatedFareEgp,
      frequencyMinutes: line.frequencyMinutes,
      isWheelchairAccessible: line.isWheelchairAccessible,
    };
    for (const stopId of nodeIds) {
      linesByStopId.get(stopId)?.set(line.id, summary);
    }
  }

  const nodes: GraphNode[] = mergedStops.map((stop, index) => {
    const key = normalizeKey(stop.name);
    const anchor = HUB_ANCHORS[key];
    const fallbackX =
      MARGIN_X + ((stop.lng - 29.73) / (30.07 - 29.73)) * (width - MARGIN_X * 2);
    const fallbackY =
      MARGIN_TOP + ((31.33 - stop.lat) / (31.33 - 31.02)) * (height - MARGIN_TOP - MARGIN_BOTTOM);

    // Determine geographic band for this stop
    const band = GEOGRAPHIC_BANDS[key] ?? null;

    const pos = clampNodePosition(
      anchor ? anchor.x : fallbackX + (index % 3) * 18,
      anchor ? anchor.y : fallbackY + (index % 2) * 18,
      band
    );

    const nodeLines = Array.from(linesByStopId.get(stop.id)?.values() ?? []);
    const hubDegree = nodeLines.length;
    const isMajor = MAJOR_INTERCHANGES.has(key) || hubDegree >= 3;
    const radius = isMajor ? Math.min(22, 17 + hubDegree) : 12;
    const labelSize = estimateLabel(stop.name);
    const tier = resolveStopTier(stop.name, stop.tier);

    return {
      id: stop.id,
      name: stop.name,
      x: pos.x,
      y: pos.y,
      lat: stop.lat,
      lng: stop.lng,
      hubDegree,
      radius,
      isWheelchairAccessible: stop.isWheelchairAccessible,
      hasVisualDisplays: stop.hasVisualDisplays,
      hasAudioAnnouncements: stop.hasAudioAnnouncements,
      isQuietFriendly: stop.isQuietFriendly,
      lines: nodeLines,
      zone: getTransitZone(stop.lng),
      labelX: pos.x,
      labelY: pos.y + radius + 20,
      labelWidth: labelSize.width,
      labelHeight: labelSize.height,
      tier,
      parentHubId: null,
      hiddenChildCount: 0,
    };
  });

  enforceMinDistance(nodes, MIN_NODE_DISTANCE);

  // Sync label directly below each circle after collision resolution
  for (const node of nodes) {
    node.labelX = node.x;
    node.labelY = node.y + node.radius + 20;
  }

  // Hub-and-spoke hierarchy: every Tier 3 feeder gets one Tier 1/2 parent.
  assignFeederParents(nodes, mergedStops);

  const nodeById = new Map(nodes.map((node) => [node.id, node]));

  // Deduplicate edges per (undirected pair, mode)
  const rawEdges: Array<{
    key: string;
    pairKey: string;
    line: NetworkLine;
    source: GraphNode;
    target: GraphNode;
  }> = [];
  const seenModePairs = new Set<string>();

  for (const { line, nodeIds } of lineSequences) {
    for (let i = 0; i < nodeIds.length - 1; i++) {
      const source = nodeById.get(nodeIds[i]);
      const target = nodeById.get(nodeIds[i + 1]);
      if (!source || !target || source.id === target.id) continue;

      const pairKey = [source.id, target.id].sort().join('--');
      const modePairKey = `${pairKey}--${line.mode}`;
      if (seenModePairs.has(modePairKey)) continue;
      seenModePairs.add(modePairKey);

      rawEdges.push({ key: modePairKey, pairKey, line, source, target });
    }
  }

  const pairCounts = new Map<string, number>();
  for (const edge of rawEdges) {
    pairCounts.set(edge.pairKey, (pairCounts.get(edge.pairKey) ?? 0) + 1);
  }

  const pairSeen = new Map<string, number>();
  const edges: GraphEdge[] = rawEdges.map(({ key, pairKey, line, source, target }) => {
    const idx = pairSeen.get(pairKey) ?? 0;
    pairSeen.set(pairKey, idx + 1);
    const total = pairCounts.get(pairKey) ?? 1;

    return {
      id: `edge-${key}`,
      lineId: line.id,
      routeNumber: line.routeNumber,
      lineName: line.lineName,
      mode: line.mode,
      sourceId: source.id,
      targetId: target.id,
      pathD: buildCurvedEdgePath(source, target, idx, total),
      fareEgp: line.estimatedFareEgp,
      frequencyMinutes: line.frequencyMinutes,
      isWheelchairAccessible: line.isWheelchairAccessible,
    };
  });

  const semanticEdges = buildSemanticEdges(nodes, lineSequences, edges);

  return { nodes, edges, semanticEdges };
}
