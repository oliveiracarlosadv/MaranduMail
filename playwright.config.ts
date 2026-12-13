import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const SITE = '/MaranduMail/';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}${SITE}app/`,
    locale: 'pt-BR',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'celular', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    // Serve o site montado (pnpm build:pages) exatamente como no GitHub Pages: portal na raiz e app em /app/.
    command: 'node scripts/serve-pages.mjs',
    url: `http://localhost:${PORT}${SITE}`,
    reuseExistingServer: !process.env.CI,
    env: { PORT: String(PORT) },
  },
});
