/**
 * Accès public (non authentifié) : les routes protégées redirigent vers /login,
 * les routes publiques PCB restent accessibles.
 */

import { test, expect } from '@playwright/test';

const protectedRoutes = [
  '/admin/dashboard',
  '/admin/pcb',
  '/client/dashboard',
  '/client/dashboard/demandes',
  '/client/dashboard/creer-piece/pcb',
];

for (const path of protectedRoutes) {
  test(`unauthenticated → ${path} redirects to /login`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);
  });
}

const publicRoutes = [
  '/',
  '/contact',
  '/demande',
  '/demande/confirmation',
  '/login',
  '/register',
  '/forgot-password',
];

for (const path of publicRoutes) {
  test(`unauthenticated → ${path} is accessible`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBeLessThan(400);
    await expect(page).toHaveURL(new RegExp(`${path.replace(/\//g, '\\/')}$`));
  });
}
