import { test, expect } from '@playwright/test';

test.describe('/admin page - zero runtime errors', () => {
  test('production /admin loads without page errors (unauthenticated)', async ({ page }) => {
    const errors: string[] = [];
    const pageErrors: Error[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    page.on('pageerror', (error) => {
      pageErrors.push(error);
    });

    await page.goto('https://tareeq-rouge.vercel.app/admin');
    
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    const criticalErrors = errors.filter(err => 
      !err.includes('Failed to load resource') &&
      !err.includes('net::ERR_') &&
      !err.includes('favicon') &&
      !err.includes('favicon.ico')
    );
    
    // Log captured errors for diagnosis
    if (pageErrors.length > 0 || criticalErrors.length > 0) {
      console.log('===== UNEXPECTED ERRORS =====');
      pageErrors.forEach(err => {
        console.log('PAGE ERROR:', err.message);
        console.log('STACK:', err.stack);
      });
      criticalErrors.forEach(err => {
        console.log('CONSOLE ERROR:', err);
      });
    }

    // Verify access denied message is shown (unauthenticated)
    const accessDenied = page.locator('text=غير مصرح بالوصول إلى لوحة المراجعة');
    await expect(accessDenied).toBeVisible({ timeout: 10000 });

    // Zero page errors and zero critical console errors
    expect(pageErrors, 'Should have zero page errors').toHaveLength(0);
    expect(criticalErrors, 'Should have zero critical console errors').toHaveLength(0);
  });

  test('local /admin loads without page errors (unauthenticated)', async ({ page }) => {
    const errors: string[] = [];
    const pageErrors: Error[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    page.on('pageerror', (error) => {
      pageErrors.push(error);
    });

    await page.goto('/admin');
    
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    const criticalErrors = errors.filter(err => 
      !err.includes('Failed to load resource') &&
      !err.includes('net::ERR_') &&
      !err.includes('favicon')
    );

    // Verify access denied message
    const accessDenied = page.locator('text=غير مصرح بالوصول إلى لوحة المراجعة');
    await expect(accessDenied).toBeVisible({ timeout: 10000 });

    // Zero errors
    expect(pageErrors).toHaveLength(0);
    expect(criticalErrors).toHaveLength(0);
  });
});
