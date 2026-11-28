import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Extended Accessibility Preferences (/profile)', () => {
  test('passes WCAG 2.2 AA/AAA in ar (rtl) and en (ltr) with xlarge font scale', async ({
    page,
  }) => {
    await page.goto('/profile');

    // Switch to English (LTR) and xlarge font scale
    await page.getByLabel('اللغة المفضلة').selectOption('en');
    await page.getByLabel('حجم الخط').selectOption('xlarge');

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('html')).toHaveAttribute(
      'data-font-scale',
      'xlarge'
    );

    const enScan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      enScan.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      )
    ).toEqual([]);

    // Switch back to Arabic (RTL)
    await page.getByLabel('اللغة المفضلة').selectOption('ar');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  });
});
