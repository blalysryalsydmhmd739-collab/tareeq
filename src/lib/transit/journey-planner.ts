import { MODE_COLORS, type GraphEdge, type GraphNode, type TransitMode } from '@/lib/transit/types';

export type TransitFilterMode = 'all' | 'public' | 'microbus';

export interface JourneyLeg {
  lineId: string;
  lineName: string;
  routeNumber: string;
  mode: TransitMode;
  color: string;
  fareEgp: number;
  stops: GraphNode[];
  edgeIds: string[];
  isWheelchairAccessible: boolean;
  estimatedMinutes: number;
}

export interface JourneyOption {
  id: string;
  label: string;
  legs: JourneyLeg[];
  nodeIds: string[];
  edgeIds: string[];
  totalFareEgp: number;
  totalMinutes: number;
  transferCount: number;
  isWheelchairAccessible: boolean;
}

export function edgeMatchesFilterMode(edge: GraphEdge, filterMode: TransitFilterMode): boolean {
  if (filterMode === 'public') return edge.mode !== 'microbus';
  if (filterMode === 'microbus') return edge.mode === 'microbus';
  return true;
}

interface SearchState {
  nodeId: string;
  lineId: string | null;
  cost: number;
  nodeIds: string[];
  edgeIds: string[];
  edges: GraphEdge[];
  fare: number;
}

function runWeightedSearch(
  nodes: GraphNode[],
  edges: GraphEdge[],
  originId: string,
  destinationId: string,
  options: {
    filterMode: TransitFilterMode;
    accessibleOnly: boolean;
    transferPenalty: number;
    fareWeight: number;
  }
): SearchState | null {
  if (!originId || !destinationId || originId === destinationId) return null;
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  if (!nodeMap.has(originId) || !nodeMap.has(destinationId)) return null;

  const adjacency = new Map<string, Array<{ nextId: string; edge: GraphEdge }>>();
  for (const edge of edges) {
    if (!edgeMatchesFilterMode(edge, options.filterMode)) continue;
    if (options.accessibleOnly) {
      if (!edge.isWheelchairAccessible) continue;
      if (!nodeMap.get(edge.sourceId)?.isWheelchairAccessible) continue;
      if (!nodeMap.get(edge.targetId)?.isWheelchairAccessible) continue;
    }

    const fwd = adjacency.get(edge.sourceId) ?? [];
    fwd.push({ nextId: edge.targetId, edge });
    adjacency.set(edge.sourceId, fwd);

    const bwd = adjacency.get(edge.targetId) ?? [];
    bwd.push({ nextId: edge.sourceId, edge });
    adjacency.set(edge.targetId, bwd);
  }

  const queue: SearchState[] = [
    { nodeId: originId, lineId: null, cost: 0, nodeIds: [originId], edgeIds: [], edges: [], fare: 0 },
  ];
  const bestCost = new Map<string, number>();

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const current = queue.shift();
    if (!current) break;

    const key = `${current.nodeId}::${current.lineId ?? 'none'}`;
    if ((bestCost.get(key) ?? Infinity) < current.cost) continue;
    bestCost.set(key, current.cost);

    if (current.nodeId === destinationId) return current;

    for (const { nextId, edge } of adjacency.get(current.nodeId) ?? []) {
      if (current.nodeIds.includes(nextId)) continue;
      const isTransfer = current.lineId !== null && current.lineId !== edge.lineId;
      const addedFare = current.lineId === edge.lineId ? 0 : edge.fareEgp;
      const stepCost =
        1 +
        (isTransfer ? options.transferPenalty : 0) +
        addedFare * options.fareWeight;

      queue.push({
        nodeId: nextId,
        lineId: edge.lineId,
        cost: current.cost + stepCost,
        nodeIds: [...current.nodeIds, nextId],
        edgeIds: [...current.edgeIds, edge.id],
        edges: [...current.edges, edge],
        fare: current.fare + addedFare,
      });
    }
  }

  return null;
}

function buildJourneyOption(
  id: string,
  label: string,
  state: SearchState,
  nodeMap: Map<string, GraphNode>
): JourneyOption {
  const legs: JourneyLeg[] = [];
  for (let i = 0; i < state.edges.length; i++) {
    const edge = state.edges[i];
    const fromNode = nodeMap.get(state.nodeIds[i]);
    const toNode = nodeMap.get(state.nodeIds[i + 1]);
    if (!fromNode || !toNode) continue;

    const prevLeg = legs[legs.length - 1];
    if (prevLeg && prevLeg.lineId === edge.lineId) {
      prevLeg.stops.push(toNode);
      prevLeg.edgeIds.push(edge.id);
      prevLeg.estimatedMinutes += edge.mode === 'tram' ? 4 : 3;
      prevLeg.isWheelchairAccessible = prevLeg.isWheelchairAccessible && edge.isWheelchairAccessible;
    } else {
      legs.push({
        lineId: edge.lineId,
        lineName: edge.lineName,
        routeNumber: edge.routeNumber || edge.lineName,
        mode: edge.mode,
        color: MODE_COLORS[edge.mode],
        fareEgp: edge.fareEgp,
        stops: [fromNode, toNode],
        edgeIds: [edge.id],
        isWheelchairAccessible: edge.isWheelchairAccessible,
        estimatedMinutes: edge.mode === 'tram' ? 5 : 4,
      });
    }
  }

  const transferCount = Math.max(0, legs.length - 1);
  const totalMinutes =
    legs.reduce((sum, leg) => sum + leg.estimatedMinutes, 0) + transferCount * 4 + 3;
  const totalFareEgp = legs.reduce((sum, leg) => sum + leg.fareEgp, 0);

  return {
    id,
    label,
    legs,
    nodeIds: state.nodeIds,
    edgeIds: state.edgeIds,
    totalFareEgp,
    totalMinutes,
    transferCount,
    isWheelchairAccessible: legs.every((leg) => leg.isWheelchairAccessible),
  };
}

export function planJourneyOptions(
  nodes: GraphNode[],
  edges: GraphEdge[],
  originId: string,
  destinationId: string,
  filterMode: TransitFilterMode,
  accessibleOnly: boolean
): JourneyOption[] {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const strategies = [
    {
      id: 'fewest-transfers',
      label: accessibleOnly ? 'الأسهل للكرسي المتحرك' : 'أقل تحويلات',
      transferPenalty: 6,
      fareWeight: 0.05,
    },
    {
      id: 'fastest',
      label: 'الأسرع',
      transferPenalty: 2.2,
      fareWeight: 0,
    },
    {
      id: 'cheapest',
      label: 'الأرخص',
      transferPenalty: 2.5,
      fareWeight: 1.5,
    },
  ];

  const results: JourneyOption[] = [];
  const seenSignatures = new Set<string>();

  for (const strategy of strategies) {
    const state = runWeightedSearch(nodes, edges, originId, destinationId, {
      filterMode,
      accessibleOnly,
      transferPenalty: strategy.transferPenalty,
      fareWeight: strategy.fareWeight,
    });
    if (!state) continue;
    const signature = state.edgeIds.join(',');
    if (seenSignatures.has(signature)) continue;
    seenSignatures.add(signature);
    results.push(buildJourneyOption(strategy.id, strategy.label, state, nodeMap));
  }

  return results;
}
