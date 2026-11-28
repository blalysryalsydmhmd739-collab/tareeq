import { describe, expect, it } from 'vitest';
import { getDirectionForLanguage, I18N_DICTIONARY } from '@/lib/i18n';
import { profileUpdateSchema } from '@/lib/validators';

describe('Extended Accessibility Preferences & i18n', () => {
  it('validates all 5 extended accessibility preferences in profileUpdateSchema', () => {
    const valid = profileUpdateSchema.safeParse({
      preferred_language: 'en',
      font_scale: 'xlarge',
      accessibility_need: 'wheelchair',
      auto_voice_readout: true,
      default_radius_m: 5000,
    });
    expect(valid.success).toBe(true);

    const invalidRadius = profileUpdateSchema.safeParse({
      default_radius_m: 2500,
    });
    expect(invalidRadius.success).toBe(false);
  });

  it('switches direction and dictionary labels between ar and en', () => {
    expect(getDirectionForLanguage('ar')).toBe('rtl');
    expect(getDirectionForLanguage('en')).toBe('ltr');
    expect(I18N_DICTIONARY.ar.brand).toBe('طريق');
    expect(I18N_DICTIONARY.en.brand).toBe('Tareeq');
  });
});
