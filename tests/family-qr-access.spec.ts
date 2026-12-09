import { test, expect } from '@playwright/test';

/**
 * Family QR Access Verification
 * Tests that Family QR linking is accessible from Navbar Settings and /profile
 */

test.describe('Family QR Accessibility', () => {
  test('Navbar Settings shows Family QR link', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('header');

    // Open Settings popover
    const settingsButton = page.locator('button[aria-label*="إعدادات الوصول"]').first();
    await settingsButton.click();

    // Wait for popover to open
    await page.waitForSelector('[role="dialog"][aria-label*="إعدادات"]');

    // Check for Family QR link
    const familyQrLink = page.locator('a:has-text("ربط العائلة والمرافق")');
    await expect(familyQrLink).toBeVisible();

    // Verify it has QR icon
    const qrIcon = familyQrLink.locator('svg');
    await expect(qrIcon).toBeVisible();

    // Verify min height 44px
    const linkBox = await familyQrLink.boundingBox();
    expect(linkBox?.height).toBeGreaterThanOrEqual(44);
  });

  test('Family QR link navigates to /profile#family-qr', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('header');

    // Open Settings popover
    const settingsButton = page.locator('button[aria-label*="إعدادات الوصول"]').first();
    await settingsButton.click();

    // Click Family QR link
    const familyQrLink = page.locator('a:has-text("ربط العائلة والمرافق")');
    await familyQrLink.click();

    // Verify navigation
    await page.waitForURL(/\/profile/, { timeout: 5000 });
    expect(page.url()).toContain('/profile');
    expect(page.url()).toContain('#family-qr');

    // Verify popover closed
    await expect(page.locator('[role="dialog"][aria-label*="إعدادات"]')).not.toBeVisible();
  });

  test('Profile page shows Family QR section with id="family-qr"', async ({ page }) => {
    await page.goto('/profile');
    await page.waitForSelector('h1:has-text("الملف الشخصي")');

    // Check for Family QR section
    const familySection = page.locator('section#family-qr');
    await expect(familySection).toBeVisible();

    // Check heading
    const heading = familySection.locator('h2:has-text("ربط العائلة والمرافق")');
    await expect(heading).toBeVisible();

    // Check Shield icon
    const shieldIcon = familySection.locator('svg').first();
    await expect(shieldIcon).toBeVisible();

    // Verify section is near top (scroll position)
    const sectionBox = await familySection.boundingBox();
    expect(sectionBox?.y).toBeLessThan(2000); // Should be in upper portion of page
  });

  test('Family QR section is always visible regardless of role', async ({ page }) => {
    await page.goto('/profile');
    await page.waitForSelector('h1:has-text("الملف الشخصي")');

    // Family QR section should be visible even for guest users
    const familySection = page.locator('section#family-qr');
    await expect(familySection).toBeVisible();

    // FamilyQrLinker component should be rendered
    // Check for typical elements (tabs, buttons)
    const hasContent = await familySection.evaluate((el) => {
      return el.textContent && el.textContent.length > 100;
    });
    expect(hasContent).toBe(true);
  });

  test('Deep link /profile#family-qr scrolls to Family QR section', async ({ page }) => {
    await page.goto('/profile#family-qr');
    await page.waitForSelector('section#family-qr');

    // Wait for potential scroll
    await page.waitForTimeout(500);

    // Verify Family QR section is in viewport
    const familySection = page.locator('section#family-qr');
    await expect(familySection).toBeInViewport();
  });
});
