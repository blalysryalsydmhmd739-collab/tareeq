import {
  normalizeStopName,
  simplifyStopName,
} from '@/lib/transit/graph-normalize';
import type {
  GraphEdge,
  GraphNode,
  TransitTier,
} from '@/lib/transit/types';

/** 
 * Tier 2 stops appear once the graph is zoomed to at least this scale.
 * Responsive: lower threshold (0.65) on mobile (<768px) for better discoverability.
 */
export const TIER_2_MIN_SCALE = typeof window !== 'undefined' && window.innerWidth < 768 ? 0.65 : 0.8;
/** Tier 3 feeder stops appear once the graph is zoomed to at least this scale. */
export const TIER_3_MIN_SCALE = 1.25;
/** Tier 2 labels appear once the graph is zoomed to at least this scale. */
export const TIER_2_LABEL_MIN_SCALE = 0.95;

/**
 * Mega-hubs and primary interchanges. These stay visible at the default fit
 * zoom so the city-wide backbone is readable before any zooming.
 */
const TIER_1_KEYS = new Set([
  'مصر',
  'الرمل',
  'المنشيه',
  'سيدي جابر',
  'سموحه',
  'فيكتوريا',
  'المندره',
  'الورديان',
  'محرم بك',
  'البيطاش',
]);

/**
 * Fine-grained neighbourhood and coastal feeder stops. These are hidden until
 * the user zooms in far enough to inspect a district.
 */
const TIER_3_KEYS = new Set([
  'مصطفي كامل',
  'الطابيه',
  'سبورتنج',
  'فلمنج',
  'جليم',
  'الازاريطه',
  'كامب شيزار',
  'سبورتنج الصغري',
  'سيدي جابر الشيخ',
  'كليوباترا',
  'الجامعه',
  'ثروت',
  'السرايا',
  'الفنون الجميله',
  'صفر',
  'المعموره الشاطئ',
  'راس التين',
  'الانفوشي',
  'كوبري النزهه',
  'جرين بلازا',
  'ميدان فيكتور عمانويل',
  'كفر عبده',
  'ونجت',
  'ميرامار',
  'ابو يوسف',
  'راغب',
  'غيط العنب',
  'الحضره',
]);

/**
 * Explicit feeder-to-hub links. The values are normalized hub keys, not
 * database IDs, so this keeps working for fallback and synthetic stops.
 */
const FEEDER_PARENT_BY_KEY = new Map<string, string>([
  ['مصطفي كامل', 'سيدي جابر'],
  ['الطابيه', 'ابو قير'],
  ['سبورتنج', 'سيدي جابر'],
  ['فلمنج', 'سيدي جابر'],
  ['جليم', 'سيدي جابر'],
  ['الازاريطه', 'الرمل'],
  ['كامب شيزار', 'الرمل'],
  ['سبورتنج الصغري', 'سيدي جابر'],
  ['سيدي جابر الشيخ', 'سيدي جابر'],
  ['كليوباترا', 'سيدي جابر'],
  ['الجامعه', 'الشاطبي'],
  ['ثروت', 'سان ستيفانو'],
  ['السرايا', 'سيدي بشر'],
  ['الفنون الجميله', 'سان ستيفانو'],
  ['صفر', 'باكوس'],
  ['المعموره الشاطئ', 'المنتزه'],
  ['راس التين', 'بحري'],
  ['الانفوشي', 'بحري'],
  ['كوبري النزهه', 'النزهه'],
  ['جرين بلازا', 'سموحه'],
  ['ميدان فيكتور عمانويل', 'سموحه'],
  ['كفر عبده', 'سيدي جابر'],
  ['ونجت', 'سموحه'],
  ['ميرامار', 'سيدي بشر'],
  ['ابو يوسف', 'الدخيله'],
  ['راغب', 'مصر'],
  ['غيط العنب', 'مصر'],
  ['الحضره', 'الابراهيميه'],
]);

function stopNameKeys(name: string): string[] {
  const full = normalizeStopName(name);
  const simplified = simplifyStopName(name);
  return full === simplified ? [full] : [full, simplified];
}

/**
 * Resolves a stop's semantic tier. Explicit database tiers win for Tier 1/3,
 * while a default Tier 2 value still allows the name-based fallback mapping to
 * classify known mega-hubs/feeders before the migration is populated.
 */
export function resolveStopTier(
  name: string,
  explicitTier?: TransitTier | null
): TransitTier {
  if (explicitTier === 1 || explicitTier === 3) return explicitTier;

  const keys = stopNameKeys(name);
  if (keys.some((key) => TIER_1_KEYS.has(key))) return 1;
  if (keys.some((key) => TIER_3_KEYS.has(key))) return 3;
  return 2;
}

/** Returns the normalized parent-hub key for a known feeder stop. */
export function resolveParentHubKey(name: string): string | null {
  for (const key of stopNameKeys(name)) {
    const parent = FEEDER_PARENT_BY_KEY.get(key);
    if (parent) return parent;
  }
  return null;
}

