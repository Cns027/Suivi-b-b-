// Un compte ordinaire ne voit pas l'administration ; le bandeau d'annonce s'affiche et se ferme pour de bon.
const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  await p.evaluate(()=>{for(const k of ['fam','creche'])localStorage.setItem('tuto:'+k+':u1','vu')});
  const ban=await p.isVisible('#annonce'); console.log('bandeau', ban, await p.textContent('#annonceTxt'));
  if(!ban)throw new Error('bandeau absent');
  await p.screenshot({path:SP+'/adm-bandeau.png'});
  await p.click('#annonceX'); await p.waitForTimeout(200);
  if(await p.isVisible('#annonce'))throw new Error('bandeau toujours visible après fermeture');
  // fermé pour cette annonce-là (une nouvelle annonce réapparaîtra)
  if(await p.evaluate(()=>localStorage.getItem('annonce:vue'))!=='2026-12-08T09:00:00Z')throw new Error('fermeture non retenue');
  await p.click('.gear'); await p.waitForTimeout(300);
  const vis=await p.locator('[data-admin-open]').evaluateAll(l=>l.filter(e=>e.offsetParent).length); console.log('boutons admin visibles', vis);
  if(vis)throw new Error('administration visible pour un compte ordinaire');
  const calls=await p.evaluate(()=>window.__rpc.filter(r=>r[0].startsWith('admin_')).length); if(calls)throw new Error('appels admin');
  // version crèche seule : pas de bouton non plus
},{init:()=>{window.__annonce='Maintenance ce soir de 22 h à 22 h 15.'}});
