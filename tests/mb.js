const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  const st=()=>p.evaluate(()=>({bar:!document.querySelector('#babyBar').hidden,title:document.querySelector('#title').textContent,log:document.querySelectorAll('#homeLog li').length}));
  console.log('init',await st());
  // aller dans réglages, ajouter un bébé
  await p.click('.gear'); await p.click('#addBaby');
  await p.fill('[name=bname]','Léa'); await p.fill('[name=birthDate]','2026-12-02'); await p.selectOption('[name=sex]','F');
  await p.click('#sheet button[value=ok]'); await p.waitForTimeout(500);
  console.log('after add',await st());
  await p.screenshot({path:SP+'/mb-set.png'});
  await p.click('[data-tab=home]'); await p.waitForTimeout(300);
  await p.screenshot({path:SP+'/mb-home-lea.png'});
  // noter un biberon pour Léa
  await p.click('.baby-only[data-open=bib], .baby-only [data-open=bib]'); await p.fill('[name=ml]','40').catch(()=>{}); await p.click('#sheet button[value=ok]'); await p.waitForTimeout(500);
  console.log('lea after bib',await st());
  await p.click('#babyBar [data-baby=b1]'); await p.waitForTimeout(500);
  console.log('eli',await st());
  await p.screenshot({path:SP+'/mb-home-eli.png'});
  const db=await p.evaluate(()=>({babies:__db.babies.map(b=>b.name+':'+b.id),leaEv:__db.events.filter(e=>e.baby_id!=='b1').map(e=>e.type+e.ml),fam:__db.family[0].settings.name}));
  console.log(db);
  for (const t of ['log','charts','rdv','fiche']) { await p.click(`.tabbar [data-tab=${t}]`); await p.waitForTimeout(250) }
  await p.click('#babyBar button:not([data-baby=b1])'); await p.waitForTimeout(400);
  await p.screenshot({path:SP+'/mb-fiche-lea.png'});
  console.log('fiche lea', await p.evaluate(()=>document.querySelector('#ficheCard').innerText.slice(0,120)));
});
