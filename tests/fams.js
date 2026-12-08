// Plusieurs familles, option B : tous les enfants dans la barre, avec le nom de leur famille.
const SP=__dirname;
const txt=(p,s)=>p.$$eval(s,l=>l.map(x=>x.innerText.replace(/\s+/g,' ').trim()).join(' | '));
const check=(errs,c,m)=>{if(!c)throw new Error(m)};
require(SP+'/tf.js')(async p=>{
  const bar=await txt(p,'#babyBar button'); console.log('barre', bar);
  if(bar!=='Eli Martin | Léo Dupont')throw new Error('barre inattendue : '+bar);
  await p.screenshot({path:SP+'/fams1.png'});
  await p.click('#babyBar [data-baby=b20]'); await p.waitForTimeout(500);
  const h=await p.textContent('#vHome h1, #vHome .bname, header h1').catch(()=>''); console.log('titre', h);
  await p.reg('famille'); await p.waitForTimeout(400);
  console.log('cartes', await txt(p,'#famList .fcard'));
  const code=await p.textContent('#famCode'); console.log('code', code); if(code!=='DUP0NT2026')throw new Error('code de la mauvaise famille');
  const mem=await txt(p,'#memList li b'); console.log('membres', mem); if(!/S/.test(mem)||/^M\b|\| M\b/.test(mem))throw new Error('membres de la mauvaise famille');
  console.log('bébés', await p.textContent('#babiesHead'), await txt(p,'#babyList .brow b'));
  await p.evaluate(()=>document.getElementById('famList').scrollIntoView({block:'start'})); await p.waitForTimeout(300);
  await p.screenshot({path:SP+'/fams2.png'});
  // Renommer
  await p.click('#famList .fcard.on [data-famname]'); await p.waitForTimeout(300);
  await p.fill('#sheet [name=fname]','Famille Durand'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(500);
  console.log('barre après nom', await txt(p,'#babyBar button'));
  if(!/Léo Durand/.test(await txt(p,'#babyBar button')))throw new Error('nom pas pris en compte');
  // Ajouter un bébé dans la famille affichée
  await p.click('#setBack'); await p.click('#sMenu [data-sp=bebe]'); await p.waitForTimeout(200);
  await p.click('#addBaby'); await p.waitForTimeout(300); await p.fill('#sheet [name=bname]','Zoé'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(600);
  const z=await p.evaluate(()=>window.__db.babies.find(b=>b.name==='Zoé')); console.log('Zoé famille', z&&z.family_id); if(!z||z.family_id!==2)throw new Error('bébé ajouté dans la mauvaise famille');
  console.log('barre +Zoé', await txt(p,'#babyBar button'));
  await p.click('.tabbar [data-tab=home]'); await p.reg('famille');
  // Rejoindre : mauvais code, puis code déjà utilisé
  await p.click('#joinOther'); await p.waitForTimeout(300); await p.fill('#sheet [name=jcode]','XXXX'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(500);
  console.log('toast', await p.textContent('#toastTxt'));
  await p.click('#joinOther'); await p.waitForTimeout(300); await p.fill('#sheet [name=jcode]','dup0nt2026'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(500);
  console.log('toast', await p.textContent('#toastTxt'));
  // Quitter Martin (pas la dernière personne)
  await p.click('#famList [data-leavefam="1"]'); await p.waitForTimeout(300);
  console.log('texte quitter', (await p.textContent('#sheet p')).slice(0,80));
  await p.screenshot({path:SP+'/fams3.png'});
  await p.click('#sheet [value=ok]'); await p.waitForTimeout(800);
  console.log('après quitter', await txt(p,'#famList .fcard'), '| barre', await txt(p,'#babyBar button'), 'cachée', await p.$eval('#babyBar',e=>e.hidden));
  // Créer une famille
  await p.click('#createOther'); await p.waitForTimeout(300);
  await p.fill('#sheet [name=fname]','Famille Petit'); await p.fill('#sheet [name=bname]','Malo'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(900);
  console.log('après créer', await txt(p,'#famList .fcard'), '| barre', await txt(p,'#babyBar button'), '| toast', await p.textContent('#toastTxt'));
  const sel=await p.$eval('#babyBar [aria-pressed=true]',e=>e.textContent); if(!/Malo/.test(sel))throw new Error('la nouvelle famille n\'est pas affichée');
  console.log('rpc', await p.evaluate(()=>JSON.stringify(window.__rpc.filter(r=>r[0]!=='touch_seen'))));
},{multi:'B'});
