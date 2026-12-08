const {chromium}=require('playwright');const fs=require('fs');const SP=__dirname;
module.exports=async(fn,opts={})=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,colorScheme:opts.scheme||'light'});const errs=[];p.on('pageerror',e=>errs.push(e.message));if(opts.multi)await p.addInitScript(m=>{window.__multi=m},opts.multi);if(opts.creche)await p.addInitScript(m=>{window.__creche=m},opts.creche);if(opts.clink)await p.addInitScript(m=>{window.__clink=m},opts.clink);if(opts.admin)await p.addInitScript(()=>{window.__admin=true});if(opts.init)await p.addInitScript(opts.init);
await p.route('**/vendor/supabase.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(SP+'/fake-supabase.js','utf8')}));
await p.route('**/sw.js',r=>r.fulfill({status:404,body:''}));
p.reg=async sp=>{await p.click('#vHome .gear');await p.waitForTimeout(150);if(sp){await p.click('#sMenu [data-sp='+sp+']');await p.waitForTimeout(150)}};
await p.goto('http://localhost:8772/');await p.waitForTimeout(800);try{await fn(p)}catch(e){errs.push('TEST '+e.message.split('\n')[0])}console.log('errors',errs);await b.close()};
