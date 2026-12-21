// Nubi plus présent : humeur dans l'en-tête, bulle après une note, résumé de la nuit, astuce, pas de connexion, connexion et tutoriel.
const SP=__dirname;
const hide=p=>p.evaluate(()=>{const t=document.querySelector('#toast');if(t)t.hidden=true});
require(SP+'/tf.js')(async p=>{
  const m=await p.$eval('#hNubi .nubi',e=>e.getAttribute('class')); console.log('humeur', m); if(!/m-/.test(m))throw new Error('Nubi absent de l\'en-tête');
  // résumé de la nuit (8 h 30)
  const nt=await p.locator('#night').isVisible(); console.log('nuit', nt, nt?await p.$eval('#night',e=>e.innerText.replace(/\s+/g,' ')):''); if(!nt)throw new Error('résumé de la nuit absent');
  await hide(p); await p.evaluate(()=>document.getElementById('night').scrollIntoView({block:'center'})); await p.waitForTimeout(300); await p.screenshot({path:SP+'/nubi2-nuit.png'});
  await p.click('[data-nightx]'); await p.waitForTimeout(200); if(await p.locator('#night').isVisible())throw new Error('résumé pas fermé');
  // astuce (le compteur a démarré il y a 8 jours)
  const tp=await p.locator('#tip').isVisible(); console.log('astuce', tp, tp?await p.textContent('#tip span'):''); if(!tp)throw new Error('astuce absente');
  await p.evaluate(()=>document.getElementById('tip').scrollIntoView({block:'center'})); await p.waitForTimeout(200); await p.screenshot({path:SP+'/nubi2-astuce.png'});
  await p.click('[data-tipx]'); await p.waitForTimeout(200); if(await p.locator('#tip').isVisible())throw new Error('astuce pas fermée');
  // bulle après un change
  await p.evaluate(()=>document.getElementById('scrApp').scrollTo(0,0));
  await p.click('.baby-only .a-cou'); await p.click('[data-k=pipi]'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(400);
  const ts=await p.evaluate(()=>({nb:document.getElementById('toast').classList.contains('nb'),t:document.getElementById('toastTxt').textContent,s:document.getElementById('toastSub').textContent}));
  console.log('bulle', JSON.stringify(ts)); if(!ts.nb||!/Change noté/.test(ts.t)||!/pipi/.test(ts.s))throw new Error('bulle de Nubi absente');
  await p.screenshot({path:SP+'/nubi2-bulle.png'});
  // pas de connexion
  await p.context().setOffline(true); await p.waitForTimeout(400);
  const off=await p.locator('#offline').isVisible(), hm=await p.$eval('#hNubi .nubi',e=>e.getAttribute('class')); console.log('hors ligne', off, hm);
  if(!off||!/m-pluie/.test(hm))throw new Error('Nubi sous la pluie absent');
  await hide(p); await p.screenshot({path:SP+'/nubi2-pluie.png'});
  await p.context().setOffline(false); await p.waitForTimeout(400); if(await p.locator('#offline').isVisible())throw new Error('carte hors ligne restée');
},{clock:'2026-12-20T08:30:00',init:()=>{if(!localStorage.getItem('astuce:u1'))localStorage.setItem('astuce:u1',JSON.stringify({at:Date.parse('2026-12-12T08:30:00'),i:0}))}});
