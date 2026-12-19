import { defineConfig, devices } from '@playwright/test';

// End-to-end and accessibility tests against the built site (npm run build
// first), served by astro preview. Requests to other hosts (Gravatar, Giscus,
// Google Fonts...) are blocked in tests/e2e/fixtures.ts: the tests never
// depend on, or send data to, an outside service.
export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4321',
    trace: 'off',
    // Local runs may point to an already installed Chromium.
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    // --ignore-lock keeps astro preview in the foreground, where Playwright can stop it.
    command: 'npm run preview -- --port 4321 --ignore-lock',
    url: 'http://localhost:4321',
    reuseExistingServer: !process.env.CI,
  },
});
