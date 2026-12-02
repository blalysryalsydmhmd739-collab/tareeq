import { describe, expect, it } from 'vitest';
import {
  clampInlandAlexandria,
  isOffshoreAlexandria,
  isValidEgyptianInlandCoord,
} from '@/lib/geo-bounds';

describe('geo-bounds Alexandria coastline validation', () => {
  it('detects offshore Mediterranean Sea coordinates north of the Corniche', () => {
    // North of Shatby / Corniche in the sea
    expect(isOffshoreAlexandria(31.225, 29.915)).toBe(true);
    expect(isValidEgyptianInlandCoord(31.225, 29.915)).toBe(false);

    // North of Gleem / San Stefano in the sea
    expect(isOffshoreAlexandria(31.26, 29.965)).toBe(true);
  });

  it('accepts valid inland Alexandria and Cairo coordinates', () => {
    // Bibliotheca Alexandrina / Shatby inland
    expect(isOffshoreAlexandria(31.2089, 29.9092)).toBe(false);
    expect(isValidEgyptianInlandCoord(31.2089, 29.9092)).toBe(true);

    // Smouha inland
    expect(isOffshoreAlexandria(31.213, 29.941)).toBe(false);

    // Cairo Tahrir
    expect(isValidEgyptianInlandCoord(30.0444, 31.2357)).toBe(true);
  });

  it('clamps offshore Alexandria coordinates safely inland', () => {
    const clamped = clampInlandAlexandria(31.23, 29.915);
    expect(isOffshoreAlexandria(clamped.lat, clamped.lng)).toBe(false);
    expect(clamped.lat).toBeLessThan(31.215);
  });
});
