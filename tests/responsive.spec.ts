import { expect, test } from '@playwright/test';

const SCREEN_SIZES = [
  { name: 'Mobile Small', width: 360, height: 640, isMobile: true },
  { name: 'Mobile Standard', width: 390, height: 844, isMobile: true },
  { name: 'Tablet', width: 768, height: 1024, isMobile: true },
  { name: 'Desktop', width: 1280, height: 800, isMobile: false },
] as const;

test.describe('Responsive Layout & Easy Map Access', () => {
  for (const screen of SCREEN_SIZES) {
    test(`renders cleanly with zero horizontal overflow on ${screen.name} (${screen.width}x${screen.height})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: screen.width, height: screen.height });
      await page.goto('/');

      // Verify no horizontal overflow
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(hasOverflow).toBe(false);

      // Verify Navbar links are accessible
      if (screen.width >= 640) {
        await expect(
          page.getByRole('link', { name: 'الخريطة', exact: true })
        ).toBeVisible();
      } else {
        await expect(
          page.getByRole('link', { name: /طريق/ })
        ).toBeVisible();
      }

      if (screen.isMobile) {
        // Mobile/Tablet floating map toggle should be visible
        const toggleBtn = page.getByRole('button', { name: 'عرض الخريطة' });
        await expect(toggleBtn).toBeVisible();
        await toggleBtn.click();
        await expect(
          page.getByRole('button', { name: 'عرض القائمة' })
        ).toBeVisible();
      } else {
        // Desktop split-screen shows both list and map simultaneously
        await expect(page.locator('#places-list-panel')).toBeVisible();
        await expect(
          page.getByRole('region', { name: 'خريطة الأماكن والمواقف' })
        ).toBeVisible();
      }
    });
  }

  test('provides one-click "فتح في خرائط Google" in place details drawer', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    const detailsBtn = page
      .getByRole('button', { name: /التفاصيل والتقييم/ })
      .first();
    await detailsBtn.click();

    const googleMapsLink = page.getByRole('link', {
      name: /فتح .* في خرائط Google/,
    });
    await expect(googleMapsLink).toBeVisible();
    await expect(googleMapsLink).toHaveAttribute(
      'href',
      /https:\/\/www\.google\.com\/maps\/search/
    );
  });
});
