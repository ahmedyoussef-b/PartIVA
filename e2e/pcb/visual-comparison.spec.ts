import { test, expect } from '@playwright/test';

/** Overlay de comparaison : le projet est créé côté serveur avec un CDC validé. */
test.describe('Visual Comparison Overlay', () => {
  async function createProject(request: import('@playwright/test').APIRequestContext) {
    const response = await request.post('/api/pcb/requirements/parse', {
      data: {
        answers: [],
        description: 'Projet E2E comparaison visuelle',
        projectName: 'E2E comparaison',
        status: 'requirements_validated',
      },
    });
    expect(response.status()).toBe(200);
    return (await response.json()).projectId as string;
  }

  test('should display all 4 comparison modes', async ({ page, request }) => {
    const isTauri = await page.evaluate(
      () => '__TAURI_INTERNALS__' in window || '__TAURI__' in window,
    );
    test.skip(!isTauri, 'Desktop-only (Tauri + KiCad/Freerouting): web mode limited to steps 1-2');
    const projectId = await createProject(request);
    await page.goto(`/admin/pcb/${projectId}/workflow`);

    await expect(page.getByRole('button', { name: /Original/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Après Revue/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Après Sourcing/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Prêt Export/i })).toBeVisible();
  });

  test('should toggle modes and update active count', async ({ page, request }) => {
    const isTauri = await page.evaluate(
      () => '__TAURI_INTERNALS__' in window || '__TAURI__' in window,
    );
    test.skip(!isTauri, 'Desktop-only (Tauri + KiCad/Freerouting): web mode limited to steps 1-2');
    const projectId = await createProject(request);
    await page.goto(`/admin/pcb/${projectId}/workflow`);

    await expect(page.getByText(/1 couche\(s\) active\(s\)/i)).toBeVisible();

    await page.getByRole('button', { name: /Après Revue/i }).click();
    await expect(page.getByText(/2 couche\(s\) active\(s\)/i)).toBeVisible();

    await page.getByRole('button', { name: /Original/i }).click();
    await expect(page.getByText(/1 couche\(s\) active\(s\)/i)).toBeVisible();
  });

  test('should adjust opacity slider correctly', async ({ page, request }) => {
    const isTauri = await page.evaluate(
      () => '__TAURI_INTERNALS__' in window || '__TAURI__' in window,
    );
    test.skip(!isTauri, 'Desktop-only (Tauri + KiCad/Freerouting): web mode limited to steps 1-2');
    const projectId = await createProject(request);
    await page.goto(`/admin/pcb/${projectId}/workflow`);

    const slider = page.locator('input[type="range"]');
    await slider.fill('0.5');
    await expect(page.getByText('50%')).toBeVisible();
  });

  test('should render geometric overlay canvas with 4-color layers', async ({ page, request }) => {
    const isTauri = await page.evaluate(
      () => '__TAURI_INTERNALS__' in window || '__TAURI__' in window,
    );
    test.skip(!isTauri, 'Desktop-only (Tauri + KiCad/Freerouting): web mode limited to steps 1-2');
    const projectId = await createProject(request);
    await page.goto(`/admin/pcb/${projectId}/workflow`);

    const canvas = page.getByTestId('visual-comparison-canvas');
    await expect(canvas).toBeVisible();

    await page.getByRole('button', { name: /Après Revue/i }).click();
    await page.getByRole('button', { name: /Après Sourcing/i }).click();
    await page.getByRole('button', { name: /Prêt Export/i }).click();
    await expect(page.getByText(/4 couche\(s\) active\(s\)/i)).toBeVisible();

    const canvasHtml = await canvas.innerHTML();
    expect(canvasHtml).toMatch(/#3B82F6/i);
    expect(canvasHtml).toMatch(/#10B981/i);
    expect(canvasHtml).toMatch(/#F59E0B/i);
    expect(canvasHtml).toMatch(/#8B5CF6/i);
  });
});
