// Parents reliés : menu de la crèche (jour et semaine, plat adapté à l'allergie), personnes autorisées dans la fiche ;
// crèche : la liste apparaît dans la fiche du jour de l'enfant ; sur ordinateur, le menu de la semaine en tableau.
const SP=__dirname;
const hide=p=>p.evaluate(()=>{const t=document.querySelector('#toast');if(t)t.hidden=true});
require(SP+'/tf.js')(async p=>{
  await p.evaluate(()=>{for(const k of ['fam','creche'])localStorage.setItem('tuto:'+k+':u1','vu')});
  await p.evaluate(()=>document.querySelector('#babyBar [data-bid="b1"]')?.click()); await p.waitForTimeout(900);
  // carte du jour : menu, plat de remplacement (Eli est noté allergique au poisson par la crèche)
  const card=(await p.innerText('#crecheDay').catch(()=>'')).replace(/\n/g,' | '); console.log('carte', card);
  if(!/Au menu aujourd'hui/.test(card)||!/Purée brocolis et poulet/.test(card)||/cabillaud/.test(card))throw new Error('menu du jour côté parents');
  await hide(p); await p.evaluate(()=>document.querySelector('#crecheDay').scrollIntoView({block:'center'})); await p.waitForTimeout(250); await p.screenshot({path:SP+'/menup-carte.png'});
  await p.click('[data-pmweek]'); await p.waitForTimeout(250);
  const nd=await p.$$eval('#sheet .pmday',l=>l.length); console.log('jours', nd); if(nd!==5)throw new Error('semaine : '+nd+' jours');
  await p.screenshot({path:SP+'/menup-semaine.png'}); await p.click('#sheet [value=cancel]'); await p.waitForTimeout(200);
  // fiche : personnes autorisées (une déjà notée), ajout puis retrait
  await p.click('.tabbar [data-tab=fiche]'); await p.waitForTimeout(300); await p.click('#vFiche [data-fp=creche]'); await p.waitForTimeout(150);
  let pk=await p.innerText('#pickups'); if(!/Marie Dupont/.test(pk))throw new Error('liste absente de la fiche');
  await p.click('[data-pkadd]'); await p.fill('[name=pkn]','Paul Martin'); await p.fill('[name=pkr]','oncle'); await p.fill('[name=pkp]','0471 00 00 00');
  await p.click('#sheet [value=ok]'); await p.waitForTimeout(500);
  pk=await p.innerText('#pickups'); console.log('liste', pk.replace(/\n/g,' | ')); if(!/Paul Martin/.test(pk)||!/oncle/.test(pk))throw new Error('ajout');
  await hide(p); await p.locator('#pickups').scrollIntoViewIfNeeded(); await p.screenshot({path:SP+'/menup-fiche.png'});
  // la fiche de bébé enregistrée garde la liste
  await p.click('#fiBack'); await p.click('#editFiche'); await p.waitForTimeout(200); await p.click('#sheet [value=ok]'); await p.waitForTimeout(500); await p.click('#vFiche [data-fp=creche]');
  if(!/Paul Martin/.test(await p.innerText('#pickups')))throw new Error('liste perdue après « Modifier » la fiche');
  await p.click('[data-pkdel="0"]'); await p.waitForTimeout(400); if(/Marie Dupont/.test(await p.innerText('#pickups')))throw new Error('retrait');
  // côté crèche : fiche du jour d'Eli
  await p.click('#babyBar [data-creche="5"]'); await p.waitForTimeout(800);
  await p.click('[data-jkid="c5"]'); await p.waitForTimeout(700);
  const cp=await p.innerText('#cdPick'); console.log('crèche', cp.replace(/\n/g,' | ')); if(!/Paul Martin/.test(cp)||!/0471/.test(cp))throw new Error('liste côté crèche');
  await p.screenshot({path:SP+'/menup-creche.png'}); await p.click('#sheet [value=cancel]'); await p.waitForTimeout(300);
  // ordinateur : tableau de la semaine
  await p.setViewportSize({width:1440,height:900}); await p.waitForTimeout(200);
  await p.click('.ctab [data-ctab=menu]'); await p.waitForTimeout(300);
  const nh=await p.$$eval('#cMenu .cwh [data-cwedit]',l=>l.length); console.log('colonnes', nh); if(nh!==5)throw new Error('tableau de la semaine');
  await p.screenshot({path:SP+'/menup-tableau.png'});
  await p.click('#cMenu .cwr [data-cwedit] >> nth=2'); await p.waitForTimeout(250);
  if((await p.getAttribute('#sheet','data-kind'))!=='cmenu')throw new Error('modification depuis le tableau');
},{creche:'C',clink:'lie',clock:'2026-12-17T10:00:00',init:()=>{window.__eliallerg=['poisson'];window.__pickup=true}});
