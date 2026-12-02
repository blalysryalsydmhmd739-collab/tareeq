'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { buildTransitGraph } from '@/lib/transit/graph-layout';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type GraphEdge,
  type GraphNode,
  type TransitNetworkResponse,
} from '@/lib/transit/types';

const EMPTY_GRAPH: { nodes: GraphNode[]; edges: GraphEdge[] } = { nodes: [], edges: [] };

/**
 * Loads the live/fallback transit network and projects it into graph space.
 * The heavy layout work is memoized so pan/zoom and filtering stay at 60fps.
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
    fetch('/api/v1/transit/network')
      .then(async (response) => {
        if (!response.ok) throw new Error('network');
        return (await response.json()) as TransitNetworkResponse;
      })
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
      return buildTransitGraph(data.stops, data.lines, CANVAS_WIDTH, CANVAS_HEIGHT);
    } catch {
      return EMPTY_GRAPH;
    }
  }, [data]);

  const retry = useCallback(() => setReloadToken((token) => token + 1), []);

  return { data, loading, error, graph, retry };
}
