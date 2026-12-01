import { test, expect } from '@playwright/test';

/**
 * L'ancien endpoint `/api/pcb/autoroute` est déprécié (410) depuis le passage
 * à Freerouting : le DSN est généré par KiCad via /api/pcb/autoroute/freerouting.
 */
test.describe('PCB Autoroute (Freerouting Integration)', () => {
  test('should report deprecated autoroute endpoint', async ({ request }) => {
    const response = await request.post('/api/pcb/autoroute', {
      data: {
        components: [{ id: 'U1', x: 100, y: 100, footprint: 'SOIC-8' }],
        nets: [{ name: 'VCC', pins: [] }],
      },
    });

    expect(response.status()).toBe(410);
    const body = await response.json();
    expect(body.error).toContain('/api/pcb/autoroute/freerouting');
  });

  test('should reject empty payload with deprecation notice', async ({ page }) => {
    const response = await page.request.post('/api/pcb/autoroute', { data: {} });
    expect(response.status()).toBe(410);
  });
});
