import { test, expect } from '@playwright/test';
import { prisma } from '@/lib/prisma';

async function setProjectStatus(projectId: string, status: string) {
  await prisma.pcbProject.update({ where: { id: projectId }, data: { status } });
}

test.describe('PCB Editor Smoke (C8)', () => {
  // Créer un projet avec CDC validé + board généré (pattern export-ui.spec.ts)
  async function createProjectWithBoard(request: import('@playwright/test').APIRequestContext) {
    // 1. Créer le projet avec CDC validé
    const parseRes = await request.post('/api/pcb/requirements/parse', {
      data: {
        answers: [],
        description: 'Projet E2E editor smoke C8',
        projectName: 'E2E editor smoke',
        status: 'requirements_validated',
      },
    });
    expect(parseRes.status()).toBe(200);
    const projectId = (await parseRes.json()).projectId as string;

    // 2. Ajouter des composants (pour que le board ne soit pas vide)
    const compRes = await request.post('/api/pcb/components', {
      data: {
        projectId,
        components: [
          { reference: 'R1', name: 'Resistor 10k', footprint: '0805' },
          { reference: 'R2', name: 'Resistor 10k', footprint: '0805' },
          { reference: 'C1', name: 'Capacitor 100nF', footprint: '0603' },
        ],
      },
    });
    expect(compRes.status()).toBe(200);

    // 3. Générer le board DESIGN1 (POST /api/pcb/design)
    const designRes = await request.post('/api/pcb/design', {
      data: { projectId },
    });
    expect(designRes.status()).toBe(200);

    await setProjectStatus(projectId, 'requirements_validated');

    return projectId;
  }

  test('1. board chargé : composants affichés dans le canvas', async ({ page, request }) => {
    const projectId = await createProjectWithBoard(request);
    await page.goto(`/admin/pcb/${projectId}`);

    // Attendre que le board soit chargé (le compteur de composants apparaît)
    await expect(page.getByText(/composants/).first()).toBeVisible({ timeout: 20000 });

    // Le diagnostic A3 ne doit PAS être visible (board non vide)
    await expect(page.getByTestId('pcb-board-diagnostic')).not.toBeVisible();
  });

  test("2. bouton Pan réactif : clic change l'état actif", async ({ page, request }) => {
    const projectId = await createProjectWithBoard(request);
    await page.goto(`/admin/pcb/${projectId}`);

    const panBtn = page.getByTestId('pcb-btn-pan');
    await expect(panBtn).toBeVisible({ timeout: 20000 });

    // État initial : Pan actif (mode='pan' par défaut)
    await expect(panBtn).toHaveClass(/bg-blue-600/);

    // Cliquer sur "Déplacer" puis "Pan" pour vérifier le toggle
    await page.getByRole('button', { name: 'Déplacer' }).click();
    await expect(panBtn).not.toHaveClass(/bg-blue-600/);

    await panBtn.click();
    await expect(panBtn).toHaveClass(/bg-blue-600/);
  });

  test("3. bouton Nets réactif : clic toggle l'état", async ({ page, request }) => {
    const projectId = await createProjectWithBoard(request);
    await page.goto(`/admin/pcb/${projectId}`);

    const netsBtn = page.getByTestId('pcb-btn-nets');
    await expect(netsBtn).toBeVisible({ timeout: 20000 });

    // État initial : Nets actif (showNets=true par défaut)
    await expect(netsBtn).toHaveClass(/bg-blue-600/);

    await netsBtn.click();
    await expect(netsBtn).not.toHaveClass(/bg-blue-600/);

    await netsBtn.click();
    await expect(netsBtn).toHaveClass(/bg-blue-600/);
  });

  test("4. bouton Vue 3D réactif : clic toggle l'état", async ({ page, request }) => {
    const projectId = await createProjectWithBoard(request);
    await page.goto(`/admin/pcb/${projectId}`);

    const btn3d = page.getByTestId('pcb-btn-3d');
    await expect(btn3d).toBeVisible({ timeout: 20000 });

    // État initial : 3D inactif (view3d=false par défaut)
    await expect(btn3d).not.toHaveClass(/bg-blue-600/);

    await btn3d.click();
    await expect(btn3d).toHaveClass(/bg-blue-600/);

    await btn3d.click();
    await expect(btn3d).not.toHaveClass(/bg-blue-600/);
  });

  test('5. stepper D10 rendu : 5 étapes visibles', async ({ page, request }) => {
    const projectId = await createProjectWithBoard(request);
    await page.goto(`/admin/pcb/${projectId}`);

    const stepper = page.getByTestId('pcb-pipeline-stepper');
    await expect(stepper).toBeVisible({ timeout: 20000 });

    // 5 étapes attendues : CDC, Compilation, Conception, Pose/Routage, Gerber
    await expect(stepper.getByText(/CDC/i)).toBeVisible();
    await expect(stepper.getByText(/Compilation/i)).toBeVisible();
    await expect(stepper.getByText(/Conception/i)).toBeVisible();
    await expect(stepper.getByText(/Pose|Routage/i)).toBeVisible();
    await expect(stepper.getByText('Gerber prêt', { exact: true })).toBeVisible();
  });

  test('6. badges C9 rendus (non-régression)', async ({ page, request }) => {
    const projectId = await createProjectWithBoard(request);
    await page.goto(`/admin/pcb/${projectId}`);

    const badges = page.getByTestId('board-health-badges');
    await expect(badges).toBeVisible({ timeout: 20000 });

    // Les 4 badges doivent être rendus
    await expect(page.getByTestId('badge-board')).toBeVisible();
    await expect(page.getByTestId('badge-drc')).toBeVisible();
    await expect(page.getByTestId('badge-routing')).toBeVisible();
    await expect(page.getByTestId('badge-design1')).toBeVisible();
  });
});
