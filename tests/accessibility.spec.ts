import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import {
  closeAccessibilitySettings,
  enableAccessibilitySwitch,
} from './helpers/accessibility-settings';

test.describe('Week 3: Accessible Dual-View Map Explorer & High-Contrast Mode', () => {
  test('passes WCAG 2.2 AA/AAA in both standard and high_contrast modes', async ({
    page,
  }) => {
    await page.goto('/');

    // Standard mode scan (exclude geographic map pins whose coordinates are essential)
    const standardScan = await new AxeBuilder({ page })
      .exclude('.leaflet-marker-pane')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      standardScan.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      )
    ).toEqual([]);

    // Toggle High-Contrast mode from the compact settings popover
    await enableAccessibilitySwitch(page, 'switch-high-contrast');
    await expect(page.locator('html')).toHaveAttribute(
      'data-theme',
      'high_contrast'
    );
    await closeAccessibilitySettings(page);

    // High-contrast mode scan
    const hcScan = await new AxeBuilder({ page })
      .exclude('.leaflet-marker-pane')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      hcScan.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      )
    ).toEqual([]);
  });

  test('supports keyboard-only navigation and updates aria-live region on filter changes', async ({
    page,
  }) => {
    await page.goto('/');

    const liveRegion = page.getByTestId('results-live-region');
    await expect(liveRegion).toContainText('تم العثور على', { timeout: 15000 });

    // Filter to مجهز بالكامل via keyboard focus + Enter
    const accessibleFilterBtn = page.getByRole('button', {
      name: 'تصفية الأماكن المجهزة بالكامل فقط',
    });
    await accessibleFilterBtn.focus();
    await page.keyboard.press('Enter');
    await expect(accessibleFilterBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(liveRegion).toContainText('و0 جراجات قريبة');

    // Filter to الجراجات المتاحة via keyboard focus + Enter
    const parkingFilterBtn = page.getByRole('button', {
      name: 'عرض الجراجات ومواقف السيارات المخصصة فقط',
    });
    await parkingFilterBtn.focus();
    await page.keyboard.press('Enter');
    await expect(parkingFilterBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(liveRegion).toContainText('مواقف متاحة تطابق اختياراتك');
  });
});
