import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright config for live production testing
 * No local webServer - tests run directly against deployed site
 */
export default defineConfig({
  testDir: './tests',
  testMatch: '**/live-production-audit.spec.ts',
  fullyParallel: false, // Run sequentially for cleaner logs
  forbidOnly: !!process.env.CI,
  retries: 1,
  workers: 1,
  reporter: 'list',
  timeout: 30000, // 30s per test
  use: {
    baseURL: 'https://tareeq-rouge.vercel.app',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  // No webServer - testing live production
});
