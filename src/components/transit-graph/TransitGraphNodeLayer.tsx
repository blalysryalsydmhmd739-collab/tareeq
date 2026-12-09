'use client';

import React, { memo } from 'react';
import { Accessibility } from 'lucide-react';
import {
  MODE_COLORS,
  type GraphNode,
  type TransitMode,
  type TransitTier,
} from '@/lib/transit/types';
import { shouldShowNodeLabel } from '@/lib/transit/semantic-zoom';

export interface NodesLayerProps {
  nodes: GraphNode[];
  scale: number;
  visibleTier: TransitTier;
  visibleNodeIds: Set<string>;
  activeNodeId: string | null;
  focusNodeId: string | null;
  connectedNodeIds: Set<string>;
  pathNodeIds: Set<string>;
  emphasisNodeIds: Set<string>;
  activeMode: TransitMode | 'all';
  accessibleOnly: boolean;
  isHighContrast: boolean;
  isReducedMotion: boolean;
  journeyOriginId?: string;
  journeyDestId?: string;
  transferNodeIds?: Set<string>;
  viewportBounds?: { minX: number; minY: number; maxX: number; maxY: number };
  onSelectNode: (nodeId: string) => void;
  onHoverNode: (nodeId: string | null) => void;
}

/**
 * Check if a node's label is within the visible viewport bounds (with margin).
 * Used for viewport culling to keep SVG DOM count < 700 elements.
 */
function isNodeInViewport(
  node: GraphNode,
  bounds: { minX: number; minY: number; maxX: number; maxY: number } | undefined,
  margin = 100
): boolean {
  if (!bounds) return true; // No culling if bounds not provided
  
  return (
    node.x >= bounds.minX - margin &&
    node.x <= bounds.maxX + margin &&
    node.y >= bounds.minY - margin &&
    node.y <= bounds.maxY + margin
  );
}

export const GraphNodesLayer = memo(function GraphNodesLayer({
  nodes,
  scale,
  visibleTier,
  visibleNodeIds,
  activeNodeId,
  focusNodeId,
  connectedNodeIds,
  pathNodeIds,
  emphasisNodeIds,
  activeMode,
  accessibleOnly,
  isHighContrast,
  isReducedMotion,
  journeyOriginId,
  journeyDestId,
  transferNodeIds,
  viewportBounds,
  onSelectNode,
  onHoverNode,
}: NodesLayerProps) {
  const hasPath = pathNodeIds.size > 0;
  const hasEmphasis = emphasisNodeIds.size > 0;
  const transition = isReducedMotion ? 'none' : 'opacity 220ms ease, transform 220ms ease';

  return (
    <g role="group" aria-label="محطات ومواقف الإسكندرية">
      {nodes.map((node) => {
        const isVisible = visibleNodeIds.has(node.id);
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
        const fill = isHighContrast ? '#000000' : accent;
        const stroke = isHighContrast ? '#FACC15' : '#FFFFFF';
        const strokeWidth = 3;
        const innerText = isHighContrast ? '#FACC15' : '#FFFFFF';
        const localLabelX = node.labelX - node.x;
        const localLabelY = node.labelY - node.y;
        const inViewport = isNodeInViewport(node, viewportBounds, 150);
        const shouldRenderLabel =
          isVisible &&
          inViewport &&
          (isSelected ||
            inPath ||
            inEmphasis ||
            shouldShowNodeLabel(node.tier, scale));
        const showHiddenChildrenBadge =
          node.tier <= 2 && node.hiddenChildCount > 0 && visibleTier < 3;

        return (
          <g
            key={node.id}
            data-graph-node="true"
            data-node-id={node.id}
            data-tier={node.tier}
            transform={`translate(${node.x}, ${node.y})`}
            role="button"
            tabIndex={isVisible ? 0 : -1}
            aria-hidden={!isVisible}
            aria-label={`${node.name}، ${node.hubDegree} خطوط${
              node.isWheelchairAccessible ? '، مجهز للكرسي المتحرك' : ''
            }`}
            aria-pressed={isSelected}
            style={{
              opacity: isVisible ? opacity : 0,
              cursor: isVisible ? 'pointer' : 'default',
              pointerEvents: isVisible ? 'auto' : 'none',
              transition,
            }}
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
            <g
              style={{
                transform: isVisible ? 'scale(1)' : 'scale(0.72)',
                transformOrigin: '0 0',
                transition: isReducedMotion ? 'none' : 'transform 220ms ease',
              }}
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
                stroke={stroke}
                strokeWidth={strokeWidth}
              />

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

              {showHiddenChildrenBadge && (
                <g
                  transform={`translate(${node.radius + 12}, ${-node.radius - 8})`}
                  pointerEvents="none"
                  aria-hidden="true"
                >
                  <circle
                    r={10}
                    fill={isHighContrast ? '#000000' : '#0F172A'}
                    stroke={isHighContrast ? '#FACC15' : '#FFFFFF'}
                    strokeWidth={1.4}
                  />
                  <text
                    y={3.5}
                    textAnchor="middle"
                    fontSize={9}
                    fontWeight={900}
                    fill={isHighContrast ? '#FACC15' : '#FFFFFF'}
                  >
                    +{node.hiddenChildCount}
                  </text>
                </g>
              )}

              {shouldRenderLabel && (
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
          </g>
        );
      })}
    </g>
  );
});