/** True when a stop name matches a normalized hub/feeder key. */
export function nodeMatchesTierKey(name: string, key: string): boolean {
  return stopNameKeys(name).includes(key);
}

/** Highest node tier that should be visible at the supplied zoom scale. */
export function getVisibleTransitTier(scale: number): TransitTier {
  if (!Number.isFinite(scale)) return 1;
  if (scale >= TIER_3_MIN_SCALE) return 3;
  if (scale >= TIER_2_MIN_SCALE) return 2;
  return 1;
}

/** Highest tier whose label should be shown at the supplied zoom scale. */
export function getVisibleLabelTier(scale: number): TransitTier {
  if (!Number.isFinite(scale)) return 1;
  if (scale >= TIER_3_MIN_SCALE) return 3;
  if (scale >= TIER_2_LABEL_MIN_SCALE) return 2;
  return 1;
}

/** Zoom-aware label decision used by the SVG node layer. */
export function shouldShowNodeLabel(
  tier: TransitTier,
  scale: number,
  force = false
): boolean {
  return force || tier <= getVisibleLabelTier(scale);
}

export interface SemanticZoomVisibility {
  visibleTier: TransitTier;
  labelTier: TransitTier;
  visibleNodeIds: Set<string>;
  visibleEdgeIds: Set<string>;
  overrideNodeIds: Set<string>;
}

interface SemanticZoomOptions {
  nodes: GraphNode[];
  edges: GraphEdge[];
  scale: number;
  /** Search hit, active stop, route stop, etc. that must bypass the tier. */
  overrideNodeIds?: Iterable<string>;
  /** Detailed edges belonging to a planned route. */
  pathEdgeIds?: Iterable<string>;
  /** Detailed edges belonging to a search/line emphasis. */
  emphasisEdgeIds?: Iterable<string>;
}

/**
 * Computes the visible node/edge sets for the current semantic-zoom level.
 *
 * Level 1 renders only backbone edges between Tier 1 hubs. Level 2 renders
 * Tier 1/2 stops and skips over hidden Tier 3 stops. Level 3 renders the full
 * detailed network. Search results, active stops and planned routes always
 * override the tier filter.
 */
export function computeSemanticZoomVisibility({
  nodes,
  edges,
  scale,
  overrideNodeIds,
  pathEdgeIds,
  emphasisEdgeIds,
}: SemanticZoomOptions): SemanticZoomVisibility {
  const visibleTier = getVisibleTransitTier(scale);
  const labelTier = getVisibleLabelTier(scale);
  const nodeById = new Map(nodes.map((node) => [node.id, node]));

  const overrides = new Set<string>(overrideNodeIds ?? []);
  // Reveal the parent hub whenever a Tier 3 feeder is forced into view.
  for (const nodeId of Array.from(overrides)) {
    const parentHubId = nodeById.get(nodeId)?.parentHubId;
    if (parentHubId) overrides.add(parentHubId);
  }

  const visibleNodeIds = new Set<string>();
  for (const node of nodes) {
    if (overrides.has(node.id) || node.tier <= visibleTier) {
      visibleNodeIds.add(node.id);
    }
  }

  const pathEdges = new Set(pathEdgeIds ?? []);
  const emphasisEdges = new Set(emphasisEdgeIds ?? []);
  const selectedEdges = new Map<
    string,
    { edge: GraphEdge; priority: number; lodTier: TransitTier }
  >();

  for (const edge of edges) {
    if (
      !visibleNodeIds.has(edge.sourceId) ||
      !visibleNodeIds.has(edge.targetId)
    ) {
      continue;
    }

    const lodTier = edge.lodTier ?? 3;
    const isPath = pathEdges.has(edge.id);
    const isEmphasis = emphasisEdges.has(edge.id);
    const isOverrideDetail =
      lodTier > visibleTier &&
      (overrides.has(edge.sourceId) || overrides.has(edge.targetId));

    let priority = -1;
    if (isPath || isEmphasis) priority = 4;
    else if (lodTier === visibleTier) priority = 3;
    else if (isOverrideDetail) priority = 2;

    if (priority < 0) continue;

    const pairKey = [edge.sourceId, edge.targetId].sort().join('--');
    const key = `${edge.lineId}::${pairKey}`;
    const existing = selectedEdges.get(key);
    if (
      !existing ||
      priority > existing.priority ||
      (priority === existing.priority && lodTier < existing.lodTier)
    ) {
      selectedEdges.set(key, { edge, priority, lodTier });
    }
  }

  return {
    visibleTier,
    labelTier,
    visibleNodeIds,
    visibleEdgeIds: new Set(
      Array.from(selectedEdges.values()).map(({ edge }) => edge.id)
    ),
    overrideNodeIds: overrides,
  };
}
