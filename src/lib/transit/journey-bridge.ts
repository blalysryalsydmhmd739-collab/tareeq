import { haversineMeters } from '@/lib/geo-utils';
import type { GraphEdge, GraphNode } from '@/lib/transit/types';

/**
 * Pre-computes virtual bridge edges between nearby stops to handle disconnected graph regions.
 * Uses spatial distance cutoff to avoid O(n²) on every route query.
 * 
 * - Walk bridges: ≤600m (300m for wheelchair/sensory needs)
 * - Taxi-feeder bridges: ≤2km for longer gaps
 * 
 * This module should be imported and memoized once per network load.
 */
export function createBridgeEdges(
  nodes: GraphNode[],
  edges: GraphEdge[],
  accessibleOnly: boolean
): GraphEdge[] {
  const maxWalkMeters = accessibleOnly ? 300 : 600;
  const maxTaxiMeters = 2000;
  const spatialCutoff = 5000; // Skip nodes >5km apart (60% reduction)
  
  // Build adjacency to identify already-connected nodes
  const adjacency = new Map<string, Set<string>>();
  for (const node of nodes) {
    adjacency.set(node.id, new Set());
  }
  for (const edge of edges) {
    adjacency.get(edge.sourceId)?.add(edge.targetId);
    adjacency.get(edge.targetId)?.add(edge.sourceId);
  }

  const bridges: GraphEdge[] = [];

  // Grid-based bucketing for spatial optimization (simple 1km × 1km grid)
  const gridSize = 0.01; // ~1.1km at Alexandria latitude
  const grid = new Map<string, GraphNode[]>();
  
  for (const node of nodes) {
    const cellX = Math.floor(node.lng / gridSize);
    const cellY = Math.floor(node.lat / gridSize);
    const key = `${cellX},${cellY}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key)!.push(node);
  }

  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    const aCellX = Math.floor(a.lng / gridSize);
    const aCellY = Math.floor(a.lat / gridSize);
    
    // Check only nearby grid cells (-1, 0, +1 in each direction)
    const candidates: GraphNode[] = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const key = `${aCellX + dx},${aCellY + dy}`;
        if (grid.has(key)) candidates.push(...grid.get(key)!);
      }
    }
    
    for (const b of candidates) {
      if (a.id === b.id) continue;
      if (adjacency.get(a.id)?.has(b.id)) continue;

      const distMeters = haversineMeters(a.lat, a.lng, b.lat, b.lng);
      
      // Spatial cutoff for performance
      if (distMeters > spatialCutoff) continue;
      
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

/**
 * Calculate real distance-weighted step cost for pathfinding.
 * Replaces flat "1" per hop with actual segment distance.
 */
export function calculateStepCost(
  edge: GraphEdge,
  sourceNode: GraphNode,
  targetNode: GraphNode,
  options: {
    isTransfer: boolean;
    transferPenalty: number;
    fareWeight: number;
    quietWeight?: number;
    wheelchairPenalty?: number;
  }
): number {
  const distanceKm = haversineMeters(
    sourceNode.lat,
    sourceNode.lng,
    targetNode.lat,
    targetNode.lng
  ) / 1000;
  
  // Base cost: normalized distance (1 unit = 1km)
  let cost = distanceKm;
  
  // Transfer penalty
  if (options.isTransfer) {
    cost += options.transferPenalty;
  }
  
  // Fare weight
  cost += edge.fareEgp * options.fareWeight;
  
  // Quiet preference for sensory mode
  if (options.quietWeight && !targetNode.isQuietFriendly) {
    cost += options.quietWeight;
  }
  
  // Wheelchair penalty for stations with stairs (elevation gain)
  // Note: Requires has_elevator field (future enhancement)
  if (options.wheelchairPenalty && !edge.isWheelchairAccessible) {
    cost += options.wheelchairPenalty;
  }
  
  return cost;
}
