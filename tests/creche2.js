// Compte du personnel seulement (aucune famille) : l'app s'ouvre directement sur l'espace crèche.
const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  await p.waitForTimeout(600);
  const vis=await p.evaluate(()=>[...document.querySelectorAll('.screen')].filter(s=>!s.hidden).map(s=>s.id).join(','));
  console.log('écran', vis); if(vis!=='scrCreche')throw new Error('écran crèche attendu, pas '+vis);
  console.log('bouton Mes enfants caché', await p.$eval('#cBack',b=>b.hidden));
  const acc=await p.innerText('#cAccueil'); console.log('accueil', acc.split('\n').slice(0,3).join(' | '));
  if(!/présent/.test(acc))throw new Error('accueil attendu à l\'ouverture');
  await p.click('.ctab [data-ctab=set]'); await p.waitForTimeout(200);
  console.log('boutons', await p.$$eval('#cSet button',l=>l.map(b=>b.textContent.trim()).join(' | ')));
},{creche:'seule'});
