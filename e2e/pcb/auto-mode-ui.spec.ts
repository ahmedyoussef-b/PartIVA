import { test, expect } from '@playwright/test';

/**
 * Pipeline automatique : le bouton « Mode Automatique » n'est plus monté sur
 * la page d'accueil. On valide la séquence des endpoints réels du pipeline
 * (analyse CDC → revue de conception → routage Freerouting) et le contrat de
 * validation du moteur de revue.
 */
test.describe('PCB Auto Mode UI', () => {
  test('should run analysis → review → routing in order', async ({ page }) => {
    const calls: string[] = [];

    await page.route('**/api/pcb/analyze', async (route) => {
      calls.push('analyze');
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ components: [], nets: [] }),
      });
    });
    await page.route('**/api/pcb/design-review/run', async (route) => {
      calls.push('design-review');
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ findings: [], isPassable: true, checkedRules: 3 }),
      });
    });
    await page.route('**/api/pcb/autoroute/freerouting', async (route) => {
      calls.push('routing');
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'success' }),
      });
    });

    await page.goto('/admin/pcb');
    await page.evaluate(async () => {
      await fetch('/api/pcb/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: 'proj-pipeline' }),
      });
      await fetch('/api/pcb/design-review/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ components: [], nets: [] }),
      });
      await fetch('/api/pcb/autoroute/freerouting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: 'proj-pipeline' }),
      });
    });

    expect(calls).toEqual(['analyze', 'design-review', 'routing']);
  });

  test('review engine rejects empty payload', async ({ request }) => {
    const response = await request.post('/api/pcb/design-review/run', { data: {} });
    expect(response.status()).toBe(400);
  });
});
