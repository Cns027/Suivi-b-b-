// Bouton Sommeil / Réveil (nourrisson) et réveil automatique quand un biberon ou un change est noté.
const SP=__dirname;
const hide=p=>p.evaluate(()=>{const t=document.querySelector('#toast');if(t)t.hidden=true});
const btn=p=>p.$eval('#babyMinis [data-open=slp]',b=>({t:b.textContent.trim(),w:b.classList.contains('a-wake')}));
const toastTxt=p=>p.evaluate(()=>document.getElementById('toastTxt').textContent+' | '+document.getElementById('toastSub').textContent);
require(SP+'/tf.js')(async p=>{
  // la fausse base a un sommeil en cours : le bouton affiche Réveil, la bannière n'a plus de second bouton
  let b=await btn(p); console.log('pendant', JSON.stringify(b)); if(b.t!=='Réveil'||!b.w)throw new Error('le bouton devrait afficher Réveil');
  if(await p.locator('#alerts [data-wake]').count()>0&&await p.locator('#alerts .breathe').filter({hasText:'depuis'}).locator('[data-wake]').count()>0)throw new Error('bouton Réveil en double');
  await hide(p); await p.screenshot({path:SP+'/sommeil-reveil.png'});
  // appui sur Réveil : le sommeil se termine
  await p.click('#babyMinis [data-open=slp]'); await p.waitForTimeout(500);
  console.log('bulle', await toastTxt(p)); if(!/Réveil noté/.test(await toastTxt(p)))throw new Error('réveil non noté');
  b=await btn(p); console.log('après', JSON.stringify(b)); if(b.t!=='Sommeil'||b.w)throw new Error('le bouton devrait revenir à Sommeil');
  await hide(p); await p.screenshot({path:SP+'/sommeil-dort.png'});
  // appui sur Sommeil : la fiche s'ouvre, on enregistre sans heure de réveil
  await p.click('#babyMinis [data-open=slp]'); await p.waitForTimeout(200);
  if((await p.getAttribute('#sheet','data-kind'))!=='slp')throw new Error('fiche sommeil non ouverte');
  await p.click('#sheet [value=ok]'); await p.waitForTimeout(500);
  b=await btn(p); if(b.t!=='Réveil')throw new Error('pas de nouveau sommeil en cours');
  // un change noté réveille bébé automatiquement
  await hide(p); await p.click('.baby-only .a-cou'); await p.click('[data-k=pipi]'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(500);
  const t=await toastTxt(p); console.log('auto', t); if(!/Change noté/.test(t)||!/Réveil noté à/.test(t)||!/pipi/.test(t))throw new Error('pas de réveil automatique');
  b=await btn(p); if(b.t!=='Sommeil')throw new Error('le sommeil devrait être terminé');
  await p.screenshot({path:SP+'/sommeil-auto.png'});
  // + Ajouter propose Sommeil
  await hide(p); await p.click('.tabbar [data-tab=log]'); await p.click('.fab[data-for=log]'); await p.waitForTimeout(200);
  if(!await p.locator('#sheet [data-pick=slp]').count())throw new Error('Sommeil absent de + Ajouter');
});
