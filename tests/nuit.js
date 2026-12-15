// Résumé de la nuit sans aucun sommeil noté : repas de la nuit, heures, plus longue pause entre deux biberons.
const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  const el=p.locator('#night'); if(!await el.isVisible())throw new Error('résumé de la nuit absent');
  const t=(await el.innerText()).replace(/\s+/g,' '); console.log('nuit', t);
  if(/de sommeil/.test(t))throw new Error('aucun sommeil noté : pas de durée de sommeil attendue');
  if(!/biberons?/.test(t)||!/Biberons? à /.test(t)||!/Plus longue pause entre deux biberons/.test(t))throw new Error('résumé incomplet');
  await p.evaluate(()=>{const t=document.querySelector('#toast');if(t)t.hidden=true;document.getElementById('night').scrollIntoView({block:'center'})}); await p.waitForTimeout(300);
  await p.screenshot({path:SP+'/nuit.png'});
},{clock:'2026-12-20T08:30:00',init:()=>{window.__noslp=true;localStorage.setItem('astuce:u1',JSON.stringify({at:Date.now(),i:0}))}});
