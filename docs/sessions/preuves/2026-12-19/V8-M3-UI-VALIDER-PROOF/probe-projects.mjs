import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const base = process.env.BASE_URL || 'http://localhost:3012';
const outDir = path.resolve('docs/sessions/preuves/2026-12-19/V8-M3-UI-VALIDER-PROOF');
fs.mkdirSync(outDir, { recursive: true });
function readEnv(name){const env=fs.readFileSync('.env.local','utf8');const m=env.match(new RegExp('^'+name+'=(.*)$','m'));return m?m[1].trim().replace(/^"|"$/g,''):'';}
async function sleep(ms){return new Promise(r=>setTimeout(r,ms));}
async function waitHealth(url, timeoutMs=180000){const start=Date.now();while(Date.now()-start<timeoutMs){try{const r=await fetch(url+'/api/health'); if(r.ok) return true;}catch{} await sleep(2000);} return false;}

const projects = ['cmxcgfelq00002ofc4sty18if','cmx9ieclu002oucfcdsa8p74r','cmxar9htv001eb8fchhou5twj'];
const ok = await waitHealth(base);
if(!ok) throw new Error('server not ready');
const browser = await chromium.launch({headless:true});
const context = await browser.newContext({viewport:{width:1400,height:900}});
const page = await context.newPage();
await page.request.post(base+'/api/auth/sign-in/email',{headers:{'content-type':'application/json',origin:base},data:{email:readEnv('PARTIVA_LOCAL_ADMIN_EMAIL'),password:readEnv('PARTIVA_LOCAL_ADMIN_PASSWORD')},timeout:60000});
const results=[];
for(const projectId of projects){
  await page.goto(`${base}/admin/pcb/${projectId}/workflow`,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction((minLen)=>{const loading=document.querySelector('[data-testid="admin-layout-loading"]'); if(loading) return false; return (document.body?.innerText||'').trim().length>=minLen;},200,{timeout:60000}).catch(()=>{});
  await sleep(1500);
  const info = await page.evaluate(()=>{
    const ids=[...document.querySelectorAll('[data-testid]')].map(e=>e.getAttribute('data-testid'));
    const body=(document.body?.innerText||'').trim().slice(0,300);
    return {ids, bodyLen:body.length, body};
  });
  results.push({projectId, hasValidate: info.ids.includes('workflow-validate-placement-btn'), hasPlaceNext: info.ids.includes('workflow-place-next-btn'), hasComponents: info.ids.includes('workflow-card-components'), hasMgf: info.ids.includes('workflow-card-mgf'), hasCdc: info.ids.includes('workflow-card-cdc'), testids: info.ids, bodyLen: info.bodyLen});
}
fs.writeFileSync(path.join(outDir,'probe-projects.json'), JSON.stringify(results,null,2));
console.log(JSON.stringify(results.map(r=>({projectId:r.projectId,hasValidate:r.hasValidate,hasComponents:r.hasComponents,hasMgf:r.hasMgf,hasCdc:r.hasCdc,bodyLen:r.bodyLen}))));
await browser.close();
