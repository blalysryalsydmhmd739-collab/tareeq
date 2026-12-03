/** Shared Alexandria 2026 transit fare formatting. */

export const OFFICIAL_2026_TARIFF_NOTE_AR = 'حسب تعريفة محافظة الإسكندرية 2026';

/** Format EGP without trailing zeros: 8.5 ج.م, 10 ج.م, 4 ج.م. */
export function formatFareEgp(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const rounded = Math.round(safe * 100) / 100;
  const text = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  return `${text} ج.م`;
}
