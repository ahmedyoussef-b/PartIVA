import { test, expect } from '@playwright/test';
import { users } from './fixtures/users';

async function signIn(
  request: import('@playwright/test').APIRequestContext,
  role: 'ADMIN' | 'USER' | 'VIEWER',
) {
  const user = users[role];
  const response = await request.post('/api/auth/sign-in/email', {
    data: { email: user.email, password: user.password },
  });
  expect(response.status()).toBe(200);
}

test('api: /api/health retourne ok', async ({ request }) => {
  const response = await request.get('/api/health');
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.status).toBe('ok');
});

test('api: /api/requests GET retourne JSON ou 401', async ({ request }) => {
  const response = await request.get('/api/requests');
  expect([200, 401]).toContain(response.status());
  expect(typeof (await response.json())).toBe('object');
});

test('api: /api/pcb/catalog/search sans auth retourne 401', async ({ request }) => {
  const response = await request.get('/api/pcb/catalog/search?q=stm32');
  expect(response.status()).toBe(401);
});

test('api: /api/pcb/catalog/search avec ADMIN retourne un tableau', async ({ request }) => {
  await signIn(request, 'ADMIN');
  const response = await request.get('/api/pcb/catalog/search?q=stm32');
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(Array.isArray(body.data)).toBe(true);
  expect(typeof body.count).toBe('number');
});

// Sync desktop web → local (refonte PCB-only : request + components uniquement).
test('api: /api/desktop/sync/manifest sans auth retourne 401', async ({ request }) => {
  const response = await request.get('/api/desktop/sync/manifest');
  expect(response.status()).toBe(401);
});

test('api: /api/desktop/sync/pull sans auth retourne 401', async ({ request }) => {
  const response = await request.get('/api/desktop/sync/pull?table=request');
  expect(response.status()).toBe(401);
});

test('api: manifest ADMIN ne liste que request et components', async ({ request }) => {
  await signIn(request, 'ADMIN');
  const response = await request.get('/api/desktop/sync/manifest');
  expect(response.status()).toBe(200);

  const body = await response.json();
  expect(body.version).toBe(1);
  expect(body.sync_direction).toBe('web_to_local');
  expect(body.tables.map((table: { name: string }) => table.name)).toEqual([
    'request',
    'components',
  ]);
  for (const table of body.tables) {
    expect(table.incremental).toBe(true);
  }
});

test('api: pull avec table inconnue retourne 400', async ({ request }) => {
  await signIn(request, 'ADMIN');
  const response = await request.get('/api/desktop/sync/pull?table=part');
  expect(response.status()).toBe(400);
});

test('api: pull sans paramètre table retourne 400', async ({ request }) => {
  await signIn(request, 'ADMIN');
  const response = await request.get('/api/desktop/sync/pull');
  expect(response.status()).toBe(400);
});

test('api: pull de request retourne des données miroir', async ({ request }) => {
  await signIn(request, 'ADMIN');
  const response = await request.get('/api/desktop/sync/pull?table=request');
  expect(response.status()).toBe(200);

  const body = await response.json();
  expect(body.table).toBe('request');
  expect(Array.isArray(body.data)).toBe(true);
  expect(body.count).toBe(body.data.length);
  for (const row of body.data) {
    expect(row).toHaveProperty('id');
    expect(row).toHaveProperty('partDescription');
    expect(row).not.toHaveProperty('embedding');
  }
});
