import { test, expect } from '@playwright/test';

const LIVE_URL = 'https://tareeq-rouge.vercel.app';

/**
 * Phase A Verification - Critical Fixes Only
 * Fast smoke tests to verify P0+P1 fixes are deployed
 */

test.describe('Phase A Critical Fixes', () => {
  test.setTimeout(20000);

  test('Desktop: Transit map SVG element count < 700', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${LIVE_URL}/transit-map`);
    await page.waitForSelector('svg[viewBox]', { timeout: 10000 });
    await page.waitForTimeout(2000);

    const svgElementCount = await page.evaluate(() => {
      const svg = document.querySelector('svg[viewBox]');
      if (!svg) return 0;
      return svg.querySelectorAll('circle, text, path, line').length;
    });

    console.log('✓ Desktop idle SVG elements:', svgElementCount);
    expect(svgElementCount).toBeLessThan(700);
  });

  test('Mobile: Tier 2 stops visible at 0.65 scale', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`${LIVE_URL}/transit-map`);
    await page.waitForSelector('svg[viewBox]', { timeout: 10000 });
    await page.waitForTimeout(2000);

    const tier2Stats = await page.evaluate(() => {
      const nodes = document.querySelectorAll('g[data-graph-node][data-tier="2"]');
      let visibleCount = 0;
      nodes.forEach((node) => {
        const opacity = window.getComputedStyle(node as Element).opacity;
        if (parseFloat(opacity) > 0.5) visibleCount++;
      });
      return { total: nodes.length, visible: visibleCount };
    });

    console.log('✓ Mobile Tier 2 stops:', tier2Stats);
    expect(tier2Stats.visible).toBeGreaterThan(0);
    expect(tier2Stats.total).toBeGreaterThan(20);
  });

  test('Desktop: Zero console errors on main map', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(LIVE_URL);
    await page.waitForSelector('.leaflet-container', { timeout: 10000 });
    await page.waitForTimeout(2000);

    console.log('✓ Console errors:', errors.length);
    expect(errors.length).toBe(0);
  });

  test('Desktop: No navbar/zoom control overlaps', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(LIVE_URL);
    await page.waitForSelector('.leaflet-container');

    const zoomIn = page.locator('.leaflet-control-zoom-in').first();
    const header = page.locator('header').first();

    if ((await zoomIn.count()) > 0 && (await header.count()) > 0) {
      const zoomBox = await zoomIn.boundingBox();
      const headerBox = await header.boundingBox();

      if (zoomBox && headerBox) {
        const noOverlap = zoomBox.y + zoomBox.height < headerBox.y || 
                          zoomBox.y > headerBox.y + headerBox.height;
        
        console.log('✓ Zoom/Header overlap:', !noOverlap);
        expect(noOverlap).toBe(true);
      }
    }
  });

  test('API: Health check responds OK', async ({ request }) => {
    const response = await request.get(`${LIVE_URL}/api/health`);
    const data = await response.json();
    
    console.log('✓ Health check:', data.status);
    expect(response.status()).toBe(200);
    expect(data.status).toBe('ok');
  });

  test('API: Transit network returns data', async ({ request }) => {
    const response = await request.get(`${LIVE_URL}/api/v1/transit/network`);
    expect(response.status()).toBe(200);

    const data = await response.json();
    console.log('✓ Transit data:', {
      nodes: data.nodes?.length || 0,
      edges: data.edges?.length || 0,
    });
    
    expect(data.nodes).toBeDefined();
    expect(data.nodes.length).toBeGreaterThan(50);
  });
});
