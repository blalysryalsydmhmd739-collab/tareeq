import { describe, expect, it } from 'vitest';
import {
  buildGoogleMapsDirectionsUrl,
  getDirectionSummary,
} from '@/lib/geo-directions';

describe('geo-directions', () => {
  it('computes north bearing, distance, and walking minutes', () => {
    // ~1.11 km due north
    const summary = getDirectionSummary(31.2000, 29.9000, 31.2100, 29.9000);
    expect(summary.compassDirectionAr).toBe('شمال');
    expect(summary.distanceMeters).toBeGreaterThan(1050);
    expect(summary.distanceMeters).toBeLessThan(1150);
    expect(summary.walkingMinutes).toBe(Math.round(summary.distanceMeters / 75));
  });

  it('computes east and south-west bearings accurately', () => {
    const east = getDirectionSummary(31.2000, 29.9000, 31.2000, 29.9100);
    expect(east.compassDirectionAr).toBe('شرق');

    const sw = getDirectionSummary(31.2100, 29.9100, 31.2000, 29.9000);
    expect(sw.compassDirectionAr).toBe('جنوب غرب');
  });

  it('builds Google Maps walking and driving URLs', () => {
    expect(buildGoogleMapsDirectionsUrl(31.2089, 29.9092, 'walking')).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=31.2089,29.9092&travelmode=walking'
    );
    expect(buildGoogleMapsDirectionsUrl(31.2089, 29.9092, 'driving')).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=31.2089,29.9092&travelmode=driving'
    );
  });
});
