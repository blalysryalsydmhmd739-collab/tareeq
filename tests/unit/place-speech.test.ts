import { describe, expect, it } from 'vitest';
import { formatPlaceSpeechSummary } from '@/hooks/usePlaceSpeech';

describe('formatPlaceSpeechSummary', () => {
  it('formats Arabic place summary with distance, tier, and features', () => {
    const summary = formatPlaceSpeechSummary({
      name_ar: 'مكتبة الإسكندرية',
      distance_m: 120.4,
      tier_label_ar: 'مجهز بالكامل',
      has_ramp: true,
      has_restroom: true,
      has_parking: false,
    });
    expect(summary).toContain('مكتبة الإسكندرية');
    expect(summary).toContain('120 متر');
    expect(summary).toContain('مجهز بالكامل');
    expect(summary).toContain('منحدر آمن');
    expect(summary).toContain('دورة مياه مجهزة');
  });
});
