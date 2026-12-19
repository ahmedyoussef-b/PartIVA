import fs from 'node:fs';
import { chromium } from 'playwright';
const base=process.env.BASE_URL || 'http://localhost:3012';
const projectId='cmxar9htv001eb8fchhou5twj';
function readEnv(name){const env=fs.readFileSync('.env.local','utf8');const m=env.match(new RegExp('^'+name+'=(.*)$','m'));return m?m[1].trim().replace(/^["']|["']$/g,''):'';} 
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1400,height:900}});
const page=await context.newPage();
await page.request.post(base+'/api/auth/sign-in/email',{headers:{'content-type':'application/json',origin:base},data:{email:readEnv('PARTIVA_LOCAL_ADMIN_EMAIL'),password:readEnv('PARTIVA_LOCAL_ADMIN_PASSWORD')},timeout:60000});
await page.goto(`${base}/admin/pcb/${projectId}/workflow`,{waitUntil:'domcontentloaded',timeout:120000});
await page.waitForTimeout(3000);
const btns = await page.evaluate(()=>[...document.querySelectorAll('button')].map(b=>({text:(b.textContent||'').trim().slice(0,60), testid:b.getAttribute('data-testid'), visible:!!(b.offsetParent||b.getClientRects().length), disabled:b.disabled})).filter(b=>/valider|composant|placer|mgf|generer|g\u00e9n\u00e9rer/i.test((b.text||'')+' '+(b.testid||''))));
console.log(JSON.stringify(btns,null,2));
await browser.close();
