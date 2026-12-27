import { test, expect, type APIRequestContext } from '@playwright/test';
import { prisma } from '@/lib/prisma';

/**
 * Smoke test de la page /admin/pcb/[projectId]/workflow (Layout PCB 1, Bloc E).
 * La page historique /admin/pcb/[projectId] reste référence gelée jusqu'à complétion
 * du workflow (voir DECISIONS.md (dw) à formaliser). Ce smoke ferme le trou de couverture.
 */

async function createValidatedProject(request: APIRequestContext) {
  const parseRes = await request.post('/api/pcb/requirements/parse', {
    data: {
      answers: [],
      description: 'Circuit LED clignotante 555 astable — projet E2E workflow smoke',
      projectName: 'E2E workflow smoke',
      status: 'requirements_validated',
    },
  });
  expect(parseRes.status()).toBe(200);
  const projectId = (await parseRes.json()).projectId as string;
  // computeWizardState (cdc-gate) exige status=requirements_validated ; on force en DB
  // pour rendre le setup déterministe (même pattern que editor-smoke.spec.ts).
  await prisma.pcbProject.update({
    where: { id: projectId },
    data: { status: 'requirements_validated' },
  });
  return projectId;
}

async function createProjectWithBoard(request: APIRequestContext) {
  const projectId = await createValidatedProject(request);
  const designRes = await request.post('/api/pcb/design', {
    data: { projectId },
  });
  expect(designRes.status()).toBe(200);
  // Le rendu canvas de /workflow est conditionné par wizardState.componentsCount > 0
  // (computeWizardState: project.components.length). On crée un composant DB minimal
  // pour satisfaire ce gate réel (pas d'assertion affaiblie).
  await prisma.pcbComponent.create({
    data: {
      projectId,
      reference: 'U1',
      name: 'NE555P',
      footprint: 'Package_DIP:DIP-8_W7.62mm',
    },
  });
  return projectId;
}

test.describe('PCB Workflow Smoke (Layout PCB 1)', () => {
  test('1. charge la page workflow : heading + structure', async ({ page, request }) => {
    const projectId = await createValidatedProject(request);
    await page.goto(`/admin/pcb/${projectId}/workflow`);
    await expect(
      page.getByRole('heading', { name: /Layout PCB 1 \(nouveau workflow\)/i }),
    ).toBeVisible({ timeout: 20000 });
    await expect(page.getByTestId('workflow-steps')).toBeVisible();
    await expect(page.getByTestId('workflow-preview')).toBeVisible();
    await expect(page.getByTestId('workflow-right-pane')).toBeVisible();
  });

  test('2. affiche les cartes du flux principal (CDC)', async ({ page, request }) => {
    const projectId = await createValidatedProject(request);
    await page.goto(`/admin/pcb/${projectId}/workflow`);
    await expect(page.getByTestId('workflow-steps')).toBeVisible({ timeout: 20000 });
    await expect(page.getByTestId('workflow-card-cdc')).toBeVisible();
    await expect(page.getByTestId('workflow-card-components')).toBeVisible();
  });

  test('3. lien retour layout historique', async ({ page, request }) => {
    const projectId = await createValidatedProject(request);
    await page.goto(`/admin/pcb/${projectId}/workflow`);
    const link = page.getByRole('link', { name: /Ouvrir le layout historique/i });
    await expect(link).toBeVisible({ timeout: 20000 });
    await expect(link).toHaveAttribute('href', `/admin/pcb/${projectId}`);
  });

  test('4. état canvas vide sans composants', async ({ page, request }) => {
    const projectId = await createValidatedProject(request);
    await page.goto(`/admin/pcb/${projectId}/workflow`);
    await expect(page.getByTestId('workflow-canvas-empty')).toBeVisible({ timeout: 20000 });
  });

  test('5. projet introuvable affiche message', async ({ page }) => {
    await page.goto('/admin/pcb/projet-inexistant-workflow-e2e/workflow');
    await expect(page.getByText(/Projet introuvable/i)).toBeVisible({ timeout: 20000 });
  });

  test('6. avec board généré, canvas rendu (plus de placeholder vide)', async ({
    page,
    request,
  }) => {
    const projectId = await createProjectWithBoard(request);
    await page.goto(`/admin/pcb/${projectId}/workflow`);
    await expect(page.getByTestId('workflow-steps')).toBeVisible({ timeout: 20000 });
    await expect(page.getByTestId('workflow-canvas-empty')).not.toBeVisible();
  });

  test('7. CDC incomplet redirige vers cahier-des-charges', async ({ page }) => {
    const project = await prisma.pcbProject.create({
      data: { name: 'E2E workflow CDC incomplet', status: 'draft' },
    });
    await page.goto(`/admin/pcb/${project.id}/workflow`);
    await page.waitForURL(`**/admin/pcb/${project.id}/cahier-des-charges?cdc=incomplete`);
    expect(page.url()).toContain(`/admin/pcb/${project.id}/cahier-des-charges?cdc=incomplete`);
  });
});
