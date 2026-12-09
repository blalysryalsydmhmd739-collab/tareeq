import { test, expect } from '@playwright/test';

test.describe('Transit Map Performance Audit', () => {
  const DESKTOP_VIEWPORT = { width: 1280, height: 800 };
  const MOBILE_VIEWPORT = { width: 375, height: 812 };

  test('Desktop: cold load, API latency, SVG DOM count', async ({ page, browser }) => {
    await page.setViewportSize(DESKTOP_VIEWPORT);
    
    // Measure cold load
    const coldStart = Date.now();
    const networkPromise = page.waitForResponse(resp => 
      resp.url().includes('/api/v1/transit/network') && resp.status() === 200
    );
    
    await page.goto('https://tareeq-rouge.vercel.app/transit-map', {
      waitUntil: 'networkidle',
    });
    
    const networkResp = await networkPromise;
    const networkLatency = Date.now() - coldStart;
    const networkPayloadSize = (await networkResp.body()).length;
    
    // Wait for canvas to render
    await page.waitForSelector('svg', { timeout: 10000 });
    const coldLoadTime = Date.now() - coldStart;
    
    // Count SVG elements
    const svgStats = await page.evaluate(() => {
      const svg = document.querySelector('svg');
      if (!svg) return null;
      return {
        paths: svg.querySelectorAll('path').length,
        circles: svg.querySelectorAll('circle').length,
        texts: svg.querySelectorAll('text').length,
        groups: svg.querySelectorAll('g').length,
        total: svg.querySelectorAll('*').length,
      };
    });
    
    // Test pan/zoom responsiveness
    const canvas = page.locator('svg').first();
    await canvas.click({ position: { x: 500, y: 400 } });
    
    // Trigger zoom
    await canvas.dispatchEvent('wheel', { deltaY: -100 });
    await page.waitForTimeout(500);
    
    const zoomedSvgStats = await page.evaluate(() => {
      const svg = document.querySelector('svg');
      if (!svg) return null;
      return {
        paths: svg.querySelectorAll('path').length,
        circles: svg.querySelectorAll('circle').length,
        texts: svg.querySelectorAll('text').length,
      };
    });
    
    // Check for UI overlaps
    const uiElements = await page.evaluate(() => {
      const status = document.querySelector('[data-testid="transit-status-pill"]');
      const zoom = document.querySelector('[data-testid="transit-zoom-controls"]');
      const legend = document.querySelector('[data-testid="transit-legend"]');
      const planner = document.querySelector('[data-testid="transit-planner-popover"]');
      
      return {
        statusVisible: status ? window.getComputedStyle(status).display !== 'none' : false,
        zoomVisible: zoom ? window.getComputedStyle(zoom).display !== 'none' : false,
        legendVisible: legend ? window.getComputedStyle(legend).display !== 'none' : false,
        plannerVisible: planner ? window.getComputedStyle(planner).display !== 'none' : false,
        statusRect: status?.getBoundingClientRect(),
        zoomRect: zoom?.getBoundingClientRect(),
        legendRect: legend?.getBoundingClientRect(),
      };
    });
    
    console.log('=== DESKTOP AUDIT RESULTS ===');
    console.log('Cold Load Time:', coldLoadTime, 'ms');
    console.log('Network API Latency:', networkLatency, 'ms');
    console.log('Network Payload Size:', (networkPayloadSize / 1024).toFixed(2), 'KB');
    console.log('SVG Elements (idle):', svgStats);
    console.log('SVG Elements (zoomed):', zoomedSvgStats);
    console.log('UI State:', uiElements);
    
    expect(coldLoadTime).toBeLessThan(5000);
    expect(networkLatency).toBeLessThan(2000);
    expect(svgStats?.total).toBeLessThan(2000);
  });

  test('Mobile: load time, blur effects, touch responsiveness', async ({ page }) => {
    await page.setViewportSize(MOBILE_VIEWPORT);
    
    const mobileStart = Date.now();
    await page.goto('https://tareeq-rouge.vercel.app/transit-map', {
      waitUntil: 'networkidle',
    });
    await page.waitForSelector('svg', { timeout: 10000 });
    const mobileLoadTime = Date.now() - mobileStart;
    
    // Check backdrop-filter usage
    const blurElements = await page.evaluate(() => {
      const all = document.querySelectorAll('*');
      const blurred: string[] = [];
      all.forEach((el) => {
        const style = window.getComputedStyle(el);
        if (style.backdropFilter && style.backdropFilter !== 'none') {
          blurred.push(el.className);
        }
      });
      return blurred;
    });
    
    // Test touch pan
    const svg = page.locator('svg').first();
    const svgBox = await svg.boundingBox();
    if (svgBox) {
      await page.touchscreen.tap(svgBox.x + 200, svgBox.y + 400);
      await page.waitForTimeout(300);
    }
    
    console.log('=== MOBILE AUDIT RESULTS ===');
    console.log('Mobile Load Time:', mobileLoadTime, 'ms');
    console.log('Backdrop-filter Elements:', blurElements.length);
    console.log('Blur Classes:', blurElements);
    
    expect(mobileLoadTime).toBeLessThan(6000);
  });

  test('Route planning: overshoot detection', async ({ page }) => {
    await page.setViewportSize(DESKTOP_VIEWPORT);
    await page.goto('https://tareeq-rouge.vercel.app/transit-map');
    await page.waitForSelector('svg');
    
    // Open planner
    const plannerBtn = page.locator('[data-testid="transit-planner-toggle"]');
    await plannerBtn.click();
    await page.waitForSelector('[data-testid="transit-planner-popover"]');
    
    // Test الورديان → لوران route
    await page.fill('input[placeholder*="البداية"]', 'الورديان');
    await page.waitForTimeout(500);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    
    await page.fill('input[placeholder*="النهاية"]', 'لوران');
    await page.waitForTimeout(500);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    
    await page.waitForTimeout(2000);
    
    const routeInfo = await page.evaluate(() => {
      const journey = document.querySelector('[data-testid="journey-steps"]');
      return journey ? journey.textContent : null;
    });
    
    console.log('=== ROUTE PLANNING TEST ===');
    console.log('الورديان → لوران Route:', routeInfo);
    
    // Check if route includes سيدي بشر (overshoot indicator)
    const hasOvershoot = routeInfo?.includes('سيدي بشر');
    console.log('Overshoot detected:', hasOvershoot);
  });
});
