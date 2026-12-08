const {chromium}=require('playwright');const fs=require('fs');const SP=__dirname;
(async()=>{const b=await chromium.launch();const errs=[];
 const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});p.on('pageerror',e=>errs.push(e.message));
 await p.addInitScript(()=>{window.__nofam=true});
 await p.route('**/vendor/supabase.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(SP+'/fake-supabase.js','utf8')}));
 await p.route('**/sw.js',r=>r.fulfill({status:404,body:''}));
 await p.goto('http://localhost:8772/');await p.waitForTimeout(1200);
 await p.fill('#newName','Eli'); await p.click('#createFam'); await p.waitForTimeout(2000);
 const shots=[];
 for (let i=0;i<3;i++){ await p.screenshot({path:`${SP}/onb${i}.png`}); 
   if(i===0){ await p.click('[data-feed=mixte]'); await p.waitForTimeout(300); console.log('feeding', await p.evaluate(()=>JSON.stringify(__db.babies[0].settings.feeding))) }
   if(i<2) { await p.click('[data-onb]'); await p.waitForTimeout(300) } }
 await p.click('#sheet [value=ok]'); await p.waitForTimeout(300);
 console.log('dlg open', await p.evaluate(()=>document.querySelector('dialog').open));
 console.log('errors',errs);await b.close()})();
