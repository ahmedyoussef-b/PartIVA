import { test, expect } from '@playwright/test';

/**
 * Boutons d'export (BOM XLSX / Gerber ZIP) dans la page projet PCB.
 * Le projet est créé via l'API (côté serveur E2E) avec un CDC validé pour
 * franchir le gate d'accès au workspace.
 */
test.describe('PCB Export UI', () => {
  async function createProject(request: import('@playwright/test').APIRequestContext) {
    const response = await request.post('/api/pcb/requirements/parse', {
      data: {
        answers: [],
        description: 'Projet E2E exports',
        projectName: 'E2E exports',
        status: 'requirements_validated',
      },
    });
    expect(response.status()).toBe(200);
    const projectId = (await response.json()).projectId as string;

    // Le bouton BOM est désactivé sans composants : en ajouter deux via l'API.
    const componentsRes = await request.post('/api/pcb/components', {
      data: {
        projectId,
        components: [
          { reference: 'R1', name: 'Resistor 10k', footprint: '0805' },
          { reference: 'R2', name: 'Resistor 10k', footprint: '0805' },
        ],
      },
    });
    expect(componentsRes.status()).toBe(200);
    return projectId;
  }

  test('should trigger BOM download on click', async ({ page, request }) => {
    const isTauri = await page.evaluate(
      () => '__TAURI_INTERNALS__' in window || '__TAURI__' in window,
    );
    test.skip(!isTauri, 'Desktop-only (Tauri + KiCad/Freerouting): web mode limited to steps 1-2');
    const projectId = await createProject(request);

    await page.route('**/api/pcb/export/bom', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        body: Buffer.from('FAKE_XLSX_CONTENT'),
      }),
    );

    await page.goto(`/admin/pcb/${projectId}/workflow`);

    await expect(page.getByText('Exports Fabrication')).toBeVisible({ timeout: 20000 });

    const bomBtn = page.getByRole('button', { name: /BOM \(XLSX\)/i });
    await expect(bomBtn).toBeVisible();
    await expect(bomBtn).toBeEnabled();

    const downloadPromise = page.waitForEvent('download');
    await bomBtn.click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^BOM-.*\.xlsx$/);
  });

  test('should disable buttons during export', async ({ page, request }) => {
    const isTauri = await page.evaluate(
      () => '__TAURI_INTERNALS__' in window || '__TAURI__' in window,
    );
    test.skip(!isTauri, 'Desktop-only (Tauri + KiCad/Freerouting): web mode limited to steps 1-2');
    const projectId = await createProject(request);

    await page.route('**/api/pcb/export/bom', async (route) => {
      await new Promise((r) => setTimeout(r, 1500));
      await route.fulfill({
        status: 200,
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        body: Buffer.from('FAKE_XLSX_CONTENT'),
      });
    });

    await page.goto(`/admin/pcb/${projectId}/workflow`);

    const bomBtn = page.getByRole('button', { name: /BOM \(XLSX\)/i });
    const gerberBtn = page.getByRole('button', { name: /Gerber \(ZIP\)/i });
    await expect(bomBtn).toBeVisible({ timeout: 20000 });
    await expect(bomBtn).toBeEnabled();

    await bomBtn.click();

    await expect(gerberBtn).toBeDisabled();
    await expect(page.locator('button', { hasText: 'Export...' }).first()).toBeDisabled();
  });
});
