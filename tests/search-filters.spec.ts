import { expect, test } from '@playwright/test';

test.describe('Search & Filter Controls End-to-End', () => {
  test('selecting education, accessible, 1km, and advanced filters updates /api/v1/places/nearby query params and UI', async ({
    page,
  }) => {
    const requestedUrls: string[] = [];
    page.on('request', (req) => {
      if (req.url().includes('/api/v1/places/nearby')) {
        requestedUrls.push(req.url());
      }
    });

    await page.goto('/');
    await page.waitForSelector('[data-testid="results-live-region"]');

    // 1. Select "مجهز بالكامل"
    await page.getByRole('button', { name: /تصفية الأماكن المجهزة بالكامل فقط/ }).click();
    await page.waitForTimeout(300);
    expect(requestedUrls.some((u) => u.includes('status=accessible'))).toBe(true);

    // 2. Open "تصفية" popover and select category "تعليم" & first radius option
    await page.getByRole('button', { name: 'تصفية', exact: true }).click();
    await page.getByLabel('تصنيف المكان').selectOption('education');
    await page.waitForTimeout(300);
    expect(requestedUrls.some((u) => u.includes('category=education'))).toBe(true);

    // 3. Select first radius option
    await page.getByLabel('نطاق البحث بالكيلومتر').selectOption({ index: 0 });
    await page.waitForTimeout(300);
    expect(requestedUrls.some((u) => u.includes('radius='))).toBe(true);

    // 4. Toggle "منحدر" inside the same popover
    await page.getByLabel('منحدر').check();
    await page.waitForTimeout(300);
    expect(requestedUrls.some((u) => u.includes('features=ramp'))).toBe(true);

    // Verify live region updates
    const liveText = await page.getByTestId('results-live-region').textContent();
    expect(liveText).toContain('تم العثور على');
  });
});
