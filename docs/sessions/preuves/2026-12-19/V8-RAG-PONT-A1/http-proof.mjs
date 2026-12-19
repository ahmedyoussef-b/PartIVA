import fs from 'node:fs';
import path from 'node:path';

const base = process.env.BASE_URL || 'http://localhost:3011';
const projectId = process.env.PROJECT_ID || 'cmx9ieclu002oucfcdsa8p74r';
const outDir = path.resolve('docs/sessions/preuves/2026-12-19/V8-RAG-PONT-A1');
fs.mkdirSync(outDir, { recursive: true });

function readEnv(name) {
  const env = fs.readFileSync('.env.local', 'utf8');
  const m = env.match(new RegExp('^' + name + '=(.*)$', 'm'));
  return m ? m[1].trim().replace(/^"|"$/g, '') : '';
}

async function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function waitHealth(url, timeoutMs = 120000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url + '/api/health');
      if (r.ok) return { ok: true, status: r.status, ms: Date.now() - start };
    } catch {}
    await sleep(2000);
  }
  return { ok: false, ms: Date.now() - start };
}

async function main() {
  const email = readEnv('PARTIVA_LOCAL_ADMIN_EMAIL');
  const password = readEnv('PARTIVA_LOCAL_ADMIN_PASSWORD');
  if (!email || !password) throw new Error('Missing PARTIVA_LOCAL_ADMIN_* in .env.local');

  const health = await waitHealth(base);
  fs.writeFileSync(path.join(outDir, 'health.json'), JSON.stringify(health, null, 2));
  if (!health.ok) throw new Error('server not ready: ' + JSON.stringify(health));

  const loginRes = await fetch(base + '/api/auth/sign-in/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: base },
    body: JSON.stringify({ email, password }),
  });
  const setCookie = loginRes.headers.get('set-cookie') || '';
  const cookie = setCookie.split(/,(?=[^;]+=[^;]+)/).map((p) => p.split(';')[0]).filter(Boolean).join('; ');
  const login = { status: loginRes.status, ok: loginRes.ok, hasCookie: cookie.includes('better-auth') || cookie.length > 0 };
  fs.writeFileSync(path.join(outDir, 'login-status.json'), JSON.stringify(login, null, 2));
  if (!loginRes.ok) throw new Error('login failed status=' + loginRes.status);

  // 200 dryRun
  const r200 = await fetch(base + '/api/rag/pont', {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie, origin: base },
    body: JSON.stringify({ projectId, dryRun: true, limit: 5 }),
  });
  const body200 = await r200.json();
  fs.writeFileSync(path.join(outDir, 'dryrun-200.json'), JSON.stringify({ status: r200.status, body: body200 }, null, 2));

  // 409 enableDb
  const r409 = await fetch(base + '/api/rag/pont', {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie, origin: base },
    body: JSON.stringify({ projectId, dryRun: true, enableDb: true }),
  });
  const body409 = await r409.json();
  fs.writeFileSync(path.join(outDir, 'enabledb-409.json'), JSON.stringify({ status: r409.status, body: body409 }, null, 2));

  const summary = {
    base,
    projectId,
    login: login.status,
    dryRun: { status: r200.status, ok: body200?.ok, runId: body200?.runId, collectedCount: Array.isArray(body200?.collected) ? body200.collected.length : null, normalizedCount: Array.isArray(body200?.normalized) ? body200.normalized.length : null, noNetwork: body200?.noNetwork, warningsCount: Array.isArray(body200?.warnings) ? body200.warnings.length : null },
    enableDb: { status: r409.status, ok: body409?.ok, error: body409?.error },
  };
  fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary));
}

main().catch((e) => {
  fs.writeFileSync(path.join(outDir, 'error.txt'), String(e?.stack || e));
  console.error(String(e?.stack || e));
  process.exit(1);
});
