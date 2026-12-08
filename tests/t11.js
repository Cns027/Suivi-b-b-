const {chromium}=require('playwright');const fs=require('fs');const SP=process.argv[2];
(async()=>{const b=await chromium.launch();
for(const sc of ['light','dark']){const p=await b.newPage({viewport:{width:390,height:844},colorScheme:sc});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('**/vendor/supabase.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(SP+'/fake-supabase.js','utf8')}));
await p.route('**/sw.js',r=>r.fulfill({status:404,body:''}));
await p.goto('http://localhost:8772/');await p.waitForTimeout(900);
await p.screenshot({path:SP+'/r-home-'+sc+'.png',fullPage:true});
const n0=await p.locator('#homeLog li').count();await p.click('.baby-only .a-bib');await p.click('#sheet [value=ok]');await p.waitForTimeout(400);
console.log(sc,'log',n0,'->',await p.locator('#homeLog li').count(),'bib',await p.textContent('#sBib'));
await p.click('.tabbar [data-tab=log]');await p.waitForTimeout(200);console.log('journal rows',await p.locator('#log li').count());
console.log('errors',errs);await p.close()}
await b.close()})();
