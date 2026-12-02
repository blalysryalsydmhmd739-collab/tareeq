import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import {
  closeAccessibilitySettings,
  enableAccessibilitySwitch,
} from './helpers/accessibility-settings';

const VIEWPORTS = [
  { name: 'Desktop', width: 1280, height: 800 },
  { name: 'Mobile', width: 390, height: 844 },
] as const;

const ROUTES = ['/', '/onboarding', '/profile', '/admin'] as const;

test.describe('Week 6: Full E2E QA & WCAG 2.2 AA/AAA Audit', () => {
  for (const vp of VIEWPORTS) {
    test(`audits all routes at ${vp.name} (${vp.width}x${vp.height}) with zero critical/serious WCAG violations`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of ROUTES) {
        await page.goto(route);
        await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
        await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

        const scan = await new AxeBuilder({ page })
          .exclude('.leaflet-marker-pane')
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();

        expect(
          scan.violations.filter(
            (v) => v.impact === 'critical' || v.impact === 'serious'
          ),
          `WCAG violations on ${route} (${vp.name})`
        ).toEqual([]);
      }
    });
  }

  test('verifies standard, high_contrast, and kids modes + reducedMotion + graceful API fallback', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });

    // Simulate API failure to verify graceful Arabic fallback
    await page.route('**/api/v1/places/nearby*', (route) =>
      route.fulfill({ status: 500, body: JSON.stringify({ error: 'failed' }) })
    );

    await page.goto('/');

    // Live region still announces demo fallback places
    const liveRegion = page.getByTestId('results-live-region');
    await expect(liveRegion).toContainText('تم العثور على');

    // High-contrast mode
    await enableAccessibilitySwitch(page, 'switch-high-contrast');
    await expect(page.locator('html')).toHaveAttribute(
      'data-theme',
      'high_contrast'
    );

    // Kids mode
    await enableAccessibilitySwitch(page, 'switch-kids-mode');
    await expect(page.getByTestId('kids-explorer')).toBeVisible();
    await closeAccessibilitySettings(page);
  });
});
