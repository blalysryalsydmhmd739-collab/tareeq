import { MODE_COLORS, MODE_LABELS_AR, type GraphEdge, type GraphNode, type TransitMode } from '@/lib/transit/types';
import { createBridgeEdges, calculateStepCost } from '@/lib/transit/journey-bridge';

export type TransitFilterMode = 'all' | 'public' | 'microbus';
export type BridgeMode = 'walk' | 'taxi-feeder';

export function getModeLabel(mode: TransitMode | BridgeMode): string {
  if (mode === 'walk') return 'مشي';
  if (mode === 'taxi-feeder') return 'تاكسي توصيل';
  return MODE_LABELS_AR[mode as TransitMode] || mode;
}

// Export bridge creation for memoization in useTransitNetwork
export { createBridgeEdges };

export interface JourneyLeg {
  lineId: string;
  lineName: string;
  routeNumber: string;
  mode: TransitMode | BridgeMode;
  color: string;
  fareEgp: number;
  stops: GraphNode[];
  edgeIds: string[];
  isWheelchairAccessible: boolean;
  estimatedMinutes: number;
  isBridge?: boolean;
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
  hasBridge?: boolean;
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
  bridgeEdges: GraphEdge[],
  originId: string,
  destinationId: string,
  options: {
    filterMode: TransitFilterMode;
    accessibleOnly: boolean;
    transferPenalty: number;
    fareWeight: number;
    quietWeight?: number;
  }
): SearchState | null {
  if (!originId || !destinationId || originId === destinationId) return null;
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  if (!nodeMap.has(originId) || !nodeMap.has(destinationId)) return null;

  // Use pre-computed bridge edges (passed from memoized hook)
  const allEdges = [...edges, ...bridgeEdges];

  const adjacency = new Map<string, Array<{ nextId: string; edge: GraphEdge }>>();
  for (const edge of allEdges) {
    if (!edgeMatchesFilterMode(edge, options.filterMode) && !(edge as any).isBridge) continue;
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
      
      const sourceNode = nodeMap.get(current.nodeId)!;
      const targetNode = nodeMap.get(nextId)!;
      const isTransfer = current.lineId !== null && current.lineId !== edge.lineId;
      const addedFare = current.lineId === edge.lineId ? 0 : edge.fareEgp;
      
      // Use distance-weighted cost calculation
      const stepCost = calculateStepCost(edge, sourceNode, targetNode, {
        isTransfer,
        transferPenalty: options.transferPenalty,
        fareWeight: options.fareWeight,
        quietWeight: options.quietWeight,
      });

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
  let hasBridge = false;
  
  for (let i = 0; i < state.edges.length; i++) {
    const edge = state.edges[i];
    const fromNode = nodeMap.get(state.nodeIds[i]);
    const toNode = nodeMap.get(state.nodeIds[i + 1]);
    if (!fromNode || !toNode) continue;

    const isBridge = !!(edge as any).isBridge;
    const bridgeMode = (edge as any).bridgeMode as BridgeMode | undefined;
    
    if (isBridge) hasBridge = true;

    const prevLeg = legs[legs.length - 1];
    if (prevLeg && prevLeg.lineId === edge.lineId && !isBridge) {
      prevLeg.stops.push(toNode);
      prevLeg.edgeIds.push(edge.id);
      prevLeg.estimatedMinutes += edge.mode === 'tram' ? 4 : 3;
      prevLeg.isWheelchairAccessible = prevLeg.isWheelchairAccessible && edge.isWheelchairAccessible;
    } else {
      const mode = isBridge ? (bridgeMode ?? 'walk') : edge.mode;
      const color = isBridge 
        ? (bridgeMode === 'walk' ? '#6B7280' : '#F59E0B')
        : MODE_COLORS[edge.mode];
      
      legs.push({
        lineId: edge.lineId,
        lineName: edge.lineName,
        routeNumber: edge.routeNumber || edge.lineName,
        mode,
        color,
        fareEgp: edge.fareEgp,
        stops: [fromNode, toNode],
        edgeIds: [edge.id],
        isWheelchairAccessible: edge.isWheelchairAccessible,
        estimatedMinutes: (edge as any).estimatedMinutes ?? (edge.mode === 'tram' ? 5 : 4),
        isBridge,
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
    hasBridge,
  };
}

export function planJourneyOptions(
  nodes: GraphNode[],
  edges: GraphEdge[],
  bridgeEdges: GraphEdge[],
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
      quietWeight: 0,
    },
    {
      id: 'fastest',
      label: 'الأسرع',
      transferPenalty: 2.2,
      fareWeight: 0,
      quietWeight: 0,
    },
    {
      id: 'cheapest',
      label: 'الأرخص',
      transferPenalty: 2.5,
      fareWeight: 1.5,
      quietWeight: 0,
    },
    {
      id: 'sensory-friendly',
      label: 'مناسب للحساسية الحسية',
      transferPenalty: 5,
      fareWeight: 0.1,
      quietWeight: 10,
    },
  ];

  const results: JourneyOption[] = [];
  const seenSignatures = new Set<string>();

  for (const strategy of strategies) {
    const state = runWeightedSearch(nodes, edges, bridgeEdges, originId, destinationId, {
      filterMode,
      accessibleOnly,
      transferPenalty: strategy.transferPenalty,
      fareWeight: strategy.fareWeight,
      quietWeight: strategy.quietWeight,
    });
    if (!state) continue;
    const signature = state.edgeIds.join(',');
    if (seenSignatures.has(signature)) continue;
    seenSignatures.add(signature);
    results.push(buildJourneyOption(strategy.id, strategy.label, state, nodeMap));
  }

  return results;
}
