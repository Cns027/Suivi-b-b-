// Crèche, écran Accueil : groupes, jours de présence, gestes groupés (arrivée, sieste, réveil, change, départ),
// présence dans la fiche du jour, et heure d'arrivée envoyée aux parents.
const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  await p.evaluate(()=>{for(const k of ['fam','creche'])localStorage.setItem('tuto:'+k+':u1','vu')});
  await p.click('#babyBar [data-creche="5"]'); await p.waitForTimeout(800);
  const t0=await p.innerText('#cAccueil'); console.log('début', t0.split('\n').slice(0,6).join(' | '));
  if(!/Tous · 6/.test(t0)||!/Bébés · 3/.test(t0)||!/Moyens · 2/.test(t0))throw new Error('groupes');
  if(!/Pas de présence prévue le/.test(t0))throw new Error('jours de présence');
  // gestes groupés : tous les présents… d'abord personne n'est là, on sélectionne à la main
  await p.click('[data-gsel]'); await p.waitForTimeout(200);
  for(const id of ['c0','c1','c2','c5'])await p.click(`[data-jkid="${id}"]`);
  await p.waitForTimeout(200); await p.screenshot({path:SP+'/acc-sel.png'});
  await p.click('[data-gact=arr]'); await p.waitForTimeout(700);
  const arr=await p.evaluate(()=>window.__db.transmissions.filter(t=>t.arrived_at).map(t=>t.creche_baby).sort().join()); console.log('arrivés', arr);
  if(arr!=='c0,c1,c2,c5')throw new Error('arrivée groupée');
  await p.click('[data-gsel]'); await p.click('[data-gall]'); await p.waitForTimeout(200);
  const nsel=await p.$$eval('.jkid.on',l=>l.length); console.log('tous les présents', nsel); if(nsel!==4)throw new Error('sélection des présents');
  await p.click('[data-gact=slp]'); await p.waitForTimeout(700);
  const t1=await p.innerText('#cAccueil'); const sum=await p.innerText('.csum'); console.log('résumé', sum.replace(/\n/g,' '));
  if(!/4\s*présents/.test(sum)||!/4\s*dorment/.test(sum))throw new Error('sieste groupée');
  if((t1.match(/sieste depuis/g)||[]).length!==4)throw new Error('lignes sieste');
  await p.screenshot({path:SP+'/acc-liste.png'});
  // réveil de deux enfants, change pour un
  await p.click('[data-gsel]'); await p.click('[data-jkid="c0"]'); await p.click('[data-jkid="c1"]');
  const lbl=await p.textContent('[data-gact=slp]'); console.log('bouton', lbl.trim()); if(!/Réveil/.test(lbl))throw new Error('bouton réveil');
  await p.click('[data-gact=slp]'); await p.waitForTimeout(600);
  await p.click('[data-gsel]'); await p.click('[data-jkid="c2"]'); await p.click('[data-gact=cou]'); await p.click('[data-gcou=both]'); await p.waitForTimeout(600);
  const ev=await p.evaluate(()=>({woke:window.__db.events.filter(e=>e.type==='slp'&&e.t_end&&['c0','c1'].includes(e.baby_id)).length,cou:window.__db.events.filter(e=>e.type==='cou'&&e.baby_id==='c2'&&e.kind==='both').length}));
  console.log('réveils', ev.woke, 'changes', ev.cou); if(ev.woke!==2||ev.cou!==1)throw new Error('réveil ou change groupé');
  // filtre de groupe
  await p.click('#cAccueil [data-cgrp="Moyens"]'); await p.waitForTimeout(200);
  const names=await p.$$eval('#cAccueil .jkid .jn b',l=>l.map(x=>x.childNodes[0].textContent.trim())); console.log('Moyens', names.join(','));
  if(names.sort().join()!=='Lina,Tom')throw new Error('filtre de groupe');
  await p.click('.ctab [data-ctab=repas]'); await p.waitForTimeout(200);
  const rn=await p.$$eval('#cRepas .ckid .ktop',l=>l.length); console.log('repas Moyens', rn); if(rn!==2)throw new Error('filtre au repas');
  await p.click('#cRepas [data-cgrp=""]'); await p.click('.ctab [data-ctab=accueil]'); await p.waitForTimeout(200);
  // fiche du jour : départ
  await p.click('[data-jkid="c5"]'); await p.waitForTimeout(300);
  await p.fill('#sheet [name=pd]','23:59'); await p.click('#sheet [data-jdep]'); await p.waitForTimeout(500);
  const pres=await p.innerText('#sheet .jblk'); console.log('présence', pres.replace(/\n/g,' ')); if(!/Arrivée \d\d:\d\d/.test(pres)||!/Départ 23:59/.test(pres))throw new Error('départ dans la fiche');
  await p.screenshot({path:SP+'/acc-fiche.png'});
  await p.click('#sheet [value=send]'); await p.waitForTimeout(700);
  const ord=await p.$$eval('#cAccueil .jkid .jn small',l=>l.map(x=>x.textContent)); console.log('ordre', ord.slice(-3).join(' / '));
  if(!/Pas de présence prévue/.test(ord[ord.length-1]))throw new Error('enfant non prévu en bas');
  // groupe et jours dans la fiche de l'enfant
  await p.click('.ctab [data-ctab=kids]'); await p.waitForTimeout(200); await p.click('[data-ckid="c3"]'); await p.waitForTimeout(400);
  await p.fill('#sheet [name=kgnew]','Grands'); await p.click('#sheet [data-kwd="5"]'); await p.screenshot({path:SP+'/acc-enfant.png'});
  await p.click('#sheet [value=ok]'); await p.waitForTimeout(500);
  const pf=await p.evaluate(()=>window.__db.babies.find(b=>b.id==='c3').profile); console.log('profil', pf.group, pf.days);
  if(pf.group!=='Grands'||pf.days.join()!=='5')throw new Error('groupe ou jours non enregistrés');
  // côté parents : présence dans la carte
  await p.click('#cBack'); await p.waitForTimeout(300);
  await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(1200);
  const card=await p.innerText('#crecheDay'); console.log('carte', card.split('\n').slice(0,3).join(' | '));
  if(!/Présence/.test(card)||!/départ 23:59/.test(card))throw new Error('présence chez les parents');
},{creche:'C',clink:'lie',init:()=>{window.__groups=true}});
