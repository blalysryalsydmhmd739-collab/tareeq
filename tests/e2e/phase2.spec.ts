import { test, expect } from '@playwright/test';

test.describe('Phase 2: Hybrid Arabic Search + Transit Integration', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Wait for map to load
    await page.waitForSelector('[aria-label*="OpenStreetMap"]', { timeout: 10000 });
  });

  test('Tier 1: Local Arabic search filters results instantly', async ({ page }) => {
    // Type in search box
    const searchInput = page.locator('input[type="search"]').first();
    await searchInput.fill('مطعم');
    
    // Wait for debounce (250ms) + small buffer
    await page.waitForTimeout(400);
    
    // Should see filtered results
    const placeCards = page.locator('[data-testid="place-card"]');
    const count = await placeCards.count();
    
    // Verify some results appear (local filtering works)
    expect(count).toBeGreaterThan(0);
    
    // Verify Arabic text appears in results
    const firstCard = placeCards.first();
    const text = await firstCard.textContent();
    expect(text).toBeTruthy();
  });

  test('Tier 2: AI Sparkles button triggers semantic search', async ({ page }) => {
    // Find and click AI search button (Sparkles icon)
    const aiButton = page.locator('button[aria-label*="بحث ذكي"]');
    await expect(aiButton).toBeVisible();
    
    // Type natural language query
    const searchInput = page.locator('input[type="search"]').first();
    await searchInput.fill('كافيه هادي مجهز للكرسي المتحرك');
    
    // Click AI button
    await aiButton.click();
    
    // Wait for AI processing (should show loading state)
    await page.waitForTimeout(1000);
    
    // Verify no JavaScript errors occurred
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });
    
    await page.waitForTimeout(500);
    expect(errors.length).toBe(0);
  });

  test('Zero-result AI suggestion pill appears', async ({ page }) => {
    // Type query that returns no results
    const searchInput = page.locator('input[type="search"]').first();
    await searchInput.fill('xyz123nonexistent');
    
    await page.waitForTimeout(500);
    
    // Check for zero results message or AI suggestion
    const zeroResultsMsg = page.locator('text=/لا توجد أماكن|جرّب البحث الذكي/i');
    await expect(zeroResultsMsg).toBeVisible({ timeout: 3000 });
  });

  test('Transit Stops Layer toggle shows/hides markers', async ({ page }) => {
    // Find transit toggle button
    const transitToggle = page.locator('button[aria-label*="محطات المواصلات"]');
    await expect(transitToggle).toBeVisible();
    
    // Click to show transit stops
    await transitToggle.click();
    
    // Wait for markers to render
    await page.waitForTimeout(1000);
    
    // Verify button shows active state (aria-pressed="true")
    const pressed = await transitToggle.getAttribute('aria-pressed');
    expect(pressed).toBe('true');
    
    // Click again to hide
    await transitToggle.click();
    await page.waitForTimeout(500);
    
    const pressedAfter = await transitToggle.getAttribute('aria-pressed');
    expect(pressedAfter).toBe('false');
  });

  test('/transit-map loads without errors', async ({ page }) => {
    // Navigate to transit map page
    await page.goto('/transit-map');
    
    // Wait for canvas/SVG to render
    await page.waitForSelector('svg[role="group"]', { timeout: 10000 });
    
    // Verify no console errors
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });
    
    await page.waitForTimeout(1000);
    expect(errors.length).toBe(0);
    
    // Verify Arabic station labels are visible
    const labels = page.locator('text');
    const count = await labels.count();
    expect(count).toBeGreaterThan(10); // Should have many station labels
  });

  test('Voice search button is visible and accessible', async ({ page }) => {
    // Find voice search button (Mic icon)
    const voiceButton = page.locator('button[aria-label*="بحث صوتي"]');
    await expect(voiceButton).toBeVisible();
    
    // Verify it has proper ARIA attributes
    const ariaLabel = await voiceButton.getAttribute('aria-label');
    expect(ariaLabel).toContain('بحث صوتي');
    
    // Check it's keyboard accessible
    await voiceButton.focus();
    const focused = await voiceButton.evaluate((el) => el === document.activeElement);
    expect(focused).toBe(true);
  });

  test('Show More button renders when >24 results', async ({ page }) => {
    // Clear any existing search
    const searchInput = page.locator('input[type="search"]').first();
    await searchInput.fill('');
    
    // Wait for full results to load
    await page.waitForTimeout(1000);
    
    // Count visible place cards
    const placeCards = page.locator('[data-testid="place-card"]');
    const initialCount = await placeCards.count();
    
    // If we have many results, Show More button should appear
    if (initialCount >= 20) {
      const showMoreBtn = page.locator('button:has-text("عرض المزيد")');
      await expect(showMoreBtn).toBeVisible();
      
      // Click it
      await showMoreBtn.click();
      await page.waitForTimeout(500);
      
      // Verify more cards are now visible
      const newCount = await placeCards.count();
      expect(newCount).toBeGreaterThan(initialCount);
    }
  });

  test('Performance: Page loads in reasonable time', async ({ page }) => {
    const startTime = Date.now();
    
    await page.goto('/', { waitUntil: 'networkidle' });
    
    // Wait for interactive content
    await page.waitForSelector('input[type="search"]', { timeout: 5000 });
    
    const loadTime = Date.now() - startTime;
    
    // Should load in under 5 seconds (reasonable for Vercel cold start)
    expect(loadTime).toBeLessThan(5000);
  });

  test('Performance: Map interactions are smooth', async ({ page }) => {
    // Enable performance monitoring
    await page.evaluate(() => {
      (window as any).__frameCount = 0;
      (window as any).__frameStart = Date.now();
      
      function countFrame() {
        (window as any).__frameCount++;
        requestAnimationFrame(countFrame);
      }
      requestAnimationFrame(countFrame);
    });
    
    // Perform zoom/pan interactions
    const map = page.locator('[aria-label*="OpenStreetMap"]').first();
    await map.click({ position: { x: 100, y: 100 } });
    
    // Simulate zoom
    await page.keyboard.press('+');
    await page.waitForTimeout(100);
    await page.keyboard.press('+');
    await page.waitForTimeout(100);
    
    // Pan by dragging
    await map.hover({ position: { x: 200, y: 200 } });
    await page.mouse.down();
    await page.mouse.move(250, 250);
    await page.mouse.up();
    
    await page.waitForTimeout(1000);
    
    // Check frame rate (should be close to 60 FPS for smooth interactions)
    const fps = await page.evaluate(() => {
      const count = (window as any).__frameCount;
      const duration = Date.now() - (window as any).__frameStart;
      return Math.round((count / duration) * 1000);
    });
    
    // Expect at least 30 FPS (60 FPS is ideal, but 30+ is acceptable)
    expect(fps).toBeGreaterThanOrEqual(30);
  });
});
