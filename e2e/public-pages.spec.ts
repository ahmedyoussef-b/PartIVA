import { test, expect } from '@playwright/test';

/** Routes publiques PCB-only : les anciennes pages « pièces » ont été retirées. */
const PUBLIC_PAGES = [
  '/',
  '/contact',
  '/demande',
  '/demande/confirmation',
  '/forgot-password',
  '/login',
  '/register',
];

for (const path of PUBLIC_PAGES) {
  test(`public: ${path} returns 200`, async ({ page: playwrightPage }) => {
    const response = await playwrightPage.goto(path);
    expect(response?.status()).toBe(200);
  });
}
