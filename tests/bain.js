// Bain : bouton sur l'accueil (nourrisson), fiche avec la date du dernier bain, bulle de Nubi, journal et filtre.
const SP=__dirname;
const hide=p=>p.evaluate(()=>{const t=document.querySelector('#toast');if(t)t.hidden=true});
require(SP+'/tf.js')(async p=>{
  if(!await p.locator('#babyMinis [data-open=bai]').count())throw new Error('bouton Bain absent');
  await hide(p); await p.screenshot({path:SP+'/bain-accueil.png'});
  await p.click('#babyMinis [data-open=bai]'); await p.waitForTimeout(250);
  const fo=await p.evaluate(()=>document.activeElement&&document.activeElement.type); console.log('focus', fo); if(fo==='time')throw new Error('le champ Heure s\'ouvre tout seul');
  const n=await p.textContent('#sheet .note'); console.log('fiche', n); if(!/il y a 3 jours/.test(n))throw new Error('dernier bain absent de la fiche');
  await p.fill('#sheet [name=note]','eau à 37 °C'); await p.screenshot({path:SP+'/bain-fiche.png'});
  await p.click('#sheet [value=ok]'); await p.waitForTimeout(500);
  const t=await p.evaluate(()=>document.getElementById('toastTxt').textContent+' | '+document.getElementById('toastSub').textContent); console.log('bulle', t);
  if(!/Bain noté/.test(t)||!/il y a 3 jours/.test(t)||!/Réveil noté/.test(t))throw new Error('bulle du bain');
  await p.screenshot({path:SP+'/bain-bulle.png'});
  await hide(p); await p.click('.tabbar [data-tab=log]'); await p.waitForTimeout(300);
  const li=await p.locator('#log li').filter({hasText:'Bain'}).first().innerText(); console.log('journal', li.replace(/\s+/g,' '));
  if(!/eau à 37/.test(li))throw new Error('bain absent du journal');
  await p.click('#filters >> text=Bains'); await p.waitForTimeout(200);
  const k=await p.$$eval('#log li',l=>l.length); if(k!==1)throw new Error('filtre Bains : '+k);
  await p.screenshot({path:SP+'/bain-journal.png'});
  // la fiche indique maintenant « aujourd'hui »
  await p.click('.fab[data-for=log]'); await p.waitForTimeout(200); await p.click('#sheet [data-pick=bai]'); await p.waitForTimeout(250);
  const n2=await p.textContent('#sheet .note'); console.log('fiche 2', n2); if(!/aujourd'hui/.test(n2))throw new Error('dernier bain pas mis à jour');
});
