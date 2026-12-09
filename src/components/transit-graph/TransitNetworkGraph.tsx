'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig, useReducedMotion } from 'framer-motion';
import { useAccessibility } from '@/context/AccessibilityContext';
import { TransitGraphCanvas, type ViewTransform } from '@/components/transit-graph/TransitGraphCanvas';
import {
  TransitGraphControls,
  type TransitSearchResult,
} from '@/components/transit-graph/TransitGraphControls';
import { TransitGraphStatus } from '@/components/transit-graph/TransitGraphStatus';
import { TransitStopInspector } from '@/components/transit-graph/TransitStopInspector';
import { JourneyPlannerSidebar } from '@/components/transit-graph/JourneyPlannerSidebar';
import { useTransitNetwork } from '@/components/transit-graph/useTransitNetwork';
import { findShortestTransitPath } from '@/lib/transit/graph-layout';
import {
  edgeMatchesFilterMode,
  planJourneyOptions,
  type TransitFilterMode,
} from '@/lib/transit/journey-planner';
import { matchesArabicQuery } from '@/lib/arabic-search';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  MODE_LABELS_AR,
  ZONE_LABELS_AR,
  type TransitMode,
} from '@/lib/transit/types';

interface TransitNetworkGraphProps {
  initialStopName?: string | null;
}

