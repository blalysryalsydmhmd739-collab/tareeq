'use client';

import React, { memo } from 'react';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  MODE_COLORS,
  MODE_HIGH_CONTRAST_COLORS,
  ZONE_LABELS_AR,
  type GraphEdge,
  type TransitMode,
} from '@/lib/transit/types';

interface VisualStateProps {
  isHighContrast: boolean;
  isReducedMotion: boolean;
}

export const GraphDefs = memo(function GraphDefs({
  isHighContrast,
}: {
  isHighContrast: boolean;
}) {
  const modes: TransitMode[] = ['tram', 'bus', 'minibus', 'microbus'];
  return (
    <defs>
      <pattern id="transit-dots" width="28" height="28" patternUnits="userSpaceOnUse">
        <circle cx="1.5" cy="1.5" r="1" fill={isHighContrast ? '#3f3f46' : '#cbd5e1'} />
      </pattern>
      {modes.map((mode) => (
        <marker
          key={mode}
          id={`transit-arrow-${mode}`}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          markerUnits="userSpaceOnUse"
          orient="auto"
        >
          <path
            d="M 0 1.6 L 9.5 5 L 0 8.4 z"
            fill={isHighContrast ? MODE_HIGH_CONTRAST_COLORS[mode] : MODE_COLORS[mode]}
          />
        </marker>
      ))}
    </defs>
  );
});

export const GraphZonesLayer = memo(function GraphZonesLayer({
  isHighContrast,
}: {
  isHighContrast: boolean;
}) {
  const zones = [
    { id: 'west', start: 0, end: CANVAS_WIDTH * 0.3, fill: '#f0fdfa', stroke: '#99f6e4' },
    {
      id: 'central',
      start: CANVAS_WIDTH * 0.3,
      end: CANVAS_WIDTH * 0.57,
      fill: '#f8fafc',
      stroke: '#cbd5e1',
    },
    { id: 'east', start: CANVAS_WIDTH * 0.57, end: CANVAS_WIDTH, fill: '#fffbeb', stroke: '#fde68a' },
  ] as const;

  return (
    <g aria-hidden="true">
      <rect width={CANVAS_WIDTH} height={CANVAS_HEIGHT} fill={isHighContrast ? '#09090b' : '#F8FAFC'} />
      <rect width={CANVAS_WIDTH} height={CANVAS_HEIGHT} fill="url(#transit-dots)" />
      {/* Mediterranean Sea Top Band */}
      <path
        d={`M 8 10 L ${CANVAS_WIDTH - 8} 10 L ${CANVAS_WIDTH - 8} 58 Q ${CANVAS_WIDTH * 0.75} 70 ${CANVAS_WIDTH * 0.5} 58 T 8 58 Z`}
        fill={isHighContrast ? '#0f172a' : '#e0f2fe'}
        stroke={isHighContrast ? '#38bdf8' : '#7dd3fc'}
        strokeWidth={2}
      />
      <text
        x={CANVAS_WIDTH / 2}
        y={34}
        textAnchor="middle"
        fontSize={16}
        fontWeight={900}
        fill={isHighContrast ? '#38bdf8' : '#0369a1'}
      >
        البحر المتوسط (غرب ← شرق)
      </text>
      {zones.map((zone) => (
        <g key={zone.id}>
          <rect
            x={zone.start + 8}
            y={74}
            width={zone.end - zone.start - 16}
            height={CANVAS_HEIGHT - 84}
            rx={28}
            fill={isHighContrast ? '#09090b' : zone.fill}
            fillOpacity={isHighContrast ? 1 : 0.62}
            stroke={isHighContrast ? '#3f3f46' : zone.stroke}
            strokeWidth={1.2}
            strokeDasharray="6 5"
          />
          <text
            x={(zone.start + zone.end) / 2}
            y={104}
            textAnchor="middle"
            fontSize={15}
            fontWeight={800}
            fill={isHighContrast ? '#FACC15' : '#64748b'}
            opacity={isHighContrast ? 1 : 0.85}
          >
            {ZONE_LABELS_AR[zone.id]}
          </text>
        </g>
      ))}
    </g>
  );
});

interface EdgesLayerProps extends VisualStateProps {
  edges: GraphEdge[];
  visibleEdgeIds: Set<string>;
  focusNodeId: string | null;
  connectedEdgeIds: Set<string>;
  pathEdgeIds: Set<string>;
  emphasisEdgeIds: Set<string>;
  activeMode: TransitMode | 'all';
  accessibleOnly: boolean;
}

export const GraphEdgesLayer = memo(function GraphEdgesLayer({
  edges,
  visibleEdgeIds,
  focusNodeId,
  connectedEdgeIds,
  pathEdgeIds,
  emphasisEdgeIds,
  activeMode,
  accessibleOnly,
  isHighContrast,
  isReducedMotion,
}: EdgesLayerProps) {
  const hasPath = pathEdgeIds.size > 0;
  const hasEmphasis = emphasisEdgeIds.size > 0;
  const transition = isReducedMotion ? 'none' : 'opacity 220ms ease';

  return (
    <g role="group" aria-label="خطوط ومسارات المواصلات">
      {edges.map((edge) => {
        const isVisible = visibleEdgeIds.has(edge.id);
        const inPath = pathEdgeIds.has(edge.id);
        const inEmphasis = emphasisEdgeIds.has(edge.id);
        const connected = focusNodeId ? connectedEdgeIds.has(edge.id) : true;
        const modeMatches = activeMode === 'all' || edge.mode === activeMode;
        const accessMatches = !accessibleOnly || edge.isWheelchairAccessible;

        let opacity = 0.78;
        if (hasPath) opacity = inPath ? 1 : 0.12;
        else if (hasEmphasis) opacity = inEmphasis ? 1 : 0.12;
        else if (focusNodeId) opacity = connected ? 1 : 0.12;
        else if (!modeMatches || !accessMatches) opacity = 0.12;

        const isMicrobus = edge.mode === 'microbus';
        const baseWidth = 4;
        const strokeWidth = inPath || (connected && focusNodeId) ? 6.5 : baseWidth;
        const color = isHighContrast
          ? MODE_HIGH_CONTRAST_COLORS[edge.mode]
          : MODE_COLORS[edge.mode];

        return (
          <g
            key={edge.id}
            data-edge-id={edge.id}
            data-edge-lod={edge.lodTier ?? 3}
            data-edge-source={edge.sourceId}
            data-edge-target={edge.targetId}
            data-visible={isVisible ? 'true' : 'false'}
            aria-hidden={!isVisible}
            style={{
              opacity: isVisible ? 1 : 0,
              pointerEvents: isVisible ? 'auto' : 'none',
              transition,
            }}
          >
            {(isHighContrast || inPath) && (
              <path
                d={edge.pathD}
                fill="none"
                stroke={inPath ? '#ffffff' : '#ffffff'}
                strokeWidth={inPath ? 11 : strokeWidth + 5}
                strokeOpacity={inPath ? 1 : connected ? 1 : 0}
                strokeLinecap="round"
              />
            )}
            <path
              d={edge.pathD}
              fill="none"
              stroke={color}
              strokeWidth={strokeWidth}
              strokeOpacity={opacity}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={inPath ? '12 7' : isMicrobus ? '10 5' : undefined}
              markerEnd={`url(#transit-arrow-${edge.mode})`}
              className={inPath && !isReducedMotion ? 'transit-flow-line' : undefined}
              style={{ paintOrder: 'stroke fill' }}
            />
          </g>
        );
      })}
    </g>
  );
});
