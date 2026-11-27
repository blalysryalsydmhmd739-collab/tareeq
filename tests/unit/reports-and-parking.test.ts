import { describe, expect, it } from 'vitest';
import {
  clampParkingSpots,
  createReportBodySchema,
} from '@/lib/validators';

describe('Week 5: Report Alt-Text Validation & Parking Occupancy Clamping', () => {
  it('requires alt_text when photo_url is provided', () => {
    const missingAlt = createReportBodySchema.safeParse({
      place_id: '11111111-1111-4111-8111-111111111111',
      reported_tier: 'accessible',
      photo_url: 'https://example.com/ramp.jpg',
      alt_text: '   ',
    });
    expect(missingAlt.success).toBe(false);

    const withAlt = createReportBodySchema.safeParse({
      place_id: '11111111-1111-4111-8111-111111111111',
      reported_tier: 'accessible',
      photo_url: 'https://example.com/ramp.jpg',
      alt_text: 'منحدر خرساني عند المدخل الرئيسي',
    });
    expect(withAlt.success).toBe(true);
  });

  it('allows omitting alt_text when no photo_url is provided', () => {
    const noPhoto = createReportBodySchema.safeParse({
      place_id: '11111111-1111-4111-8111-111111111111',
      reported_tier: 'partial',
      ramp_slope_ok: true,
      door_width_ok: false,
    });
    expect(noPhoto.success).toBe(true);
  });

  it('clamps parking occupancy strictly between 0 and total_accessible_spots', () => {
    expect(clampParkingSpots(-5, 14)).toBe(0);
    expect(clampParkingSpots(0, 14)).toBe(0);
    expect(clampParkingSpots(7, 14)).toBe(7);
    expect(clampParkingSpots(25, 14)).toBe(14);
    expect(clampParkingSpots(3, 0)).toBe(0);
  });
});
