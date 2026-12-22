// Fiche en pages, animal, journal modifiable par moments, courbe d'une mesure, couleur Pervenche.
const tf=require('./tf.js');const bad=m=>{console.log('ÉCHEC',m);process.exitCode=1};const ok=(c,m)=>{if(!c)bad(m)};
tf(async p=>{
 const ev=f=>p.evaluate(f),tab=async t=>{await p.click(`.tabbar [data-tab=${t}]`);await p.waitForTimeout(300)};
 // Fiche
 await tab('fiche');
 ok(/Eli/.test(await p.textContent('#ficheCard h3'))&&(await p.locator('.fnums div').count())===4,'carte de la fiche');
 ok(/Hexavalent/.test(await p.textContent('#fiSante')),'prochain vaccin résumé');
 ok((await p.locator('.sos3 a').count())===3&&await p.isHidden('#addVac'),'urgences, pas de bouton vaccin sur la carte');
 for(const [f,t] of [['sante','Santé et vaccins'],['creche','Crèche et proches'],['infos','Médecins et infos']]){
  await p.click(`#vFiche [data-fp=${f}]`);
  ok(await p.textContent('#fiTitle')===t&&await p.isVisible('#fiBack')&&(await p.locator('.fpage:visible').count())===1&&(await p.isVisible('#addVac'))===(f==='sante'),'page '+f);
  await p.click('#fiBack');ok(await p.isHidden('#fiBack')&&await p.isVisible('#ficheCard'),'retour '+f)}
 await p.click('[data-anipick]');await p.click('[data-ani=renard]');await p.waitForTimeout(400);
 ok(await ev(()=>__db.babies[0].settings.animal)==='renard'&&/Renard/.test(await p.getAttribute('[data-anipick]','aria-label')),'animal enregistré');
 await p.click('#vFiche [data-fp=sante]');await tab('log');await tab('fiche');ok(await p.isVisible('#ficheCard'),'un onglet rouvre la carte');
 // Journal
 await tab('log');
 ok((await p.locator('#dStats .stat').count())===4&&await p.isVisible('#dNubi .nubi'),'4 cases et Nubi');
 ok((await p.locator('#log .lgrp').allTextContents()).join()==='Après-midi,Matin,Nuit','moments : '+await p.locator('#log .lgrp').allTextContents());
 ok(await p.locator('#log .del').count()===0,'plus de croix');
 const id=await ev(()=>__db.events.filter(e=>e.type==='bib').sort((a,b)=>a.t<b.t?1:-1)[0].id),get=i=>p.evaluate(i=>__db.events.find(e=>e.id===i),i);
 await p.click(`#log [data-ev="${id}"]`);await p.fill('#sheet [name=ml]','155');await p.fill('#sheet [name=t]','12:05');await p.fill('#sheet [name=note]','bu vite');await p.click('#sheet [value=ok]');await p.waitForTimeout(600);
 let e=await get(id);ok(e.ml===155&&e.note==='bu vite'&&new Date(e.t).getHours()===12&&new Date(e.t).getMinutes()===5,'biberon modifié '+JSON.stringify(e));
 ok(/155 ml/.test(await p.textContent('#log')),'journal à jour');
 await p.click(`#log [data-ev="${id}"]`);await p.fill('#sheet [name=ml]','999');await p.click('#sheet [value=cancel]');await p.waitForTimeout(300);ok((await get(id)).ml===155,'annuler ne change rien');
 await p.click(`#log [data-ev="${id}"]`);await p.fill('#sheet [name=t]','23:50');await p.click('#sheet [value=ok]');await p.waitForTimeout(400);ok((await get(id)).t===e.t,'heure future refusée');
 const c=await ev(()=>__db.events.filter(e=>e.type==='cou'&&e.kind==='caca').pop().id);
 await p.click(`#log [data-ev="${c}"]`);await p.click('#sheet [data-ev-v=both]');await p.click('#sheet [data-ev-v=verte]');await p.click('#sheet [value=ok]');await p.waitForTimeout(500);
 e=await get(c);ok(e.kind==='both'&&e.color==='verte','change modifié');
 const s=await ev(()=>__db.events.filter(e=>e.type==='slp'&&e.t_end).pop().id),s0=await get(s);
 await p.click(`#log [data-ev="${s}"]`);await p.fill('#sheet [name=note]','calme');await p.click('#sheet [value=ok]');await p.waitForTimeout(500);
 e=await get(s);ok(e.note==='calme'&&e.t_end&&Math.abs(new Date(e.t_end)-new Date(s0.t_end))<6e4,'sommeil garde ses heures');
 await p.click(`#log [data-ev="${id}"]`);await p.click('#sheet [value=del]');await p.waitForTimeout(500);ok(await p.locator(`#log [data-ev="${id}"]`).count()===0&&await p.isVisible('#toast button'),'supprimer, avec annulation possible');
 // Courbes
 await tab('charts');
 ok((await p.locator('.gfig svg').count())===1&&await p.isVisible('.gfig .zone')&&/depuis/.test(await p.textContent('.gsay')),'une courbe et sa phrase');
 ok(await p.locator('.gchart .nubi').count()===0,'pas de nuage sur la courbe');
 await p.click('[data-gm=length]');ok(/cm/.test(await p.textContent('.gsay'))&&await p.getAttribute('[data-gm=length]','aria-pressed')==='true','taille');
 await p.click('#growthList [data-gro]');await p.waitForTimeout(200);ok(await p.isVisible('#sheet [value=ok]'),'toucher une mesure l\'ouvre');await p.click('#sheet [value=cancel]');
 // Pervenche
 await tab('home');await p.reg('apparence');ok(/Pervenche/.test(await p.textContent('#vSet'))&&!/Océan/.test(await p.textContent('#vSet')),'Pervenche');
},{clock:'2026-12-20T15:10:00',init:()=>{window.__ms=true}});
