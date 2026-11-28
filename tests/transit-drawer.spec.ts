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

      await expect(page.getByText('الوصول بالمواصلات العامة (أتوبيس / ترام)')).toBeVisible();
      await expect(page.getByRole('link', { name: /افتح مسار المواصلات في خرائط جوجل/ })).toBeVisible();

      // Check route number badge and operating schedule
      await expect(page.getByTestId('transit-route-number-badge')).toBeVisible();
      await expect(page.getByTestId('transit-operating-schedule')).toBeVisible();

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
