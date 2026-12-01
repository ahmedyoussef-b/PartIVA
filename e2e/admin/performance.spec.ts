import { test, expect } from '@playwright/test';
import { users } from '../fixtures/users';

/** Contrôle de performance du catalogue de composants PCB. */
test.describe('Performance catalogue PCB', () => {
  test('recherche catalogue retourne data et count', async ({ request }) => {
    const login = await request.post('/api/auth/sign-in/email', {
      data: { email: users.ADMIN.email, password: users.ADMIN.password },
    });
    expect(login.status()).toBe(200);

    const response = await request.get('/api/pcb/catalog/search?q=stm32&limit=5');
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(Array.isArray(body.data)).toBe(true);
    expect(typeof body.count).toBe('number');
    expect(body.data.length).toBeLessThanOrEqual(5);
  });
});
