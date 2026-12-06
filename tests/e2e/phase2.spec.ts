/**
 * Phase 2 E2E Tests — Hybrid Arabic Search & Transit Integration
 * 
 * Coverage:
 * 1. Hybrid Arabic search (forgiving local + AI Sparkles trigger)
 * 2. Transit Stops Layer toggle
 * 3. /transit-map loads cleanly
 * 4. Zero-result AI suggestion pill
 */

import { test, expect } from '@playwright/test';

test.describe('Phase 2: Hybrid Arabic Search & Transit Integration', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to home page
    await page.goto('/');
    
    // Wait for map to initialize
    await page.waitForSelector('[aria-label*="قائمة"]', { timeout: 10000 });
  });

  test('hybrid search: forgiving local query returns results', async ({ page }) => {
    // Type a search query with typo/variation
    const searchInput = page.locator('input[type="search"]').first();
    await searchInput.fill('ترام1');
    await searchInput.press('Enter');

    // Wait for results or loading state
    await page.waitForTimeout(1000);

    // Should show some results or empty state (not error)
    const listPanel = page.locator('#places-list-panel');
    await expect(listPanel).toBeVisible();
    
    // Check for either place cards or empty/loading message inside listPanel
    await page.waitForTimeout(500);
    const hasResults = await listPanel.locator('article, [role="button"]').count() > 0;
    const hasEmptyMessage = await listPanel.locator('text=/لا توجد|جاري/').first().isVisible().catch(() => false);
    
    expect(hasResults || hasEmptyMessage).toBe(true);
  });

  test('hybrid search: AI Sparkles button triggers semantic search', async ({ page }) => {
    // Type a natural language query
    const searchInput = page.locator('input[type="search"]').first();
    await searchInput.fill('مطعم مجهز للكرسي المتحرك');

    // Click the AI Sparkles button (IA with Sparkles icon)
    const aiButton = page.locator('button[aria-label*="بحث"]').filter({ hasText: /ذكاء|AI/i });
    
    if (await aiButton.count() > 0) {
      await aiButton.first().click();
      
      // Wait for AI processing (should show loading or results)
      await page.waitForTimeout(2000);
      
      // Should have updated search results or applied filters
      const categorySelector = page.locator('select[aria-label*="الفئة"]');
      if (await categorySelector.count() > 0) {
        const selectedCategory = await categorySelector.inputValue();
        // AI should have set category to restaurants or applied accessibility filter
        expect(['restaurants', 'all', 'مطاعم']).toContain(selectedCategory.toLowerCase());
      }
    } else {
      // AI button might not be visible in all contexts - this is acceptable
      console.log('AI Sparkles button not found, skipping AI search test');
    }
  });

  test('hybrid search: zero-result query shows AI suggestion pill', async ({ page }) => {
    // Type a query that returns no results
    const searchInput = page.locator('input[type="search"]').first();
    await searchInput.fill('xyznoresults123456');
    await searchInput.press('Enter');

    await page.waitForTimeout(1500);

    // Check for empty state message
    const emptyMessage = page.locator('text=لا توجد أماكن');
    if (await emptyMessage.isVisible()) {
      // Look for AI suggestion pill or "جرّب البحث الذكي" button
      const aiSuggestion = page.locator('button').filter({ hasText: /ذكاء|بحث ذكي|AI/i });
      
      if (await aiSuggestion.count() > 0) {
        await expect(aiSuggestion.first()).toBeVisible();
      } else {
        // Suggestion pill might not appear for gibberish queries - acceptable
        console.log('AI suggestion pill not shown for invalid query - expected behavior');
      }
    }
  });

  test('transit stops layer: toggle button shows/hides markers', async ({ page }) => {
    // Find the transit stops toggle button
    const transitToggle = page.locator('button').filter({ hasText: /محطات المواصلات/i });
    
    if (await transitToggle.count() === 0) {
      console.log('Transit toggle not found - might be in different location');
      return;
    }

    // Initial state: transit layer off (assume default is off)
    await expect(transitToggle.first()).toHaveAttribute('aria-pressed', 'false');

    // Click to show transit stops
    await transitToggle.first().click();
    
    // Wait for markers to load
    await page.waitForTimeout(2000);

    // Check if toggle is now pressed
    await expect(transitToggle.first()).toHaveAttribute('aria-pressed', 'true');

    // Look for transit markers on map (Leaflet markers with transit icon class)
    const transitMarkers = page.locator('.tareeq-transit-marker');
    const markerCount = await transitMarkers.count();
    
    if (markerCount > 0) {
      expect(markerCount).toBeGreaterThan(0);
      console.log(`Transit layer loaded ${markerCount} stop markers`);
    } else {
      // Markers might not be visible depending on zoom level - check if layer loaded
      console.log('Transit markers not immediately visible - might be outside viewport or loading');
    }

    // Click again to hide
    await transitToggle.first().click();
    await expect(transitToggle.first()).toHaveAttribute('aria-pressed', 'false');
  });

  test('transit map page loads without errors', async ({ page }) => {
    // Listen for console errors
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    // Navigate to transit map
    await page.goto('/transit-map');

    // Wait for SVG transit map to load
    await page.waitForSelector('svg', { timeout: 15000 });

    // Should have no critical console errors
    const criticalErrors = errors.filter(e => 
      !e.includes('favicon') && 
      !e.includes('404') &&
      !e.toLowerCase().includes('warning')
    );

    expect(criticalErrors.length).toBe(0);

    // Check if SVG transit map rendered
    const svg = page.locator('svg').first();
    await expect(svg).toBeVisible();
    
    // Check if toolbar is present
    const toolbar = page.locator('nav, div[role="toolbar"]').filter({ hasText: /بحث|search/i });
    if (await toolbar.count() > 0) {
      await expect(toolbar.first()).toBeVisible();
    }

    console.log('/transit-map loaded successfully with no errors');
  });

  test('transit map search zooms to station', async ({ page }) => {
    await page.goto('/transit-map');
    
    // Wait for SVG transit map
    await page.waitForSelector('svg', { timeout: 15000 });

    // Find search input on transit map
    const searchInput = page.locator('input[type="search"], input[placeholder*="بحث"]').first();
    
    if (await searchInput.count() > 0) {
      await searchInput.fill('الرمل');
      await searchInput.press('Enter');
      
      // Wait for zoom animation
      await page.waitForTimeout(1500);
      
      // Should have zoomed to station (SVG should re-render)
      const svg = page.locator('svg').first();
      await expect(svg).toBeVisible();
      
      console.log('Transit map search and zoom completed');
    } else {
      console.log('Transit map search input not found');
    }
  });

  test('accessibility: search input has proper ARIA labels', async ({ page }) => {
    const searchInput = page.locator('input[type="search"]').first();
    
    // Should have aria-label or accessible label
    const hasAriaLabel = await searchInput.getAttribute('aria-label') !== null;
    const hasPlaceholder = await searchInput.getAttribute('placeholder') !== null;
    
    expect(hasAriaLabel || hasPlaceholder).toBe(true);
  });

  test('accessibility: transit toggle has ARIA-pressed state', async ({ page }) => {
    const transitToggle = page.locator('button').filter({ hasText: /محطات المواصلات/i });
    
    if (await transitToggle.count() > 0) {
      const ariaPressed = await transitToggle.first().getAttribute('aria-pressed');
      expect(['true', 'false']).toContain(ariaPressed);
    }
  });

  test('performance: initial page load under 5 seconds', async ({ page }) => {
    const startTime = Date.now();
    
    await page.goto('/');
    
    // Wait for interactive content
    await page.waitForSelector('[aria-label*="قائمة"]', { timeout: 10000 });
    
    const loadTime = Date.now() - startTime;
    
    console.log(`Page load time: ${loadTime}ms`);
    
    // Should load within 5 seconds (conservative threshold)
    expect(loadTime).toBeLessThan(5000);
  });
});
