import {
  getTransitZone,
  mergeDuplicateStops,
} from '@/lib/transit/graph-normalize';
import { buildLineSequences } from '@/lib/transit/graph-waypoints';
import { estimateLabel, placeLabels } from '@/lib/transit/graph-labels';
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

const PADDING_X = 160;
const PADDING_Y = 140;

// Deterministic 3-lane octilinear metro schematic layout (West → East)
const LANE_Y = {
  COASTAL: 220,     // Top lane: محور البحر / الكورنيش
  MIDDLE: 550,      // Middle lane: محور أبوقير والترام
  INLAND: 880,      // Bottom lane: المحور الداخلي والجنوبي
};

const METRO_CANVAS = { width: 2600, height: 1100 };
const STATION_SPACING = 145; // Min horizontal gap between consecutive stations

// Ordered station sequences per corridor (strict West → East)
const COASTAL_STATIONS = [
  'الهانوفيل', 'البيطاش', 'المكس', 'بحري', 'الأنفوشي', 'المنشية', 'محطة الرمل',
  'الشاطبي', 'سبورتنج', 'ستانلي', 'جليم', 'سان ستيفانو', 'سيدي بشر', 'ميامي',
  'المندرة', 'المنتزه', 'المعمورة', 'أبوقير',
];

const MIDDLE_STATIONS = [
  'الدخيلة', 'الورديان', 'القباري', 'مينا البصل', 'كرموز', 'محطة مصر', 'الإبراهيمية',
  'كامب شيزار', 'سيدي جابر', 'مصطفى كامل', 'بولكلي', 'فلمنج', 'باكوس', 'شدس',
  'جناكليس', 'لوران', 'فيكتوريا', 'السيوف', 'العصافرة',
];

const INLAND_STATIONS = [
  'العامرية', 'الكيلو 21', 'وادي القمر', 'غيط العنب', 'راغب', 'محرم بك', 'الموقف الجديد',
  'سموحة', 'النزهة', 'العوايد', 'الساعة', 'أبو سليمان', '15 مايو', 'طوسون',
];

function normalizeStopForLayout(name: string): string {
  const n = name
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');

  // Remove common prefixes (repeatedly in case of compound prefixes like "محطة ترام")
  let cleaned = n;
  for (let i = 0; i < 2; i++) {
    cleaned = cleaned.replace(/^(محطه|موقف|ترام|اتوبيس|ميدان|شارع)\s+/, '');
  }

  return cleaned
    .replace(/\s*-\s*العجمي$/, '')
    .replace(/\s*المحطه$/, '')
    .replace(/\s*الشيخ$/, '')
    .trim();
}

function assignLaneAndColumn(
  stop: { name: string; lat: number; lng: number }
): { lane: number; column: number; matched: boolean } {
  const normalized = normalizeStopForLayout(stop.name);

  let column = -1;
  let lane = -1;

  // Check coastal corridor
  for (let i = 0; i < COASTAL_STATIONS.length; i++) {
    if (normalizeStopForLayout(COASTAL_STATIONS[i]) === normalized) {
      lane = LANE_Y.COASTAL;
      column = i;
      break;
    }
  }

  // Check middle corridor
  if (column === -1) {
    for (let i = 0; i < MIDDLE_STATIONS.length; i++) {
      if (normalizeStopForLayout(MIDDLE_STATIONS[i]) === normalized) {
        lane = LANE_Y.MIDDLE;
        column = i;
        break;
      }
    }
  }

  // Check inland corridor
  if (column === -1) {
    for (let i = 0; i < INLAND_STATIONS.length; i++) {
      if (normalizeStopForLayout(INLAND_STATIONS[i]) === normalized) {
        lane = LANE_Y.INLAND;
        column = i;
        break;
      }
    }
  }

  // Fallback: place unmapped stops at their true geographic (lat -> Lane, lng -> X) slot
  if (column === -1) {
    lane =
      stop.lat >= 31.22
        ? LANE_Y.COASTAL
        : stop.lat >= 31.18
          ? LANE_Y.MIDDLE
          : LANE_Y.INLAND;
    return { lane, column: -1, matched: false };
  }

  return { lane, column, matched: true };
}

