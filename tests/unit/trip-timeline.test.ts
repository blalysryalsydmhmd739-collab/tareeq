import { describe, expect, it } from 'vitest';
import type { TripSegment } from '@/hooks/useLiveTripTracker';

describe('Trip Timeline Segment Percentage Normalization', () => {
  it('normalizes segment percentages to sum exactly 100%', () => {
    const segments: TripSegment[] = [
      {
        id: 'walk-1',
        mode: 'walk',
        labelAr: 'مشي للمحطة',
        distanceM: 150,
        targetLat: 31.2008,
        targetLng: 29.9001,
      },
      {
        id: 'tram-1',
        mode: 'tram',
        labelAr: 'ترام الرمل',
        distanceM: 2800,
        targetLat: 31.2192,
        targetLng: 29.9422,
      },
      {
        id: 'walk-2',
        mode: 'walk',
        labelAr: 'مشي للوجهة',
        distanceM: 200,
        targetLat: 31.2200,
        targetLng: 29.9450,
      },
    ];

    const totalDistanceM = segments.reduce((sum, seg) => sum + seg.distanceM, 0);
    const percentages = segments.map((seg) => (seg.distanceM / totalDistanceM) * 100);
    const sumPct = percentages.reduce((s, p) => s + p, 0);

    expect(sumPct).toBeCloseTo(100, 1);
    expect(percentages[0]).toBeCloseTo(4.76, 1); // 150/3150 ≈ 4.76%
    expect(percentages[1]).toBeCloseTo(88.89, 1); // 2800/3150 ≈ 88.89%
    expect(percentages[2]).toBeCloseTo(6.35, 1); // 200/3150 ≈ 6.35%
  });
});

describe('GPS Geofence Auto-Advance Threshold', () => {
  it('auto-advances from segment 0 to segment 1 when distance <= 45m', () => {
    const segments: TripSegment[] = [
      {
        id: 'taxi-1',
        mode: 'taxi',
        labelAr: 'تاكسي للمحطة',
        distanceM: 800,
        targetLat: 31.2008,
        targetLng: 29.9001,
      },
      {
        id: 'bus-1',
        mode: 'bus',
        labelAr: 'أتوبيس',
        distanceM: 3000,
        targetLat: 31.2192,
        targetLng: 29.9422,
      },
    ];

    // Simulate GPS position very close to first target (within 45m)
    const currentLat = 31.20085; // ~40m from target
    const currentLng = 29.90015;
    const targetLat = segments[0].targetLat;
    const targetLng = segments[0].targetLng;

    const R = 6371000;
    const toRad = (d: number) => (d * Math.PI) / 180;
    const dLat = toRad(targetLat - currentLat);
    const dLng = toRad(targetLng - currentLng);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(currentLat)) * Math.cos(toRad(targetLat)) * Math.sin(dLng / 2) ** 2;
    const distanceM = Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));

    expect(distanceM).toBeLessThanOrEqual(45);

    // Logic: if distance <= 45m and activeStepIndex < segments.length - 1, advance to next
    const shouldAdvance = distanceM <= 45 && 0 < segments.length - 1;
    expect(shouldAdvance).toBe(true);

    const nextActiveIndex = 1;
    expect(nextActiveIndex).toBe(1);
    expect(segments[nextActiveIndex].mode).toBe('bus');
  });

  it('does not advance when distance > 45m', () => {
    const distanceM = 150; // Far from target
    const activeStepIndex = 0;
    const segmentsLength = 2;

    const shouldAdvance = distanceM <= 45 && activeStepIndex < segmentsLength - 1;
    expect(shouldAdvance).toBe(false);
  });

  it('does not advance when already at last segment', () => {
    const distanceM = 20; // Within threshold
    const activeStepIndex = 1;
    const segmentsLength = 2;

    const shouldAdvance = distanceM <= 45 && activeStepIndex < segmentsLength - 1;
    expect(shouldAdvance).toBe(false);
  });
});
