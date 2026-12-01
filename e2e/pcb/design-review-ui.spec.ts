import { test, expect } from '@playwright/test';

type RequestContext = import('@playwright/test').APIRequestContext;

async function createValidatedProject(request: RequestContext) {
  const response = await request.post('/api/pcb/requirements/parse', {
    data: {
      answers: [],
      description: 'Projet E2E revue de conception',
      projectName: 'E2E revue',
      status: 'requirements_validated',
    },
  });
  expect(response.status()).toBe(200);
  return (await response.json()).projectId as string;
}

/** UI de revue de conception : affichage des bloqueurs et de l'état validé. */
test.describe('PCB Design Review UI', () => {
  test('should display blocker findings when present', async ({ page, request }) => {
    const projectId = await createValidatedProject(request);

    await page.route('**/api/pcb/design-review/run', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          findings: [
            {
              ruleId: 'DR-002',
              severity: 'BLOCKER',
              message: 'Référence dupliquée R1',
              location: 'R1',
              suggestion: 'Annoter correctement',
            },
          ],
          summary: { blocker: 1, major: 0, minor: 0, info: 0, total: 1 },
          isPassable: false,
          checkedRules: 3,
        }),
      });
    });

    await page.goto(`/admin/pcb/${projectId}`);
    await page.getByRole('button', { name: /Lancer la revue/i }).click();

    await expect(page.getByText(/1 bloqueur/i)).toBeVisible();
    await expect(page.getByText('DR-002')).toBeVisible();
    await expect(page.getByText('Référence dupliquée R1')).toBeVisible();
  });

  test('should show pass state when no blockers', async ({ page, request }) => {
    const projectId = await createValidatedProject(request);

    await page.route('**/api/pcb/design-review/run', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          findings: [],
          summary: { blocker: 0, major: 0, minor: 0, info: 0, total: 0 },
          isPassable: true,
          checkedRules: 3,
        }),
      });
    });

    await page.goto(`/admin/pcb/${projectId}`);
    await page.getByRole('button', { name: /Lancer la revue/i }).click();

    await expect(page.getByText(/Revue validée/i)).toBeVisible();
  });
});
