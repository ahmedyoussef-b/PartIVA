import { test, expect } from '@playwright/test';

/**
 * Contrôle de performance du catalogue de composants PCB.
 * Le projet `admin` porte déjà une session ADMIN (storageState) : aucun
 * sign-in supplémentaire, qui serait refusé en 403.
 */
test.describe('Performance catalogue PCB', () => {
  test('recherche catalogue retourne data et count', async ({ request }) => {
    const response = await request.get('/api/pcb/catalog/search?q=stm32&limit=5');
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(Array.isArray(body.data)).toBe(true);
    expect(typeof body.count).toBe('number');
    expect(body.data.length).toBeLessThanOrEqual(5);
  });
});
