import { haversineMeters } from '@/lib/geo-utils';
import { MODE_COLORS, MODE_LABELS_AR, type GraphEdge, type GraphNode, type TransitMode } from '@/lib/transit/types';

export type TransitFilterMode = 'all' | 'public' | 'microbus';
export type BridgeMode = 'walk' | 'taxi-feeder';

export function getModeLabel(mode: TransitMode | BridgeMode): string {
  if (mode === 'walk') return 'مشي';
  if (mode === 'taxi-feeder') return 'تاكسي توصيل';
  return MODE_LABELS_AR[mode as TransitMode] || mode;
}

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

/**
 * Creates virtual bridge edges between nearby stops to handle disconnected graph regions.
 * - Walk bridges: ≤600m (300m for wheelchair/sensory needs)
 * - Taxi-feeder bridges: ≤2km for longer gaps
 */
function createBridgeEdges(
  nodes: GraphNode[],
  edges: GraphEdge[],
  accessibleOnly: boolean
): GraphEdge[] {
  const maxWalkMeters = accessibleOnly ? 300 : 600;
  const maxTaxiMeters = 2000;
  
  // Build adjacency to identify connected components
  const adjacency = new Map<string, Set<string>>();
  for (const node of nodes) {
    adjacency.set(node.id, new Set());
  }
  for (const edge of edges) {
    adjacency.get(edge.sourceId)?.add(edge.targetId);
    adjacency.get(edge.targetId)?.add(edge.sourceId);
  }

  const bridges: GraphEdge[] = [];

  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];
      
      // Skip if already connected
      if (adjacency.get(a.id)?.has(b.id)) continue;

      const distMeters = haversineMeters(a.lat, a.lng, b.lat, b.lng);
      
      if (distMeters <= maxWalkMeters) {
        const walkMinutes = Math.ceil(distMeters / 80); // ~80m/min walking speed
        bridges.push({
          id: `bridge-walk-${a.id}-${b.id}`,
          lineId: 'virtual-walk',
          routeNumber: 'مشي',
          lineName: 'جسر مشي',
          mode: 'bus', // Generic transit mode for rendering
          sourceId: a.id,
          targetId: b.id,
          pathD: '',
          fareEgp: 0,
          frequencyMinutes: 0,
          isWheelchairAccessible: true,
          isBridge: true,
          bridgeMode: 'walk' as any,
          bridgeDistanceMeters: distMeters,
          estimatedMinutes: walkMinutes,
        } as any);
      } else if (!accessibleOnly && distMeters <= maxTaxiMeters) {
        const taxiMinutes = Math.ceil(distMeters / 300); // ~300m/min taxi speed in traffic
        const taxiFare = Math.max(15, Math.ceil(distMeters / 1000) * 8); // EGP 15 base + 8/km
        bridges.push({
          id: `bridge-taxi-${a.id}-${b.id}`,
          lineId: 'virtual-taxi',
          routeNumber: 'تاكسي',
          lineName: 'جسر تاكسي توصيل',
          mode: 'bus',
          sourceId: a.id,
          targetId: b.id,
          pathD: '',
          fareEgp: taxiFare,
          frequencyMinutes: 0,
          isWheelchairAccessible: false,
          isBridge: true,
          bridgeMode: 'taxi-feeder' as any,
          bridgeDistanceMeters: distMeters,
          estimatedMinutes: taxiMinutes,
        } as any);
      }
    }
  }

  return bridges;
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

  // Add virtual bridge edges to handle disconnected graph regions
  const bridgeEdges = createBridgeEdges(nodes, edges, options.accessibleOnly);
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
