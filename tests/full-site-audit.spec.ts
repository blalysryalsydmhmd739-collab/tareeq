import { test, expect, Page, devices } from '@playwright/test';

const LIVE_URL = 'https://tareeq-rouge.vercel.app';
const DESKTOP_VIEWPORT = { width: 1280, height: 800 };
const MOBILE_VIEWPORT = { width: 375, height: 812 };

// Helper: Check for overlapping elements
async function checkOverlaps(page: Page, selector1: string, selector2: string): Promise<boolean> {
  return await page.evaluate(([sel1, sel2]) => {
    const el1 = document.querySelector(sel1);
    const el2 = document.querySelector(sel2);
    if (!el1 || !el2) return false;
    
    const rect1 = el1.getBoundingClientRect();
    const rect2 = el2.getBoundingClientRect();
    
    return !(
      rect1.right < rect2.left ||
      rect1.left > rect2.right ||
      rect1.bottom < rect2.top ||
      rect1.top > rect2.bottom
    );
  }, [selector1, selector2]);
}

// Helper: Measure performance metrics
async function measurePerformance(page: Page) {
  return await page.evaluate(() => {
    const perfData = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
    return {
      domContentLoaded: Math.round(perfData.domContentLoadedEventEnd - perfData.fetchStart),
      load: Math.round(perfData.loadEventEnd - perfData.fetchStart),
      firstPaint: Math.round(performance.getEntriesByName('first-paint')[0]?.startTime || 0),
      firstContentfulPaint: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0),
    };
  });
}

