// Mini tutoriel : montré une fois à un nouveau membre, à revoir dans les réglages ; version crèche.
const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  await p.waitForTimeout(900);
  const open=await p.$eval('#dlg',d=>d.open); console.log('ouvert seul', open, await p.textContent('#sheet h2').catch(()=>''));
  if(!open)throw new Error('le tutoriel doit s\'ouvrir pour un nouveau membre');
  await p.screenshot({path:SP+'/tuto1.png'});
  const titles=[];
  for(let i=0;i<4;i++){titles.push(await p.textContent('#sheet h2')); if(i===3){await p.fill('[name=tini]','Z');await p.screenshot({path:SP+'/tuto3.png'})} await p.click('#sheet [data-tuto="'+(i+1)+'"]'); await p.waitForTimeout(200)}
  titles.push(await p.textContent('#sheet h2')); console.log('pages', titles.join(' | '));
  await p.screenshot({path:SP+'/tuto4.png'});
  await p.click('#sheet [value=ok]'); await p.waitForTimeout(500);
  const ini=await p.evaluate(()=>window.__db.members.filter(m=>m.user_id==='u1').map(m=>m.initial).join(','));
  console.log('initiale', ini); if(!/^Z/.test(ini))throw new Error('initiale non enregistrée');
  const seen=await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('tuto:')).join(','));
  console.log('vu', seen);
  if(!/tuto:fam:u1/.test(seen))throw new Error('tutoriel non marqué comme vu');
  // revoir dans les réglages
  await p.reg('compte'); await p.waitForTimeout(300); await p.click('[data-tuto-open=fam]'); await p.waitForTimeout(300);
  console.log('revoir', await p.textContent('#sheet h2'));
  await p.click('#sheet [value=cancel]'); await p.waitForTimeout(300);
  // version crèche : s'ouvre à la première visite de l'espace
  await p.click('#babyBar [data-creche="5"]'); await p.waitForTimeout(1200);
  console.log('crèche', await p.$eval('#dlg',d=>d.open), await p.textContent('#sheet h2'));
  if(!/Nubi/i.test(await p.textContent('#sheet h2')))throw new Error('tutoriel crèche absent');
  await p.click('#sheet [data-tuto="1"]'); await p.waitForTimeout(200); if(!/menu de la semaine/i.test(await p.textContent('#sheet h2')))throw new Error('page menu absente');
  await p.click('#sheet [data-tuto="2"]'); await p.waitForTimeout(200); await p.screenshot({path:SP+'/tutoc2.png'});
  await p.click('#sheet [value=cancel]').catch(async()=>{await p.keyboard.press('Escape')}); await p.waitForTimeout(300);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.click('.ctab [data-ctab=set]'); await p.waitForTimeout(200); await p.click('[data-tuto-open=creche]'); await p.waitForTimeout(300);
  console.log('revoir crèche', await p.textContent('#sheet h2'));
},{creche:'C',init:()=>{window.__newmember=true}});
