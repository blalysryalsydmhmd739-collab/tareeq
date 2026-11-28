import { expect, test } from '@playwright/test';

const MOBILE_ROUTES = ['/', '/profile', '/onboarding'] as const;

test.describe('Mobile Responsiveness & Zero Horizontal Overflow (375x812)', () => {
  for (const route of MOBILE_ROUTES) {
    test(`has zero horizontal overflow on ${route} at 375x812`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await page.goto(route);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflow).toBe(false);

      if (route === '/') {
        const headerButtons = page.locator('header a, header button');
        const count = await headerButtons.count();
        for (let i = 0; i < count; i++) {
          const btn = headerButtons.nth(i);
          if (await btn.isVisible()) {
            const box = await btn.boundingBox();
            expect(box).not.toBeNull();
            expect(box!.x).toBeGreaterThanOrEqual(0);
            expect(box!.x + box!.width).toBeLessThanOrEqual(375 + 1);
          }
        }
      }
    });
  }
});