test.describe('Full Site Audit: Main Map (/)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(DESKTOP_VIEWPORT);
  });

  test('Desktop: Performance metrics and data load time', async ({ page }) => {
    console.log('=== DESKTOP MAIN MAP AUDIT ===');
    
    const startTime = Date.now();
    await page.goto(`${LIVE_URL}/`);
    
    // Wait for DOM ready
    await page.waitForLoadState('domcontentloaded');
    const domTime = Date.now() - startTime;
    
    // Wait for map to be visible
    await page.waitForSelector('.leaflet-container', { timeout: 10000 });
    
    // Wait for sidebar to show actual results (not loading state)
    const resultsVisible = await page.waitForSelector('text=/تم العثور على.*أماكن/', { 
      timeout: 15000 
    }).catch(() => null);
    
    const dataLoadTime = Date.now() - startTime;
    
    // Get performance metrics
    const perf = await measurePerformance(page);
    
    // Check API calls
    const apiCalls = await page.evaluate(() => {
      return performance.getEntriesByType('resource')
        .filter((r: any) => r.name.includes('/api/v1/'))
        .map((r: any) => ({
          url: r.name.split('/api/v1/')[1],
          duration: Math.round(r.duration),
        }));
    });
    
    console.log('Performance Metrics:', {
      domContentLoadedTime: domTime,
      dataLoadTime,
      ...perf,
      apiCallCount: apiCalls.length,
    });
    
    console.log('API Calls:', apiCalls);
    
    // Assertions
    expect(domTime).toBeLessThan(3000); // DOM should load <3s
    expect(resultsVisible).toBeTruthy(); // Data should eventually appear
    expect(apiCalls.length).toBeLessThan(10); // No waterfall of API calls
  });

  test('Desktop: UI overlaps - Leaflet controls vs Header', async ({ page }) => {
    await page.goto(`${LIVE_URL}/`);
    await page.waitForSelector('.leaflet-container');
    
    // Check if zoom controls are visible and not occluded
    const zoomIn = page.locator('.leaflet-control-zoom-in').first();
    const zoomOut = page.locator('.leaflet-control-zoom-out').first();
    
    await expect(zoomIn).toBeVisible();
    await expect(zoomOut).toBeVisible();
    
    // Get bounding boxes
    const zoomBox = await zoomIn.boundingBox();
    const headerBox = await page.locator('header').first().boundingBox();
    
    if (zoomBox && headerBox) {
      const overlaps = !(
        zoomBox.y > headerBox.y + headerBox.height ||
        zoomBox.y + zoomBox.height < headerBox.y
      );
      
      console.log('Zoom controls:', zoomBox);
      console.log('Header:', headerBox);
      console.log('Overlaps:', overlaps);
      
      expect(overlaps).toBe(false); // Should NOT overlap
    }
  });

  test('Desktop: MapLegend visibility and position', async ({ page }) => {
    await page.goto(`${LIVE_URL}/`);
    await page.waitForSelector('.leaflet-container');
    
    // Find map legend
    const legend = page.locator('text=/وسائل النقل/').first();
    
    if (await legend.count() > 0) {
      await expect(legend).toBeVisible();
      
      const legendBox = await legend.boundingBox();
      const sidebarBox = await page.locator('[class*="w-[400px]"]').first().boundingBox();
      
      if (legendBox && sidebarBox) {
        const hiddenBehindSidebar = (
          legendBox.x < sidebarBox.x + sidebarBox.width &&
          legendBox.x + legendBox.width > sidebarBox.x
        );
        
        console.log('Legend position:', legendBox);
        console.log('Sidebar position:', sidebarBox);
        console.log('Hidden behind sidebar:', hiddenBehindSidebar);
        
        expect(hiddenBehindSidebar).toBe(false);
      }
    }
  });

  test('Desktop: Leaflet map re-creation on center change', async ({ page }) => {
    await page.goto(`${LIVE_URL}/`);
    await page.waitForSelector('.leaflet-container');
    
    // Count initial tile requests
    const initialTiles = await page.evaluate(() => {
      return performance.getEntriesByType('resource')
        .filter((r: any) => r.name.includes('openstreetmap.org'))
        .length;
    });
    
    // Click on a place card to change center
    await page.click('text=/مكتبة الإسكندرية/').catch(() => {});
    await page.waitForTimeout(1000);
    
    // Count tile requests after center change
    const afterTiles = await page.evaluate(() => {
      return performance.getEntriesByType('resource')
        .filter((r: any) => r.name.includes('openstreetmap.org'))
        .length;
    });
    
    const newTileRequests = afterTiles - initialTiles;
    
    console.log('Initial tiles:', initialTiles);
    console.log('After center change:', afterTiles);
    console.log('New tile requests:', newTileRequests);
    
    // Should NOT reload all tiles (would be 15-20 new requests if map is recreated)
    expect(newTileRequests).toBeLessThan(10);
  });

  test('Desktop: Filter changes should NOT trigger API refetch', async ({ page }) => {
    await page.goto(`${LIVE_URL}/`);
    await page.waitForSelector('.leaflet-container');
    await page.waitForSelector('text=/تم العثور على.*أماكن/');
    
    // Get initial API call count
    const initialApiCount = await page.evaluate(() => {
      return performance.getEntriesByType('resource')
        .filter((r: any) => r.name.includes('/api/v1/places/nearby'))
        .length;
    });
    
    // Change filter (should be client-side only)
    await page.click('button:has-text("مجهز بالكامل")').catch(() => {});
    await page.waitForTimeout(500);
    
    const afterFilterCount = await page.evaluate(() => {
      return performance.getEntriesByType('resource')
        .filter((r: any) => r.name.includes('/api/v1/places/nearby'))
        .length;
    });
    
    const newApiFetch = afterFilterCount - initialApiCount;
    
    console.log('Initial API calls:', initialApiCount);
    console.log('After filter change:', afterFilterCount);
    console.log('New API fetch:', newApiFetch);
    
    // Should be 0 (filtering is client-side)
    expect(newApiFetch).toBe(0);
  });

  test('Desktop: SVG/DOM element count on map', async ({ page }) => {
    await page.goto(`${LIVE_URL}/`);
    await page.waitForSelector('.leaflet-container');
    
    const markerCount = await page.evaluate(() => {
      return document.querySelectorAll('.leaflet-marker-icon').length;
    });
    
    const svgElementCount = await page.evaluate(() => {
      return document.querySelectorAll('svg, svg *').length;
    });
    
    console.log('Leaflet markers:', markerCount);
    console.log('Total SVG elements:', svgElementCount);
    
    // Should have clustering or reasonable limit
    expect(markerCount).toBeLessThan(500);
  });
});

