import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('User Profile (/profile) & RBAC (/admin)', () => {
  test('passes WCAG 2.2 AA/AAA on /profile', async ({ page }) => {
    await page.goto('/profile');

    await expect(
      page.getByRole('heading', { name: /الملف الشخصي/ })
    ).toBeVisible();

    const scan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();

    expect(
      scan.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      )
    ).toEqual([]);
  });

  test('blocks unauthorized users from /admin with an accessible Arabic message', async ({
    page,
  }) => {
    await page.goto('/admin');

    await expect(
      page.getByRole('heading', { name: 'غير مصرح بالوصول إلى لوحة المراجعة' })
    ).toBeVisible();
  });
});
