import { test, expect } from '@playwright/test';

/** Routes protégées PCB-only : redirection vers /login sans session. */
const PROTECTED_ROUTES = [
  '/admin/audit',
  '/admin/dashboard',
  '/admin/demandes',
  '/admin/pcb',
  '/admin/parametres',
  '/client/dashboard',
  '/client/dashboard/creer-piece/pcb',
  '/client/dashboard/demandes',
];

for (const route of PROTECTED_ROUTES) {
  test(`protected: ${route} redirects when unauthenticated`, async ({ request }) => {
    const response = await request.get(route, { maxRedirects: 0 });
    expect([301, 302, 307, 308]).toContain(response.status());
  });
}
