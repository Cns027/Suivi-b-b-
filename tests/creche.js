// Espace crèche (essai) : menu de la semaine, repas enfant par enfant avec allergies, enfants inscrits.
const SP=__dirname;
const txt=(p,s)=>p.$$eval(s,l=>l.map(x=>x.innerText.replace(/\s+/g,' ').trim()).join(' | '));
require(SP+'/tf.js')(async p=>{
  const bar=await txt(p,'#babyBar button'); console.log('barre', bar);
  if(!/Les Lapins Crèche/.test(bar))throw new Error('pas de puce crèche dans la barre');
  if(/Inès|Noah/.test(bar))throw new Error('les enfants de la crèche ne doivent pas être dans la barre');
  await p.click('#babyBar [data-creche="5"]'); await p.waitForTimeout(600);
  if(await p.$eval('#scrCreche',e=>e.hidden))throw new Error('écran crèche non affiché');
  // Écran 3 : repas par enfant (l'espace s'ouvre sur l'Accueil)
  await p.click('.ctab [data-ctab=repas]'); await p.waitForTimeout(200);
  await p.click('[data-cmeal=diner]'); await p.click('[data-ccourse=plat]'); await p.waitForTimeout(200);
  console.log('plat', await p.textContent('.cdname'));
  console.log('enfants', await txt(p,'#cRepas .ckid .ktop'));
  const warn=await txt(p,'#cRepas .cwarn'); console.log('remplacements', warn);
  if(!/Reçoit : Purée brocolis et poulet/.test(warn))throw new Error('remplacement allergie absent');
  await p.screenshot({path:SP+'/cr3.png'});
  await p.click('[data-call]'); await p.waitForTimeout(150);
  await p.click('[data-kid="c3"][data-cq=rien]'); await p.click('[data-kid="c1"][data-cq=peu]'); await p.waitForTimeout(150);
  console.log('bouton', await p.textContent('#cSave'));
  await p.click('#cSave'); await p.waitForTimeout(700);
  const ev=await p.evaluate(()=>window.__db.events.filter(e=>String(e.rid||'').startsWith('menu:')).map(e=>[e.baby_id,e.kind,e.qty,e.name].join('/')));
  console.log('événements', ev.join(' ; '));
  if(ev.length!==5)throw new Error('5 repas attendus, '+ev.length);
  if(!ev.some(e=>e==='c0/diner/tout/Plat : Purée brocolis et poulet'))throw new Error('Inès doit recevoir le poulet');
  if(!ev.some(e=>e==='c3/diner/rien/Plat : Purée brocolis et cabillaud'))throw new Error('Tom : rien');
  console.log('toast', await p.textContent('#toastTxt'), '| bouton caché', !(await p.$('#cSave')));
  // modifier un repas enregistré : met à jour, ne duplique pas
  await p.click('[data-kid="c3"][data-cq=bien]'); await p.click('#cSave'); await p.waitForTimeout(600);
  const n=await p.evaluate(()=>window.__db.events.filter(e=>e.rid&&e.rid.startsWith('menu:')&&e.baby_id==='c3').map(e=>e.qty));
  console.log('Tom après correction', n); if(n.length!==1||n[0]!=='bien')throw new Error('correction mal enregistrée');
  // Écran 2 : menu de la semaine
  await p.click('.ctab [data-ctab=menu]'); await p.waitForTimeout(300);
  console.log('jours', await txt(p,'.cdays button'));
  console.log('dîner', await txt(p,'#cMenu .cmeal:nth-child(4) .cdish'));
  await p.screenshot({path:SP+'/cr2.png'});
  await p.click('[data-cedit]'); await p.waitForTimeout(300);
  await p.fill('[name="n:gouter.gouter"]','Biscuit maison'); 
  await p.$eval('[data-slot="gouter.gouter"] details',d=>d.open=true);
  await p.click('[data-slot="gouter.gouter"] [data-al=oeuf]'); await p.fill('[name="alt:gouter.gouter"]','Banane');
  await p.screenshot({path:SP+'/cr2b.png'});
  await p.click('#sheet [value=ok]'); await p.waitForTimeout(500);
  const g=await p.evaluate(()=>{const d=document.querySelector('[data-cday][aria-pressed=true]').dataset.cday;return JSON.stringify(window.__db.menus.find(m=>m.day===d&&m.family_id===5).items['gouter.gouter'])});
  console.log('goûter enregistré', g); if(!/Biscuit maison/.test(g)||!/oeuf/.test(g)||!/Banane/.test(g))throw new Error('menu mal enregistré');
  // semaine suivante vide, puis copier la semaine passée
  await p.click('[data-cweek="7"]'); await p.waitForTimeout(400);
  console.log('semaine suivante', await txt(p,'#cMenu small'));
  await p.click('[data-ccopy]'); await p.waitForTimeout(900);
  console.log('après copie', (await txt(p,'#cMenu .cmeal:nth-child(4) .cdish')).slice(0,80));
  // Enfants : ajouter avec allergie
  await p.click('.ctab [data-ctab=kids]'); await p.waitForTimeout(200);
  await p.click('#cKids [data-ckid=""]'); await p.waitForTimeout(200);
  await p.fill('[name=kname]','Malo'); await p.click('#sheet [data-al=arachide]'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(500);
  const malo=await p.evaluate(()=>window.__db.babies.find(b=>b.name==='Malo')); console.log('Malo', malo&&malo.family_id, JSON.stringify(malo&&malo.profile));
  if(!malo||malo.family_id!==5)throw new Error('enfant pas ajouté à la crèche');
  await p.screenshot({path:SP+'/crk.png'});
  await p.click('.ctab [data-ctab=set]'); await p.waitForTimeout(200);
  console.log('réglages', (await p.textContent('#cSet')).replace(/\s+/g,' ').slice(0,160));
  await p.screenshot({path:SP+'/crs.png'});
  // retour aux bébés : la barre ne contient toujours pas les enfants de la crèche
  await p.click('#cBack'); await p.waitForTimeout(400);
  if(await p.$eval('#scrApp',e=>e.hidden))throw new Error('retour aux bébés impossible');
  console.log('barre après', await txt(p,'#babyBar button'));
},{creche:'C'});
