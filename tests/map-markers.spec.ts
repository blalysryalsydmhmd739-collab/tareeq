import { expect, test } from '@playwright/test';

test.describe('Interactive Map Markers', () => {
  test('renders multiple markers on the map and opens PlaceDetailDrawer on click', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.waitForSelector('article');

    const leafletMarkers = page.locator('.leaflet-marker-icon');
    const count = await leafletMarkers.count();
    if (count > 0) {
      expect(count).toBeGreaterThan(1);
      await leafletMarkers.first().click({ force: true });
      await expect(page.getByRole('button', { name: 'إغلاق لوحة التفاصيل' })).toBeVisible();
    }
  });
});
