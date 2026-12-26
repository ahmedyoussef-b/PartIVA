import { test, expect, type Page } from '@playwright/test';

const COMPILED = {
  compiled: 'Usage : prototype. Fonction : commander un moteur 24 V.',
  answers: [],
  constraints: [],
  conflicts: [],
  violations: [],
  needsReview: false,
};

async function compileCdc(page: Page) {
  await page.route('**/api/pcb/requirements/compile', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(COMPILED),
    }),
  );
  await page.goto('/admin/pcb/nouveau');
  await page.getByTestId('input-project-name').fill('Projet E2E similarité');
  await page
    .getByTestId('textarea-general-idea')
    .fill('Carte de commande moteur 24V pour convoyeur industriel');
  await page.getByTestId('btn-compile').click();
}

test.describe('PCB — Projets similaires après compilation CDC', () => {
  test('en mode Tauri, propose les projets présents en BDD locale', async ({ page }) => {
    await page.addInitScript(() => {
      const tauri = {
        invoke: async (cmd: string) => {
          if (cmd === 'find_reusable_bricks') {
            return [
              {
                id: 'p1',
                name: 'Commande moteur existante',
                description: 'Variateur 24V pour convoyeur',
                score: 1.23,
                match_type: 'similar_global',
                matched_signals: [],
              },
            ];
          }
          return null;
        },
      };
      (window as unknown as { __TAURI_INTERNALS__: unknown }).__TAURI_INTERNALS__ = tauri;
    });

    await compileCdc(page);
    await expect(page.getByTestId('similar-projects')).toBeVisible();
    await expect(page.getByText('Commande moteur existante')).toBeVisible();
  });

  test('en mode web, indique que la recherche demande le desktop', async ({ page }) => {
    await compileCdc(page);
    await expect(page.getByTestId('similar-projects-tauri-required')).toBeVisible();
  });
});
