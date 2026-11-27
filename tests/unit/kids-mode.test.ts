import { describe, expect, it } from 'vitest';
import {
  evaluateUnlockedBadges,
  filterKidsFriendlyPlaces,
  type KidsPlaceCandidate,
} from '@/lib/kids-badges';

describe('Kids Mode Filtering & Badge Unlocking', () => {
  it('prioritizes kids_friendly and accessible places first', () => {
    const input: KidsPlaceCandidate[] = [
      {
        id: 'partial-1',
        accessibility_tier: 'partial',
        kids_friendly: false,
        has_ramp: true,
        has_restroom: false,
      },
      {
        id: 'kids-1',
        accessibility_tier: 'accessible',
        kids_friendly: true,
        has_ramp: true,
        has_restroom: true,
      },
      {
        id: 'accessible-non-kids',
        accessibility_tier: 'accessible',
        kids_friendly: false,
        has_ramp: true,
        has_restroom: true,
      },
    ];

    const sorted = filterKidsFriendlyPlaces(input);
    expect(sorted[0].id).toBe('kids-1');
    expect(sorted[1].id).toBe('accessible-non-kids');
    expect(sorted[2].id).toBe('partial-1');
  });

  it('unlocks TAREEQ_EXPLORER and ACCESSIBLE_FRIEND when inspecting a fully accessible place', () => {
    const unlocked = evaluateUnlockedBadges([], {
      type: 'place',
      isFullyAccessible: true,
    });
    expect(unlocked).toContain('TAREEQ_EXPLORER');
    expect(unlocked).toContain('ACCESSIBLE_FRIEND');
    expect(unlocked).not.toContain('SAFE_PARKING_HERO');
  });

  it('unlocks SAFE_PARKING_HERO when inspecting a parking lot without duplicating existing badges', () => {
    const unlocked = evaluateUnlockedBadges(
      ['TAREEQ_EXPLORER', 'ACCESSIBLE_FRIEND'],
      { type: 'parking' }
    );
    expect(unlocked).toEqual([
      'TAREEQ_EXPLORER',
      'ACCESSIBLE_FRIEND',
      'SAFE_PARKING_HERO',
    ]);
  });
});
