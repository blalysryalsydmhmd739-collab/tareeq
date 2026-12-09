import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/phase-a-verification.spec.ts',
  fullyParallel: true,
  retries: 1,
  workers: 2,
  reporter: 'list',
  timeout: 20000,
  use: {
    baseURL: 'https://tareeq-rouge.vercel.app',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
