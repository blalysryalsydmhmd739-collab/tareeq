'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type GraphEdge,
  type GraphNode,
  type TransitMode,
} from '@/lib/transit/types';
import { computeSemanticZoomVisibility } from '@/lib/transit/semantic-zoom';
import {
  GraphDefs,
  GraphEdgesLayer,
  GraphZonesLayer,
} from '@/components/transit-graph/TransitGraphLayers';
import { GraphNodesLayer } from '@/components/transit-graph/TransitGraphNodeLayer';
import {
  TransitGraphLegend,
  TransitGraphZoomControls,
} from '@/components/transit-graph/TransitGraphChrome';

export interface ViewTransform {
  x: number;
  y: number;
  scale: number;
}

interface TransitGraphCanvasProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  activeNodeId: string | null;
  hoveredNodeId: string | null;
  pathNodeIds: string[];
  pathEdgeIds: string[];
  emphasisNodeIds: string[];
  emphasisEdgeIds: string[];
  activeMode: TransitMode | 'all';
  accessibleOnly: boolean;
  isHighContrast: boolean;
  isReducedMotion: boolean;
  journeyOriginId?: string;
  journeyDestId?: string;
  transferNodeIds?: Set<string>;
  viewTransform: ViewTransform;
  onViewTransformChange: React.Dispatch<React.SetStateAction<ViewTransform>>;
  onSelectNode: (nodeId: string) => void;
  onHoverNode: (nodeId: string | null) => void;
  onReset: () => void;
}

