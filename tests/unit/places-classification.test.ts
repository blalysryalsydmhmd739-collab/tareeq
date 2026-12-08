import { describe, expect, it } from 'vitest';
import {
  classifyPlaceAccessibility,
  getAccessibilityTierLabelAr,
} from '@/lib/places-filtering';
import { haversineMeters } from '@/lib/geo-utils';

describe('classifyPlaceAccessibility', () => {
  it('returns "accessible" when entrance and restroom or parking are accessible', () => {
    const withRestroom = classifyPlaceAccessibility({
      wheelchairAccessibleEntrance: true,
      wheelchairAccessibleRestroom: true,
      wheelchairAccessibleParking: false,
    });
    expect(withRestroom.tier).toBe('accessible');
    expect(withRestroom.confidence).toBeGreaterThanOrEqual(0.85);
    expect(withRestroom.source).toBe('google');

    const withParking = classifyPlaceAccessibility({
      wheelchairAccessibleEntrance: true,
      wheelchairAccessibleRestroom: false,
      wheelchairAccessibleParking: true,
    });
    expect(withParking.tier).toBe('accessible');
  });

  it('returns "partial" when entrance is accessible without restroom or parking', () => {
    const result = classifyPlaceAccessibility({
      wheelchairAccessibleEntrance: true,
      wheelchairAccessibleRestroom: false,
      wheelchairAccessibleParking: false,
    });
    expect(result.tier).toBe('partial');
    expect(result.confidence).toBe(0.75);
    expect(result.source).toBe('google');
  });

  it('returns "not_accessible" when entrance is explicitly false', () => {
    const result = classifyPlaceAccessibility({
      wheelchairAccessibleEntrance: false,
      wheelchairAccessibleRestroom: true,
    });
    expect(result.tier).toBe('not_accessible');
    expect(result.confidence).toBe(0.85);
  });

  it('returns low-confidence "partial" when Google options and community reports are missing', () => {
    const result = classifyPlaceAccessibility(undefined, []);
    expect(result.tier).toBe('partial');
    expect(result.confidence).toBeLessThan(0.5);
    expect(result.source).toBe('unverified');
  });

  it('overrides optimistic Google data when community reports confirm not_accessible', () => {
    const result = classifyPlaceAccessibility(
      {
        wheelchairAccessibleEntrance: true,
        wheelchairAccessibleRestroom: true,
      },
      [
        { reported_tier: 'not_accessible', ramp_slope_ok: false },
        { reported_tier: 'not_accessible', door_width_ok: false },
      ]
    );
    expect(result.tier).toBe('not_accessible');
    expect(result.source).toBe('hybrid');
    expect(result.confidence).toBeGreaterThanOrEqual(0.75);
  });

  it('upgrades to "accessible" on verified positive community consensus', () => {
    const result = classifyPlaceAccessibility(
      {
        wheelchairAccessibleEntrance: true,
      },
      [
        { reported_tier: 'accessible', ramp_slope_ok: true, door_width_ok: true },
        { reported_tier: 'accessible', ramp_slope_ok: true, door_width_ok: true },
        { reported_tier: 'accessible' },
      ]
    );
    expect(result.tier).toBe('accessible');
    expect(result.source).toBe('hybrid');
    expect(result.confidence).toBeGreaterThanOrEqual(0.85);
  });

  it('returns "partial" on mixed or partial community reports', () => {
    const result = classifyPlaceAccessibility(null, [
      { reported_tier: 'accessible' },
      { reported_tier: 'not_accessible' },
    ]);
    expect(result.tier).toBe('partial');
    expect(result.source).toBe('community');
  });
});

describe('Arabic tier labels and haversine distance', () => {
  it('maps accessibility tiers to Arabic labels', () => {
    expect(getAccessibilityTierLabelAr('accessible')).toBe('مهيأ بالكامل');
    expect(getAccessibilityTierLabelAr('partial')).toBe('مهيأ جزئياً');
    expect(getAccessibilityTierLabelAr('not_accessible')).toBe('غير مهيأ');
  });

  it('computes realistic distance in meters between Alexandria landmarks', () => {
    const dist = Math.round(haversineMeters(31.2089, 29.9092, 31.214, 29.8856));
    expect(dist).toBeGreaterThan(2000);
    expect(dist).toBeLessThan(3000);
  });
});
