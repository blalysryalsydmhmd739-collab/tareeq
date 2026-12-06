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
  journeyOriginId?: string;
  journeyDestId?: string;
  transferNodeIds?: Set<string>;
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
  journeyOriginId,
  journeyDestId,
  transferNodeIds,
  onSelectNode,
  onHoverNode,
}: NodesLayerProps) {
  const hasPath = pathNodeIds.size > 0;
  const hasEmphasis = emphasisNodeIds.size > 0;

  return (
    <g role="group" aria-label="محطات ومواقف الإسكندرية">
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
        const fill = isHighContrast ? '#000000' : '#FFFFFF';
        const stroke = isHighContrast ? '#FACC15' : isHub ? '#0F172A' : '#475569';
        const strokeWidth = isHub ? 3.5 : 2.5;
        const innerText = isHighContrast ? '#FACC15' : isHub ? accent : '#475569';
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

            {isHub ? (
              <rect
                x={-16}
                y={-10}
                width={32}
                height={20}
                rx={10}
                fill={isHighContrast ? '#000000' : '#ffffff'}
                stroke={stroke}
                strokeWidth={3}
              />
            ) : (
              <circle
                r={node.radius}
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
              />
            )}

            {node.id === journeyOriginId && (
              <g transform="translate(0, -28)" pointerEvents="none">
                <rect x={-26} y={-11} width={52} height={20} rx={10} fill="#059669" />
                <text y={3} textAnchor="middle" fontSize={11} fontWeight={900} fill="#ffffff">
                  البداية
                </text>
              </g>
            )}
            {node.id === journeyDestId && (
              <g transform="translate(0, -28)" pointerEvents="none">
                <rect x={-26} y={-11} width={52} height={20} rx={10} fill="#e11d48" />
                <text y={3} textAnchor="middle" fontSize={11} fontWeight={900} fill="#ffffff">
                  الوجهة
                </text>
              </g>
            )}
            {transferNodeIds?.has(node.id) &&
              node.id !== journeyOriginId &&
              node.id !== journeyDestId && (
                <g transform="translate(0, -28)" pointerEvents="none">
                  <rect x={-32} y={-11} width={64} height={20} rx={10} fill="#d97706" />
                  <text y={3} textAnchor="middle" fontSize={11} fontWeight={900} fill="#ffffff">
                    تحويل هنا
                  </text>
                </g>
              )}

            {isHub && node.hubDegree > 0 && (
              <text
                y={4}
                textAnchor="middle"
                fontSize={node.hubDegree >= 10 ? 9 : 10}
                fontWeight={700}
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
                <text
                  textAnchor="middle"
                  y={4.5}
                  fontSize={14}
                  fontWeight={700}
                  fontFamily="Cairo, sans-serif"
                  fill="#FFFFFF"
                  stroke="#FFFFFF"
                  strokeWidth={4}
                  paintOrder="stroke"
                  style={{ paintOrder: 'stroke fill' }}
                >
                  {node.name}
                </text>
                <text
                  textAnchor="middle"
                  y={4.5}
                  fontSize={14}
                  fontWeight={700}
                  fontFamily="Cairo, sans-serif"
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
