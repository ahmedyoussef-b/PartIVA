import fs from 'node:fs';
import path from 'node:path';

const base = process.env.BASE_URL || 'http://localhost:3012';
const projectId = process.env.PROJECT_ID || 'cmx9ieclu002oucfcdsa8p74r';
const outDir = path.resolve('docs/sessions/preuves/2026-12-19/V8-CDC-CONSTRAINTS-PROOF');
fs.mkdirSync(outDir, { recursive: true });

function readEnv(name) {
  const env = fs.readFileSync('.env.local', 'utf8');
  const m = env.match(new RegExp('^' + name + '=(.*)$', 'm'));
  return m ? m[1].trim().replace(/^"|"$/g, '') : '';
}
async function sleep(ms){ return new Promise(r=>setTimeout(r,ms)); }
async function waitHealth(url, timeoutMs=180000){
  const start=Date.now();
  while(Date.now()-start<timeoutMs){
    try{ const r=await fetch(url+'/api/health'); if(r.ok) return {ok:true,status:r.status,ms:Date.now()-start}; }catch{}
    await sleep(2000);
  }
  return {ok:false,ms:Date.now()-start};
}

async function main(){
  const email=readEnv('PARTIVA_LOCAL_ADMIN_EMAIL');
  const password=readEnv('PARTIVA_LOCAL_ADMIN_PASSWORD');
  if(!email||!password) throw new Error('Missing PARTIVA_LOCAL_ADMIN_* in .env.local');

  const health = await waitHealth(base);
  fs.writeFileSync(path.join(outDir,'health.json'), JSON.stringify(health,null,2));
  if(!health.ok) throw new Error('server not ready '+JSON.stringify(health));

  const loginRes = await fetch(base + '/api/auth/sign-in/email', {
    method:'POST', headers:{'content-type':'application/json', origin:base},
    body: JSON.stringify({email,password})
  });
  const setCookie = loginRes.headers.get('set-cookie') || '';
  const cookie = setCookie.split(/,(?=[^;]+=[^;]+)/).map(p=>p.split(';')[0]).filter(Boolean).join('; ');
  fs.writeFileSync(path.join(outDir,'login-status.json'), JSON.stringify({status:loginRes.status,ok:loginRes.ok,hasCookie:cookie.length>0},null,2));
  if(!loginRes.ok) throw new Error('login failed '+loginRes.status);

  const t0=Date.now();
  const res = await fetch(base + '/api/pcb/analyze', {
    method:'POST', headers:{'content-type':'application/json', cookie, origin:base},
    body: JSON.stringify({projectId, force:true})
  });
  const ms = Date.now()-t0;
  const text = await res.text();
  let body; try { body = JSON.parse(text); } catch { body = { raw: text.slice(0,2000) }; }
  fs.writeFileSync(path.join(outDir,'analyze.response.json'), JSON.stringify({status:res.status,ms,body},null,2));

  // constraints file info
  const constraintsPath = path.resolve('data/pcb-cdc', projectId, 'constraints.json');
  let constraintsFile = {exists:false};
  try {
    const st = fs.statSync(constraintsPath);
    const j = JSON.parse(fs.readFileSync(constraintsPath,'utf8'));
    constraintsFile = {exists:true, path:constraintsPath, mtime:st.mtime.toISOString(), size:st.size, status:j?.validation_status ?? null, constraintsCount:Array.isArray(j?.constraints)?j.constraints.length:null, dependenciesCount:Array.isArray(j?.dependencies)?j.dependencies.length:null};
  } catch (e) { constraintsFile = {exists:false, path:constraintsPath, error:String(e?.message||e)}; }
  fs.writeFileSync(path.join(outDir,'constraints-file.json'), JSON.stringify(constraintsFile,null,2));

  const summary = {
    projectId,
    httpStatus: res.status,
    ms,
    constraintsDependenciesNull: body?.constraintsDependencies === null,
    constraintsDependenciesError: body?.constraintsDependenciesError ?? null,
    constraintsCount: Array.isArray(body?.constraintsDependencies?.constraints) ? body.constraintsDependencies.constraints.length : null,
    dependenciesCount: Array.isArray(body?.constraintsDependencies?.dependencies) ? body.constraintsDependencies.dependencies.length : null,
    constraintsFile,
  };
  fs.writeFileSync(path.join(outDir,'summary.json'), JSON.stringify(summary,null,2));
  console.log(JSON.stringify(summary));
}

main().catch((e)=>{ fs.writeFileSync(path.join(outDir,'error.txt'), String(e?.stack||e)); console.error(String(e?.stack||e)); process.exit(1); });
