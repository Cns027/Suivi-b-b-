// Synchronisation en direct entre deux téléphones, et heure d'hier soir notée après minuit.
const SP=__dirname;
const hide=p=>p.evaluate(()=>{const t=document.querySelector('#toast');if(t)t.hidden=true});
const ko=m=>{throw new Error(m)};
require(SP+'/tf.js')(async p=>{
  // 1. toutes les tables écoutées doivent être diffusées par la base, sinon rien n'arrive en direct
  const live=await p.evaluate(()=>({tables:window.__live.tables,refused:window.__live.refused}));
  console.log('écoute',live.tables.join(','),'refusées',live.refused.join(',')||'aucune');
  if(live.refused.length)ko('écoute en direct refusée à cause de : '+live.refused);
  // 2. à 0 h 37, un biberon de « 22:37 » est celui d'hier soir, pas de ce soir
  const add=async h=>{await hide(p);await p.click('.baby-only .a-bib');await p.waitForTimeout(200);await p.fill('#sheet [name=t]',h);await p.click('#sheet [value=ok]');await p.waitForTimeout(500)};
  const bibs=()=>p.evaluate(()=>window.__db.events.filter(e=>e.type==='bib').map(e=>[e.id,new Date(e.t).getTime()]));
  const now=await p.evaluate(()=>Date.now());
  const b0=await bibs(); await add('22:37'); const n=(await bibs()).filter(x=>!b0.some(y=>y[0]===x[0]));
  if(n.length!==1)ko('biberon non noté'); const ago=(now-n[0][1])/3600e3; console.log('biberon de 22:37 : il y a',ago.toFixed(1),'h');
  if(!(ago>1.9&&ago<2.2))ko('biberon de 22:37 mal daté ('+ago.toFixed(1)+' h)');
  // 3. une heure pas encore passée est refusée avec un message
  const b1=(await bibs()).length; await add('01:30'); if((await bibs()).length!==b1)ko('heure future acceptée');
  if(!/pas encore passée/.test(await p.evaluate(()=>document.getElementById('toastTxt').textContent)))ko('pas de message pour une heure future');
  // 4. l'heure normale reste celle d'aujourd'hui
  const b2=await bibs(); await add('00:20'); const m=(await bibs()).filter(x=>!b2.some(y=>y[0]===x[0])); const a2=(now-m[0][1])/6e4;
  if(!(a2>15&&a2<20))ko('biberon de 00:20 mal daté');
  // 5. une note de l'autre parent apparaît sans rien toucher
  await p.click('.tabbar [data-tab=log]'); await hide(p);
  await p.evaluate(()=>{const d=window.__db,b=d.events.find(e=>e.type==='bib');const r={...b,id:'autre-parent',ml:77,t:new Date(Date.now()-6e4).toISOString()};d.events.push(r);window.__live.emit('events',r)});
  await p.clock.runFor(1000); await p.waitForTimeout(300);
  if(!/77\s*ml/.test(await p.locator('#vLog').innerText()))ko('la note de l\'autre parent n\'apparaît pas');
  // 6. même si le direct est coupé, l'app se remet à jour toute seule en une minute
  await p.evaluate(()=>{const d=window.__db,b=d.events.find(e=>e.type==='bib');d.events.push({...b,id:'autre-parent-2',ml:88,t:new Date(Date.now()-3e4).toISOString()})});
  await p.clock.runFor(65000); await p.waitForTimeout(300);
  if(!/88\s*ml/.test(await p.locator('#vLog').innerText()))ko('pas de mise à jour automatique');
},{clock:'2026-12-25T00:37:00'});
