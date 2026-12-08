const SP=__dirname;const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const errs=[];
const mk=async(init)=>{const p=await b.newPage({viewport:{width:390,height:844},acceptDownloads:true});p.on('pageerror',e=>errs.push(e.message));
 if(init)await p.addInitScript(init);
 await p.route('**/vendor/supabase.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(SP+'/fake-supabase.js','utf8')}));
 await p.route('**/sw.js',r=>r.fulfill({status:404,body:''}));
 await p.route('**/functions/v1/rappels**',r=>{p.__fn=r.request().postData();r.fulfill({contentType:'application/json',body:'{"deleted":true}'})});
 await p.goto('http://localhost:8772/');await p.waitForTimeout(800);return p};
try{
 // 1. inscription : case de consentement
 let p=await mk('window.__nosession=1');
 console.log('login consent hidden', await p.isHidden('#consentWrap'));
 await p.click('#toggleMode'); console.log('signup consent visible', await p.isVisible('#consentWrap'), 'required', await p.evaluate(()=>consent.required));
 await p.screenshot({path:SP+'/vi-auth.png'}); await p.close();
 // 2. pas de famille : écran bienvenue
 p=await mk('window.__nofam=1');
 console.log('screen', await p.evaluate(()=>[...document.querySelectorAll('.screen')].find(s=>!s.hidden).id));
 await p.screenshot({path:SP+'/vi-fam.png'});
 await p.fill('#newName','Léa'); await p.fill('#newBirth','2026-10-01'); await p.click('#createFam'); await p.waitForTimeout(600);
 console.log('rpc', JSON.stringify(await p.evaluate(()=>__rpc)), 'screen', await p.evaluate(()=>[...document.querySelectorAll('.screen')].find(s=>!s.hidden).id));
 await p.close();
 // 3. réglages : export + suppression
 p=await mk();
 await p.click('#vHome .gear'); await p.click('#sMenu [data-sp=compte]'); await p.waitForTimeout(200);
 const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#exportData')]);
 const j=JSON.parse(fs.readFileSync(await dl.path(),'utf8')); console.log('export', dl.suggestedFilename(), Object.keys(j).join(','), 'journal', j.journal.length, 'mesures', j.mesures.length);
 await p.locator('#delAccount').scrollIntoViewIfNeeded(); await p.screenshot({path:SP+'/vi-set.png'});
 await p.click('#delAccount'); console.log('ok disabled', await p.isDisabled('#sheet [value=ok]'));
 await p.fill('[name=confirm]','supprimer'); console.log('ok enabled', await p.isEnabled('#sheet [value=ok]'));
 p.on('dialog',d=>{console.log('alert:',d.message());d.accept()});
 await p.click('#sheet [value=ok]'); await p.waitForTimeout(800); console.log('fn body', p.__fn);
}catch(e){errs.push('TEST '+e.message.split('\n')[0])}
console.log('errors',errs);await b.close()})();
