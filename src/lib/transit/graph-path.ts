import type { GraphEdge, GraphNode, ShortestPathResult } from '@/lib/transit/types';

interface QueueEntry {
  nodeId: string;
  lineId: string | null;
  cost: number;
  nodeIds: string[];
  edgeIds: string[];
  linesUsed: string[];
  fare: number;
}

/**
 * Dijkstra over the directed transit graph (edges are traversable in both
 * directions because Alexandria tram/bus lines operate both ways). A transfer
 * penalty keeps the highlighted path on one line whenever possible.
 */
export function findShortestTransitPath(
  nodes: GraphNode[],
  edges: GraphEdge[],
  originId: string,
  destinationId: string,
  accessibleOnly = false
): ShortestPathResult | null {
  if (!originId || !destinationId || originId === destinationId) return null;

  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  if (!nodeMap.has(originId) || !nodeMap.has(destinationId)) return null;

  const adjacency = new Map<string, Array<{ nextId: string; edge: GraphEdge }>>();
  for (const edge of edges) {
    if (accessibleOnly && !edge.isWheelchairAccessible) continue;
    if (accessibleOnly && !nodeMap.get(edge.targetId)?.isWheelchairAccessible) continue;
    if (accessibleOnly && !nodeMap.get(edge.sourceId)?.isWheelchairAccessible) continue;

    const forward = adjacency.get(edge.sourceId) ?? [];
    forward.push({ nextId: edge.targetId, edge });
    adjacency.set(edge.sourceId, forward);

    const backward = adjacency.get(edge.targetId) ?? [];
    backward.push({ nextId: edge.sourceId, edge });
    adjacency.set(edge.targetId, backward);
  }

  const queue: QueueEntry[] = [
    { nodeId: originId, lineId: null, cost: 0, nodeIds: [originId], edgeIds: [], linesUsed: [], fare: 0 },
  ];
  const bestCost = new Map<string, number>();

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const current = queue.shift();
    if (!current) break;

    const stateKey = `${current.nodeId}::${current.lineId ?? 'none'}`;
    if ((bestCost.get(stateKey) ?? Infinity) < current.cost) continue;
    bestCost.set(stateKey, current.cost);

    if (current.nodeId === destinationId) {
      const transferHubs: string[] = [];
      for (let i = 1; i < current.linesUsed.length; i++) {
        if (current.linesUsed[i] === current.linesUsed[i - 1]) continue;
        const hub = nodeMap.get(current.nodeIds[i]);
        if (hub && !transferHubs.includes(hub.name)) transferHubs.push(hub.name);
      }
      return {
        nodeIds: current.nodeIds,
        edgeIds: current.edgeIds,
        totalStops: current.nodeIds.length,
        transferHubs,
        estimatedFareEgp: current.fare,
        linesUsed: Array.from(new Set(current.linesUsed)),
      };
    }

    for (const { nextId, edge } of adjacency.get(current.nodeId) ?? []) {
      if (current.nodeIds.includes(nextId)) continue;
      const isTransfer = current.lineId !== null && current.lineId !== edge.lineId;
      const nextFare = current.lineId === edge.lineId ? current.fare : current.fare + edge.fareEgp;
      queue.push({
        nodeId: nextId,
        lineId: edge.lineId,
        cost: current.cost + 1 + (isTransfer ? 2.5 : 0),
        nodeIds: [...current.nodeIds, nextId],
        edgeIds: [...current.edgeIds, edge.id],
        linesUsed: [...current.linesUsed, edge.routeNumber || edge.lineName],
        fare: nextFare,
      });
    }
  }

  return null;
}
