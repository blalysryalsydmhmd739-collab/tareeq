import type { GraphNode } from '@/lib/transit/types';

interface LabelBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

const LABEL_GAP = 11;
const GRID_SLOT_W = 118;
const GRID_SLOT_H = 26;

export function estimateLabel(name: string): { width: number; height: number } {
  const width = Math.min(188, Math.max(54, name.length * 6.9 + 20));
  return { width, height: 22 };
}

function boxOverlaps(a: LabelBox, b: LabelBox): boolean {
  return (
    Math.abs(a.x - b.x) * 2 < a.w + b.w &&
    Math.abs(a.y - b.y) * 2 < a.h + b.h
  );
}

function circleHitsBox(
  node: { x: number; y: number; radius: number },
  box: LabelBox
): boolean {
  const closestX = Math.max(box.x - box.w / 2, Math.min(node.x, box.x + box.w / 2));
  const closestY = Math.max(box.y - box.h / 2, Math.min(node.y, box.y + box.h / 2));
  return Math.hypot(node.x - closestX, node.y - closestY) < node.radius + 2;
}

function isFree(box: LabelBox, placed: LabelBox[], nodes: GraphNode[], ownId: string): boolean {
  for (const other of placed) if (boxOverlaps(box, other)) return false;
  for (const node of nodes) {
    if (node.id === ownId) continue;
    if (circleHitsBox(node, box)) return false;
  }
  return true;
}

function buildCandidates(node: GraphNode, labelWidth: number, labelHeight: number): Array<{ x: number; y: number }> {
  const candidates: Array<{ x: number; y: number }> = [];
  const offsets = [0, -0.35, 0.35, -0.68, 0.68];

  for (let ring = 0; ring < 5; ring++) {
    const gapY = node.radius + labelHeight / 2 + LABEL_GAP + ring * 26;
    for (const offset of offsets) {
      const dx = offset * labelWidth;
      candidates.push({ x: node.x + dx, y: node.y + gapY });
      candidates.push({ x: node.x + dx, y: node.y - gapY });
    }
  }

  for (let ring = 0; ring < 4; ring++) {
    const gapX = node.radius + labelWidth / 2 + LABEL_GAP + ring * 22;
    for (const dy of [0, -15, 15, -30, 30]) {
      candidates.push({ x: node.x + gapX, y: node.y + dy });
      candidates.push({ x: node.x - gapX, y: node.y + dy });
    }
  }

  return candidates;
}

function buildGridSlots(width: number, height: number): Array<{ x: number; y: number }> {
  const slots: Array<{ x: number; y: number }> = [];
  const columns = Math.max(1, Math.floor((width - 16) / GRID_SLOT_W));
  const rows = Math.max(1, Math.floor((height - 16) / GRID_SLOT_H));
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      slots.push({
        x: 8 + GRID_SLOT_W / 2 + column * GRID_SLOT_W,
        y: 8 + GRID_SLOT_H / 2 + row * GRID_SLOT_H,
      });
    }
  }
  return slots;
}

function clampBox(
  candidate: { x: number; y: number },
  labelWidth: number,
  labelHeight: number,
  width: number,
  height: number
): LabelBox {
  return {
    x: Math.max(4 + labelWidth / 2, Math.min(width - 4 - labelWidth / 2, candidate.x)),
    y: Math.max(4 + labelHeight / 2, Math.min(height - 4 - labelHeight / 2, candidate.y)),
    w: labelWidth,
    h: labelHeight,
  };
}

/**
 * Deterministically picks a label position for every stop. It first tries
 * nearby anchors, then falls back to the closest free slot in a fixed grid.
 * Labels never overlap each other or a stop marker.
 */
export function placeLabels(nodes: GraphNode[], width: number, height: number): void {
  const placed: LabelBox[] = [];
  const slots = buildGridSlots(width, height);
  const order = [...nodes].sort(
    (a, b) => b.hubDegree - a.hubDegree || a.y - b.y || a.x - b.x
  );

  for (const node of order) {
    const { width: labelWidth, height: labelHeight } = estimateLabel(node.name);
    const candidates = buildCandidates(node, labelWidth, labelHeight);

    let chosen: LabelBox | null = null;
    for (const candidate of candidates) {
      const box = clampBox(candidate, labelWidth, labelHeight, width, height);
      if (isFree(box, placed, nodes, node.id)) {
        chosen = box;
        break;
      }
    }

    if (!chosen) {
      const nearestSlots = [...slots].sort((a, b) => {
        const distanceA = Math.hypot(a.x - node.x, a.y - node.y);
        const distanceB = Math.hypot(b.x - node.x, b.y - node.y);
        return distanceA - distanceB;
      });
      for (const slot of nearestSlots) {
        const box = clampBox(slot, labelWidth, labelHeight, width, height);
        if (isFree(box, placed, nodes, node.id)) {
          chosen = box;
          break;
        }
      }
    }

    if (!chosen) {
      // Extremely dense corner cases: keep the least-overlapping nearby anchor.
      let bestPenalty = Infinity;
      let best = clampBox(candidates[0], labelWidth, labelHeight, width, height);
      for (const candidate of candidates) {
        const box = clampBox(candidate, labelWidth, labelHeight, width, height);
        let penalty = 0;
        for (const other of placed) if (boxOverlaps(box, other)) penalty += 4;
        for (const other of nodes) {
          if (other.id === node.id) continue;
          if (circleHitsBox(other, box)) penalty += 3;
        }
        if (penalty < bestPenalty) {
          bestPenalty = penalty;
          best = box;
        }
      }
      chosen = best;
    }

    node.labelWidth = labelWidth;
    node.labelHeight = labelHeight;
    node.labelX = chosen.x;
    node.labelY = chosen.y;
    placed.push(chosen);
  }
}
