const {chromium}=require('playwright');const fs=require('fs');const SP=__dirname;
(async()=>{const b=await chromium.launch();const errs=[];
for (const no of [false,true]) {
 const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});p.on('pageerror',e=>errs.push(e.message));
 if(no) await p.addInitScript(()=>{window.__noconsent=true});
 await p.route('**/vendor/supabase.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(SP+'/fake-supabase.js','utf8')}));
 await p.route('**/sw.js',r=>r.fulfill({status:404,body:''}));
 await p.goto('http://localhost:8772/');await p.waitForTimeout(1500);
 const st=await p.evaluate(()=>({open:document.getElementById('dlg')?.open||document.querySelector('dialog').open,kind:document.querySelector('#sheet').dataset.kind,rpc:JSON.stringify(window.__rpc)}));
 console.log(no?'SANS accord':'AVEC accord',st);
 if(no){
  console.log('bouton désactivé', await p.$eval('#sheet [value=ok]',e=>e.disabled));
  await p.screenshot({path:SP+'/cs.png'});
  await p.click('#sheet [name=ok]'); console.log('après coche', await p.$eval('#sheet [value=ok]',e=>e.disabled));
  await p.click('#sheet [value=ok]'); await p.waitForTimeout(500);
  console.log('rpc', await p.evaluate(()=>JSON.stringify(window.__rpc)), 'toast', await p.evaluate(()=>document.querySelector('.toast,#toast')?.textContent));
 }
 await p.close();
}
console.log('errors',errs);await b.close()})();
