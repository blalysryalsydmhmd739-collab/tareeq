'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { buildTransitGraph } from '@/lib/transit/graph-layout';
import { createBridgeEdges } from '@/lib/transit/journey-bridge';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type GraphEdge,
  type GraphNode,
  type TransitNetworkResponse,
} from '@/lib/transit/types';
import { cachedFetchJson } from '@/lib/services/client-cache';

interface TransitGraphState {
  nodes: GraphNode[];
  edges: GraphEdge[];
  semanticEdges: GraphEdge[];
  bridgeEdges: GraphEdge[];
}

const EMPTY_GRAPH: TransitGraphState = { nodes: [], edges: [], semanticEdges: [], bridgeEdges: [] };

/**
 * Loads the live/fallback transit network and projects it into graph space.
 * The heavy layout work is memoized so pan/zoom and filtering stay at 60fps.
 * Bridge edges are pre-computed once per network load for fast pathfinding.
 */
export function useTransitNetwork() {
  const [data, setData] = useState<TransitNetworkResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    cachedFetchJson<TransitNetworkResponse>(
      `transit-network-${reloadToken}`,
      '/api/v1/transit/network'
    )
      .then((payload) => {
        if (!cancelled) {
          setData(payload);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError(true);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const graph = useMemo(() => {
    if (!data) return EMPTY_GRAPH;
    try {
      const { nodes, edges, semanticEdges } = buildTransitGraph(
        data.stops,
        data.lines,
        CANVAS_WIDTH,
        CANVAS_HEIGHT
      );
      
      // Pre-compute bridge edges once per network load (memoized)
      // This moves the O(n²) cost from every route query to network initialization
      const bridgeEdges = createBridgeEdges(nodes, edges, false);
      
      return { nodes, edges, semanticEdges, bridgeEdges };
    } catch {
      return EMPTY_GRAPH;
    }
  }, [data]);

  const retry = useCallback(() => setReloadToken((token) => token + 1), []);

  return { data, loading, error, graph, retry };
}
