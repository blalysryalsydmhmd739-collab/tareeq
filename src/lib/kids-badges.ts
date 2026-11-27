import { getSupabaseBrowserClient } from '@/lib/supabase';
import type { AccessibilityTier } from '@/types/database';

export type KidsBadgeCode =
  | 'TAREEQ_EXPLORER'
  | 'ACCESSIBLE_FRIEND'
  | 'SAFE_PARKING_HERO';

export interface KidsBadgeDefinition {
  code: KidsBadgeCode;
  title_ar: string;
  description_ar: string;
  emoji: string;
}

export const KIDS_BADGE_DEFINITIONS: KidsBadgeDefinition[] = [
  {
    code: 'TAREEQ_EXPLORER',
    title_ar: 'مستكشف طريق',
    description_ar: 'استكشفت أول مكان مهيأ على خريطة طريق!',
    emoji: '🌟',
  },
  {
    code: 'ACCESSIBLE_FRIEND',
    title_ar: 'صديق الأماكن المجهزة',
    description_ar: 'تعرفت على مكان مجهز بالكامل بمنحدر وحمام مريح.',
    emoji: '♿',
  },
  {
    code: 'SAFE_PARKING_HERO',
    title_ar: 'بطل المواقف الآمنة',
    description_ar: 'استكشفت جراجاً مخصصاً قريباً ومناسباً للسيارة.',
    emoji: '🅿️',
  },
];

const GUEST_BADGES_STORAGE_KEY = 'tareeq_kids_badges';

export interface KidsPlaceCandidate {
  id: string;
  accessibility_tier: AccessibilityTier;
  kids_friendly?: boolean;
  has_ramp: boolean;
  has_restroom: boolean;
}

/**
 * Prioritizes kids-friendly and fully accessible places for Kids Mode.
 */
export function filterKidsFriendlyPlaces<T extends KidsPlaceCandidate>(
  places: T[]
): T[] {
  return [...places].sort((a, b) => {
    const aScore =
      (a.kids_friendly ? 4 : 0) +
      (a.accessibility_tier === 'accessible' ? 2 : 0) +
      (a.has_ramp ? 1 : 0);
    const bScore =
      (b.kids_friendly ? 4 : 0) +
      (b.accessibility_tier === 'accessible' ? 2 : 0) +
      (b.has_ramp ? 1 : 0);
    return bScore - aScore;
  });
}

/**
 * Evaluates which new badges should be unlocked when inspecting a place or parking lot.
 */
export function evaluateUnlockedBadges(
  currentUnlocked: KidsBadgeCode[],
  event: {
    type: 'place' | 'parking';
    isFullyAccessible?: boolean;
  }
): KidsBadgeCode[] {
  const next = new Set<KidsBadgeCode>(currentUnlocked);
  next.add('TAREEQ_EXPLORER');

  if (event.type === 'place' && event.isFullyAccessible) {
    next.add('ACCESSIBLE_FRIEND');
  }

  if (event.type === 'parking') {
    next.add('SAFE_PARKING_HERO');
  }

  return Array.from(next);
}

export function loadGuestBadges(): KidsBadgeCode[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GUEST_BADGES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (code): code is KidsBadgeCode =>
        code === 'TAREEQ_EXPLORER' ||
        code === 'ACCESSIBLE_FRIEND' ||
        code === 'SAFE_PARKING_HERO'
    );
  } catch {
    return [];
  }
}

export function saveGuestBadges(badges: KidsBadgeCode[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      GUEST_BADGES_STORAGE_KEY,
      JSON.stringify(badges)
    );
  } catch {
    // Ignore localStorage errors
  }
}

/**
 * Persists an unlocked badge to Supabase `kids_badges` if authenticated,
 * while always keeping localStorage in sync for guest users.
 */
export async function persistKidsBadge(badgeCode: KidsBadgeCode): Promise<void> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return;
  }

  try {
    const supabase = getSupabaseBrowserClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    await supabase.from('kids_badges').upsert(
      {
        user_id: user.id,
        badge_code: badgeCode,
      },
      { onConflict: 'user_id,badge_code' }
    );
  } catch {
    // Seamless fallback to localStorage
  }
}
