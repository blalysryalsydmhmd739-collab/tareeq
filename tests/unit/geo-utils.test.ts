import { describe, expect, it } from 'vitest';
import { haversineMeters } from '@/lib/geo-utils';

describe('geo-utils: haversineMeters', () => {
  it('returns 0 for identical coordinates', () => {
    expect(haversineMeters(31.2001, 29.9187, 31.2001, 29.9187)).toBe(0);
  });

  it('computes approximate distance between Bibliotheca Alexandrina and Stanley Bridge (~3.5-4.5 km)', () => {
    const dist = haversineMeters(31.2089, 29.9092, 31.2356, 29.9488);
    expect(dist).toBeGreaterThan(4000);
    expect(dist).toBeLessThan(5500);
  });
});
