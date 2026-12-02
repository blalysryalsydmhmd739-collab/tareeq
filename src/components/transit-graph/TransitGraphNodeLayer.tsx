'use client';

import React, { memo } from 'react';
import { Accessibility } from 'lucide-react';
import {
  MODE_COLORS,
  type GraphNode,
  type TransitMode,
} from '@/lib/transit/types';

export interface NodesLayerProps {
  nodes: GraphNode[];
  activeNodeId: string | null;
  focusNodeId: string | null;
  connectedNodeIds: Set<string>;
  pathNodeIds: Set<string>;
  emphasisNodeIds: Set<string>;
  activeMode: TransitMode | 'all';
  accessibleOnly: boolean;
  isHighContrast: boolean;
  showAllLabels: boolean;
  onSelectNode: (nodeId: string) => void;
  onHoverNode: (nodeId: string | null) => void;
}

export const GraphNodesLayer = memo(function GraphNodesLayer({
  nodes,
  activeNodeId,
  focusNodeId,
  connectedNodeIds,
  pathNodeIds,
  emphasisNodeIds,
  activeMode,
  accessibleOnly,
  isHighContrast,
  showAllLabels,
  onSelectNode,
  onHoverNode,
}: NodesLayerProps) {
  const hasPath = pathNodeIds.size > 0;
  const hasEmphasis = emphasisNodeIds.size > 0;

  return (
    <g aria-label="محطات ومواقف الإسكندرية">
      {nodes.map((node) => {
        const inPath = pathNodeIds.has(node.id);
        const inEmphasis = emphasisNodeIds.has(node.id);
        const isSelected = node.id === activeNodeId;
        const connected = focusNodeId ? connectedNodeIds.has(node.id) : true;
        const modeMatches =
          activeMode === 'all' || node.lines.some((line) => line.mode === activeMode);
        const accessMatches = !accessibleOnly || node.isWheelchairAccessible;

        let opacity = 1;
        if (hasPath) opacity = inPath ? 1 : 0.15;
        else if (hasEmphasis) opacity = inEmphasis ? 1 : 0.15;
        else if (focusNodeId) opacity = connected ? 1 : 0.15;
        else if (!modeMatches || !accessMatches) opacity = 0.14;

        const primaryMode = node.lines[0]?.mode ?? 'bus';
        const accent = isHighContrast
          ? '#FACC15'
          : MODE_COLORS[primaryMode] ?? MODE_COLORS.bus;
        const isHub = node.hubDegree >= 3;
        const fill = isHighContrast ? '#000000' : isHub ? accent : '#FFFFFF';
        const innerText = isHighContrast ? '#FACC15' : isHub ? '#FFFFFF' : accent;
        const localLabelX = node.labelX - node.x;
        const localLabelY = node.labelY - node.y;
        const labelDistance = Math.hypot(localLabelX, localLabelY);
        const showLabel =
          showAllLabels ||
          node.hubDegree >= 3 ||
          isSelected ||
          node.id === focusNodeId ||
          inPath ||
          inEmphasis;

        return (
          <g
            key={node.id}
            data-graph-node="true"
            transform={`translate(${node.x}, ${node.y})`}
            role="button"
            tabIndex={0}
            aria-label={`${node.name}، ${node.hubDegree} خطوط${
              node.isWheelchairAccessible ? '، مجهز للكرسي المتحرك' : ''
            }`}
            aria-pressed={isSelected}
            style={{ opacity, cursor: 'pointer' }}
            onClick={(event) => {
              event.stopPropagation();
              onSelectNode(node.id);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onSelectNode(node.id);
              }
            }}
            onMouseEnter={() => onHoverNode(node.id)}
            onMouseLeave={() => onHoverNode(null)}
            onFocus={() => onHoverNode(node.id)}
            onBlur={() => onHoverNode(null)}
            className="outline-none"
          >
            <circle r={Math.max(24, node.radius + 11)} fill="transparent" />

            {node.isWheelchairAccessible && (
              <>
                <circle
                  r={node.radius + 7}
                  fill="none"
                  stroke={isHighContrast ? '#FACC15' : '#0EA5E9'}
                  strokeWidth={isHighContrast ? 2.6 : 1.8}
                  strokeDasharray="3.5 2.5"
                />
                <circle
                  r={node.radius + 3.5}
                  fill="none"
                  stroke={isHighContrast ? '#FACC15' : '#0EA5E9'}
                  strokeWidth={isHighContrast ? 2 : 1.3}
                />
              </>
            )}

            {(isSelected || inPath || node.id === focusNodeId) && (
              <circle
                r={node.radius + 10}
                fill="none"
                stroke={isHighContrast ? '#FACC15' : '#0F172A'}
                strokeWidth={2.6}
              />
            )}

            <circle
              r={node.radius}
              fill={fill}
              stroke={isHighContrast ? '#FACC15' : accent}
              strokeWidth={isHighContrast ? 3 : isHub ? 2.4 : 2.2}
            />

            {node.hubDegree > 0 && (
              <text
                y={4}
                textAnchor="middle"
                fontSize={node.hubDegree >= 10 ? 10 : 11}
                fontWeight={800}
                fill={innerText}
                pointerEvents="none"
              >
                {node.hubDegree}
              </text>
            )}

            {node.isWheelchairAccessible && (
              <g
                transform={`translate(${node.radius * 0.72}, ${-node.radius * 0.72})`}
                pointerEvents="none"
              >
                <circle
                  r={7}
                  fill={isHighContrast ? '#FACC15' : '#FFFFFF'}
                  stroke={isHighContrast ? '#000000' : '#0EA5E9'}
                  strokeWidth={1.2}
                />
                <Accessibility
                  x={-4}
                  y={-4}
                  width={8}
                  height={8}
                  color={isHighContrast ? '#000000' : '#0369A1'}
                  aria-hidden="true"
                />
              </g>
            )}

            {showLabel && labelDistance > node.radius + 30 && (
              <line
                x1={(localLabelX / labelDistance) * (node.radius + 2)}
                y1={(localLabelY / labelDistance) * (node.radius + 2)}
                x2={localLabelX}
                y2={localLabelY}
                stroke={isHighContrast ? '#FACC15' : '#64748B'}
                strokeWidth={1}
                strokeOpacity={0.55}
                strokeDasharray="3 3"
                pointerEvents="none"
              />
            )}

            {showLabel && (
              <g transform={`translate(${localLabelX}, ${localLabelY})`} pointerEvents="none">
                <rect
                  x={-node.labelWidth / 2}
                  y={-node.labelHeight / 2}
                  width={node.labelWidth}
                  height={node.labelHeight}
                  rx={6}
                  fill={isHighContrast ? '#000000' : '#FFFFFF'}
                  fillOpacity={isHighContrast ? 1 : 0.94}
                  stroke={isHighContrast ? '#FACC15' : isHub ? accent : '#E2E8F0'}
                  strokeWidth={isHighContrast ? 1.6 : 1}
                />
                <text
                  textAnchor="middle"
                  y={4.5}
                  fontSize={12}
                  fontWeight={isHub ? 800 : 650}
                  fill={isHighContrast ? '#FACC15' : '#0F172A'}
                >
                  {node.name}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
});
