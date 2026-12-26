import { test, expect } from '@playwright/test';

test.describe('PCB - Soumission formulaire', () => {
  test("le bouton Valider appelle l'API et redirige", async ({ page }) => {
    let apiCalled = false;
    await page.route('**/api/pcb/requirements/validate', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, verdict: 'VERT', blocking: [] }),
      });
    });

    await page.route('**/api/pcb/requirements/parse', async (route) => {
      apiCalled = true;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ projectId: 'proj-123', formId: 'form-1', answerCount: 2 }),
      });
    });

    await page.goto('/admin/pcb/nouveau');

    // Bloc 1
    await page.getByTestId('select-usage_type').selectOption('prototype');
    await page.getByTestId('input-temp_range').fill('0-40°C');
    await page.getByRole('button', { name: /Suivant/i }).click();

    // Bloc 2
    await page.getByTestId('input-main_functions').fill('Mesurer');
    await page.getByTestId('input-power').fill('24V DC, 2A');
    await page.getByRole('button', { name: /Suivant/i }).click();

    // Bloc 3
    await page.getByTestId('select-complexity').selectOption('microcontrôleur');
    await page.getByRole('button', { name: /Suivant/i }).click();

    // Bloc 4
    await page.getByTestId('input-dimensions').fill('100x80x20 mm');
    await page.getByRole('button', { name: /Suivant/i }).click();

    // Bloc 5
    await page.getByTestId('field-quantity').fill('10');
    await page.getByTestId('input-budget').fill('50 EUR');
    await page.getByRole('button', { name: /Suivant/i }).click();

    // Bloc 6 (aucun champ requis)
    await page.getByRole('button', { name: /Suivant/i }).click();

    // Bloc 7 (récapitulatif) : champs obligatoires.
    await page.getByTestId('input-project-name').fill('Carte soumission E2E');
    await page.getByTestId('textarea-general-idea').fill('Carte de test de soumission.');

    // La soumission exige une description technique compilée non vide.
    await page.getByTestId('textarea-compiled').fill('CDC compilé E2E: carte test.');

    await page.getByRole('button', { name: /Valider le cahier des charges/i }).click();

    expect(apiCalled).toBe(true);
    await page.waitForURL('**/admin/pcb/proj-123/**');
    expect(page.url()).toContain('/admin/pcb/proj-123');
  });
});
