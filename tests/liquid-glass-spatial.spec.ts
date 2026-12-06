import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import {
  closeAccessibilitySettings,
  enableAccessibilitySwitch,
} from './helpers/accessibility-settings';

test.describe('Liquid Glass Spatial UI & Accessibility Verification', () => {
  test('renders monochrome map, floating spatial panels, zero AI search UI, and pointer/keyboard segmented control on desktop', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.waitForSelector('article');

    // Zero Ask AI / Sparkles search UI
    await expect(page.locator('button[aria-label*="بحث ذكي"]')).toHaveCount(0);
    await expect(page.getByText('اسأل الـ AI')).toHaveCount(0);

    // Monochrome filter applied on .leaflet-tile-pane
    const tileFilter = await page
      .locator('.leaflet-tile-pane')
      .evaluate((el) => getComputedStyle(el).filter);
    expect(tileFilter).toContain('grayscale(1)');

    // Global SVG #liquid-glass-refraction filter present
    await expect(page.locator('#liquid-glass-refraction')).toHaveCount(1);

    // LiquidSegmentedControl role="tablist" & role="tab" works via click + keyboard
    const statusTablist = page.getByRole('tablist', { name: 'تصنيف النتائج' });
    await expect(statusTablist).toBeVisible();
    const accessibleTab = statusTablist.getByRole('tab', {
      name: 'تصفية الأماكن المجهزة بالكامل فقط',
    });
    await accessibleTab.click();
    await expect(accessibleTab).toHaveAttribute('aria-selected', 'true');

    // Keyboard ArrowLeft moves to next tab in RTL
    await accessibleTab.focus();
    await page.keyboard.press('ArrowLeft');
    const partialTab = statusTablist.getByRole('tab', {
      name: 'تصفية الأماكن شبه المجهزة فقط',
    });
    await expect(partialTab).toHaveAttribute('aria-selected', 'true');

    // Pointer press-and-drag scrubbing across tabs
    const allTab = statusTablist.getByRole('tab', {
      name: 'عرض جميع الأماكن والجراجات',
    });
    const partialBox = await partialTab.boundingBox();
    const allBox = await allTab.boundingBox();
    expect(partialBox).not.toBeNull();
    expect(allBox).not.toBeNull();
    await page.mouse.move(
      partialBox!.x + partialBox!.width / 2,
      partialBox!.y + partialBox!.height / 2
    );
    await page.mouse.down();
    await page.mouse.move(
      allBox!.x + allBox!.width / 2,
      allBox!.y + allBox!.height / 2,
      { steps: 8 }
    );
    await page.mouse.up();
    await expect(allTab).toHaveAttribute('aria-selected', 'true');

    // Sidebar view switcher (الأماكن | التصفية)
    const sidebarTabs = page.getByRole('tablist', { name: 'تبديل عرض اللوحة الجانبية' });
    await sidebarTabs.getByRole('tab', { name: 'عرض لوحة التصفية المتقدمة' }).click();
    await expect(page.getByRole('region', { name: 'لوحة التصفية المتقدمة' })).toBeVisible();
    await sidebarTabs.getByRole('tab', { name: 'عرض قائمة الأماكن والبحث' }).click();

    // Floating Bottom-Left Amenities Dock toggles active state
    const rampBtn = page
      .getByRole('complementary', { name: 'تصفية سريعة للمرافق الأساسية' })
      .getByRole('button', { name: 'تصفية الأماكن المزودة بمنحدر آمن' });
    await rampBtn.click();
    await expect(rampBtn).toHaveAttribute('aria-pressed', 'true');
    await rampBtn.click();

    // Clicking map marker opens animated Dark Obsidian Glass PlacePreviewPopup
    const marker = page.locator('.leaflet-marker-icon').first();
    await marker.waitFor({ state: 'visible', timeout: 10000 });
    await marker.click({ force: true });

    const popup = page.getByTestId('place-preview-popup');
    await expect(popup).toBeVisible();
    await expect(popup.getByRole('button', { name: 'عرض التفاصيل والتقييم' })).toBeVisible();

    // Clicking CTA opens PlaceDetailDrawer
    await popup.getByRole('button', { name: 'عرض التفاصيل والتقييم' }).click();
    await expect(page.getByTestId('place-detail-drawer')).toBeVisible();
    await page.getByRole('button', { name: 'إغلاق لوحة التفاصيل' }).click();

    // Parking lot filter: hovering/clicking parking marker opens popup, clicking CTA/card opens drawer
    await statusTablist
      .getByRole('tab', { name: 'عرض الجراجات ومواقف السيارات المخصصة فقط' })
      .click();
    const parkingMarker = page.locator('.leaflet-marker-icon[title$="— جراج متاح"]').first();
    await parkingMarker.waitFor({ state: 'visible', timeout: 10000 });
    await parkingMarker.hover({ force: true });
    await expect(popup).toBeVisible();
    await expect(popup.getByText('موقف سيارات مجهز')).toBeVisible();
    await popup.getByRole('button', { name: 'عرض التفاصيل والتقييم' }).click();
    await expect(page.getByTestId('parking-detail-specs')).toBeVisible();
    await page.getByRole('button', { name: 'إغلاق لوحة التفاصيل' }).click();

    expect(errors).toEqual([]);
  });

  test('passes WCAG 2.2 AA in Standard and High-Contrast modes with dark map filter', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.waitForSelector('article');

    const stdAxe = await new AxeBuilder({ page })
      .exclude('.leaflet-marker-pane')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      stdAxe.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')
    ).toEqual([]);

    await enableAccessibilitySwitch(page, 'switch-high-contrast');
    await closeAccessibilitySettings(page);

    const hcTileFilter = await page
      .locator('.leaflet-tile-pane')
      .evaluate((el) => getComputedStyle(el).filter);
    expect(hcTileFilter).toContain('invert(1)');

    const hcAxe = await new AxeBuilder({ page })
      .exclude('.leaflet-marker-pane')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      hcAxe.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')
    ).toEqual([]);
  });

  test('mobile 375x812 has zero horizontal overflow and clean PlacePreviewPopup flow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await page.waitForSelector('article');

    const overflowList = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflowList).toBe(false);

    await page.getByRole('button', { name: 'عرض الخريطة' }).click();
    const marker = page.locator('.leaflet-marker-icon').first();
    await marker.waitFor({ state: 'visible', timeout: 10000 });
    await marker.click({ force: true });

    const popup = page.getByTestId('place-preview-popup');
    await expect(popup).toBeVisible();
    const overflowPopup = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflowPopup).toBe(false);

    // Escape closes preview popup cleanly
    await page.keyboard.press('Escape');
    await expect(popup).toBeHidden();
  });
});
