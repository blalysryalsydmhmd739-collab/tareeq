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
  const n = name.trim().toLowerCase();
  // Remove common prefixes
  const cleaned = n
    .replace(/^موقف\s+/, '')
    .replace(/^محطة\s+/, '')
    .replace(/\s*-\s*العجمي$/, '')
    .replace(/\s*المحطة$/, '')
    .replace(/\s*الشيخ$/, '');
  return cleaned;
}

function assignLaneAndColumn(
  stop: { name: string }
): { lane: number; column: number } {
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

  // Fallback: place unmapped stops at the end of middle lane
  if (column === -1) {
    lane = LANE_Y.MIDDLE;
    column = MIDDLE_STATIONS.length;
  }

  return { lane, column };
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
  const laneColumns = new Map<number, number[]>(); // lane → sorted list of columns

  for (const stop of working) {
    const { lane, column } = assignLaneAndColumn(stop);
    if (!laneColumns.has(lane)) laneColumns.set(lane, []);
    laneColumns.get(lane)!.push(column);
  }

  // Sort columns per lane and compute X positions
  for (const [lane, columns] of laneColumns) {
    const sorted = Array.from(new Set(columns)).sort((a, b) => a - b);
    const startX = PADDING_X + 80;
    for (let i = 0; i < sorted.length; i++) {
      const col = sorted[i];
      const x = startX + i * STATION_SPACING;
      // Find all stops in this lane+column
      for (const stop of working) {
        const pos = assignLaneAndColumn(stop);
        if (pos.lane === lane && pos.column === col) {
          stationPositions.set(stop.id, { x, y: lane, column: col });
        }
      }
    }
  }

  const nodes: GraphNode[] = working
    .filter((stop) => (lineSummaries.get(stop.id)?.length ?? 0) > 0)
    .map((stop) => {
      const passingLines = lineSummaries.get(stop.id) ?? [];
      const hubDegree = passingLines.length;
      const radius = hubDegree >= 3 ? 11 : 7;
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
      const dx = target.x - source.x;
      const dy = target.y - source.y;
      const length = Math.hypot(dx, dy) || 1;
      const normalX = -dy / length;
      const normalY = dx / length;
      const curveOffset = centered * 13 + (total === 1 ? 4 : 0);
      const startX = source.x + (dx / length) * (source.radius + 3);
      const startY = source.y + (dy / length) * (source.radius + 3);
      const endX = target.x - (dx / length) * (target.radius + 5);
      const endY = target.y - (dy / length) * (target.radius + 5);
      const cx = (startX + endX) / 2 + normalX * curveOffset;
      const cy = (startY + endY) / 2 + normalY * curveOffset;

      return {
        id: `edge-${line.id}-${index}`,
        lineId: line.id,
        routeNumber: line.routeNumber,
        lineName: line.lineName,
        mode: line.mode as TransitMode,
        sourceId,
        targetId,
        pathD: `M ${startX.toFixed(1)} ${startY.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`,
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
