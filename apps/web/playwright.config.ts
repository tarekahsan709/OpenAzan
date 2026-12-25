import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { parseEnv } from 'node:util';
import { defineConfig, devices } from '@playwright/test';

/** The example settings win over your own .env, so tests never touch anything real. */
const exampleSettings = parseEnv(
  readFileSync(new URL('../../.env.example', import.meta.url), 'utf8'),
) as Record<string, string>;

/**
 * Drives the production build through a real browser, with a pretend Amazon and pretend Echos.
 * Run `pnpm build` first. The tests share one database, so they run one after another.
 */
export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
    launchOptions: process.env.CHROME_PATH
      ? { executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] }
      : {},
  },
  projects: [
    // The admin has to publish the timing and a recording before a listener can hear anything.
    { name: 'admin', testMatch: 'admin.spec.ts', use: devices['Desktop Chrome'] },
    {
      name: 'listener',
      testMatch: ['listener.spec.ts', 'alexa-app.spec.ts'],
      use: devices['Pixel 7'],
      dependencies: ['admin'],
    },
  ],
  webServer: {
    command: 'pnpm --filter @openazan/dev start start',
    url: 'http://localhost:3000/en',
    env: { ...exampleSettings, DEV_DATA_FOLDER: mkdtempSync(`${tmpdir()}/openazan-`) },
    timeout: 120_000,
    // Never a server that is already running, because that one may use your own settings.
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
  },
});
