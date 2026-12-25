// E24-R2 — le process Playwright ne chargeait pas le `.env` : `process.env.ADMIN_PASSWORD`
// était `undefined` dans `e2e/fixtures/users.ts`, qui retombait alors sur le mot de passe
// mock 'PartIVA-dev-2026!' — différent du mot de passe réel seedé en production.
// Les setups USER/VIEWER échouaient en 401.
import 'dotenv/config';
import { config as loadEnv } from 'dotenv';
import path from 'node:path';
loadEnv({ path: '.env.test', override: true });
if (!process.env.DATABASE_URL?.includes('partiva_test')) {
  throw new Error('playwright.config: DATABASE_URL doit pointer vers partiva_test');
}
import { defineConfig, devices } from '@playwright/test';

import { config as dotenvConfig } from 'dotenv';

// E101 — chargement conditionnel de .env.test (jamais .env.local en CI)
if (process.env.CI !== 'true') {
  dotenvConfig({ path: '.env.test', override: true });
  if (!process.env.DATABASE_URL || !process.env.E101_STAGING_ACK) {
    throw new Error('.env.test manquant ou invalide (DATABASE_URL / E101_STAGING_ACK).');
  }
}

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'warmup',
      testMatch: /warmup\.setup\.ts/,
    },
    {
      name: 'setup',
      testMatch: /auth\.setup\.ts/,
      dependencies: ['warmup'],
    },
    {
      name: 'ids-setup',
      testMatch: /ids\.setup\.ts/,
      dependencies: ['warmup'],
    },
    {
      name: 'chromium',
      testIgnore: [/fixtures\//, /setup\//, /public\//, /admin\//, /user\//, /viewer\//],
      retries: 0,
    },
    {
      name: 'public',
      testDir: './e2e/public',
      use: { ...devices['Desktop Chrome'] },
      retries: 1,
      // E27 — cookie-guard.spec.ts lit .auth/admin.json sur disque (loadAdminStorageState).
      // Sans cette dépendance, le projet « public » s'exécutait AVANT le projet
      // « setup » (qui produit ce fichier) → ENOENT sur .auth/admin.json.
      dependencies: ['setup'],
    },
    {
      name: 'admin',
      testDir: './e2e/admin',
      use: { ...devices['Desktop Chrome'], storageState: '.auth/admin.json' },
      dependencies: ['setup', 'ids-setup'],
      retries: 1,
    },
    {
      name: 'user',
      testDir: './e2e/user',
      use: { ...devices['Desktop Chrome'], storageState: '.auth/user.json' },
      dependencies: ['setup', 'ids-setup'],
      retries: 1,
    },
    {
      name: 'viewer',
      testDir: './e2e/viewer',
      use: { ...devices['Desktop Chrome'], storageState: '.auth/viewer.json' },
      dependencies: ['setup', 'ids-setup'],
      retries: 1,
    },
    {
      name: 'workspace',
      testDir: './e2e/workspace',
      use: { ...devices['Desktop Chrome'], storageState: '.auth/user.json' },
      dependencies: ['setup', 'ids-setup'],
      retries: 1,
    },
    {
      name: 'pcb',
      testDir: './e2e/pcb',
      use: { ...devices['Desktop Chrome'], storageState: '.auth/admin.json' },
      dependencies: ['setup'],
      retries: 1,
    },
  ],
  // Prérequis : PostgreSQL de test avec extension pgvector.
  // Lancer : docker compose -f docker-compose.test.yml up -d
  // DATABASE_URL doit pointer sur localhost:5433 (voir .env.test si présent).
  webServer: {
    command: 'npm run build && npm run start',
    url: 'http://localhost:3000',
    reuseExistingServer: process.env.PW_REUSE_SERVER === '1',
    stdout: 'pipe',
    stderr: 'pipe',
    // 1_200_000 : ce disque dépasse systématiquement 10 min de build (mesuré 2 fois
    // le 2026-12-10). 600_000 insuffisant. Aucun impact sémantique sur les tests.
    timeout: 1_200_000,
    env: {
      E2E_DISABLE_RATE_LIMIT: 'true',
      AI_MOCK: 'true',
      BETTER_AUTH_URL: 'http://localhost:3000',
      DATABASE_URL: process.env.DATABASE_URL ?? '',
      DATABASE_URL_UNPOOLED: process.env.DATABASE_URL ?? '',
      DIRECT_URL: process.env.DATABASE_URL ?? '',
      BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET ?? '',
    },
  },
});