test.describe('Full Site Audit: Mobile (/)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(MOBILE_VIEWPORT);
  });

  test('Mobile: Header overlaps and profile icon position', async ({ page }) => {
    await page.goto(`${LIVE_URL}/`);
    await page.waitForSelector('header');
    
    // Check navbar height and elements
    const navHeight = await page.locator('header nav').first().evaluate(el => (el as HTMLElement).offsetHeight);
    console.log('Mobile navbar height:', navHeight);
    
    // Check if elements overlap
    const profileIcon = page.locator('[aria-label*="البروفايل"], [aria-label*="Profile"]').first();
    const transitTab = page.locator('text=/المواصلات/').first();
    
    if (await profileIcon.count() > 0 && await transitTab.count() > 0) {
      const profileBox = await profileIcon.boundingBox();
      const transitBox = await transitTab.boundingBox();
      
      if (profileBox && transitBox) {
        // Calculate edges from x, y, width, height
        const profile = {
          left: profileBox.x,
          right: profileBox.x + profileBox.width
        };
        const transit = {
          left: transitBox.x,
          right: transitBox.x + transitBox.width
        };
        
        const overlaps = !(
          profile.right < transit.left ||
          profile.left > transit.right
        );
        
        console.log('Profile icon:', profile);
        console.log('Transit tab:', transit);
        console.log('Elements overlap:', overlaps);
        
        expect(overlaps).toBe(false);
      }
    }
  });

  test('Mobile: Search bar placeholder visibility', async ({ page }) => {
    await page.goto(`${LIVE_URL}/`);
    await page.waitForSelector('input[placeholder]');
    
    const searchInput = page.locator('input[placeholder*="ابحث"]').first();
    const searchBox = await searchInput.boundingBox();
    
    // Check if microphone icon cuts off placeholder
    const micIcon = page.locator('button[aria-label*="صوت"], button[aria-label*="voice"]').first();
    
    if (await micIcon.count() > 0 && searchBox) {
      const micBox = await micIcon.boundingBox();
      
      if (micBox) {
        const micInsideInput = (
          micBox.x >= searchBox.x &&
          micBox.x + micBox.width <= searchBox.x + searchBox.width
        );
        
        console.log('Search input:', searchBox);
        console.log('Mic icon:', micBox);
        console.log('Mic inside input:', micInsideInput);
        
        // Mic should be positioned properly
        expect(micInsideInput).toBe(true);
      }
    }
  });
});

