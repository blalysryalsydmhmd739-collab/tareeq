import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import {
  closeAccessibilitySettings,
  enableAccessibilitySwitch,
} from '../helpers/accessibility-settings';

test.describe('طريق (Tareeq) Accessible RTL Root Shell', () => {
  test('renders Arabic RTL shell with landmarks, skip link, toolbar, and zero critical WCAG violations', async ({
    page,
  }) => {
    await page.goto('/');

    const html = page.locator('html');
    await expect(html).toHaveAttribute('lang', 'ar');
    await expect(html).toHaveAttribute('dir', 'rtl');
    await expect(page).toHaveTitle(/طريق/);

    await expect(page.locator('header')).toBeVisible();
    await expect(page.locator('nav')).toBeVisible();
    await expect(page.locator('main#main-content')).toBeVisible();

    const skipLink = page.getByRole('link', {
      name: 'تخطي إلى المحتوى الرئيسي',
    });
    await expect(skipLink).toHaveAttribute('href', '#main-content');

    await enableAccessibilitySwitch(page, 'switch-kids-mode');
    await closeAccessibilitySettings(page);

    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();

    const criticalOrSerious = accessibilityScanResults.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious'
    );
    expect(criticalOrSerious).toEqual([]);
  });
});
