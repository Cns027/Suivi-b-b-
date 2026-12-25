// Mise à jour automatique : l'app se recharge quand une nouvelle version existe, jamais pendant qu'on note.
const SP=__dirname,fs=require('fs');
const ko=m=>{throw new Error(m)};
require(SP+'/tf.js')(async p=>{
  // le numéro de l'app et celui du service worker doivent toujours être les mêmes
  const vApp=+(fs.readFileSync(SP+'/../app.js','utf8').match(/const VERSION = (\d+)/)||[])[1], vSw=+(fs.readFileSync(SP+'/../sw.js','utf8').match(/bebe-v(\d+)/)||[])[1];
  console.log('versions',vApp,vSw); if(!vApp||vApp!==vSw)ko('numéros de version différents : app.js '+vApp+', sw.js '+vSw);
  let loads=0; p.on('load',()=>loads++);
  const serve=v=>p.route('**/sw.js',r=>r.fulfill({contentType:'text/javascript',body:"const CACHE = 'bebe-v"+v+"';"}));
  const back=async()=>{await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await p.waitForTimeout(300)};
  const wait=async ms=>{await p.clock.runFor(ms);await p.waitForTimeout(400)};
  const toastTxt=()=>p.evaluate(()=>document.getElementById('toast').hidden?'':document.getElementById('toastTxt').textContent);
  await wait(60000);
  // 1. même version, version plus ancienne ou réponse illisible : rien ne bouge
  await serve(vApp);await back();await wait(30000); await serve(vApp-1);await back();await wait(30000);
  await p.route('**/sw.js',r=>r.fulfill({contentType:'text/html',body:'<html></html>'}));await back();await wait(30000);
  if(loads)ko('rechargement sans nouvelle version');
  // 2. une fenêtre de saisie est ouverte : on attend
  await p.click('.baby-only .a-bib');await p.waitForTimeout(200);await p.fill('#sheet [name=t]','09:10');
  await serve(vApp+1);await back();await wait(60000);
  if(loads)ko('rechargement pendant une saisie');
  if(await p.inputValue('#sheet [name=t]')!=='09:10')ko('saisie perdue');
  // 3. note enregistrée, mais envoi encore en cours (réseau lent) : on attend
  let free;const held=new Promise(r=>free=r);await p.route('**/envoi-lent',async r=>{await held;await r.fulfill({body:'ok'})});
  await p.evaluate(()=>{window.__sbFetch('envoi-lent',{method:'POST',body:'x'})});
  await p.click('#sheet [value=ok]');await p.waitForTimeout(400);await wait(60000);
  if(loads)ko('rechargement pendant un envoi');
  free();await p.waitForTimeout(200);
  // 4. sur un autre onglet que l'accueil : on ne ramène pas la personne à l'accueil
  await p.evaluate(()=>document.getElementById('toast').hidden=true);await p.click('.tabbar [data-tab=log]');await wait(60000); if(loads)ko('rechargement hors de l\'accueil');
  // 5. de retour à l'accueil : pas juste après un toucher, puis une fois au calme
  await p.click('.tabbar [data-tab=home]');await wait(6000); if(loads)ko('rechargement juste après un toucher');
  await wait(20000);await p.waitForTimeout(1200); if(loads!==1)ko('pas de rechargement ('+loads+')');
  // 6. la nouvelle version n'est pas encore servie (ici app.js n'a pas changé) : pas de boucle, pas de faux message
  if(/à jour/.test(await toastTxt()))ko('message de mise à jour alors que la version n\'a pas changé');
  await back();await wait(120000);await p.waitForTimeout(500); if(loads!==1)ko('rechargement en boucle ('+loads+')');
  // 7. dix minutes plus tard, nouvel essai ; cette fois la nouvelle version arrive
  await p.route('**/app.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(SP+'/../app.js','utf8').replace(/const VERSION = \d+/,'const VERSION = '+(vApp+1))}));
  await wait(7*60000);for(let i=0;i<50&&loads<2;i++)await wait(5000);await p.waitForTimeout(1200);
  if(loads!==2)ko('pas de nouvel essai ('+loads+')');
  const m=await toastTxt();console.log('message',m); if(!/à jour/.test(m))ko('pas de message après la mise à jour');
  await p.screenshot({path:SP+'/maj.png'});
  await back();await wait(120000);if(loads!==2)ko('rechargement après la mise à jour');
},{clock:'2026-12-25T10:00:00',nosw:true}); // sans service worker : le test fournit lui-même les versions
