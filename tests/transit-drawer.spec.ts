import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Adaptive Public Transit Guide in PlaceDetailDrawer', () => {
  for (const need of ['visual', 'hearing', 'wheelchair'] as const) {
    test(`renders transit guide cleanly in ${need} mode with zero axe violations`, async ({
      page,
    }) => {
      await page.addInitScript((n) => {
        window.localStorage.setItem('tareeq_accessibility_need', n);
      }, need);

      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto('/');
      await page.waitForSelector('article');
      await page.getByRole('button', { name: /التفاصيل والتقييم/ }).first().click();

      await expect(page.getByText('الوصول بالمواصلات العامة (أتوبيس / ترام)')).toBeVisible({ timeout: 15000 });
      await expect(page.getByRole('link', { name: /افتح مسار المواصلات في خرائط جوجل/ })).toBeVisible({ timeout: 15000 });

      // Check route number badge and operating schedule
      await expect(page.getByTestId('transit-route-number-badge')).toBeVisible();
      await expect(page.getByTestId('transit-operating-schedule')).toBeVisible();

      // Check Show-to-Driver button & modal interaction
      const showDriverBtn = page.getByTestId('show-to-driver-btn');
      await expect(showDriverBtn).toBeVisible();
      await showDriverBtn.click();

      const driverModal = page.getByTestId('show-to-driver-modal');
      await expect(driverModal).toBeVisible();
      await expect(driverModal).toContainText('من فضلك أنزلني عند:');
      await expect(driverModal).toContainText('محطة');

      // Dismiss driver modal via Escape
      await page.keyboard.press('Escape');
      await expect(driverModal).not.toBeVisible();

      // Check Route Switcher tabs if present
      const fastestTab = page.getByTestId('route-tab-fastest');
      if (await fastestTab.isVisible()) {
        await fastestTab.click();
        await expect(fastestTab).toBeVisible();
      }

      // Check Community stop feedback buttons if present
      const rampBtn = page.getByTestId('report-ramp-btn');
      if (await rampBtn.isVisible()) {
        await rampBtn.click();
        await expect(
          page.getByText(/تم تسجيل تقييمك الميداني|تم حفظ التقييم/)
        ).toBeVisible();
      }

      if (need === 'visual') {
        await expect(page.getByRole('button', { name: 'استمع لخطوات المواصلات' })).toBeVisible();
      }

      if (need === 'hearing') {
        await expect(page.getByTestId('transit-hearing-pill')).toBeVisible();
      }

      // Check expandable waypoints if button exists
      const toggle = page.getByTestId('transit-waypoints-toggle');
      if (await toggle.isVisible()) {
        await toggle.click();
        await expect(page.getByTestId('transit-intermediate-waypoints')).toBeVisible();
      }

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflow).toBe(false);

      const axe = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const seriousOrCritical = axe.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(seriousOrCritical).toEqual([]);
    });
  }
});
