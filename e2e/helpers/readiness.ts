import type { Page } from '@playwright/test';

export type AdminReadinessOptions = {
  /** Selector that must be visible when page is ready (e.g. [data-testid="workflow-console-toggle"]). */
  selector?: string;
  /** Minimum visible body text length to consider the page rendered (guards bodyLen~11 "Chargement…"). */
  minBodyLen?: number;
  timeoutMs?: number;
};

/**
 * Wait until admin layout is past the session-loading gate and the target UI is visible.
 * Root cause (D-UI-HYDRATATION-FLAKE): admin layout renders only "Chargement…" (bodyLen~11)
 * while Better Auth useSession() is pending.
 */
export async function waitForAdminReady(page: Page, options: AdminReadinessOptions = {}) {
  const { selector, minBodyLen = 200, timeoutMs = 30_000 } = options;

  await page.waitForFunction(
    (minLen) => {
      const loading = document.querySelector('[data-testid="admin-layout-loading"]');
      if (loading) return false;
      const len = (document.body?.innerText || '').trim().length;
      return len >= minLen;
    },
    minBodyLen,
    { timeout: timeoutMs }
  );

  if (selector) {
    await page.locator(selector).first().waitFor({ state: 'visible', timeout: timeoutMs });
  }
}
