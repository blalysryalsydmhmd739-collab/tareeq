import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Week 5: Field Report Modal & Live Parking Occupancy', () => {
  test('opens report modal with zero critical/serious WCAG violations and closes on Escape', async ({
    page,
  }) => {
    await page.goto('/');

    // Open the place detail slide-over from the list card
    const detailBtn = page
      .getByRole('button', { name: /التفاصيل والتقييم لمكان/ })
      .first();
    await detailBtn.click();

    const drawer = page.getByRole('complementary', { name: /تفاصيل/ });
    await expect(drawer).toBeVisible();

    const reportBtn = drawer
      .getByRole('button', { name: /تقييم ميداني أو إبلاغ عن حالة المكان/ })
      .first();
    await reportBtn.click();

    const dialog = page.locator('dialog[open]');
    await expect(dialog).toBeVisible();

    const scan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();

    expect(
      scan.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      )
    ).toEqual([]);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('supports keyboard-only interaction on parking occupancy controls', async ({
    page,
  }) => {
    await page.goto('/');

    const parkingBtn = page
      .getByRole('button', { name: /تحديث حالة .* إلى متاح/ })
      .first();
    await parkingBtn.focus();
    await page.keyboard.press('Enter');

    await expect(
      page.getByText('يرجى تسجيل الدخول لتحديث حالة الموقف.').first()
    ).toBeVisible();
  });
});
