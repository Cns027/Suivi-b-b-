// Plusieurs familles, plus de 5 enfants : bouton « Famille ▾ » et seulement les bébés de la famille choisie.
const SP=__dirname;
const txt=(p,s)=>p.$$eval(s,l=>l.map(x=>x.innerText.replace(/\s+/g,' ').trim()).join(' | '));
require(SP+'/tf.js')(async p=>{
  const bar=await txt(p,'#babyBar button'); console.log('barre', bar);
  if(bar!=='Martin | Eli | Julia')throw new Error('barre inattendue : '+bar);
  await p.screenshot({path:SP+'/famsa1.png'});
  await p.click('[data-fampick]'); await p.waitForTimeout(400);
  console.log('choix', await txt(p,'#sheet .fopt'));
  await p.screenshot({path:SP+'/famsa2.png'});
  await p.click('#sheet [data-showfam="2"]'); await p.waitForTimeout(600);
  const bar2=await txt(p,'#babyBar button'); console.log('barre Dupont', bar2);
  if(bar2!=='Dupont | Léo | Inès | Tom | Lina | Noé')throw new Error('barre Dupont inattendue');
  console.log('dialogue fermé', !(await p.$eval('#dlg',d=>d.open)));
  await p.screenshot({path:SP+'/famsa3.png'});
  // Depuis la fenêtre « Vos familles » : Rejoindre ouvre le formulaire
  await p.click('[data-fampick]'); await p.waitForTimeout(300); await p.click('#sheet [data-joinfam]'); await p.waitForTimeout(300);
  console.log('formulaire', await p.textContent('#sheet h2'));
},{multi:'A'});
