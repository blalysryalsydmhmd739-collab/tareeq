import { expect, test } from '@playwright/test';

test.describe('Leaflet Map z-index Stacking & Overlay Protection', () => {
  test('asserts PlaceDetailDrawer is strictly on top of map at center and bottom via elementFromPoint on mobile (375x812)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await page.waitForSelector('article');

    // Toggle to map view so Leaflet renders its panes and markers
    await page.getByRole('button', { name: /عرض الخريطة/ }).click();
    await expect(page.getByRole('region', { name: 'خريطة الأماكن والمواقف' })).toBeVisible();

    // Wait for map markers to render
    const marker = page
      .locator('.leaflet-marker-icon, [aria-label="خريطة الأماكن والمواقف"] [role="button"][aria-label*="—"]')
      .first();
    await marker.waitFor({ state: 'visible', timeout: 10000 });
    await marker.click({ force: true });

    // Locate drawer
    const drawer = page.locator('[data-testid="place-detail-drawer"], aside[aria-label*="تفاصيل"]').first();
    await expect(drawer).toBeVisible();

    // Check bounding box
    const box = await drawer.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(300);

    const centerX = box!.x + box!.width / 2;
    const centerY = box!.y + box!.height / 2;
    const bottomY = box!.y + box!.height - 30;

    // Assert elementFromPoint at center of drawer is inside the drawer
    const isCenterInsideDrawer = await page.evaluate(
      ({ x, y }) => {
        const el = document.elementFromPoint(x, y);
        const drawerEl = document.querySelector('[data-testid="place-detail-drawer"]') || document.querySelector('aside[aria-label*="تفاصيل"]');
        return drawerEl ? drawerEl.contains(el) : false;
      },
      { x: centerX, y: centerY }
    );
    expect(isCenterInsideDrawer).toBe(true);

    // Assert elementFromPoint at bottom of drawer is inside the drawer
    const isBottomInsideDrawer = await page.evaluate(
      ({ x, y }) => {
        const el = document.elementFromPoint(x, y);
        const drawerEl = document.querySelector('[data-testid="place-detail-drawer"]') || document.querySelector('aside[aria-label*="تفاصيل"]');
        return drawerEl ? drawerEl.contains(el) : false;
      },
      { x: centerX, y: bottomY }
    );
    expect(isBottomInsideDrawer).toBe(true);

    // Assert Leaflet pane/tile/canvas is NOT on top
    const isLeafletOnTop = await page.evaluate(
      ({ x, y }) => {
        const el = document.elementFromPoint(x, y);
        return (
          el?.classList.contains('leaflet-container') ||
          el?.classList.contains('leaflet-tile') ||
          el?.classList.contains('leaflet-pane') ||
          el?.classList.contains('leaflet-marker-icon') ||
          Boolean(el?.closest('.leaflet-container'))
        );
      },
      { x: centerX, y: centerY }
    );
    expect(isLeafletOnTop).toBe(false);

    // Ensure close button can be clicked without obstruction
    await page.getByRole('button', { name: 'إغلاق لوحة التفاصيل' }).click();
    await expect(drawer).toBeHidden();
  });

  test('asserts PlaceDetailDrawer is strictly on top of map at desktop (1280x800)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.waitForSelector('article');

    // On desktop, list and map are both visible
    await page.getByRole('button', { name: /التفاصيل والتقييم/ }).first().click();

    const drawer = page.locator('[data-testid="place-detail-drawer"], aside[aria-label*="تفاصيل"]').first();
    await expect(drawer).toBeVisible();

    const box = await drawer.boundingBox();
    expect(box).not.toBeNull();

    const centerX = box!.x + box!.width / 2;
    const centerY = box!.y + box!.height / 2;

    const isCenterInsideDrawer = await page.evaluate(
      ({ x, y }) => {
        const el = document.elementFromPoint(x, y);
        const drawerEl = document.querySelector('[data-testid="place-detail-drawer"]') || document.querySelector('aside[aria-label*="تفاصيل"]');
        return drawerEl ? drawerEl.contains(el) : false;
      },
      { x: centerX, y: centerY }
    );
    expect(isCenterInsideDrawer).toBe(true);

    // Assert Leaflet elements do not bleed over the drawer
    const isLeafletOnTop = await page.evaluate(
      ({ x, y }) => {
        const el = document.elementFromPoint(x, y);
        return (
          el?.classList.contains('leaflet-container') ||
          el?.classList.contains('leaflet-tile') ||
          el?.classList.contains('leaflet-pane') ||
          el?.classList.contains('leaflet-marker-icon') ||
          Boolean(el?.closest('.leaflet-container'))
        );
      },
      { x: centerX, y: centerY }
    );
    expect(isLeafletOnTop).toBe(false);
  });
});
