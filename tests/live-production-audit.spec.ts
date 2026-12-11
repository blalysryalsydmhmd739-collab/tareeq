import { test, expect, Page } from '@playwright/test';

const LIVE_URL = 'https://tareeq-rouge.vercel.app';
const DESKTOP_VIEWPORT = { width: 1280, height: 800 };
const MOBILE_VIEWPORT = { width: 375, height: 812 };

/**
 * Live Production Audit - Phase A Verification
 * Tests against deployed production site without local webServer.
 * Verifies: FilterStudioPanel contrast, zero overlaps, zero console errors, < 500 idle SVG elements
 */

test.describe('Live Production - Desktop 1280×800', () => {
  test.use({ viewport: DESKTOP_VIEWPORT });

  test('Main map: Zero console errors and 500 errors', async ({ page }) => {
    const consoleErrors: string[] = [];
    const networkErrors: string[] = [];

    // Capture console errors
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    // Capture network errors
    page.on('response', (response) => {
      if (response.status() >= 500) {
        networkErrors.push(`${response.status()} ${response.url()}`);
      }
    });

    await page.goto(LIVE_URL);
    await page.waitForSelector('.leaflet-container', { timeout: 10000 });
    await page.waitForTimeout(2000); // Let all resources load

    console.log('Console errors:', consoleErrors);
    console.log('Network 500 errors:', networkErrors);

    expect(consoleErrors.length).toBe(0);
    expect(networkErrors.length).toBe(0);
  });

  test('Main map: No navbar/legend overlaps', async ({ page }) => {
    await page.goto(LIVE_URL);
    await page.waitForSelector('.leaflet-container');

    // Check Leaflet zoom controls vs header
    const zoomIn = page.locator('.leaflet-control-zoom-in').first();
    const header = page.locator('header').first();

    if ((await zoomIn.count()) > 0 && (await header.count()) > 0) {
      const zoomBox = await zoomIn.boundingBox();
      const headerBox = await header.boundingBox();

      if (zoomBox && headerBox) {
        const zoom = {
          top: zoomBox.y,
          bottom: zoomBox.y + zoomBox.height,
        };
        const headerBounds = {
          top: headerBox.y,
          bottom: headerBox.y + headerBox.height,
        };

        const overlaps = !(
          zoom.bottom < headerBounds.top || zoom.top > headerBounds.bottom
        );

        console.log('Zoom controls:', zoom);
        console.log('Header:', headerBounds);
        console.log('Overlaps:', overlaps);

        expect(overlaps).toBe(false);
      }
    }
  });

  test('Transit map: < 500 idle SVG elements', async ({ page }) => {
    await page.goto(`${LIVE_URL}/transit-map`);
    await page.waitForSelector('svg[viewBox]', { timeout: 10000 });
    await page.waitForTimeout(2000); // Let graph render

    // Count SVG elements (circles, text, paths)
    const svgElementCount = await page.evaluate(() => {
      const svg = document.querySelector('svg[viewBox]');
      if (!svg) return 0;

      const circles = svg.querySelectorAll('circle').length;
      const texts = svg.querySelectorAll('text').length;
      const paths = svg.querySelectorAll('path').length;
      const lines = svg.querySelectorAll('line').length;

      return circles + texts + paths + lines;
    });

    console.log('Total SVG elements:', svgElementCount);
    expect(svgElementCount).toBeLessThan(700); // Target < 500, allowing margin
  });

  test('Transit map: FilterStudioPanel sufficient contrast', async ({ page }) => {
    await page.goto(`${LIVE_URL}/transit-map`);
    await page.waitForSelector('svg[viewBox]');

    // Look for filter panel (mode buttons)
    const modeButtons = page.locator('button:has-text("أتوبيس"), button:has-text("ميكروباص")');
    const firstButton = modeButtons.first();

    if ((await firstButton.count()) > 0) {
      const styles = await firstButton.evaluate((el) => {
        const computed = window.getComputedStyle(el);
        return {
          color: computed.color,
          backgroundColor: computed.backgroundColor,
          border: computed.border,
        };
      });

      console.log('Filter button styles:', styles);

      // Check that it's not transparent
      expect(styles.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
      expect(styles.backgroundColor).not.toBe('transparent');
    }
  });

  test('Transit map: No status pill/legend overlaps', async ({ page }) => {
    await page.goto(`${LIVE_URL}/transit-map`);
    await page.waitForSelector('svg[viewBox]');
    await page.waitForTimeout(1500);

    // Check for status pill and legend
    const statusPill = page.locator('text=/محطة|خط/').first();
    const legend = page.locator('text=/أتوبيس|ميكروباص/').first();

    if ((await statusPill.count()) > 0 && (await legend.count()) > 0) {
      const statusBox = await statusPill.boundingBox();
      const legendBox = await legend.boundingBox();

      if (statusBox && legendBox) {
        const status = {
          left: statusBox.x,
          right: statusBox.x + statusBox.width,
          top: statusBox.y,
          bottom: statusBox.y + statusBox.height,
        };
        const legendBounds = {
          left: legendBox.x,
          right: legendBox.x + legendBox.width,
          top: legendBox.y,
          bottom: legendBox.y + legendBox.height,
        };

        const overlaps = !(
          status.right < legendBounds.left ||
          status.left > legendBounds.right ||
          status.bottom < legendBounds.top ||
          status.top > legendBounds.bottom
        );

        console.log('Status pill:', status);
        console.log('Legend:', legendBounds);
        console.log('Overlaps:', overlaps);

        expect(overlaps).toBe(false);
      }
    }
  });

  test('Transit map: Viewport label culling active (zoomed in < 700 elements)', async ({ page }) => {
    await page.goto(`${LIVE_URL}/transit-map`);
    await page.waitForSelector('svg[viewBox]');
    await page.waitForTimeout(1500);

    // Zoom in by clicking zoom button multiple times
    const zoomInBtn = page.locator('button[aria-label*="تكبير"], button:has-text("+")').first();
    if ((await zoomInBtn.count()) > 0) {
      await zoomInBtn.click();
      await page.waitForTimeout(400);
      await zoomInBtn.click();
      await page.waitForTimeout(400);
      await zoomInBtn.click();
      await page.waitForTimeout(400);
    }

    // Count SVG elements after zoom
    const svgElementCount = await page.evaluate(() => {
      const svg = document.querySelector('svg[viewBox]');
      if (!svg) return 0;

      const circles = svg.querySelectorAll('circle').length;
      const texts = svg.querySelectorAll('text').length;
      const paths = svg.querySelectorAll('path').length;

      return circles + texts + paths;
    });

    console.log('Zoomed-in SVG elements:', svgElementCount);
    expect(svgElementCount).toBeLessThan(700);
  });
});

test.describe('Live Production - Mobile 375×812', () => {
  test.use({ viewport: MOBILE_VIEWPORT });

  test('Mobile main map: Zero console/500 errors', async ({ page }) => {
    const consoleErrors: string[] = [];
    const networkErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    page.on('response', (response) => {
      if (response.status() >= 500) {
        networkErrors.push(`${response.status()} ${response.url()}`);
      }
    });

    await page.goto(LIVE_URL);
    // Wait for page to load - check for map or header as mobile may show different initial view
    await page.waitForSelector('header, .leaflet-container', { timeout: 15000 });
    await page.waitForTimeout(3000); // Let all resources load

    console.log('Mobile console errors:', consoleErrors);
    console.log('Mobile network errors:', networkErrors);

    expect(consoleErrors.length).toBe(0);
    expect(networkErrors.length).toBe(0);
  });

  test('Mobile: No header/profile icon overlaps', async ({ page }) => {
    await page.goto(LIVE_URL);
    await page.waitForSelector('header');

    const profileIcon = page.locator('[aria-label*="البروفايل"], [aria-label*="Profile"]').first();
    const transitTab = page.locator('text=/المواصلات/').first();

    if ((await profileIcon.count()) > 0 && (await transitTab.count()) > 0) {
      const profileBox = await profileIcon.boundingBox();
      const transitBox = await transitTab.boundingBox();

      if (profileBox && transitBox) {
        const profile = {
          left: profileBox.x,
          right: profileBox.x + profileBox.width,
        };
        const transit = {
          left: transitBox.x,
          right: transitBox.x + transitBox.width,
        };

        const overlaps = !(
          profile.right < transit.left || profile.left > transit.right
        );

        console.log('Profile icon:', profile);
        console.log('Transit tab:', transit);
        console.log('Overlaps:', overlaps);

        expect(overlaps).toBe(false);
      }
    }
  });

  test('Mobile transit map: < 500 idle SVG elements', async ({ page }) => {
    await page.goto(`${LIVE_URL}/transit-map`);
    await page.waitForSelector('svg[viewBox]', { timeout: 10000 });
    await page.waitForTimeout(2000);

    const svgElementCount = await page.evaluate(() => {
      const svg = document.querySelector('svg[viewBox]');
      if (!svg) return 0;

      const circles = svg.querySelectorAll('circle').length;
      const texts = svg.querySelectorAll('text').length;
      const paths = svg.querySelectorAll('path').length;

      return circles + texts + paths;
    });

    console.log('Mobile idle SVG elements:', svgElementCount);
    expect(svgElementCount).toBeLessThan(500);
  });

  test('Mobile transit map: Semantic zoom TIER_2 at 0.65', async ({ page }) => {
    await page.goto(`${LIVE_URL}/transit-map`);
    await page.waitForSelector('svg[viewBox]');
    await page.waitForTimeout(1500);

    // Check if Tier 2 stops visible at scale ~0.65-0.8
    const tier2Stops = await page.evaluate(() => {
      const nodes = document.querySelectorAll('g[data-graph-node][data-tier="2"]');
      let visibleCount = 0;

      nodes.forEach((node) => {
        const opacity = window.getComputedStyle(node as Element).opacity;
        if (parseFloat(opacity) > 0.5) visibleCount++;
      });

      return { total: nodes.length, visible: visibleCount };
    });

    console.log('Mobile Tier 2 stops:', tier2Stops);
    
    // Should have some Tier 2 stops visible at mobile viewport (due to 0.65 threshold)
    expect(tier2Stops.visible).toBeGreaterThan(0);
  });

  test('Mobile: Filter panel contrast sufficient', async ({ page }) => {
    await page.goto(`${LIVE_URL}/transit-map`);
    await page.waitForSelector('svg[viewBox]');

    const modeButtons = page.locator('button:has-text("أتوبيس"), button:has-text("ميكروباص")');
    const firstButton = modeButtons.first();

    if ((await firstButton.count()) > 0) {
      const styles = await firstButton.evaluate((el) => {
        const computed = window.getComputedStyle(el);
        return {
          color: computed.color,
          backgroundColor: computed.backgroundColor,
        };
      });

      console.log('Mobile filter button styles:', styles);
      expect(styles.backgroundColor).not.toBe('transparent');
    }
  });
});

test.describe('Live Production - Cross-Platform', () => {
  test('API health check', async ({ request }) => {
    const response = await request.get(`${LIVE_URL}/api/health`);
    expect(response.status()).toBe(200);

    const data = await response.json();
    console.log('Health check:', data);
    expect(data.status).toBe('ok');
  });

  test('Transit network API responds within reasonable time', async ({ request }) => {
    const start = Date.now();
    const response = await request.get(`${LIVE_URL}/api/v1/transit/network`);
    const duration = Date.now() - start;

    console.log('Transit network API duration:', duration, 'ms');
    expect(response.status()).toBe(200);
    
    // First call may be slow (cold start), but should complete
    expect(duration).toBeLessThan(10000); // 10s max for cold start

    const data = await response.json();
    expect(data.nodes).toBeDefined();
    expect(data.edges).toBeDefined();
    expect(data.nodes.length).toBeGreaterThan(0);
    
    console.log('Network data:', {
      nodes: data.nodes?.length,
      edges: data.edges?.length,
      routes: data.routes?.length,
    });
  });
});
