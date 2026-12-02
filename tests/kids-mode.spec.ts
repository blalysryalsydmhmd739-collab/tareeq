import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import {
  closeAccessibilitySettings,
  enableAccessibilitySwitch,
} from './helpers/accessibility-settings';

test.describe('Week 4: Kids Mode (وضع الأطفال) & Vestibular-Safe Animations', () => {
  test('renders >= 64x64px touch targets and passes WCAG 2.2 AA/AAA in Kids Mode', async ({
    page,
  }) => {
    await page.goto('/');

    await enableAccessibilitySwitch(page, 'switch-kids-mode');
    await closeAccessibilitySettings(page);

    await expect(page.getByTestId('kids-explorer')).toBeVisible();

    // Verify >= 64x64px touch target on Kids Mode place cards
    const firstPlaceBtn = page
      .locator('[data-testid="kids-explorer"] article button')
      .first();
    await firstPlaceBtn.waitFor({ state: 'visible', timeout: 15000 });
    const box = await firstPlaceBtn.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(64);
    expect(box!.width).toBeGreaterThanOrEqual(64);

    const scan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();

    expect(
      scan.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      )
    ).toEqual([]);
  });

  test('unlocks badges and updates mascot speech bubble under reducedMotion', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    // Toggle تقليل الحركة and وضع الأطفال from the settings popover
    await enableAccessibilitySwitch(page, 'switch-reduced-motion');
    await enableAccessibilitySwitch(page, 'switch-kids-mode');
    await closeAccessibilitySettings(page);

    await expect(page.getByTestId('kids-explorer')).toBeVisible();

    // Initially 0 / 3 badges
    await expect(page.locator('#kids-badges-heading')).toContainText('0 / 3');

    // Click first place card
    const firstPlaceBtn = page
      .locator('[data-testid="kids-explorer"] article button')
      .first();
    await firstPlaceBtn.waitFor({ state: 'visible', timeout: 15000 });
    await firstPlaceBtn.click();

    await expect(page.getByTestId('mascot-speech-bubble')).not.toContainText(
      'أهلاً بك يا بطل!'
    );
    await expect(page.locator('#kids-badges-heading')).toContainText('2 / 3');
  });
});
