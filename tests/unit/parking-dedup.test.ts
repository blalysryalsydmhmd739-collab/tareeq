import { describe, it, expect } from 'vitest';
import { deduplicateParkingLots } from '@/lib/geo-utils';

describe('deduplicateParkingLots', () => {
  it('collapses duplicate parking garages by normalized name or <50m proximity', () => {
    const input = [
      { id: '1', name_ar: 'موقف سيارات محطة مصر', lat: 31.1933, lng: 29.9056 },
      { id: '2', name_ar: '  موقف سيارات محطة مصر ', lat: 31.1940, lng: 29.9060 },
      { id: '3', name_ar: 'جراج آخر قريب جداً', lat: 31.19335, lng: 29.90565 }, // ~7m from #1
      { id: '4', name_ar: 'موقف سيارات سموحة', lat: 31.2156, lng: 29.9553 },
    ];

    const result = deduplicateParkingLots(input);
    expect(result).toHaveLength(2);
    expect(result.map((r) => r.id)).toEqual(['1', '4']);
  });
});
