import { test, expect } from '@playwright/test';

/** Crée un projet validé côté serveur (le serveur E2E lit sa propre BDD). */
async function createValidatedProject(request: import('@playwright/test').APIRequestContext) {
  const response = await request.post('/api/pcb/requirements/parse', {
    data: {
      answers: [],
      description: 'Projet E2E checkpoints',
      projectName: 'E2E checkpoints',
      status: 'requirements_validated',
    },
  });
  expect(response.status()).toBe(200);
  return (await response.json()).projectId as string;
}

test.describe('Auto Pipeline Checkpoints', () => {
  test('should persist checkpoint on each step completion', async ({ request }) => {
    const projectId = await createValidatedProject(request);
    const labels = ['analyse', 'revue', 'routage'];

    for (const label of labels) {
      const response = await request.post('/api/pcb/checkpoint', {
        data: { projectId, label },
      });
      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(typeof body.checkpointId).toBe('string');
    }
  });

  test('should reject a checkpoint without projectId', async ({ request }) => {
    const response = await request.post('/api/pcb/checkpoint', { data: { label: 'analyse' } });
    expect(response.status()).toBe(400);
  });
});
