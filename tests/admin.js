// Espace administration : chiffres globaux, suivi des crèches, outils (annonce, essai de purge, suppression RGPD).
const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  await p.evaluate(()=>{for(const k of ['fam','creche'])localStorage.setItem('tuto:'+k+':u1','vu')});
  await p.click('.gear'); await p.waitForTimeout(300);
  const btn=p.locator('#vSet [data-admin-open]'); if(!await btn.isVisible())throw new Error('bouton Administration absent pour l\'admin');
  await btn.click(); await p.waitForTimeout(600);
  if(await p.$eval('#scrAdmin',e=>e.hidden))throw new Error('écran admin non ouvert');
  const kp=await p.innerText('#aStats .kp'); console.log('chiffres', kp.replace(/\n/g,' '));
  if(!/184\s*comptes/.test(kp)||!/\+12 cette semaine/.test(kp))throw new Error('chiffres absents');
  const st=await p.innerText('#aStats'); if(!/dernier passage \d\d:\d\d/.test(st)||!/v\d+|—|…/.test(st))throw new Error('état du service');
  await p.screenshot({path:SP+'/adm-chiffres.png'});
  await p.click('.atab [data-atab=creches]'); await p.waitForTimeout(400);
  await p.click('[data-astatus=payant][data-aid="6"]'); await p.waitForTimeout(300);
  await p.click('[data-adpa="6"]'); await p.waitForTimeout(400);
  const c=await p.evaluate(()=>window.__ad.creches.find(x=>x.id===6)); console.log('crèche 6', c.status, c.dpa);
  if(c.status!=='payant'||!c.dpa)throw new Error('statut crèche non enregistré');
  const txt=await p.innerText('#aCreches'); if(!/Contrat RGPD signé/.test(txt.split("Les P'tits Loups")[1]||''))throw new Error('affichage contrat');
  await p.screenshot({path:SP+'/adm-creches.png'});
  await p.click('.atab [data-atab=tools]'); await p.waitForTimeout(300);
  await p.fill('#aAnn','Nouveau : l\'espace crèche est disponible en essai !'); await p.click('#aAnnOn'); await p.waitForTimeout(500);
  console.log('annonce', await p.evaluate(()=>window.__db.annonce[0].text), 'bandeau', await p.isVisible('#annonce'));
  if(!await p.isVisible('#annonce'))throw new Error('bandeau non affiché après publication');
  await p.click('#annonceX'); await p.waitForTimeout(200);
  await p.click('#aPurge'); await p.waitForTimeout(300);
  if(!/0 compte · 0 famille/.test(await p.innerText('#aTools')))throw new Error('essai de purge');
  await p.screenshot({path:SP+'/adm-outils.png'});
  // suppression RGPD : adresse inconnue, puis adresse connue en deux étapes
  await p.click('#aDel'); await p.waitForTimeout(300); await p.fill('#sheet [name=email]','personne@exemple.be'); await p.click('#sheet [value=check]'); await p.waitForTimeout(500);
  console.log('inconnu', await p.textContent('#sheet h2')); if(!/Aucun compte/.test(await p.textContent('#sheet h2')))throw new Error('adresse inconnue');
  await p.click('#sheet [value=cancel]'); await p.waitForTimeout(300);
  await p.click('#aDel'); await p.waitForTimeout(300); await p.fill('#sheet [name=email]','Parent@exemple.be'); await p.click('#sheet [value=check]'); await p.waitForTimeout(500);
  console.log('trouvé', await p.textContent('#sheet h2')); await p.screenshot({path:SP+'/adm-rgpd.png'});
  if(!/Supprimer ce compte/.test(await p.textContent('#sheet h2')))throw new Error('confirmation absente');
  if(p.__del)throw 0; const before=await p.evaluate(()=>window.__rpc.filter(r=>r[0]==='admin_delete_account'&&r[1].p_dry===false).length); if(before)throw new Error('suppression avant confirmation');
  await p.click('#sheet [value=ok]'); await p.waitForTimeout(600);
  const del=await p.evaluate(()=>window.__rpc.filter(r=>r[0]==='admin_delete_account'&&r[1].p_dry===false).map(r=>r[1].p_email)); console.log('supprimé', del);
  if(del.length!==1)throw new Error('suppression non faite');
  const j=await p.innerText('#aTools .ajr'); console.log('journal', j.split('\n').filter(x=>!/·/.test(x)).join(' | '));
  if(!/supprimé sur demande/.test(j)||!/Annonce publiée/.test(j))throw new Error('journal');
  await p.screenshot({path:SP+'/adm-journal.png',fullPage:false});
  // son propre compte est refusé
  await p.click('#aDel'); await p.waitForTimeout(300); await p.fill('#sheet [name=email]','papa@example.com'); await p.click('#sheet [value=check]'); await p.waitForTimeout(500);
  console.log('soi', await p.textContent('#toastTxt'), await p.$eval('#dlg',d=>d.open));
  if(!/propre compte/.test(await p.textContent('#toastTxt')))throw new Error('propre compte non refusé');
  // retour à l'app
  await p.click('.atab [data-aback]'); await p.waitForTimeout(400);
  if(await p.$eval('#scrApp',e=>e.hidden))throw new Error('retour à l\'app');
},{admin:true});
