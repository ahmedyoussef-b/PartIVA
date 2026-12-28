import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

type RequestContext = import('@playwright/test').APIRequestContext;

function loadEnvTest() {
  if (process.env.DATABASE_URL) return;
  const p = path.join(process.cwd(), '.env.test');
  const txt = fs.readFileSync(p, 'utf8');
  for (const line of txt.split(/\r?\n/)) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (!m) continue;
    const key = m[1];
    const value = m[2] ?? '';
    if (key && !process.env[key]) process.env[key] = value.replace(/^"|"$/g, '');
  }
}

function markProjectValidated(projectId: string) {
  loadEnvTest();
  const projectRoot = process.cwd().replace(/\\/g, '/');
  const script = path.join(os.tmpdir(), `partiva-mark-validated-${Date.now()}.ts`);
  const code = [
    `import { prisma } from '${projectRoot}/src/lib/prisma';`,
    'async function main() {',
    `  await prisma.pcbProject.update({ where: { id: ${JSON.stringify(projectId)} }, data: { status: 'requirements_validated' } });`,
    '  await prisma.$disconnect();',
    '}',
    'main().catch((e) => { console.error(e); process.exit(1); });',
    '',
  ].join('\n');
  fs.writeFileSync(script, code, 'utf8');
  try {
    execFileSync('npx.cmd', ['tsx', script], {
      cwd: process.cwd(),
      env: { ...process.env },
      stdio: 'pipe',
      shell: true,
    });
  } finally {
    try {
      fs.unlinkSync(script);
    } catch {}
  }
}

async function createValidatedProject(request: RequestContext) {
  const response = await request.post('/api/pcb/requirements/parse', {
    data: {
      answers: [],
      description: 'Projet E2E revue de conception',
      projectName: 'E2E revue',
      status: 'draft',
    },
  });
  expect(response.status()).toBe(200);
  const projectId = (await response.json()).projectId as string;

  // Le gate CDC historique (/admin/pcb/[projectId]) redirige vers cahier-des-charges
  // si status != requirements_validated. parse n'autorise plus requirements_validated
  // (réservé à /api/pcb/requirements/validate). Pour ce test UI (panel revue), on pose
  // un statut validé sans exigences => gate prêt (evaluateCdcGate: validated + no req rows).
  markProjectValidated(projectId);

  return projectId;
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

    await page.goto(`/admin/pcb/${projectId}/workflow`);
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

    await page.goto(`/admin/pcb/${projectId}/workflow`);
    await page.getByRole('button', { name: /Lancer la revue/i }).click();

    await expect(page.getByText(/Revue validée/i)).toBeVisible();
  });
});
