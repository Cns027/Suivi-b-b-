// Sommeil (nourrisson) : plus de bouton sur l'accueil ; on peut encore le noter via « + Ajouter »,
// la bannière garde son bouton Réveil, et un change noté pendant un sommeil réveille bébé.
const SP=__dirname;
const hide=p=>p.evaluate(()=>{const t=document.querySelector('#toast');if(t)t.hidden=true});
const toastTxt=p=>p.evaluate(()=>document.getElementById('toastTxt').textContent+' | '+document.getElementById('toastSub').textContent);
require(SP+'/tf.js')(async p=>{
  if(await p.locator('#babyMinis [data-open=slp]').count())throw new Error('le bouton Sommeil devrait avoir disparu de l\'accueil');
  console.log('petits boutons', await p.$$eval('#babyMinis .mini',l=>l.map(b=>b.textContent.trim()).join(',')));
  // sommeil en cours (fausse base) : la bannière a son bouton Réveil
  const w=p.locator('#alerts [data-wake]').first(); if(!await w.count())throw new Error('bouton Réveil absent de la bannière');
  await w.click(); await p.waitForTimeout(500); console.log('bulle', await toastTxt(p)); if(!/Réveil noté/.test(await toastTxt(p)))throw new Error('réveil non noté');
  // + Ajouter > Sommeil, sans heure de réveil
  await hide(p); await p.click('.tabbar [data-tab=log]'); await p.click('.fab[data-for=log]'); await p.waitForTimeout(200);
  await p.click('#sheet [data-pick=slp]'); await p.waitForTimeout(200); await p.click('#sheet [value=ok]'); await p.waitForTimeout(500);
  await hide(p); await p.click('.tabbar [data-tab=home]'); await p.waitForTimeout(200);
  if(!await p.locator('#alerts [data-wake]').count())throw new Error('pas de sommeil en cours');
  // un change noté réveille bébé automatiquement
  await p.click('.baby-only .a-cou'); await p.click('[data-k=pipi]'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(500);
  const t=await toastTxt(p); console.log('auto', t); if(!/Change noté/.test(t)||!/Réveil noté à/.test(t))throw new Error('pas de réveil automatique');
  if(await p.locator('#alerts [data-wake]').count())throw new Error('le sommeil devrait être terminé');
});
