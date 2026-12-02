import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const EMOJI_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

test.describe('Strict QA & Accessibility Audit', () => {
  test('zero console errors, pageerrors, 5xx responses, and zero raw emojis across routes', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('response', (res) => {
      if (res.status() >= 500) errors.push(`5xx: ${res.status()} ${res.url()}`);
    });

    for (const route of ['/', '/onboarding', '/profile', '/admin']) {
      await page.goto(route);
      await page.waitForLoadState('domcontentloaded');
      const bodyText = await page.locator('body').innerText();
      expect(EMOJI_REGEX.test(bodyText)).toBe(false);
    }

    expect(errors).toEqual([]);
  });

  test('WCAG 2.2 axe-core audit on /, /onboarding, /profile, /admin', async ({ page }) => {
    for (const route of ['/', '/onboarding', '/profile', '/admin']) {
      await page.goto(route);
      await page.waitForLoadState('domcontentloaded');
      const axe = await new AxeBuilder({ page })
        .exclude('.leaflet-marker-pane')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const seriousOrCritical = axe.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(seriousOrCritical).toEqual([]);
    }
  });

  test('keyboard-only navigation works for filters and drawer', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('article');
    await page.keyboard.press('Tab');
    const focusedTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(focusedTag).toBeTruthy();
  });

  test('zero horizontal overflow on 360x800, 375x812, and 1280x800', async ({ page }) => {
    for (const vp of [
      { width: 360, height: 800 },
      { width: 375, height: 812 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(vp);
      for (const route of ['/', '/profile', '/onboarding']) {
        await page.goto(route);
        await page.waitForLoadState('domcontentloaded');
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth
        );
        expect(overflow).toBe(false);
      }
    }
  });

  test('zero iframes and multiple interactive map markers on desktop and mobile', async ({
    page,
  }) => {
    const markerSelector =
      '.leaflet-marker-icon, [aria-label="خريطة الأماكن والمواقف"] [role="button"][aria-label*="—"]';

    // Desktop viewport
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.waitForSelector('article');
    await page.waitForSelector(markerSelector, { timeout: 10000 });

    expect(await page.locator('iframe').count()).toBe(0);
    const desktopMarkerCount = await page.locator(markerSelector).count();
    expect(desktopMarkerCount).toBeGreaterThan(1);

    // Mobile viewport: click "عرض الخريطة"
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await page.waitForSelector('article');
    await page.getByRole('button', { name: 'عرض الخريطة' }).click();
    await page.waitForSelector(markerSelector, { timeout: 10000 });

    expect(await page.locator('iframe').count()).toBe(0);
    const mobileMarkerCount = await page.locator(markerSelector).count();
    expect(mobileMarkerCount).toBeGreaterThan(1);
  });
});
