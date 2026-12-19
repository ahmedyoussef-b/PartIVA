import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
const base = process.env.BASE_URL || 'http://localhost:3001';
const projectId = process.env.PROJECT_ID || 'cmxcgfelq00002ofc4sty18if';
const outDir = path.resolve('docs/sessions/preuves/2026-12-19/V8-M3-UI-VALIDER-PROOF');
function readEnv(name){const env=fs.readFileSync('.env.local','utf8');const m=env.match(new RegExp('^'+name+'=(.*)$','m'));return m?m[1].trim().replace(/^"|"$/g,''):'';}
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1400,height:900}});
const page=await context.newPage();
await page.request.post(base+'/api/auth/sign-in/email',{headers:{'content-type':'application/json',origin:base},data:{email:readEnv('PARTIVA_LOCAL_ADMIN_EMAIL'),password:readEnv('PARTIVA_LOCAL_ADMIN_PASSWORD')},timeout:60000});
await page.goto(`${base}/admin/pcb/${projectId}/workflow`,{waitUntil:'domcontentloaded',timeout:120000});
await page.waitForFunction((minLen)=>{const loading=document.querySelector('[data-testid="admin-layout-loading"]'); if(loading) return false; return (document.body?.innerText||'').trim().length>=minLen;},200,{timeout:60000});
const info = await page.evaluate(()=>{
  const testids=[...document.querySelectorAll('[data-testid]')].map(e=>({id:e.getAttribute('data-testid'),visible:!!(e.offsetParent||e.getClientRects().length),text:(e.textContent||'').trim().slice(0,80)}));
  const body=(document.body?.innerText||'').slice(0,1500);
  return {testids, body};
});
fs.writeFileSync(path.join(outDir,'dom-debug.json'), JSON.stringify(info,null,2));
console.log(JSON.stringify({count:info.testids.length, ids:info.testids.map(t=>({id:t.id,v:t.visible}))}));
await browser.close();
