/**
 * Shared, zero-dependency Tier 1 forgiving Arabic search.
 *
 * Normalization, Egyptian synonyms, multi-layer scoring, order-independent
 * token matching, and bounded Levenshtein typo tolerance in one place.
 */

const ARABIC_DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const ARABIC_INDIC_DIGITS = /[\u0660-\u0669]/g;
const EXTENDED_ARABIC_INDIC_DIGITS = /[\u06F0-\u06F9]/g;
const SEPARATORS = /[-/\\_،,.;:!?()\[\]{}«»"'’]+/g;
const LETTER_DIGIT_BOUNDARY = /([A-Za-z\u0600-\u06FF])(\d)/g;
const DIGIT_LETTER_BOUNDARY = /(\d)([A-Za-z\u0600-\u06FF])/g;

const SYNONYMS: Record<string, string> = {
  مكروباص: 'ميكروباص',
  مشروع: 'ميكروباص',
  اوتوبيس: 'اتوبيس',
  باص: 'اتوبيس',
  باركنج: 'جراج',
  باركينج: 'جراج',
  ترامواي: 'ترام',
  فكتوريا: 'فيكتوريا',
  كرموس: 'كرموز',
};

export type AiSearchTrigger = 'keystroke' | 'enter' | 'sparkles' | 'zero-result-pill';

function stripDefiniteArticle(token: string): string {
  return token.length > 3 && token.startsWith('ال') ? token.slice(2) : token;
}

function applySynonym(token: string): string {
  return SYNONYMS[token] ?? token;
}

/** Canonical normalized form used for matching (not necessarily for display). */
export function normalizeArabic(input: string): string {
  const base = (input ?? '')
    .normalize('NFKD')
    .replace(ARABIC_DIACRITICS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(ARABIC_INDIC_DIGITS, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(EXTENDED_ARABIC_INDIC_DIGITS, (d) => String(d.charCodeAt(0) - 0x06F0))
    .toLowerCase()
    .replace(SEPARATORS, ' ')
    .replace(LETTER_DIGIT_BOUNDARY, '$1 $2')
    .replace(DIGIT_LETTER_BOUNDARY, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();

  return base.split(' ').filter(Boolean).map((token) => applySynonym(token)).join(' ');
}

/** Display-safe normalization for voice transcripts/search input. */
export function normalizeArabicQuery(input: string): string {
  return normalizeArabic(input);
}

function tokens(input: string): string[] {
  return normalizeArabic(input)
    .split(' ')
    .filter(Boolean)
    .map((token) => applySynonym(stripDefiniteArticle(token)));
}

function compact(input: string): string {
  return normalizeArabic(input).replace(/\s+/g, '');
}

/** Levenshtein distance <= 1. */
export function isWithinOneEdit(a: string, b: string): boolean {
  const lenDiff = Math.abs(a.length - b.length);
  if (lenDiff > 1) return false;
  if (a === b) return true;

  let i = 0;
  let j = 0;
  let edits = 0;

  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    edits++;
    if (edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }

  return edits + (a.length - i) + (b.length - j) <= 1;
}

function tokenMatches(queryToken: string, targetToken: string): boolean {
  if (queryToken === targetToken) return true;
  if (queryToken.length >= 2 && targetToken.startsWith(queryToken)) return true;
  if ((queryToken.length >= 4 || targetToken.length >= 4) && isWithinOneEdit(queryToken, targetToken)) return true;
  return false;
}

/** Score 0 = no match. Higher = better. Exact > prefix > space-insensitive > token-order > typo. */
export function scoreArabicMatch(target: string, query: string): number {
  const q = normalizeArabic(query);
  const t = normalizeArabic(target);
  if (!q || !t) return 0;

  if (t === q) return 1000 + Math.min(q.length, 40);
  if (t.startsWith(q)) return 800 + Math.min(q.length, 40);

  const qCompact = compact(q);
  const tCompact = compact(t);
  if (qCompact && tCompact === qCompact) return 700;
  if (qCompact && tCompact.includes(qCompact)) return 650;

  const queryTokens = tokens(q);
  const targetTokens = tokens(t);
  if (queryTokens.length > 0 && queryTokens.every((qt) => targetTokens.some((tt) => tokenMatches(qt, tt)))) {
    return 600;
  }

  if (t.includes(q)) return 300;
  return 0;
}

export function matchesArabicQuery(target: string, query: string): boolean {
  return scoreArabicMatch(target, query) > 0;
}

export function matchesAnyArabicQuery(targets: Array<string | null | undefined>, query: string): boolean {
  if (!query.trim()) return true;
  return targets.some((target) => target != null && matchesArabicQuery(target, query));
}

/** Tier 2 is on-demand only. Keystrokes NEVER call AI. */
export function shouldTriggerAiSearch(
  query: string,
  localResultCount: number,
  trigger: AiSearchTrigger
): boolean {
  if (trigger === 'keystroke') return false;
  if (trigger === 'sparkles' || trigger === 'zero-result-pill') return true;
  if (trigger !== 'enter') return false;
  const words = query.trim().split(/\s+/).filter(Boolean).length;
  return words >= 3 || localResultCount === 0;
}
