import { expect, test, type Page } from '@playwright/test';

async function assertAllVisibleElementsFitViewport(page: Page) {
  const result = await page.evaluate(() => {
    const vw = window.innerWidth;
    const scrollW = document.documentElement.scrollWidth;
    const violations: string[] = [];

    if (scrollW > vw + 1) {
      violations.push(`scrollWidth (${scrollW}) > innerWidth (${vw})`);
    }

    const selectors = '[role="dialog"], [role="alertdialog"], header button, header a';
    document.querySelectorAll(selectors).forEach((el) => {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      if (rect.left < -1 || rect.right > vw + 1 || rect.width > vw + 1) {
        violations.push(
          `${el.tagName}.${el.className} rect=[${Math.round(rect.left)}, ${Math.round(rect.right)}] vw=${vw}`
        );
      }
    });

    return violations;
  });

  expect(result).toEqual([]);
}

test.describe('Full Interactive Browser Responsiveness Audit', () => {
  for (const vp of [
    { width: 360, height: 800 },
    { width: 375, height: 812 },
    { width: 1280, height: 800 },
  ]) {
    test(`audits all interactive surfaces at ${vp.width}x${vp.height}`, async ({ page }) => {
      await page.setViewportSize(vp);

      // 1. Home '/'
      await page.goto('/');
      await page.waitForSelector('article');
      await assertAllVisibleElementsFitViewport(page);

      // Open Accessibility Popover
      await page.getByRole('button', { name: /إعدادات الوصول/ }).click();
      await assertAllVisibleElementsFitViewport(page);
      await page.keyboard.press('Escape');

      // Open Filter Popover ("تصفية")
      await page.getByRole('button', { name: 'تصفية', exact: true }).click();
      await assertAllVisibleElementsFitViewport(page);
      await page.getByRole('button', { name: 'تصفية', exact: true }).click();

      // Click Parking Tab ("الجراجات")
      await page.getByRole('button', { name: /عرض الجراجات/ }).click();
      await assertAllVisibleElementsFitViewport(page);
      await page.getByRole('button', { name: /عرض جميع الأماكن/ }).click();

      // Open PlaceDetailDrawer
      await page.getByRole('button', { name: /التفاصيل والتقييم/ }).first().click();
      await expect(page.getByRole('button', { name: 'إغلاق لوحة التفاصيل' })).toBeVisible();
      await assertAllVisibleElementsFitViewport(page);
      await page.getByRole('button', { name: 'إغلاق لوحة التفاصيل' }).click();

      // Mobile Map Toggle
      if (vp.width < 1024) {
        await page.getByRole('button', { name: /عرض الخريطة/ }).click();
        await assertAllVisibleElementsFitViewport(page);
        await page.getByRole('button', { name: /عرض القائمة/ }).click();
      }

      // 2. /profile, /onboarding, /admin
      for (const route of ['/profile', '/onboarding', '/admin']) {
        await page.goto(route);
        await page.waitForLoadState('domcontentloaded');
        await assertAllVisibleElementsFitViewport(page);
      }
    });
  }
});
