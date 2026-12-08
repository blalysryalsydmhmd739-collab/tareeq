import { describe, it, expect } from 'vitest';
import {
  filterPlacesByFeatures,
  isKidFriendlyPlace,
} from '@/lib/places-filtering';
import alexandriaPlaces from '@/data/alexandria-places.json';

describe('kids_friendly filter', () => {
  it('matches explicit kids_friendly=true and stroller-accessible family venues', () => {
    expect(isKidFriendlyPlace({ kids_friendly: true, has_ramp: false })).toBe(true);
    expect(
      isKidFriendlyPlace({ kids_friendly: false, has_ramp: true, category: 'parks' })
    ).toBe(true);
    expect(
      isKidFriendlyPlace({ kids_friendly: false, has_ramp: true, category: 'health' })
    ).toBe(false);
    expect(
      isKidFriendlyPlace({ kids_friendly: false, has_ramp: false, category: 'parks' })
    ).toBe(false);
  });

  it('returns real kid-friendly places from alexandria-places.json', () => {
    const filtered = filterPlacesByFeatures(
      alexandriaPlaces as Array<{
        has_ramp: boolean;
        has_restroom: boolean;
        has_parking: boolean;
        kids_friendly: boolean;
      }>,
      ['kids']
    );
    expect(filtered.length).toBeGreaterThanOrEqual(50);
  });
});
