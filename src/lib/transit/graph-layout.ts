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

export function buildTransitGraph(
  stops: NetworkStop[],
  lines: NetworkLine[],
  width = CANVAS_WIDTH,
  height = CANVAS_HEIGHT
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const working = mergeDuplicateStops(stops);
  if (working.length === 0) return { nodes: [], edges: [] };

  const fallback = working[0]
    ? { lat: working[0].lat, lng: working[0].lng }
    : { lat: 31.2, lng: 29.92 };
  const sequences = buildLineSequences(lines, working, fallback);

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const stop of working) {
    minLat = Math.min(minLat, stop.lat);
    maxLat = Math.max(maxLat, stop.lat);
    minLng = Math.min(minLng, stop.lng);
    maxLng = Math.max(maxLng, stop.lng);
  }
  const latSpan = Math.max(maxLat - minLat, 0.012);
  const lngSpan = Math.max(maxLng - minLng, 0.012);
  const usableW = width - PADDING_X * 2;
  const usableH = height - PADDING_Y * 2;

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

  const nodes: GraphNode[] = working
    .filter((stop) => (lineSummaries.get(stop.id)?.length ?? 0) > 0)
    .map((stop) => {
    const passingLines = lineSummaries.get(stop.id) ?? [];
    const hubDegree = passingLines.length;
    const radius = 6.5 + Math.min(12, hubDegree * 2.25);
    const x = PADDING_X + ((stop.lng - minLng) / lngSpan) * usableW;
    const y = PADDING_Y + ((maxLat - stop.lat) / latSpan) * usableH;
    return {
      id: stop.id,
      name: stop.name,
      x: Number.isFinite(x) ? x : width / 2,
      y: Number.isFinite(y) ? y : height / 2,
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
      labelX: x,
      labelY: y + radius + 20,
      labelWidth: estimateLabel(stop.name).width,
      labelHeight: 22,
    };
  });

  function enforceMinSpacing(nodes: GraphNode[], width: number, height: number, minDistance = 115): void {
  for (let pass = 0; pass < 100; pass++) {
    let moved = false;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        let dx = nodes[j].x - nodes[i].x;
        let dy = nodes[j].y - nodes[i].y;
        let distance = Math.hypot(dx, dy);
        if (distance < 0.01) { dx = 0.5 + (i % 3) * 0.25; dy = 0.5 + (j % 3) * 0.25; distance = Math.hypot(dx, dy); }
        const need = Math.max(minDistance, nodes[i].radius + nodes[j].radius + 18);
        if (distance >= need) continue;
        moved = true;
        const push = (need - distance) / distance;
        nodes[i].x -= dx * push;
        nodes[i].y -= dy * push;
        nodes[j].x += dx * push;
        nodes[j].y += dy * push;
        nodes[i].x = Math.max(PADDING_X * 0.55, Math.min(width - PADDING_X * 0.55, nodes[i].x));
        nodes[i].y = Math.max(PADDING_Y * 0.55, Math.min(height - PADDING_Y * 0.55, nodes[i].y));
        nodes[j].x = Math.max(PADDING_X * 0.55, Math.min(width - PADDING_X * 0.55, nodes[j].x));
        nodes[j].y = Math.max(PADDING_Y * 0.55, Math.min(height - PADDING_Y * 0.55, nodes[j].y));
      }
    }
    if (!moved) break;
  }
}

const anchors = nodes.map((node) => ({ x: node.x, y: node.y }));
  for (let iteration = 0; iteration < 52; iteration++) {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        let dx = nodes[j].x - nodes[i].x;
        let dy = nodes[j].y - nodes[i].y;
        let distance = Math.hypot(dx, dy);
        if (distance < 0.01) {
          // Coincident stops (e.g. tram + microbus stands) need a stable
          // deterministic direction so repulsion can separate them.
          dx = 0.012 + (i % 3) * 0.004;
          dy = 0.012 + (j % 3) * 0.004;
          distance = Math.hypot(dx, dy);
        }
        const minDistance = Math.max(115, nodes[i].radius + nodes[j].radius + 18);
        if (distance >= minDistance) continue;
        const push = ((minDistance - distance) / distance) * 0.42;
        nodes[i].x -= dx * push;
        nodes[i].y -= dy * push;
        nodes[j].x += dx * push;
        nodes[j].y += dy * push;
      }
      nodes[i].x += (anchors[i].x - nodes[i].x) * 0.07;
      nodes[i].y += (anchors[i].y - nodes[i].y) * 0.07;
      nodes[i].x = Math.max(PADDING_X * 0.55, Math.min(width - PADDING_X * 0.55, nodes[i].x));
      nodes[i].y = Math.max(PADDING_Y * 0.55, Math.min(height - PADDING_Y * 0.55, nodes[i].y));
    }
  }
  enforceMinSpacing(nodes, width, height, 115);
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
