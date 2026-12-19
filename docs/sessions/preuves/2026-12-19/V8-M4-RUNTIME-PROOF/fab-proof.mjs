import fs from 'node:fs';
import path from 'node:path';

const base = process.env.BASE_URL || 'http://localhost:3001';
const projectId = process.env.PROJECT_ID || 'cmxcgfelq00002ofc4sty18if';
const outDir = path.resolve('docs/sessions/preuves/2026-12-19/V8-M4-RUNTIME-PROOF');
fs.mkdirSync(outDir, { recursive: true });

function readEnv(name) {
  const env = fs.readFileSync('.env.local', 'utf8');
  const m = env.match(new RegExp('^' + name + '=(.*)$', 'm'));
  return m ? m[1].trim().replace(/^"|"$/g, '') : '';
}

async function main() {
  const email = readEnv('PARTIVA_LOCAL_ADMIN_EMAIL');
  const password = readEnv('PARTIVA_LOCAL_ADMIN_PASSWORD');
  if (!email || !password) throw new Error('Missing PARTIVA_LOCAL_ADMIN_* in .env.local');

  const loginRes = await fetch(base + '/api/auth/sign-in/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: base },
    body: JSON.stringify({ email, password }),
  });
  const setCookie = loginRes.headers.get('set-cookie') || '';
  const cookie = setCookie.split(/,(?=[^;]+=[^;]+)/).map((p) => p.split(';')[0]).filter(Boolean).join('; ');
  const login = { status: loginRes.status, ok: loginRes.ok, hasCookie: cookie.length > 0 };
  fs.writeFileSync(path.join(outDir, 'login-status.json'), JSON.stringify(login, null, 2));
  if (!loginRes.ok) throw new Error('login failed ' + loginRes.status);

  const t0 = Date.now();
  const res = await fetch(base + '/api/pcb/fab', {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie, origin: base },
    body: JSON.stringify({ projectId, manufacturer: 'JLCPCB' }),
  });
  const ms = Date.now() - t0;
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = { raw: text.slice(0, 2000) }; }
  fs.writeFileSync(path.join(outDir, 'fab-response.json'), JSON.stringify({ status: res.status, ms, body }, null, 2));

  const summary = {
    projectId,
    httpStatus: res.status,
    ms,
    ok: body?.ok ?? null,
    routing: body?.gerber?.routing ?? null,
    drcSummary: body?.gerber?.drc?.summary ?? null,
    fileNames: Array.isArray(body?.gerber?.files) ? body.gerber.files.map((f) => f.name) : null,
    realExport: body?.gerber?.artifact?.zipPath ? true : null,
    zipPath: body?.gerber?.artifact?.zipPath ?? null,
  };
  fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary));
}

main().catch((e) => {
  fs.writeFileSync(path.join(outDir, 'error.txt'), String(e?.stack || e));
  console.error(String(e?.stack || e));
  process.exit(1);
});
