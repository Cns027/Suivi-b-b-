// Crèche : fiche du jour depuis l'Accueil (sieste, change, température, médicament, humeur, mot), envoi aux parents,
// puis côté parents : carte « À la crèche aujourd'hui », étiquette « crèche » dans le journal, section Crèche de la fiche.
const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  await p.evaluate(()=>{for(const k of ['fam','creche'])localStorage.setItem('tuto:'+k+':u1','vu')});
  await p.click('#babyBar [data-creche="5"]'); await p.waitForTimeout(800);
  // repas du dîner notés depuis l'écran Repas (le plat du jour)
  await p.click('.ctab [data-ctab=repas]'); await p.waitForTimeout(200);
  await p.click('[data-cmeal=diner]').catch(()=>{}); await p.waitForTimeout(200);
  if(await p.isVisible('[data-call]')){await p.click('[data-call]');await p.waitForTimeout(200);await p.click('#cSave');await p.waitForTimeout(600)}
  await p.click('.ctab [data-ctab=accueil]'); await p.waitForTimeout(300);
  const st=await p.innerText('#cAccueil'); console.log('statuts', (st.match(/Parents non reliés|Rien noté|À envoyer|Envoyé \d\d:\d\d/g)||[]).join(','));
  if(!/À envoyer/.test(st))throw new Error('statuts de départ');
  await p.click('[data-jkid="c5"]'); await p.waitForTimeout(300);
  if(!/Eli · aujourd'hui/.test(await p.textContent('#sheet h2')))throw new Error('fiche du jour');
  await p.click('#sheet [data-jslp]'); await p.waitForTimeout(400);
  await p.click('#sheet [data-jwake]'); await p.waitForTimeout(400);
  await p.fill('#sheet [name=s0]','12:40'); await p.fill('#sheet [name=s1]','14:15'); await p.click('#sheet [data-jslpadd]'); await p.waitForTimeout(400);
  await p.fill('#sheet [name=ct]','09:50'); await p.click('#sheet [data-jcou=pipi]'); await p.waitForTimeout(400);
  await p.fill('#sheet [name=ct]','12:30'); await p.click('#sheet [data-jcou=both]'); await p.waitForTimeout(400);
  await p.fill('#sheet [name=tc]','38,2'); await p.fill('#sheet [name=tt]','11:00'); await p.click('#sheet [data-jtmp]'); await p.waitForTimeout(400);
  await p.fill('#sheet [name=mn]','Paracétamol'); await p.fill('#sheet [name=md]','5 ml'); await p.fill('#sheet [name=mt]','11:10'); await p.click('#sheet [data-jmed]'); await p.waitForTimeout(400);
  await p.click('#sheet [data-jmood=joyeux]'); await p.fill('#sheet [name=jnote]','Eli a adoré la peinture avec les doigts. Il reste 2 langes.');
  const items=await p.$$eval('#sheet .jit',l=>l.map(x=>x.textContent.replace('×','').trim())); console.log('notés', items.join(' | '));
  if(items.length<6)throw new Error('éléments non notés');
  // suppression d'un élément
  await p.locator('#sheet .jit').nth(1).locator('[data-jdel]').click(); await p.waitForTimeout(400);
  const items2=await p.$$eval('#sheet .jit',l=>l.length); if(items2!==items.length-1)throw new Error('suppression');
  await p.screenshot({path:SP+'/jour-fiche.png'});
  await p.click('#sheet [value=send]'); await p.waitForTimeout(800);
  const sent=await p.evaluate(()=>window.__rpc.filter(r=>r[0]==='send_transmission').map(r=>r[1].p_baby)); console.log('envoyé', sent);
  if(sent.join()!=='c5')throw new Error('envoi');
  const tr=await p.evaluate(()=>window.__db.transmissions[0]); console.log('humeur', tr.mood, 'mot', !!tr.note);
  if(tr.mood!=='joyeux'||!tr.note)throw new Error('humeur/mot non enregistrés');
  const copies=await p.evaluate(()=>window.__db.events.filter(e=>e.baby_id==='b1'&&String(e.rid||'').startsWith('creche:')).map(e=>e.type).join(','));
  console.log('copies', copies); if(!/slp/.test(copies)||!/med/.test(copies)||!/tmp/.test(copies))throw new Error('copie dans le journal');
  const st2=await p.innerText('#cAccueil'); if(!/Envoyé \d\d:\d\d/.test(st2))throw new Error('statut envoyé');
  await p.screenshot({path:SP+'/jour-liste.png'});
  // code parents dans la fiche de l'enfant
  await p.click('.ctab [data-ctab=kids]'); await p.waitForTimeout(300);
  await p.click('[data-ckid="c5"]'); await p.waitForTimeout(600);
  const pc=await p.innerText('#pcode'); console.log('code', pc.replace(/\n/g,' '));
  if(!/ELI-TEST23/.test(pc)||!/Relié à 1 famille/.test(pc))throw new Error('code parents');
  await p.screenshot({path:SP+'/jour-code.png'});
  await p.click('#sheet [value=cancel]'); await p.waitForTimeout(300);
  // côté parents
  await p.click('#cBack'); await p.waitForTimeout(400);
  // les copies arrivent chez les parents en temps réel (ici : retour au premier plan, qui recharge le journal)
  await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(1500);
  const card=await p.innerText('#crecheDay').catch(()=>''); console.log('carte', card.replace(/\n/g,' | '));
  if(!/À la crèche aujourd'hui/.test(card)||!/Paracétamol/.test(card)||!/Bonne humeur/.test(card)||!/peinture/.test(card))throw new Error('carte parents');
  await p.evaluate(()=>{document.querySelector('#toast').hidden=true;document.querySelector('#crecheDay').scrollIntoView({block:'center'})}); await p.waitForTimeout(300); await p.screenshot({path:SP+'/jour-parent.png'});
  // dans le Journal : l'accueil ne montre que les 4 derniers moments, qui dépendent de l'heure
  await p.click('.tabbar [data-tab=log]'); await p.waitForTimeout(300);
  const tag=await p.$$eval('#log .who.crc',l=>l.length); console.log('étiquettes crèche', tag); if(!tag)throw new Error('étiquette crèche');
  await p.click('.tabbar [data-tab=fiche]'); await p.waitForTimeout(400); await p.click('#vFiche [data-fp=creche]'); await p.waitForTimeout(150);
  const fc=await p.innerText('#crecheLink'); console.log('fiche', fc.split('\n')[1]); if(!/relié·e à Les Lapins/.test(fc))throw new Error('section crèche de la fiche');
  await p.locator('#crecheLink').scrollIntoViewIfNeeded(); await p.screenshot({path:SP+'/jour-fichep.png'});
},{creche:'C',clink:'lie'});
