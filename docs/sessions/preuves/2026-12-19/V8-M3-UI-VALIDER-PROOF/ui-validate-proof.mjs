import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const base = process.env.BASE_URL || 'http://localhost:3001';
const projectId = process.env.PROJECT_ID || 'cmxcgfelq00002ofc4sty18if';
const outDir = path.resolve('docs/sessions/preuves/2026-12-19/V8-M3-UI-VALIDER-PROOF');
fs.mkdirSync(outDir, { recursive: true });

function readEnv(name) {
  const env = fs.readFileSync('.env.local', 'utf8');
  const m = env.match(new RegExp('^' + name + '=(.*)$', 'm'));
  return m ? m[1].trim().replace(/^"|"$/g, '') : '';
}

async function waitForAdminReady(page, selector) {
  await page.waitForFunction((minLen) => {
    const loading = document.querySelector('[data-testid="admin-layout-loading"]');
    if (loading) return false;
    const len = (document.body?.innerText || '').trim().length;
    return len >= minLen;
  }, 200, { timeout: 60000 });
  if (selector) await page.locator(selector).first().waitFor({ state: 'visible', timeout: 60000 });
}

async function loginWithRetry(page, base, email, password) {
  let lastErr;
  for (let i = 1; i <= 2; i++) {
    try {
      const res = await page.request.post(base + '/api/auth/sign-in/email', {
        headers: { 'content-type': 'application/json', origin: base },
        data: { email, password },
        timeout: 60000,
      });
      return { status: res.status(), ok: res.ok(), attempt: i };
    } catch (e) {
      lastErr = e;
      if (i < 2) await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw lastErr;
}

async function main() {
  const email = readEnv('PARTIVA_LOCAL_ADMIN_EMAIL');
  const password = readEnv('PARTIVA_LOCAL_ADMIN_PASSWORD');
  if (!email || !password) throw new Error('Missing PARTIVA_LOCAL_ADMIN_* in .env.local');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const page = await context.newPage();

  const calls = [];
  page.on('response', async (res) => {
    const url = res.url();
    if (url.includes('/api/pcb/flux/place-component')) {
      let body = null;
      try { body = await res.json(); } catch {}
      const entry = { url, status: res.status(), method: res.request().method(), bodyKeys: body ? Object.keys(body) : null, ok: body?.ok ?? null, hasAssembly: !!body?.state?.validationVerdict?.assembly, hasQuality: !!body?.state?.validationVerdict?.quality, validated: body?.state?.validated ?? null };
      calls.push(entry);
      fs.writeFileSync(path.join(outDir, 'place-component-response.json'), JSON.stringify(body, null, 2));
    }
  });

  const login = await loginWithRetry(page, base, email, password);
  fs.writeFileSync(path.join(outDir, 'login-status.json'), JSON.stringify(login));

  const url = `${base}/admin/pcb/${projectId}/workflow`;
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await waitForAdminReady(page, '[data-testid="workflow-console-toggle"]');
  await page.screenshot({ path: path.join(outDir, '01-workflow-ready.png'), fullPage: true });

  const validateBtn = page.locator('[data-testid="workflow-validate-placement-btn"]');
  const placeNextBtn = page.locator('[data-testid="workflow-place-next-btn"]');
  const validateVisible = await validateBtn.isVisible().catch(() => false);
  const placeNextVisible = await placeNextBtn.isVisible().catch(() => false);
  const bodyText = await page.locator('body').innerText();
  fs.writeFileSync(path.join(outDir, 'before-click.json'), JSON.stringify({ validateVisible, placeNextVisible, bodyLen: bodyText.trim().length, url: page.url() }, null, 2));

  let clicked = false;
  if (validateVisible) {
    await validateBtn.click();
    clicked = true;
    await page.waitForTimeout(3000);
    await waitForAdminReady(page, '[data-testid="workflow-console-toggle"]');
  }

  await page.screenshot({ path: path.join(outDir, '02-after-validate-click.png'), fullPage: true });
  const afterText = await page.locator('body').innerText();
  const verdictVisible = /assembl|qualit|verdict|E\.2|E\.3|validation/i.test(afterText);
  const summary = { loginStatus: login.status, clicked, validateVisibleBefore: validateVisible, placeNextVisibleBefore: placeNextVisible, verdictVisibleText: verdictVisible, placeComponentCalls: calls, finalUrl: page.url() };
  fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary));

  await browser.close();
}

main().catch((e) => {
  fs.writeFileSync(path.join(outDir, 'error.txt'), String(e?.stack || e));
  console.error(String(e?.stack || e));
  process.exit(1);
});