export function buildTransitGraph(
  stops: NetworkStop[],
  lines: NetworkLine[],
  width = METRO_CANVAS.width,
  height = METRO_CANVAS.height
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const working = mergeDuplicateStops(stops);
  if (working.length === 0) return { nodes: [], edges: [] };

  const fallback = working[0]
    ? { lat: working[0].lat, lng: working[0].lng }
    : { lat: 31.2, lng: 29.92 };

  const sequences = buildLineSequences(lines, working, fallback);

  const lineSummaries = new Map<string, GraphLineSummary[]>();
  for (const { line, nodeIds } of sequences) {
    const summary: GraphLineSummary = {
      id: line.id,
      routeNumber: line.routeNumber,
      lineName: line.lineName,
      mode: line.mode,
      fareEgp: Number.isFinite(line.estimatedFareEgp) ? line.estimatedFareEgp : 5,
      frequencyMinutes: Number.isFinite(line.frequencyMinutes) ? line.frequencyMinutes : 15,
      isWheelchairAccessible: line.isWheelchairAccessible,
    };
    for (const nodeId of new Set(nodeIds)) {
      const list = lineSummaries.get(nodeId) ?? [];
      if (!list.some((item) => item.id === line.id)) list.push(summary);
      lineSummaries.set(nodeId, list);
    }
  }

  // Assign deterministic lane + column positions
  const stationPositions = new Map<string, { x: number; y: number; column: number }>();
  const laneColumns = new Map<number, number[]>(); // lane → sorted list of matched columns
  const assignedByStopId = new Map<string, { lane: number; column: number; matched: boolean }>();

  for (const stop of working) {
    const pos = assignLaneAndColumn(stop);
    assignedByStopId.set(stop.id, pos);
    if (pos.matched) {
      if (!laneColumns.has(pos.lane)) laneColumns.set(pos.lane, []);
      laneColumns.get(pos.lane)!.push(pos.column);
    }
  }

  const minXBound = PADDING_X + 80;
  const maxXBound = width - PADDING_X - 80;
  const maxCols = Math.max(
    COASTAL_STATIONS.length,
    MIDDLE_STATIONS.length,
    INLAND_STATIONS.length
  ) - 1;
  const colStep = (maxXBound - minXBound) / Math.max(maxCols, 1);

  // Place matched stations at their deterministic West -> East corridor column
  for (const stop of working) {
    const pos = assignedByStopId.get(stop.id)!;
    if (pos.matched) {
      const x = Math.min(maxXBound, minXBound + pos.column * colStep);
      stationPositions.set(stop.id, { x, y: pos.lane, column: pos.column });
    }
  }

  // Place any unmapped stops at their true geographic (lng -> X, lat -> Lane) slot
  for (const stop of working) {
    const pos = assignedByStopId.get(stop.id)!;
    if (!pos.matched) {
      const clampedLng = Math.max(29.75, Math.min(30.1, stop.lng));
      const t = (clampedLng - 29.75) / (30.1 - 29.75);
      const x = minXBound + t * (maxXBound - minXBound);
      stationPositions.set(stop.id, { x, y: pos.lane, column: -1 });
    }
  }

  const nodes: GraphNode[] = working
    .filter((stop) => (lineSummaries.get(stop.id)?.length ?? 0) > 0)
    .map((stop) => {
      const passingLines = lineSummaries.get(stop.id) ?? [];
      const hubDegree = passingLines.length;
      const radius = hubDegree >= 3 ? 12 : 8;
      const pos = stationPositions.get(stop.id) ?? { x: width / 2, y: height / 2, column: 0 };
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
        lines: passingLines,
        zone: getTransitZone(stop.lng),
        labelX: pos.x,
        labelY: pos.y + radius + 20,
        labelWidth: estimateLabel(stop.name).width,
        labelHeight: 22,
      };
    });

  // No physics repulsion—stations are deterministically placed on 3-lane grid
  placeLabels(nodes, width, height);

  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const corridorCounts = new Map<string, number>();
  const seenBundles = new Set<string>();
  const rawEdges: Array<{
    line: NetworkLine;
    sourceId: string;
    targetId: string;
    source: GraphNode;
    target: GraphNode;
    corridor: string;
    corridorIndex: number;
  }> = [];

  for (const { line, nodeIds } of sequences) {
    for (let i = 0; i < nodeIds.length - 1; i++) {
      const source = nodeById.get(nodeIds[i]);
      const target = nodeById.get(nodeIds[i + 1]);
      if (!source || !target || source.id === target.id) continue;
      const corridor =
        source.id < target.id ? `${source.id}::${target.id}` : `${target.id}::${source.id}`;
      const bundleKey = `${corridor}::${line.mode}`;
      if (seenBundles.has(bundleKey)) continue;
      seenBundles.add(bundleKey);

      const corridorIndex = corridorCounts.get(corridor) ?? 0;
      corridorCounts.set(corridor, corridorIndex + 1);
      rawEdges.push({
        line,
        sourceId: source.id,
        targetId: target.id,
        source,
        target,
        corridor,
        corridorIndex,
      });
    }
  }

  const edges: GraphEdge[] = rawEdges.map(
    ({ line, sourceId, targetId, source, target, corridor, corridorIndex }, index) => {
      const total = corridorCounts.get(corridor) ?? 1;
      const centered = corridorIndex - (total - 1) / 2;
      const offset = centered * 6;
      let pathD: string;

      if (Math.abs(source.y - target.y) < 10) {
        const y = source.y + offset;
        const dirX = target.x >= source.x ? 1 : -1;
        const x1 = source.x + dirX * (source.radius + 3);
        const x2 = target.x - dirX * (target.radius + 5);
        pathD = `M ${x1.toFixed(1)} ${y.toFixed(1)} L ${x2.toFixed(1)} ${y.toFixed(1)}`;
      } else {
        const x1 = source.x;
        const y1 = source.y;
        const x2 = target.x;
        const y2 = target.y;
        const midX = (x1 + x2) / 2 + offset;
        const dirX = x2 >= x1 ? 1 : -1;
        const dirY = y2 >= y1 ? 1 : -1;
        const r = Math.min(18, Math.abs(midX - x1), Math.abs(x2 - midX), Math.abs(y2 - y1) / 2);

        if (r >= 2) {
          pathD = `M ${x1.toFixed(1)} ${y1.toFixed(1)} H ${(midX - dirX * r).toFixed(1)} Q ${midX.toFixed(1)} ${y1.toFixed(1)} ${midX.toFixed(1)} ${(y1 + dirY * r).toFixed(1)} V ${(y2 - dirY * r).toFixed(1)} Q ${midX.toFixed(1)} ${y2.toFixed(1)} ${(midX + dirX * r).toFixed(1)} ${y2.toFixed(1)} H ${x2.toFixed(1)}`;
        } else {
          pathD = `M ${x1.toFixed(1)} ${y1.toFixed(1)} V ${y2.toFixed(1)} H ${x2.toFixed(1)}`;
        }
      }

      return {
        id: `edge-${line.id}-${index}`,
        lineId: line.id,
        routeNumber: line.routeNumber,
        lineName: line.lineName,
        mode: line.mode as TransitMode,
        sourceId,
        targetId,
        pathD,
        fareEgp: Number.isFinite(line.estimatedFareEgp) ? line.estimatedFareEgp : 5,
        frequencyMinutes: Number.isFinite(line.frequencyMinutes)
          ? line.frequencyMinutes
          : 15,
        isWheelchairAccessible: line.isWheelchairAccessible,
      };
    }
  );

  return { nodes, edges };
}
