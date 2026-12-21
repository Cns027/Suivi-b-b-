// Premières fois : carte dans la Fiche, page dédiée (pastilles des étapes + frise des souvenirs), ajout depuis une pastille.
const SP=__dirname;
const hide=p=>p.evaluate(()=>{const t=document.querySelector('#toast');if(t)t.hidden=true});
const dark=process.argv[3]==='dark';
require(SP+'/tf.js')(async p=>{
  await p.click('.tabbar [data-tab=fiche]'); await p.waitForTimeout(300);
  const tz=await p.textContent('#msTeaser'); console.log('carte', tz.replace(/\s+/g,' '));
  if(!/4 souvenirs/.test(tz)||!/Première balade au parc/.test(tz))throw new Error('carte de la Fiche');
  await hide(p); await p.locator('#msTeaser').scrollIntoViewIfNeeded(); await p.screenshot({path:SP+'/pf-fiche'+(dark?'-sombre':'')+'.png'});
  await p.click('#msTeaser'); await p.waitForTimeout(300);
  if(await p.locator('#vMs').isHidden())throw new Error('page non ouverte');
  if(await p.getAttribute('.tabbar [data-tab=fiche]','aria-current')!=='page')throw new Error('onglet Fiche pas actif');
  const h=await p.textContent('#msHero'); console.log('en-tête', h); if(!/premières fois d'Eli/.test(h)||!/4 souvenirs · 3 étapes sur 12/.test(h))throw new Error('en-tête');
  if(await p.locator('#msGrid .msst').count()!==12)throw new Error('12 pastilles attendues');
  if(await p.locator('#msGrid .msst:not(.off)').count()!==3)throw new Error('3 pastilles faites attendues');
  const st=await p.locator('#msGrid .msst',{hasText:'Premier sourire'}).innerText(); if(!/à 2 semaines/.test(st))throw new Error('âge sur la pastille : '+st);
  const gs=await p.$$eval('#msFil .msm',l=>l.map(x=>x.textContent)); console.log('groupes', gs); if(gs.join()!=='1er mois')throw new Error('groupes');
  const cards=await p.$$eval('#msFil .mscard b',l=>l.map(x=>x.textContent)); console.log('frise', cards); if(cards[0]!=='Première balade au parc'||cards[3]!=='Premier bain')throw new Error('ordre de la frise');
  await hide(p); await p.screenshot({path:SP+'/pf-page'+(dark?'-sombre':'')+'.png'});
  await p.evaluate(()=>{const s=document.getElementById('scrApp');s.scrollTo(0,s.scrollHeight)}); await p.waitForTimeout(200);
  await p.screenshot({path:SP+'/pf-frise'+(dark?'-sombre':'')+'.png'});
  await p.evaluate(()=>document.getElementById('scrApp').scrollTo(0,0));
  if(dark)return;
  // ajout depuis une pastille « à venir »
  await p.click('#msGrid .msst.off >> text=Premier rire'); await p.waitForTimeout(250);
  if(await p.inputValue('#sheet [name=title]')!=='Premier rire')throw new Error('titre pas prérempli');
  if(!/Première fois/.test(await p.textContent('#sheet h2')))throw new Error('titre de la fiche');
  if(await p.locator('#sheet [data-mp="Premier rire"][aria-pressed=true]').count()!==1)throw new Error('puce non sélectionnée');
  await p.fill('#sheet [name=note]','Les chatouilles sous le menton.');
  await p.click('#sheet [value=ok]'); await p.waitForTimeout(500);
  if(await p.locator('#msGrid .msst:not(.off)').count()!==4)throw new Error('pastille pas colorée après ajout');
  if(!/Les chatouilles/.test(await p.textContent('#msFil')))throw new Error('souvenir absent de la frise');
  // modifier depuis la frise
  await hide(p); await p.click('#msFil .mscard >> text=Premier sourire'); await p.waitForTimeout(250);
  if(!/Modifier/.test(await p.textContent('#sheet h2')))throw new Error('modification');
  await p.click('#sheet [value=cancel]'); await p.waitForTimeout(200);
  // bouton Première fois
  await p.click('.fab[data-for=ms]'); await p.waitForTimeout(250);
  if(await p.inputValue('#sheet [name=title]')!=='')throw new Error('fiche vide attendue');
  await p.click('#sheet [value=cancel]'); await p.waitForTimeout(200);
  // retour
  await p.click('#vMs .back'); await p.waitForTimeout(250);
  if(await p.locator('#vFiche').isHidden())throw new Error('retour à la Fiche');
  if(!/5 souvenirs/.test(await p.textContent('#msTeaser')))throw new Error('carte pas mise à jour');
},{init:()=>{window.__ms=true},scheme:dark?'dark':'light'});
