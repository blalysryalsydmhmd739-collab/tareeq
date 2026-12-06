import {
  getTransitZone,
  mergeDuplicateStops,
} from '@/lib/transit/graph-normalize';
import { buildLineSequences } from '@/lib/transit/graph-waypoints';
import { estimateLabel } from '@/lib/transit/graph-labels';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type GraphEdge,
  type GraphLineSummary,
  type GraphNode,
  type NetworkLine,
  type NetworkStop,
  type TransitMode,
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
  'المنشيه': { x: 800, y: 380 },
  'محطه الرمل': { x: 940, y: 240 },
  'محطه مصر': { x: 860, y: 610 },
  'محرم بك': { x: 820, y: 830 },
  'الموقف الجديد': { x: 930, y: 1030 },
  'الشاطبي': { x: 1070, y: 340 },
  'الابراهيميه': { x: 1140, y: 510 },
  'سبورتنج': { x: 1220, y: 250 },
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
  'فيكتوريا': { x: 1810, y: 630 },
  'الساعه': { x: 1820, y: 860 },
  'سيدي بشر': { x: 1790, y: 220 },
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

function clampNodePosition(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.max(MARGIN_X, Math.min(CANVAS_WIDTH - MARGIN_X, x)),
    y: Math.max(MARGIN_TOP, Math.min(CANVAS_HEIGHT - MARGIN_BOTTOM, y)),
  };
}

function enforceMinDistance(nodes: GraphNode[], minDistance: number): void {
  for (let iter = 0; iter < 40; iter++) {
    let moved = false;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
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
          const nextA = clampNodePosition(a.x - ux * push, a.y - uy * push);
          const nextB = clampNodePosition(b.x + ux * push, b.y + uy * push);
          a.x = nextA.x;
          a.y = nextA.y;
          b.x = nextB.x;
          b.y = nextB.y;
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

export function buildTransitGraph(
  stops: NetworkStop[],
  lines: NetworkLine[],
  width = CANVAS_WIDTH,
  height = CANVAS_HEIGHT
): { nodes: GraphNode[]; edges: GraphEdge[] } {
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

    const pos = clampNodePosition(
      anchor ? anchor.x : fallbackX + (index % 3) * 18,
      anchor ? anchor.y : fallbackY + (index % 2) * 18
    );

    const nodeLines = Array.from(linesByStopId.get(stop.id)?.values() ?? []);
    const hubDegree = nodeLines.length;
    const isMajor = MAJOR_INTERCHANGES.has(key) || hubDegree >= 3;
    const radius = isMajor ? Math.min(22, 17 + hubDegree) : 12;
    const labelSize = estimateLabel(stop.name);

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
    };
  });

  enforceMinDistance(nodes, MIN_NODE_DISTANCE);

  // Sync label directly below each circle after collision resolution
  for (const node of nodes) {
    node.labelX = node.x;
    node.labelY = node.y + node.radius + 20;
  }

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

  return { nodes, edges };
}