export function TransitNetworkGraph({ initialStopName }: TransitNetworkGraphProps) {
  const { themeMode, reducedMotion } = useAccessibility();
  const osReducedMotion = useReducedMotion();
  const isHighContrast = themeMode === 'high_contrast';
  const isReducedMotion = reducedMotion === 'always' || osReducedMotion === true;

  const { data, loading, error, graph, retry } = useTransitNetwork();
  const [activeMode, setActiveMode] = useState<TransitMode | 'all'>('all');
  const [filterMode, setFilterMode] = useState<TransitFilterMode>('all');
  const [accessibleOnly, setAccessibleOnly] = useState(false);
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [originId, setOriginId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [selectedJourneyId, setSelectedJourneyId] = useState('fewest-transfers');
  const [mobileView, setMobileView] = useState<'planner' | 'map'>('planner');
  const [pickingEndpoint, setPickingEndpoint] = useState<'origin' | 'destination' | null>(null);
  const [isPlannerOpen, setIsPlannerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState(initialStopName ?? '');
  const [searchSelection, setSearchSelection] = useState<{ type: 'stop' | 'line'; nodeId?: string; lineId?: string } | null>(null);
  const [viewTransform, setViewTransform] = useState<ViewTransform>({ x: 0, y: 0, scale: 1 });
  const [plannerResetKey, setPlannerResetKey] = useState(0);
  const initialStopApplied = useRef(false);

  const { nodes, edges: allEdges, semanticEdges, bridgeEdges } = graph;
  const edges = useMemo(
    () => allEdges.filter((edge) => edgeMatchesFilterMode(edge, filterMode)),
    [allEdges, filterMode]
  );
  const renderEdges = useMemo(
    () => semanticEdges.filter((edge) => edgeMatchesFilterMode(edge, filterMode)),
    [semanticEdges, filterMode]
  );

  const journeyOptions = useMemo(
    () =>
      originId && destinationId
        ? planJourneyOptions(nodes, allEdges, bridgeEdges, originId, destinationId, filterMode, accessibleOnly)
        : [],
    [nodes, allEdges, bridgeEdges, originId, destinationId, filterMode, accessibleOnly]
  );

  const selectedJourney = useMemo(
    () => journeyOptions.find((j) => j.id === selectedJourneyId) ?? journeyOptions[0] ?? null,
    [journeyOptions, selectedJourneyId]
  );

  const transferNodeIds = useMemo(() => {
    const ids = new Set<string>();
    if (!selectedJourney) return ids;
    for (let i = 0; i < selectedJourney.legs.length - 1; i++) {
      const lastStop = selectedJourney.legs[i].stops[selectedJourney.legs[i].stops.length - 1];
      if (lastStop) ids.add(lastStop.id);
    }
    return ids;
  }, [selectedJourney]);

  const searchResults = useMemo<TransitSearchResult[]>(() => {
    const query = searchQuery.trim();
    if (query.length < 2) return [];

    const stops = nodes
      .filter((node) => matchesArabicQuery(node.name, query))
      .slice(0, 5)
      .map<TransitSearchResult>((node) => ({
        id: `search-stop-${node.id}`,
        type: 'stop',
        label: node.name,
        detail: `${ZONE_LABELS_AR[node.zone]} • ${node.hubDegree} خط`,
        nodeId: node.id,
      }));

    const linesByName = new Map<string, TransitSearchResult>();
    for (const edge of edges) {
      if (linesByName.has(edge.lineId)) continue;
      const haystack = `${edge.routeNumber} ${edge.lineName}`;
      if (!matchesArabicQuery(haystack, query)) continue;
      linesByName.set(edge.lineId, {
        id: `search-line-${edge.lineId}`,
        type: 'line',
        label: edge.routeNumber || edge.lineName,
        detail: `${MODE_LABELS_AR[edge.mode]} • ${edge.lineName}`,
        lineId: edge.lineId,
      });
    }

    return [...stops, ...Array.from(linesByName.values()).slice(0, 2)];
  }, [nodes, edges, searchQuery]);

  const focusNode = useCallback(
    (nodeId: string, scale = 1.9) => {
      const node = nodes.find((item) => item.id === nodeId);
      if (!node) return;
      setViewTransform({
        scale,
        x: CANVAS_WIDTH / 2 - node.x * scale,
        y: CANVAS_HEIGHT / 2 + 90 - node.y * scale,
      });
    },
    [nodes]
  );

  const focusNodes = useCallback(
    (nodeIds: string[]) => {
      const points = nodes.filter((node) => nodeIds.includes(node.id));
      if (points.length === 0) return;
      const minX = Math.min(...points.map((point) => point.x));
      const maxX = Math.max(...points.map((point) => point.x));
      const minY = Math.min(...points.map((point) => point.y));
      const maxY = Math.max(...points.map((point) => point.y));
      const scale = Math.max(
        0.65,
        Math.min(
          2.25,
          Math.min((CANVAS_WIDTH - 320) / (maxX - minX + 220), (CANVAS_HEIGHT - 260) / (maxY - minY + 220))
        )
      );
      setViewTransform({
        scale,
        x: CANVAS_WIDTH / 2 - ((minX + maxX) / 2) * scale,
        y: CANVAS_HEIGHT / 2 + 90 - ((minY + maxY) / 2) * scale,
      });
    },
    [nodes]
  );

  useEffect(() => {
    if (initialStopApplied.current || nodes.length === 0 || !initialStopName) return;
    initialStopApplied.current = true;
    const query = initialStopName?.trim() ?? '';
    const match =
      nodes.find((node) => node.id === query) ??
      nodes.find((node) => matchesArabicQuery(node.name, query));
    if (!match) return;
    setSearchQuery(match.name);
    setActiveNodeId(match.id);
    setSearchSelection({ type: 'stop', nodeId: match.id });
    focusNode(match.id);
  }, [initialStopName, nodes, focusNode]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 3) return;
    const firstStop = searchResults.find((result) => result.type === 'stop' && result.nodeId);
    if (!firstStop?.nodeId) return;
    const timer = window.setTimeout(() => {
      setSearchSelection({ type: 'stop', nodeId: firstStop.nodeId });
      focusNode(firstStop.nodeId as string, 1.75);
    }, 480);
    return () => window.clearTimeout(timer);
  }, [searchQuery, searchResults, focusNode]);

  const pathFilteredEdges = useMemo(
    () => (activeMode === 'all' ? edges : edges.filter((edge) => edge.mode === activeMode)),
    [edges, activeMode]
  );

  const path = useMemo(() => {
    if (!originId || !destinationId || originId === destinationId) return null;
    return findShortestTransitPath(nodes, pathFilteredEdges, originId, destinationId, accessibleOnly);
  }, [nodes, pathFilteredEdges, originId, destinationId, accessibleOnly]);

  const pathRequested = Boolean(originId && destinationId && originId !== destinationId);

  useEffect(() => {
    if (pathRequested || pickingEndpoint) setIsPlannerOpen(true);
  }, [pathRequested, pickingEndpoint]);

  useEffect(() => {
    if (path?.nodeIds.length) focusNodes(path.nodeIds);
  }, [path, focusNodes]);

  const emphasis = useMemo(() => {
    if (!searchSelection) return { nodeIds: [] as string[], edgeIds: [] as string[] };
    if (searchSelection.lineId) {
      const lineEdges = edges.filter((edge) => edge.lineId === searchSelection.lineId);
      const nodeIds = new Set<string>();
      for (const edge of lineEdges) {
        nodeIds.add(edge.sourceId);
        nodeIds.add(edge.targetId);
      }
      return { nodeIds: Array.from(nodeIds), edgeIds: lineEdges.map((edge) => edge.id) };
    }
    if (searchSelection.nodeId) {
      const incident = edges.filter(
        (edge) => edge.sourceId === searchSelection.nodeId || edge.targetId === searchSelection.nodeId
      );
      const nodeIds = new Set<string>([searchSelection.nodeId]);
      for (const edge of incident) {
        nodeIds.add(edge.sourceId);
        nodeIds.add(edge.targetId);
      }
      return { nodeIds: Array.from(nodeIds), edgeIds: incident.map((edge) => edge.id) };
    }
    return { nodeIds: [] as string[], edgeIds: [] as string[] };
  }, [searchSelection, edges]);

  const inspectorNode = useMemo(
    () => nodes.find((node) => node.id === activeNodeId) ?? null,
    [nodes, activeNodeId]
  );

  const handleSelectNode = (nodeId: string) => {
    if (pickingEndpoint === 'origin') {
      setOriginId(nodeId);
      if (nodeId === destinationId) setDestinationId('');
      setPickingEndpoint(null);
      setActiveNodeId(nodeId);
      return;
    }
    if (pickingEndpoint === 'destination') {
      setDestinationId(nodeId);
      if (nodeId === originId) setOriginId('');
      setPickingEndpoint(null);
      setActiveNodeId(nodeId);
      return;
    }
    setActiveNodeId(nodeId);
  };

  const handleSearchSelect = (result: TransitSearchResult) => {
    setSearchQuery(result.label);
    if (result.nodeId) {
      setSearchSelection({ type: 'stop', nodeId: result.nodeId });
      setActiveNodeId(result.nodeId);
      focusNode(result.nodeId);
      return;
    }
    if (result.lineId) {
      setSearchSelection({ type: 'line', lineId: result.lineId });
      const lineNodeIds = edges
        .filter((edge) => edge.lineId === result.lineId)
        .flatMap((edge) => [edge.sourceId, edge.targetId]);
      focusNodes(Array.from(new Set(lineNodeIds)));
    }
  };

  const handleModeChange = (mode: TransitMode | 'all') => {
    setActiveMode(mode);
    setAccessibleOnly(false);
  };

  const clearPath = () => {
    setOriginId('');
    setDestinationId('');
    setPickingEndpoint(null);
  };

  const handleReset = useCallback(() => {
    setActiveNodeId(null);
    setHoveredNodeId(null);
    setOriginId('');
    setDestinationId('');
    setSelectedJourneyId('fewest-transfers');
    setPickingEndpoint(null);
    setSearchQuery('');
    setSearchSelection(null);
    setActiveMode('all');
    setAccessibleOnly(false);
    setFilterMode('all');
    setIsPlannerOpen(false);
    setPlannerResetKey((key) => key + 1);
  }, []);

  return (
    <MotionConfig reducedMotion={isReducedMotion ? 'always' : 'user'}>
      <div className={`flex h-full min-h-0 w-full flex-col overflow-hidden ${isHighContrast ? 'bg-black' : 'bg-transparent'}`}>
        <TransitGraphControls
          nodes={nodes}
          searchQuery={searchQuery}
          onSearchQueryChange={(value) => { setSearchQuery(value); setSearchSelection(null); }}
          searchResults={searchResults}
          onSearchSelect={handleSearchSelect}
          activeMode={activeMode}
          onModeChange={handleModeChange}
          accessibleOnly={accessibleOnly}
          onToggleAccessibleOnly={() => { setAccessibleOnly((previous) => !previous); setActiveMode('all'); }}
          originId={originId}
          destinationId={destinationId}
          onOriginChange={(id) => {
            setOriginId(id);
            if (id === destinationId) setDestinationId('');
          }}
          onDestinationChange={(id) => {
            setDestinationId(id);
            if (id === originId) setOriginId('');
          }}
          onSwapEndpoints={() => {
            setOriginId(destinationId);
            setDestinationId(originId);
          }}
          pickingEndpoint={pickingEndpoint}
          onStartPicking={(endpoint) => { setPickingEndpoint(endpoint); setActiveNodeId(null); }}
          path={path}
          pathRequested={pathRequested}
          onClearPath={clearPath}
          isHighContrast={isHighContrast}
          isPlannerOpen={isPlannerOpen}
          onTogglePlanner={() => setIsPlannerOpen((previous) => !previous)}
          onClosePlanner={() => setIsPlannerOpen(false)}
        />

        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2 lg:hidden">
          <div className="grid w-full grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMobileView('planner')}
              className={`min-h-10 rounded-lg text-xs font-black ${
                mobileView === 'planner' ? 'bg-slate-900 text-white' : 'text-slate-700'
              }`}
            >
              مخطط الرحلة
            </button>
            <button
              type="button"
              onClick={() => setMobileView('map')}
              className={`min-h-10 rounded-lg text-xs font-black ${
                mobileView === 'map' ? 'bg-slate-900 text-white' : 'text-slate-700'
              }`}
            >
              الخريطة التفاعلية
            </button>
          </div>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[380px_1fr]">
          <div className={`${mobileView === 'planner' ? 'block' : 'hidden'} min-h-0 lg:block`}>
            <JourneyPlannerSidebar
              key={plannerResetKey}
              nodes={nodes}
              originId={originId}
              destinationId={destinationId}
              filterMode={filterMode}
              accessibleOnly={accessibleOnly}
              journeyOptions={journeyOptions}
              selectedJourneyId={selectedJourney?.id ?? selectedJourneyId}
              isHighContrast={isHighContrast}
              onChangeOrigin={(id) => {
                setOriginId(id);
                if (id === destinationId) setDestinationId('');
              }}
              onChangeDestination={(id) => {
                setDestinationId(id);
                if (id === originId) setOriginId('');
              }}
              onSwapEndpoints={() => {
                setOriginId(destinationId);
                setDestinationId(originId);
              }}
              onChangeFilterMode={setFilterMode}
              onToggleAccessibleOnly={() => setAccessibleOnly((prev) => !prev)}
              onSelectJourney={(id) => {
                setSelectedJourneyId(id);
                const opt = journeyOptions.find((j) => j.id === id);
                if (opt) focusNodes(opt.nodeIds);
              }}
              onFocusSegment={(segIds) => {
                focusNodes(segIds);
                setMobileView('map');
              }}
              onClearJourney={clearPath}
            />
          </div>

          <div className={`${mobileView === 'map' ? 'block' : 'hidden'} relative min-h-0 overflow-hidden lg:block`}>
            <TransitGraphCanvas
              nodes={nodes}
              edges={renderEdges}
              activeNodeId={activeNodeId}
              hoveredNodeId={hoveredNodeId}
              pathNodeIds={selectedJourney?.nodeIds ?? path?.nodeIds ?? []}
              pathEdgeIds={selectedJourney?.edgeIds ?? path?.edgeIds ?? []}
              emphasisNodeIds={emphasis.nodeIds}
              emphasisEdgeIds={emphasis.edgeIds}
              activeMode={activeMode}
              accessibleOnly={accessibleOnly}
              isHighContrast={isHighContrast}
              isReducedMotion={isReducedMotion}
              journeyOriginId={originId || undefined}
              journeyDestId={destinationId || undefined}
              transferNodeIds={transferNodeIds}
              viewTransform={viewTransform}
              onViewTransformChange={setViewTransform}
              onSelectNode={handleSelectNode}
              onHoverNode={setHoveredNodeId}
              onReset={handleReset}
            />

          {!isPlannerOpen && !inspectorNode && (
            <TransitGraphStatus
              loading={loading}
              error={error}
              isEmpty={nodes.length === 0}
              source={data?.source ?? null}
              onRetry={retry}
              isHighContrast={isHighContrast}
              path={path}
              onOpenPathDetails={() => setIsPlannerOpen(true)}
              onClearPath={clearPath}
            />
          )}

          <TransitStopInspector
            node={inspectorNode}
            onClose={() => setActiveNodeId(null)}
            onSetOrigin={(id) => {
              setOriginId(id);
              if (id === destinationId) setDestinationId('');
              focusNode(id);
            }}
            onSetDestination={(id) => {
              setDestinationId(id);
              if (id === originId) setOriginId('');
              focusNode(id);
            }}
            isHighContrast={isHighContrast}
          />
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