const MIN_SCALE = 0.55;
const MAX_SCALE = 3.2;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function TransitGraphCanvas({
  nodes,
  edges,
  activeNodeId,
  hoveredNodeId,
  pathNodeIds,
  pathEdgeIds,
  emphasisNodeIds,
  emphasisEdgeIds,
  activeMode,
  accessibleOnly,
  isHighContrast,
  isReducedMotion,
  journeyOriginId,
  journeyDestId,
  transferNodeIds,
  viewTransform,
  onViewTransformChange,
  onSelectNode,
  onHoverNode,
  onReset,
}: TransitGraphCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const panStartRef = useRef({ x: 0, y: 0, clientX: 0, clientY: 0 });
  const pinchStartRef = useRef<{ distance: number; scale: number; anchorX: number; anchorY: number; x: number; y: number } | null>(null);
  const viewTransformRef = useRef(viewTransform);
  const viewAnimationRef = useRef<number | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const focusNodeId = hoveredNodeId ?? activeNodeId;
  viewTransformRef.current = viewTransform;

  const connectedEdgeIds = useMemo(() => {
    const ids = new Set<string>();
    if (!focusNodeId) return ids;
    for (const edge of edges) {
      if (edge.sourceId === focusNodeId || edge.targetId === focusNodeId) ids.add(edge.id);
    }
    return ids;
  }, [edges, focusNodeId]);

  const connectedNodeIds = useMemo(() => {
    const ids = new Set<string>();
    if (!focusNodeId) return ids;
    ids.add(focusNodeId);
    for (const edge of edges) {
      if (edge.sourceId === focusNodeId) ids.add(edge.targetId);
      if (edge.targetId === focusNodeId) ids.add(edge.sourceId);
    }
    return ids;
  }, [edges, focusNodeId]);

  const pathNodeSet = useMemo(() => new Set(pathNodeIds), [pathNodeIds]);
  const pathEdgeSet = useMemo(() => new Set(pathEdgeIds), [pathEdgeIds]);
  const emphasisNodeSet = useMemo(() => new Set(emphasisNodeIds), [emphasisNodeIds]);
  const emphasisEdgeSet = useMemo(() => new Set(emphasisEdgeIds), [emphasisEdgeIds]);

  const overrideNodeIds = useMemo(() => {
    const ids = new Set<string>(emphasisNodeIds);
    for (const nodeId of pathNodeIds) ids.add(nodeId);
    if (activeNodeId) ids.add(activeNodeId);
    if (hoveredNodeId) ids.add(hoveredNodeId);
    if (journeyOriginId) ids.add(journeyOriginId);
    if (journeyDestId) ids.add(journeyDestId);
    return ids;
  }, [
    emphasisNodeIds,
    pathNodeIds,
    activeNodeId,
    hoveredNodeId,
    journeyOriginId,
    journeyDestId,
  ]);

  const semanticVisibility = useMemo(
    () =>
      computeSemanticZoomVisibility({
        nodes,
        edges,
        scale: viewTransform.scale,
        overrideNodeIds,
        pathEdgeIds: pathEdgeSet,
        emphasisEdgeIds: emphasisEdgeSet,
      }),
    [nodes, edges, viewTransform.scale, overrideNodeIds, pathEdgeSet, emphasisEdgeSet]
  );

  // Calculate visible viewport bounds for label culling
  const viewportBounds = useMemo(() => {
    const { x, y, scale } = viewTransform;
    // Convert screen dimensions to SVG coordinates
    const screenWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const screenHeight = typeof window !== 'undefined' ? window.innerHeight : 800;
    
    // Calculate the visible area in SVG coordinates
    const svgWidth = CANVAS_WIDTH;
    const svgHeight = CANVAS_HEIGHT;
    const aspectRatio = svgWidth / svgHeight;
    const screenAspect = screenWidth / screenHeight;
    
    // Determine actual SVG viewport dimensions
    let viewBoxWidth: number, viewBoxHeight: number;
    if (screenAspect > aspectRatio) {
      // Screen wider than SVG - height constrained
      viewBoxHeight = svgHeight;
      viewBoxWidth = svgHeight * screenAspect;
    } else {
      // Screen taller than SVG - width constrained
      viewBoxWidth = svgWidth;
      viewBoxHeight = svgWidth / screenAspect;
    }
    
    // Apply inverse transform to get world coordinates
    const minX = -x / scale;
    const minY = -y / scale;
    const maxX = minX + viewBoxWidth / scale;
    const maxY = minY + viewBoxHeight / scale;
    
    return { minX, minY, maxX, maxY };
  }, [viewTransform]);

  const cancelViewAnimation = useCallback(() => {
    if (viewAnimationRef.current !== null) {
      cancelAnimationFrame(viewAnimationRef.current);
      viewAnimationRef.current = null;
    }
  }, []);

  const animateToTransform = useCallback(
    (target: ViewTransform) => {
      cancelViewAnimation();
      if (isReducedMotion) {
        onViewTransformChange(target);
        return;
      }
      const from = viewTransformRef.current;
      const start = performance.now();
      const duration = 320;
      const step = (now: number) => {
        const progress = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        onViewTransformChange({
          x: from.x + (target.x - from.x) * eased,
          y: from.y + (target.y - from.y) * eased,
          scale: from.scale + (target.scale - from.scale) * eased,
        });
        if (progress < 1) {
          viewAnimationRef.current = requestAnimationFrame(step);
        } else {
          viewAnimationRef.current = null;
        }
      };
      viewAnimationRef.current = requestAnimationFrame(step);
    },
    [cancelViewAnimation, isReducedMotion, onViewTransformChange]
  );

  const zoomBy = useCallback(
    (factor: number) => {
      cancelViewAnimation();
      onViewTransformChange((previous) => {
        const scale = clamp(previous.scale * factor, MIN_SCALE, MAX_SCALE);
        const ratio = scale / previous.scale;
        return {
          scale,
          x: CANVAS_WIDTH / 2 - (CANVAS_WIDTH / 2 - previous.x) * ratio,
          y: CANVAS_HEIGHT / 2 - (CANVAS_HEIGHT / 2 - previous.y) * ratio,
        };
      });
    },
    [cancelViewAnimation, onViewTransformChange]
  );

  const computeFitTransform = useCallback((): ViewTransform => {
    if (nodes.length === 0) {
      return { x: 0, y: 0, scale: 1 };
    }
    const padX = 60;
    const padY = 50;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const node of nodes) {
      minX = Math.min(minX, node.x - node.radius, node.labelX - node.labelWidth / 2);
      maxX = Math.max(maxX, node.x + node.radius, node.labelX + node.labelWidth / 2);
      minY = Math.min(minY, node.y - node.radius, node.labelY - node.labelHeight / 2);
      maxY = Math.max(maxY, node.y + node.radius, node.labelY + node.labelHeight / 2);
    }
    const width = Math.max(maxX - minX, 1);
    const height = Math.max(maxY - minY, 1);
    const scale = clamp(
      Math.min((CANVAS_WIDTH - 2 * padX) / width, (CANVAS_HEIGHT - 2 * padY) / height),
      MIN_SCALE,
      1.2
    );
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    return {
      scale,
      x: CANVAS_WIDTH / 2 - centerX * scale,
      y: CANVAS_HEIGHT / 2 - centerY * scale,
    };
  }, [nodes]);

  const fitGraph = useCallback(
    (animated = false) => {
      const target = computeFitTransform();
      if (animated) animateToTransform(target);
      else onViewTransformChange(target);
    },
    [animateToTransform, computeFitTransform, onViewTransformChange]
  );

  const handleReset = useCallback(() => {
    onReset();
    fitGraph(true);
  }, [fitGraph, onReset]);

  useEffect(() => () => cancelViewAnimation(), [cancelViewAnimation]);

  const hasFittedRef = useRef(false);
  useEffect(() => {
    if (nodes.length === 0) {
      hasFittedRef.current = false;
      return;
    }
    if (hasFittedRef.current) return;
    hasFittedRef.current = true;
    fitGraph();
  }, [nodes, fitGraph]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      zoomBy(event.deltaY < 0 ? 1.13 : 0.885);
    };
    svg.addEventListener('wheel', handleWheel, { passive: false });
    return () => svg.removeEventListener('wheel', handleWheel);
  }, [zoomBy]);

  const clientToCanvas = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const pixelsPerUnit = Math.min(rect.width / CANVAS_WIDTH, rect.height / CANVAS_HEIGHT) || 1;
    const offsetX = (rect.width - CANVAS_WIDTH * pixelsPerUnit) / 2;
    const offsetY = (rect.height - CANVAS_HEIGHT * pixelsPerUnit) / 2;
    return {
      x: (clientX - rect.left - offsetX) / pixelsPerUnit,
      y: (clientY - rect.top - offsetY) / pixelsPerUnit,
    };
  }, []);

  const handlePointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return;
    if ((event.target as Element).closest('[data-graph-node="true"]')) return;
    cancelViewAnimation();

    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    svgRef.current?.setPointerCapture(event.pointerId);

    if (pointersRef.current.size === 1) {
      setIsPanning(true);
      panStartRef.current = {
        x: viewTransform.x,
        y: viewTransform.y,
        clientX: event.clientX,
        clientY: event.clientY,
      };
    } else if (pointersRef.current.size === 2) {
      const [first, second] = Array.from(pointersRef.current.values());
      const centerX = (first.x + second.x) / 2;
      const centerY = (first.y + second.y) / 2;
      pinchStartRef.current = {
        distance: Math.hypot(first.x - second.x, first.y - second.y) || 1,
        scale: viewTransform.scale,
        anchorX: clientToCanvas(centerX, centerY).x,
        anchorY: clientToCanvas(centerX, centerY).y,
        x: viewTransform.x,
        y: viewTransform.y,
      };
    }
  };

  const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointersRef.current.size >= 2 && pinchStartRef.current) {
      const [first, second] = Array.from(pointersRef.current.values());
      const distance = Math.hypot(first.x - second.x, first.y - second.y) || 1;
      const pinch = pinchStartRef.current;
      const nextScale = clamp(pinch.scale * (distance / pinch.distance), MIN_SCALE, MAX_SCALE);
      const ratio = nextScale / pinch.scale;
      onViewTransformChange({
        scale: nextScale,
        x: pinch.anchorX - (pinch.anchorX - pinch.x) * ratio,
        y: pinch.anchorY - (pinch.anchorY - pinch.y) * ratio,
      });
      return;
    }

    if (!isPanning) return;
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const pixelsPerUnit = Math.min(rect.width / CANVAS_WIDTH, rect.height / CANVAS_HEIGHT) || 1;
    onViewTransformChange((previous) => ({
      ...previous,
      x: panStartRef.current.x + (event.clientX - panStartRef.current.clientX) / pixelsPerUnit,
      y: panStartRef.current.y + (event.clientY - panStartRef.current.clientY) / pixelsPerUnit,
    }));
  };

  const endPointer = (event: React.PointerEvent<SVGSVGElement>) => {
    pointersRef.current.delete(event.pointerId);
    if (pointersRef.current.size < 2) pinchStartRef.current = null;
    if (pointersRef.current.size === 0) setIsPanning(false);
    try {
      svgRef.current?.releasePointerCapture(event.pointerId);
    } catch {
      // Pointer may already be released by the browser.
    }
  };

  return (
    <div className="relative h-full w-full overflow-hidden">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        className={`h-full w-full touch-none select-none ${
          isPanning ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        role="group"
        aria-label="خريطة شبكة مواصلات الإسكندرية التفاعلية"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
      >
        <GraphDefs isHighContrast={isHighContrast} />
        <g transform={`translate(${viewTransform.x}, ${viewTransform.y}) scale(${viewTransform.scale})`}>
          <GraphZonesLayer isHighContrast={isHighContrast} />
          <GraphEdgesLayer
            edges={edges}
            visibleEdgeIds={semanticVisibility.visibleEdgeIds}
            focusNodeId={focusNodeId}
            connectedEdgeIds={connectedEdgeIds}
            pathEdgeIds={pathEdgeSet}
            emphasisEdgeIds={emphasisEdgeSet}
            activeMode={activeMode}
            accessibleOnly={accessibleOnly}
            isHighContrast={isHighContrast}
            isReducedMotion={isReducedMotion}
          />
          <GraphNodesLayer
            nodes={nodes}
            scale={viewTransform.scale}
            visibleTier={semanticVisibility.visibleTier}
            visibleNodeIds={semanticVisibility.visibleNodeIds}
            activeNodeId={activeNodeId}
            focusNodeId={focusNodeId}
            connectedNodeIds={connectedNodeIds}
            pathNodeIds={pathNodeSet}
            emphasisNodeIds={emphasisNodeSet}
            activeMode={activeMode}
            accessibleOnly={accessibleOnly}
            isHighContrast={isHighContrast}
            isReducedMotion={isReducedMotion}
            journeyOriginId={journeyOriginId}
            journeyDestId={journeyDestId}
            transferNodeIds={transferNodeIds}
            viewportBounds={viewportBounds}
            onSelectNode={onSelectNode}
            onHoverNode={onHoverNode}
          />
        </g>
      </svg>

      <TransitGraphZoomControls
        onZoomIn={() => zoomBy(1.2)}
        onZoomOut={() => zoomBy(0.83)}
        onFit={() => fitGraph()}
        onReset={handleReset}
        isHighContrast={isHighContrast}
      />
      <TransitGraphLegend isHighContrast={isHighContrast} />
    </div>
  );
}
