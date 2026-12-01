import { test as setup, expect } from '@playwright/test';
import { saveIds, type DynamicIds } from '../fixtures/dynamic-ids';

setup('extract dynamic request ids from API', async ({ request }) => {
  const response = await request.get('/api/requests');

  if (!response.ok()) {
    console.warn(`[ids.setup] GET /api/requests returned ${response.status()}, using fallback IDs`);
    const fallbackRequestId = process.env.E2E_FALLBACK_REQUEST_ID ?? 'req-fallback-001';
    saveIds({ request: fallbackRequestId, requestClient: fallbackRequestId });
    return;
  }

  const requests = (await response.json()) as Array<{ id: string }>;
  expect(requests.length).toBeGreaterThanOrEqual(1);

  const first = requests[0];
  if (!first) {
    throw new Error('No request found in seed – cannot extract dynamic ids');
  }

  saveIds({ request: first.id, requestClient: first.id });
});
