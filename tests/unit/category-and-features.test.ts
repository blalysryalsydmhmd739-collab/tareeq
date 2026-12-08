import { describe, expect, it } from 'vitest';
import {
  filterPlacesByFeatures,
  mapCategoryToGoogleIncludedTypes,
} from '@/lib/places-filtering';

describe('Category Mapping & Feature Filtering', () => {
  it('maps categories to official Google Places API (New) includedTypes', () => {
    expect(mapCategoryToGoogleIncludedTypes('health')).toEqual([
      'hospital',
      'pharmacy',
      'doctor',
    ]);
    expect(mapCategoryToGoogleIncludedTypes('dining')).toEqual([
      'restaurant',
      'cafe',
    ]);
    expect(mapCategoryToGoogleIncludedTypes('education')).toEqual([
      'school',
      'university',
      'library',
    ]);
    expect(mapCategoryToGoogleIncludedTypes('general')).toEqual([]);
  });

  it('filters places by multiple accessibility features', () => {
    const sample = [
      {
        id: '1',
        has_ramp: true,
        has_restroom: true,
        has_parking: true,
        kids_friendly: true,
      },
      {
        id: '2',
        has_ramp: true,
        has_restroom: false,
        has_parking: false,
        kids_friendly: true,
      },
    ];

    expect(filterPlacesByFeatures(sample, ['ramp', 'restroom'])).toHaveLength(
      1
    );
    expect(filterPlacesByFeatures(sample, ['ramp', 'kids'])).toHaveLength(2);
    expect(filterPlacesByFeatures(sample, [])).toHaveLength(2);
  });
});
