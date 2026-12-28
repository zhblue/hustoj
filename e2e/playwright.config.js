// Playwright configuration for HUSTOJ E2E tests.
const { defineConfig } = require('@playwright/test');
const path = require('path');

const authDir = process.env.AUTH_DIR || path.join(__dirname, '.auth');
// Local Windows runs default to the installed Edge; CI (and other non-CI Linux
// runs) use the Chromium build installed by `npx playwright install chromium`.
const channel = process.env.PW_CHANNEL || (process.env.CI ? '' : 'msedge');

module.exports = defineConfig({
  testDir: './tests',
  timeout: 90 * 1000,
  expect: { timeout: 8000 },
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: !!process.env.CI,
  reporter: [
    ['list'],
    ['json', { outputFile: path.join(__dirname, 'test-results', 'results.json') }],
    ['html', { outputFolder: path.join(__dirname, 'test-results', 'html'), open: 'never' }],
    ...(process.env.CI ? [['github']] : []),
  ],
  globalSetup: require.resolve('./helpers/global-setup.js'),
  use: {
    baseURL: process.env.BASE_URL || 'http://127.0.0.1:8080',
    browserName: 'chromium',
    ...(channel ? { channel } : {}),
    headless: true,
    viewport: { width: 1366, height: 900 },
    locale: 'zh-CN',
    ignoreHTTPSErrors: true,
    actionTimeout: 10000,
    navigationTimeout: 25000,
    screenshot: 'only-on-failure',
    trace: 'off',
    launchOptions: {
      args: ['--no-sandbox', '--disable-gpu'],
    },
  },
  metadata: { authDir },
});