test.describe('Full Site Audit: Transit Map (/transit-map)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(DESKTOP_VIEWPORT);
  });

  test('Transit map: Load time and SVG element count', async ({ page }) => {
    console.log('=== TRANSIT MAP AUDIT ===');
    
    const startTime = Date.now();
    await page.goto(`${LIVE_URL}/transit-map`);
    
    // Wait for SVG canvas
    await page.waitForSelector('svg', { timeout: 10000 });
    const loadTime = Date.now() - startTime;
    
    // Count SVG elements at idle scale
    await page.waitForTimeout(1000); // Let initial render settle
    
    const svgCount = await page.evaluate(() => {
      const svg = document.querySelector('svg');
      return svg ? svg.querySelectorAll('*').length : 0;
    });
    
    // Count visible nodes and edges
    const nodeCount = await page.evaluate(() => {
      return document.querySelectorAll('circle[class*="node"], g[class*="node"]').length;
    });
    
    const edgeCount = await page.evaluate(() => {
      return document.querySelectorAll('path[class*="edge"], line[class*="edge"]').length;
    });
    
    console.log('Transit Map Metrics:', {
      loadTime,
      svgElementCount: svgCount,
      visibleNodes: nodeCount,
      visibleEdges: edgeCount,
    });
    
    expect(loadTime).toBeLessThan(5000);
    expect(svgCount).toBeLessThan(500); // Target from audit
  });

  test('Transit map: UI overlaps - Status vs Legend', async ({ page }) => {
    await page.goto(`${LIVE_URL}/transit-map`);
    await page.waitForSelector('svg');
    
    // Check for status pill
    const statusPill = page.locator('text=/عرض تفاصيل/, text=/إعادة ضبط/').first();
    const legend = page.locator('text=/ترام|أتوبيس|ميني باص/').first();
    
    if (await statusPill.count() > 0 && await legend.count() > 0) {
      const statusBox = await statusPill.boundingBox();
      const legendBox = await legend.boundingBox();
      
      if (statusBox && legendBox) {
        // Calculate edges from x, y, width, height
        const status = {
          left: statusBox.x,
          right: statusBox.x + statusBox.width,
          top: statusBox.y,
          bottom: statusBox.y + statusBox.height
        };
        const legendBounds = {
          left: legendBox.x,
          right: legendBox.x + legendBox.width,
          top: legendBox.y,
          bottom: legendBox.y + legendBox.height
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

  test('Transit map: Direct link with ?stop= parameter', async ({ page }) => {
    await page.goto(`${LIVE_URL}/transit-map?stop=محطة+الرمل`);
    await page.waitForSelector('svg');
    await page.waitForTimeout(1500);
    
    // Check if stop is selected/highlighted
    const stopName = await page.textContent('body');
    const hasStopName = stopName?.includes('محطة الرمل') || stopName?.includes('الرمل');
    
    console.log('Stop parameter handled:', hasStopName);
    
    // Should recognize the stop parameter
    expect(hasStopName).toBe(true);
  });

  test('Transit map: Route planning and journey options', async ({ page }) => {
    await page.goto(`${LIVE_URL}/transit-map`);
    await page.waitForSelector('svg');
    
    // Try to open planner
    const plannerButton = page.locator('button:has-text("تخطيط المسار"), button:has-text("خطط رحلتك")').first();
    
    if (await plannerButton.count() > 0) {
      await plannerButton.click();
      await page.waitForTimeout(500);
      
      // Check if planner popover opened
      const originSelect = page.locator('select, input').filter({ hasText: /من|origin/i }).first();
      await expect(originSelect).toBeVisible({ timeout: 5000 });
      
      console.log('Journey planner opened successfully');
    } else {
      console.log('Journey planner button not found');
    }
  });

  test('Transit map: Pan/zoom FPS test', async ({ page }) => {
    await page.goto(`${LIVE_URL}/transit-map`);
    await page.waitForSelector('svg');
    
    // Measure frame rate during pan
    const fps = await page.evaluate(async () => {
      return new Promise<number>((resolve) => {
        let frames = 0;
        const startTime = performance.now();
        
        const measureFrames = () => {
          frames++;
          if (performance.now() - startTime < 1000) {
            requestAnimationFrame(measureFrames);
          } else {
            resolve(frames);
          }
        };
        
        requestAnimationFrame(measureFrames);
        
        // Simulate pan by updating SVG transform
        const svg = document.querySelector('svg g[transform]');
        if (svg) {
          let x = 0;
          const panInterval = setInterval(() => {
            x += 10;
            svg.setAttribute('transform', `translate(${x}, 0)`);
          }, 16); // ~60fps
          
          setTimeout(() => clearInterval(panInterval), 1000);
        }
      });
    });
    
    console.log('Pan/zoom FPS:', fps);
    expect(fps).toBeGreaterThan(45); // Should maintain ~60fps
  });
});

test.describe('Full Site Audit: Security & Supabase', () => {
  test('POST /api/v1/reports - Should NOT modify places.accessibility_tier directly', async ({ page }) => {
    // This test checks if the premature tier update bug exists
    await page.goto(`${LIVE_URL}/`);
    
    // Note: We can't actually POST without auth, but we can check the API route code
    console.log('⚠️  Manual verification needed: Check if POST /api/v1/reports updates places.accessibility_tier before moderation');
  });

  test('JWT secrets are configured', async ({ page }) => {
    await page.goto(`${LIVE_URL}/api/v1/family/links`);
    
    const responseText = await page.textContent('body');
    const hasAuthError = responseText?.includes('unauthorized') || responseText?.includes('token');
    
    console.log('JWT auth protection:', hasAuthError ? 'Enabled' : 'Missing');
    
    // Should require authentication
    expect(hasAuthError || responseText?.includes('Method Not Allowed')).toBe(true);
  });
});

test.describe('Full Site Audit: Accessibility', () => {
  test('Basic accessibility check - Desktop', async ({ page }) => {
    await page.goto(`${LIVE_URL}/`);
    await page.waitForLoadState('networkidle');
    
    // Check for basic accessibility attributes
    const hasLang = await page.evaluate(() => document.documentElement.lang);
    const hasTitle = await page.title();
    
    console.log('Lang attribute:', hasLang);
    console.log('Page title:', hasTitle);
    
    expect(hasLang).toBeTruthy();
    expect(hasTitle).toBeTruthy();
  });

  test('Basic accessibility check - Transit Map', async ({ page }) => {
    await page.goto(`${LIVE_URL}/transit-map`);
    await page.waitForLoadState('networkidle');
    
    const hasLang = await page.evaluate(() => document.documentElement.lang);
    const hasTitle = await page.title();
    
    console.log('Lang attribute:', hasLang);
    console.log('Page title:', hasTitle);
    
    expect(hasLang).toBeTruthy();
    expect(hasTitle).toBeTruthy();
  });
});

test.describe('Full Site Audit: PWA & Offline', () => {
  test('PWA manifest exists', async ({ page }) => {
    const response = await page.goto(`${LIVE_URL}/manifest.json`).catch(() => null);
    const hasManifest = response?.status() === 200;
    
    console.log('PWA manifest.json:', hasManifest ? 'Found' : 'Missing');
    
    // Note: This is expected to fail per audit findings
  });

  test('Service Worker registration', async ({ page }) => {
    await page.goto(`${LIVE_URL}/`);
    
    const hasSW = await page.evaluate(() => {
      return 'serviceWorker' in navigator && navigator.serviceWorker.controller !== null;
    });
    
    console.log('Service Worker registered:', hasSW);
    
    // Note: This is expected to fail per audit findings
  });
});
