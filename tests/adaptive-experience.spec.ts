import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Profile-Driven Adaptive Experience Engine', () => {
  test('visual mode shows audio narration button and passes axe-core', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('tareeq_accessibility_need', 'visual');
    });
    await page.goto('/');
    await page.waitForSelector('article');
    await page.getByRole('button', { name: /التفاصيل والتقييم/ }).first().click();

    await expect(page.getByRole('button', { name: /استمع لتفاصيل المكان|إيقاف الصوت/ })).toBeVisible();

    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations).toEqual([]);
  });

  test('hearing mode shows visual checklist and passes axe-core', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('tareeq_accessibility_need', 'hearing');
    });
    await page.goto('/');
    await page.waitForSelector('article');
    await page.getByRole('button', { name: /التفاصيل والتقييم/ }).first().click();

    await expect(page.getByText('قائمة التحقق البصرية السريعة')).toBeVisible();

    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations).toEqual([]);
  });
});
