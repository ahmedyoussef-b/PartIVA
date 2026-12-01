import { test, expect } from '@playwright/test';
import { users } from './fixtures/users';

test('smoke: /api/health retourne ok', async ({ request }) => {
  const response = await request.get('/api/health');
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.status).toBe('ok');
});

test('smoke: /api/requests retourne JSON ou 401', async ({ request }) => {
  const response = await request.get('/api/requests');
  expect([200, 401]).toContain(response.status());
  expect(typeof (await response.json())).toBe('object');
});

test('smoke: catalogue PCB accessible pour ADMIN', async ({ request }) => {
  const login = await request.post('/api/auth/sign-in/email', {
    data: { email: users.ADMIN.email, password: users.ADMIN.password },
  });
  expect(login.status()).toBe(200);

  const response = await request.get('/api/pcb/catalog/search?q= STM32');
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(Array.isArray(body.data)).toBe(true);
});

test('smoke: /admin/* redirige vers /login sans authentification', async ({ request }) => {
  const response = await request.get('/admin/pcb', { maxRedirects: 0 });
  expect([301, 302, 307, 308]).toContain(response.status());
});
