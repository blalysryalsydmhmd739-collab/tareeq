const FAVORITES_KEY = 'tareeq_favorites';

export interface FavoritePlaceItem {
  id: string;
  name_ar: string;
  tier_label_ar: string;
  lat: number;
  lng: number;
}

export function getFavorites(): FavoritePlaceItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as FavoritePlaceItem[]) : [];
  } catch {
    return [];
  }
}

export function isFavoritePlace(id: string): boolean {
  return getFavorites().some((item) => item.id === id);
}

export function toggleFavoritePlace(place: FavoritePlaceItem): FavoritePlaceItem[] {
  const current = getFavorites();
  const exists = current.some((item) => item.id === place.id);
  const next = exists
    ? current.filter((item) => item.id !== place.id)
    : [place, ...current];
  try {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}
