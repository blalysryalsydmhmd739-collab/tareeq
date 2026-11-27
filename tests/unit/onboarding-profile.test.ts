import { describe, expect, it } from 'vitest';
import {
  onboardingProfileSchema,
  resolvePreferredModeForAge,
} from '@/lib/validators';

describe('Onboarding Profile Validation & Auto-Kids-Mode', () => {
  it('validates valid onboarding profile input', () => {
    const valid = onboardingProfileSchema.safeParse({
      age: '10',
      gender: 'male',
      city: 'الإسكندرية',
      lat: 31.2089,
      lng: 29.9092,
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.age).toBe(10);
    }
  });

  it('rejects invalid age or missing city', () => {
    const invalidAge = onboardingProfileSchema.safeParse({
      age: '0',
      gender: 'female',
      city: 'القاهرة',
    });
    expect(invalidAge.success).toBe(false);

    const invalidCity = onboardingProfileSchema.safeParse({
      age: '25',
      gender: 'prefer_not_to_say',
      city: '',
    });
    expect(invalidCity.success).toBe(false);
  });

  it('automatically resolves preferred_mode to "kids" when age < 13', () => {
    expect(resolvePreferredModeForAge(8, 'standard')).toBe('kids');
    expect(resolvePreferredModeForAge(12, 'high_contrast')).toBe('kids');
    expect(resolvePreferredModeForAge(13, 'standard')).toBe('standard');
    expect(resolvePreferredModeForAge(30, 'high_contrast')).toBe('high_contrast');
  });
});
