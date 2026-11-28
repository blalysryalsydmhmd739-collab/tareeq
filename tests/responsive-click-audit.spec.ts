import { expect, test, type Page } from '@playwright/test';

async function assertAllVisibleElementsFitViewport(page: Page) {
  const result = await page.evaluate(() => {
    const vw = window.innerWidth;
    const scrollW = document.documentElement.scrollWidth;
    const violations: string[] = [];

    if (scrollW > vw + 1) {
      violations.push(`scrollWidth (${scrollW}) > innerWidth (${vw})`);
    }

    const selectors = '[role="dialog"], [role="alertdialog"], header button, header a';
    document.querySelectorAll(selectors).forEach((el) => {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      if (rect.left < -1 || rect.right > vw + 1 || rect.width > vw + 1) {
        violations.push(
          `${el.tagName}.${el.className} rect=[${Math.round(rect.left)}, ${Math.round(rect.right)}] vw=${vw}`
        );
      }
    });

    return violations;
  });

  expect(result).toEqual([]);
}

test.describe('Full Interactive Browser Responsiveness & Overlay Exit Audit', () => {
  for (const vp of [
    { width: 360, height: 800 },
    { width: 1280, height: 800 },
  ]) {
    test(`audits all popovers, modals, and drawers have visible close buttons at ${vp.width}x${vp.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(vp);

      // 1. Home '/'
      await page.goto('/');
      await page.waitForSelector('article');
      await assertAllVisibleElementsFitViewport(page);

      // --- A. Accessibility Popover ("إعدادات الوصول") ---
      const a11yTrigger = page.getByRole('button', { name: /إعدادات الوصول السريعة/ });
      await expect(a11yTrigger).toBeVisible();
      await a11yTrigger.click();

      const a11yPopover = page.getByRole('dialog', { name: 'إعدادات الوصول' });
      await expect(a11yPopover).toBeVisible();
      await assertAllVisibleElementsFitViewport(page);

      // Assert header close button exists and fits viewport
      const a11yCloseBtn = a11yPopover.getByRole('button', { name: 'إغلاق النافذة' });
      await expect(a11yCloseBtn).toBeVisible();
      const a11yCloseBox = await a11yCloseBtn.boundingBox();
      expect(a11yCloseBox).not.toBeNull();
      expect(a11yCloseBox!.x).toBeGreaterThanOrEqual(0);
      expect(a11yCloseBox!.x + a11yCloseBox!.width).toBeLessThanOrEqual(vp.width + 2);
      expect(a11yCloseBox!.width).toBeGreaterThanOrEqual(44);
      expect(a11yCloseBox!.height).toBeGreaterThanOrEqual(44);

      // Assert bottom Done button exists and fits viewport
      const a11yDoneBtn = a11yPopover.getByRole('button', { name: 'تم / إغلاق' });
      await expect(a11yDoneBtn).toBeVisible();
      const a11yDoneBox = await a11yDoneBtn.boundingBox();
      expect(a11yDoneBox).not.toBeNull();
      expect(a11yDoneBox!.x + a11yDoneBox!.width).toBeLessThanOrEqual(vp.width + 2);

      // Close via header close button and verify it closes
      await a11yCloseBtn.click();
      await expect(a11yPopover).not.toBeVisible();

      // Test reopening and closing via Done button
      await a11yTrigger.click();
      await expect(a11yPopover).toBeVisible();
      await a11yDoneBtn.click();
      await expect(a11yPopover).not.toBeVisible();

      // --- B. Filter Popover ("تصفية") ---
      const filterTrigger = page.getByRole('button', { name: 'تصفية', exact: true });
      await expect(filterTrigger).toBeVisible();
      await filterTrigger.click();

      const filterPopover = page.getByRole('dialog', { name: 'خيارات التصفية المتقدمة' });
      await expect(filterPopover).toBeVisible();
      await assertAllVisibleElementsFitViewport(page);

      // Assert header close button exists and fits viewport
      const filterCloseBtn = filterPopover.getByRole('button', { name: 'إغلاق نافذة التصفية' });
      await expect(filterCloseBtn).toBeVisible();
      const filterCloseBox = await filterCloseBtn.boundingBox();
      expect(filterCloseBox).not.toBeNull();
      expect(filterCloseBox!.x).toBeGreaterThanOrEqual(0);
      expect(filterCloseBox!.x + filterCloseBox!.width).toBeLessThanOrEqual(vp.width + 2);
      expect(filterCloseBox!.width).toBeGreaterThanOrEqual(44);
      expect(filterCloseBox!.height).toBeGreaterThanOrEqual(44);

      // Assert bottom Done button exists and fits viewport
      const filterDoneBtn = filterPopover.getByRole('button', { name: 'تم / إغلاق' });
      await expect(filterDoneBtn).toBeVisible();
      const filterDoneBox = await filterDoneBtn.boundingBox();
      expect(filterDoneBox).not.toBeNull();
      expect(filterDoneBox!.x + filterDoneBox!.width).toBeLessThanOrEqual(vp.width + 2);

      // Close via header close button
      await filterCloseBtn.click();
      await expect(filterPopover).not.toBeVisible();

      // Reopen and close via Done button
      await filterTrigger.click();
      await expect(filterPopover).toBeVisible();
      await filterDoneBtn.click();
      await expect(filterPopover).not.toBeVisible();

      // --- C. Suggest Place Modal ("اقترح مكاناً") ---
      const suggestTrigger = page.getByRole('button', { name: /اقترح مكاناً/ });
      await expect(suggestTrigger).toBeVisible();
      await suggestTrigger.click();

      const suggestDialog = page.getByRole('dialog', { name: /اقتراح إضافة مكان جديد/ });
      await expect(suggestDialog).toBeVisible();
      await assertAllVisibleElementsFitViewport(page);

      const suggestCloseBtn = suggestDialog.getByRole('button', { name: 'إغلاق النافذة' });
      await expect(suggestCloseBtn).toBeVisible();
      const suggestCloseBox = await suggestCloseBtn.boundingBox();
      expect(suggestCloseBox).not.toBeNull();
      expect(suggestCloseBox!.width).toBeGreaterThanOrEqual(44);
      expect(suggestCloseBox!.height).toBeGreaterThanOrEqual(44);
      await suggestCloseBtn.click();
      await expect(suggestDialog).not.toBeVisible();

      // --- D. PlaceDetailDrawer & Field Report Dialog ---
      const placeCardBtn = page.getByRole('button', { name: /التفاصيل والتقييم/ }).first();
      await placeCardBtn.click();

      // Check PlaceDetailDrawer close buttons
      const drawerCloseBtn = page.getByRole('button', { name: 'إغلاق لوحة التفاصيل' });
      await expect(drawerCloseBtn).toBeVisible();
      const backToMapBtn = page.getByTestId('back-to-map-btn');
      await expect(backToMapBtn).toBeVisible();
      await assertAllVisibleElementsFitViewport(page);

      // Open Field Report Form modal inside drawer
      const reportTrigger = page.getByRole('button', { name: /تقييم ميداني/ });
      await expect(reportTrigger).toBeVisible();
      await reportTrigger.click();

      const reportDialog = page.getByRole('dialog', { name: /تقييم ميداني/ });
      await expect(reportDialog).toBeVisible();
      await assertAllVisibleElementsFitViewport(page);

      const reportCloseBtn = reportDialog.getByRole('button', { name: 'إغلاق النافذة' });
      await expect(reportCloseBtn).toBeVisible();
      const reportCloseBox = await reportCloseBtn.boundingBox();
      expect(reportCloseBox).not.toBeNull();
      expect(reportCloseBox!.width).toBeGreaterThanOrEqual(44);
      expect(reportCloseBox!.height).toBeGreaterThanOrEqual(44);

      // Close field report dialog
      await reportCloseBtn.click();
      await expect(reportDialog).not.toBeVisible();

      // Return to map from PlaceDetailDrawer
      await drawerCloseBtn.click();
      await expect(drawerCloseBtn).not.toBeVisible();

      // --- E. Mobile Map Toggle ---
      if (vp.width < 1024) {
        const toggleBtn = page.getByRole('button', { name: /عرض (القائمة|الخريطة)/ });
        await expect(toggleBtn).toBeVisible();
        await toggleBtn.click();
        await assertAllVisibleElementsFitViewport(page);
        await toggleBtn.click();
        await assertAllVisibleElementsFitViewport(page);
      }

      // --- F. Other Pages ---
      for (const route of ['/profile', '/onboarding', '/admin']) {
        await page.goto(route);
        await page.waitForLoadState('domcontentloaded');
        await assertAllVisibleElementsFitViewport(page);
      }
    });
  }
});
