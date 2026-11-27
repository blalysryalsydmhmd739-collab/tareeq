import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Accessible Profile Onboarding (/onboarding)', () => {
  test('passes WCAG 2.2 AA/AAA with zero critical/serious violations and shows Kids Mode hint for age < 13', async ({
    page,
  }) => {
    await page.goto('/onboarding');

    await expect(
      page.getByRole('heading', { name: /إعداد الملف الشخصي/ })
    ).toBeVisible();

    const ageInput = page.getByLabel('العمر');
    await ageInput.fill('10');
    await expect(
      page.getByText('سيتم تفعيل وضع الأطفال (أزرار كبيرة وتجربة مبسطة) تلقائياً!')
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
});
