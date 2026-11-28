import { expect, test } from '@playwright/test';

test.describe('Clean Map/Place-Detail Replacement Flow', () => {
  test('opens place from list on mobile (375x812), unmounts map, displays all action buttons, and restores map on return', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await page.waitForSelector('article');

    // Initially in list view on mobile
    await expect(page.getByRole('region', { name: 'قائمة الأماكن والجراجات' })).toBeVisible();

    // 1. Open a place from the list
    const detailBtn = page.getByRole('button', { name: /التفاصيل والتقييم/ }).first();
    await detailBtn.click();

    // Assert PlaceDetailDrawer is visible in place of the map/list
    const drawer = page.getByTestId('place-detail-drawer');
    await expect(drawer).toBeVisible();

    // Assert the Leaflet map container is completely unmounted/hidden
    await expect(page.locator('.leaflet-container')).toBeHidden();
    await expect(page.getByRole('region', { name: 'خريطة الأماكن والمواقف' })).toBeHidden();

    // Assert mobile floating toggle button is completely hidden/unmounted
    await expect(page.getByRole('button', { name: /عرض الخريطة|عرض القائمة/ })).toBeHidden();

    // 2. Assert all drawer action buttons are 100% visible and clickable without overlap

    // Walking Directions Link
    const walkingLink = page.getByRole('link', { name: /ابدأ التوجيه الصوتي مشياً/ });
    await expect(walkingLink).toBeVisible();

    // Driving Directions Link
    const drivingLink = page.getByRole('link', { name: /توجيه بالسيارة/ });
    await expect(drivingLink).toBeVisible();

    // Public Transit Link
    const transitLink = page.getByRole('link', { name: /افتح مسار المواصلات في خرائط جوجل/ });
    await expect(transitLink).toBeVisible();

    // Show-to-Driver Button & Modal Interaction
    const showDriverBtn = page.getByTestId('show-to-driver-btn');
    await expect(showDriverBtn).toBeVisible();
    await showDriverBtn.click();

    const driverModal = page.getByTestId('show-to-driver-modal');
    await expect(driverModal).toBeVisible();
    await expect(driverModal).toContainText('من فضلك أنزلني عند:');
    // Dismiss modal via Escape
    await page.keyboard.press('Escape');
    await expect(driverModal).toBeHidden();

    // Field Report Button
    const reportBtn = page.getByRole('button', { name: /تقييم ميداني/ });
    await expect(reportBtn).toBeVisible();
    await reportBtn.click();

    const reportDialog = page.locator('dialog[open]');
    await expect(reportDialog).toBeVisible();
    await page.getByRole('button', { name: 'إغلاق نافذة التقييم الميداني' }).click();
    await expect(reportDialog).toBeHidden();

    // 3. Assert prominent "العودة للخريطة" top button restores the Leaflet map cleanly
    const backToMapBtn = page.getByRole('button', { name: 'العودة للخريطة' });
    await expect(backToMapBtn).toBeVisible();
    await backToMapBtn.click();

    // Drawer should be hidden/unmounted
    await expect(drawer).toBeHidden();

    // Map should be mounted and visible
    await expect(page.getByRole('region', { name: 'خريطة الأماكن والمواقف' })).toBeVisible();
    await expect(page.locator('.leaflet-container')).toBeVisible();

    // Floating toggle button should be restored
    await expect(page.getByRole('button', { name: 'عرض القائمة' })).toBeVisible();
  });

  test('opens place from map marker on mobile (375x812), unmounts map, and restores map via back button', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await page.waitForSelector('article');

    // Switch to map view
    await page.getByRole('button', { name: 'عرض الخريطة' }).click();
    await expect(page.getByRole('region', { name: 'خريطة الأماكن والمواقف' })).toBeVisible();

    // Wait for Leaflet markers
    const marker = page.locator('.leaflet-marker-icon').first();
    await marker.waitFor({ state: 'visible', timeout: 10000 });
    await marker.click({ force: true });

    // Assert PlaceDetailDrawer replaces the map
    const drawer = page.getByTestId('place-detail-drawer');
    await expect(drawer).toBeVisible();
    await expect(page.locator('.leaflet-container')).toBeHidden();
    await expect(page.getByRole('button', { name: /عرض الخريطة|عرض القائمة/ })).toBeHidden();

    // Click "العودة للخريطة"
    await page.getByRole('button', { name: 'العودة للخريطة' }).click();

    // Assert map is cleanly restored
    await expect(drawer).toBeHidden();
    await expect(page.locator('.leaflet-container')).toBeVisible();
    await expect(page.getByRole('region', { name: 'خريطة الأماكن والمواقف' })).toBeVisible();
  });

  test('Escape key closes PlaceDetailDrawer and restores map cleanly', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await page.waitForSelector('article');

    // Open place from list
    await page.getByRole('button', { name: /التفاصيل والتقييم/ }).first().click();
    const drawer = page.getByTestId('place-detail-drawer');
    await expect(drawer).toBeVisible();

    // Press Escape
    await page.keyboard.press('Escape');

    // Assert drawer closed and map is restored
    await expect(drawer).toBeHidden();
    await expect(page.getByRole('region', { name: 'خريطة الأماكن والمواقف' })).toBeVisible();
    await expect(page.locator('.leaflet-container')).toBeVisible();
  });
});
