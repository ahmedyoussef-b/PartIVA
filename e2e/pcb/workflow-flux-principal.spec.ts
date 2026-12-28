import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import { prisma } from '@/lib/prisma';

/**
 * Lot 7a - Flux principal workflow (gate dw condition 2).
 * Parcours: CDC valide -> generation composants -> validation composants -> placement MGF
 * -> generation nets -> application nets -> placement board.
 * Spec E2E uniquement (aucun code applicatif modifie).
 */

async function createValidatedProject(request: APIRequestContext) {
  const parseRes = await request.post('/api/pcb/requirements/parse', {
    data: {
      answers: [],
      description: 'Circuit LED clignotante 555 astable - projet E2E flux principal workflow',
      projectName: 'E2E workflow flux principal',
      status: 'requirements_validated',
    },
  });
  expect(parseRes.status(), 'parse requirements doit repondre 200').toBe(200);
  const projectId = (await parseRes.json()).projectId as string;
  await prisma.pcbProject.update({
    where: { id: projectId },
    data: { status: 'requirements_validated' },
  });
  return projectId;
}

async function waitForOkPost(page: Page, urlPart: string, trigger: () => Promise<void>) {
  const responsePromise = page.waitForResponse(
    (res) => res.url().includes(urlPart) && res.request().method() === 'POST',
    { timeout: 240000 },
  );
  await trigger();
  const response = await responsePromise;
  const status = response.status();
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = await response.text();
  }
  expect(status, `POST ${urlPart} status=${status} body=${JSON.stringify(body)}`).toBe(200);
  return body as Record<string, unknown>;
}

test.describe('PCB Workflow Flux Principal (gate dw #2)', () => {
  test('flux principal: CDC -> composants -> placement MGF -> nets -> board', async ({
    page,
    request,
  }) => {
    test.setTimeout(300000);
    const projectId = await createValidatedProject(request);

    await page.goto(`/admin/pcb/${projectId}/workflow`);
    await expect(page.getByTestId('workflow-steps')).toBeVisible({ timeout: 20000 });
    await expect(page.getByTestId('workflow-card-cdc')).toBeVisible();

    // 1) Generation composants
    await expect(page.getByTestId('workflow-components-btn')).toBeVisible({ timeout: 20000 });
    await waitForOkPost(page, '/api/pcb/design', async () => {
      await page.getByTestId('workflow-components-btn').click();
    });
    await expect(page.getByTestId('workflow-components-btn')).toBeDisabled({ timeout: 30000 });

    // 2) Validation composants (gate UI pour MGF: allComponentsValidated)
    const preview = page.getByTestId('workflow-preview');
    await expect(preview).toBeVisible({ timeout: 30000 });
    // attendre l'apparition des boutons Valider des composants
    const validateBtns = preview.getByRole('button', { name: 'Valider', exact: true });
    await expect(validateBtns.first()).toBeVisible({ timeout: 60000 });
    const count = await validateBtns.count();
    expect(count, 'au moins un composant a valider').toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      // re-query car le DOM change apres chaque validation
      const btn = preview.getByRole('button', { name: 'Valider', exact: true }).first();
      if (await btn.isVisible().catch(() => false)) {
        await waitForOkPost(page, '/api/pcb/components', async () => {
          await btn.click();
        });
      }
    }
    // recharger pour que le wizard/live state voie les composants valides
    await page.goto(`/admin/pcb/${projectId}/workflow`);
    await expect(page.getByTestId('workflow-steps')).toBeVisible({ timeout: 20000 });

    // 3) Placement MGF
    const mgfCard = page.getByTestId('workflow-card-mgf');
    await expect(mgfCard).toBeVisible({ timeout: 120000 });
    await mgfCard.scrollIntoViewIfNeeded();

    const placeAllBtn = page.getByTestId('workflow-place-all-btn');
    await expect(placeAllBtn).toBeVisible({ timeout: 30000 });
    if (await placeAllBtn.isEnabled().catch(() => false)) {
      const placeBody = await waitForOkPost(page, '/api/pcb/flux/place-component', async () => {
        await placeAllBtn.click();
      });
      const placedCount = Array.isArray(placeBody.placed) ? placeBody.placed.length : 0;
      expect(placedCount, 'place-all doit placer au moins 1 composant').toBeGreaterThan(0);
    }

    // La proposition initiale (placement-state) peut masquer le bouton d'adoption.
    const initialAccept = page.getByTestId('workflow-initial-proposal-accept');
    if (await initialAccept.isVisible({ timeout: 5000 }).catch(() => false)) {
      await initialAccept.click();
    }

    const applyBtn = page.getByTestId('workflow-apply-proposal-btn');
    if (await applyBtn.isVisible({ timeout: 30000 }).catch(() => false)) {
      if (await applyBtn.isEnabled().catch(() => false)) {
        await waitForOkPost(page, '/api/pcb/flux/adopt', async () => {
          await applyBtn.click();
        });
      }
    }

    // Recharger pour refléter l'état wizard après placement/adoption.
    await page.goto(`/admin/pcb/${projectId}/workflow`);
    await expect(page.getByTestId('workflow-steps')).toBeVisible({ timeout: 20000 });

    // 4) Generation nets
    const generateNetsBtn = page.getByTestId('workflow-generate-nets-btn');
    await expect(generateNetsBtn).toBeVisible({ timeout: 120000 });
    await waitForOkPost(page, '/api/pcb/flux/generate-nets', async () => {
      await generateNetsBtn.click();
    });
    await expect(page.getByTestId('workflow-nets-report')).toBeVisible({ timeout: 120000 });

    // 5) Validation + application nets
    const netsReport = page.getByTestId('workflow-nets-report');
    const acceptButtons = netsReport.locator('button.border-emerald-600');
    const acceptCount = await acceptButtons.count();
    for (let i = 0; i < acceptCount; i++) {
      const btn = acceptButtons.nth(i);
      if (await btn.isEnabled().catch(() => false)) {
        await btn.click();
        await page.waitForTimeout(300);
      }
    }
    const applyNetsBtn = page.getByTestId('workflow-apply-nets-btn');
    await expect(applyNetsBtn).toBeEnabled({ timeout: 30000 });
    await waitForOkPost(page, '/api/pcb/flux/apply-nets', async () => {
      await applyNetsBtn.click();
    });

    // 6) Placement sur le plateau
    const placeBoardBtn = page.getByTestId('workflow-place-board-btn');
    await expect(placeBoardBtn).toBeVisible({ timeout: 120000 });
    await waitForOkPost(page, '/api/pcb/place/batch', async () => {
      await placeBoardBtn.click();
    });

    // Preuve finale: board rendu (plus de placeholder vide)
    await expect(page.getByTestId('workflow-canvas-empty')).not.toBeVisible({ timeout: 60000 });
  });
});
