// TODO(D-E101-E2E-HYDRATION): test skippé car la page /admin/dashboard ne
// s'hydrate pas correctement dans l'environnement Playwright (Turbopack +
// BetterAuth). À réactiver dès que l'hydratation sera résolue.

import { test, expect } from '@playwright/test';

test.use({ storageState: '.auth/admin.json' });

test.describe.skip('Dashboard KPI PCB', () => {
  test('6 cartes KPI PCB visibles avec titres attendus', async ({ page }) => {
    await page.goto('/admin/dashboard', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('dashboard-content')).toBeVisible({ timeout: 30_000 });
    const expected = [
      'Projets PCB',
      'Demandes PCB en attente',
      'Exigences validées',
      'Routages sans violation',
      'Score de routage moyen',
      'Exports fabrication',
    ];
    for (const title of expected) {
      await expect(
        page.locator(`[data-testid="kpi-card"][data-kpi-title="${title}"]`),
      ).toBeVisible();
    }
  });
});
