import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const outDir = path.join(ROOT, 'docs/sessions/preuves/2026-12-15/UI-PILOT-TAURI-CDC1/screens');
fs.mkdirSync(outDir, { recursive: true });

function readEnv(file) {
  const txt = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const env = {};
  for (const line of txt.split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) env[m[1]] = m[2].replace(/^"|"$/g, '');
  }
  return env;
}
const env = { ...readEnv('.env'), ...readEnv('.env.local') };
const email = env.ADMIN_EMAIL;
const password = '<REDACTED>';
if (!email || !password) { console.error('MISSING_CREDS'); process.exit(2); }

const base = 'http://localhost:3100';
const projectId = 'cmxcgfelq00002ofc4sty18if';
const workflowUrl = `${base}/admin/pcb/${projectId}/workflow`;

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
const page = await context.newPage();

const result = { ok: true, steps: [], url: null, title: null, badge: null, validateButton: null, e2e3: null, cdc: null };

try {
  // login
  await page.goto(`${base}/login`, { waitUntil: 'networkidle', timeout: 60000 });
  await page.screenshot({ path: path.join(outDir, '01-login.png'), fullPage: true });
  // try common selectors
  const emailSel = 'input[type="email"], input[name="email"]';
  const passSel = 'input[type="password"], input[name="password"]';
  await page.fill(emailSel, email);
  await page.fill(passSel, password);
  await page.screenshot({ path: path.join(outDir, '02-login-filled.png'), fullPage: true });
  await Promise.all([
    page.waitForLoadState('networkidle', { timeout: 60000 }).catch(()=>null),
    page.click('button[type="submit"], button:has-text("Se connecter"), button:has-text("Connexion"), button:has-text("Sign in")').catch(async ()=>{
      await page.keyboard.press('Enter');
    }),
  ]);
  await page.waitForTimeout(2000);
  await page.screenshot({ path: path.join(outDir, '03-after-login.png'), fullPage: true });
  result.steps.push({ login: true, url: page.url() });

  // workflow
  await page.goto(workflowUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: path.join(outDir, '04-workflow.png'), fullPage: true });
  result.url = page.url();
  result.title = await page.title();

  // badge degradé
  const badge = page.locator('[data-testid="workflow-placement-degraded-badge"]');
  const badgeCount = await badge.count();
  let badgeInfo = { count: badgeCount };
  if (badgeCount > 0) {
    badgeInfo.visible = await badge.first().isVisible().catch(()=>null);
    badgeInfo.text = (await badge.first().textContent().catch(()=>null))?.trim() || null;
  }
  result.badge = badgeInfo;

  // valider emplacement button
  const validateBtn = page.getByRole('button', { name: /Valider emplacement/i });
  const vCount = await validateBtn.count();
  let vInfo = { count: vCount };
  if (vCount > 0) {
    vInfo.visible = await validateBtn.first().isVisible().catch(()=>null);
    vInfo.text = (await validateBtn.first().textContent().catch(()=>null))?.trim() || null;
    vInfo.disabled = await validateBtn.first().isDisabled().catch(()=>null);
  }
  result.validateButton = vInfo;

  // click valider emplacement if visible
  if (vCount > 0 && await validateBtn.first().isVisible().catch(()=>false)) {
    await validateBtn.first().click({ timeout: 5000 }).catch(e => { result.validateClickError = String(e.message || e); });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: path.join(outDir, '05-after-validate.png'), fullPage: true });
    result.steps.push({ validateClicked: true });
  }

  // look for E2/E3 verdict text
  const bodyText = await page.locator('body').innerText().catch(()=>'');
  result.e2e3 = {
    hasE2: /E\.?2|résultats\s*E\.?2|validation\s+E\.?2/i.test(bodyText),
    hasE3: /E\.?3|Placement.*Règles\s*E\.?3|E\.?3/i.test(bodyText),
    hasVerdict: /verdict/i.test(bodyText),
    hasPinDistanceOk: /pinDistanceOk|distance.*pin/i.test(bodyText),
    excerpt: bodyText.split('\n').filter(l => /E\.?2|E\.?3|verdict|dégrad|placement/i.test(l)).slice(0, 30)
  };

  // CDC sections
  result.cdc = {
    hasSpecVerification: /spec.?verification|vérification.*spec/i.test(bodyText),
    hasSpecRepair: /spec.?repair|réparation.*spec/i.test(bodyText),
    hasSpecCompilation: /spec.?compilation|compilation.*spec/i.test(bodyText),
    hasClarification: /clarification/i.test(bodyText),
    hasTraceability: /traçabilité|traceability/i.test(bodyText),
    excerpt: bodyText.split('\n').filter(l => /spec.?verification|spec.?repair|spec.?compilation|clarification|traçabilité|traceability/i.test(l)).slice(0, 30)
  };

  await page.screenshot({ path: path.join(outDir, '06-final.png'), fullPage: true });
} catch (e) {
  result.ok = false;
  result.error = String(e && e.stack || e);
  await page.screenshot({ path: path.join(outDir, 'error.png'), fullPage: true }).catch(()=>{});
} finally {
  await context.close();
  await browser.close();
}

console.log(JSON.stringify(result, null, 2));
