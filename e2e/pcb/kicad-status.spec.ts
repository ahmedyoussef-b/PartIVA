import { test, expect } from '@playwright/test';

/**
 * Adaptateur IPC KiCad : le témoin d'état n'est plus monté sur la page
 * d'accueil (F7 = zéro ouverture automatique), on vérifie donc le contrat de
 * l'endpoint /api/pcb/ipc utilisé par le studio.
 */
test.describe('PCB - Statut KiCad (IPC)', () => {
  test('détecte KiCad et renvoie la structure attendue', async ({ request }) => {
    const response = await request.post('/api/pcb/ipc', { data: { action: 'detect' } });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(typeof body.available).toBe('boolean');
    expect(body).toHaveProperty('socketPath');
  });

  test('getVersion renvoie available et version', async ({ request }) => {
    const response = await request.post('/api/pcb/ipc', { data: { action: 'getVersion' } });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(typeof body.available).toBe('boolean');
    expect(body).toHaveProperty('version');
  });

  test('getProject sans socketPath retourne 400', async ({ request }) => {
    const response = await request.post('/api/pcb/ipc', { data: { action: 'getProject' } });
    expect(response.status()).toBe(400);
  });
});
