// Anneau autour du compteur, Nubi dans les écrans vides, carte souvenir du mois (horloge fixée au 29 décembre).
const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  const rg=await p.evaluate(()=>({on:document.querySelector('#vHome .status').classList.contains('rg'),dash:document.getElementById('ringP').style.strokeDasharray}));
  console.log('anneau', JSON.stringify(rg)); if(!rg.on||!rg.dash)throw new Error('anneau absent');
  const card=await p.locator('#moment').isVisible(); console.log('carte', card); if(!card)throw new Error('carte du mois absente');
  const t=await p.textContent('#moment h2'); console.log('titre', t); if(t!=='Eli a 1 mois')throw new Error('titre '+t);
  console.log('stats', await p.$$eval('#moment .mst div', l=>l.map(x=>x.innerText.replace(/\s+/g,' ')).join(' | ')));
  await p.evaluate(()=>{const t=document.querySelector('.toast');if(t)t.hidden=true}); await p.screenshot({path:SP+'/nubi-carte.png'});
  const [dl]=await Promise.all([p.waitForEvent('download'),p.click('[data-momentshare]')]); console.log('image', dl.suggestedFilename());
  await dl.saveAs(SP+'/nubi-partage.png');
  await p.click('[data-momentx]'); await p.waitForTimeout(200); if(await p.locator('#moment').isVisible())throw new Error('carte pas fermée');
  await p.click('.tabbar [data-tab=log]'); for(let i=0;i<12;i++)await p.click('#prev'); await p.waitForTimeout(300);
  const em=await p.locator('#log .empty.nb .nubi').count(); console.log('nubi vide', em); if(!em)throw new Error('Nubi absent de l\'écran vide');
  await p.screenshot({path:SP+'/nubi-vide.png'});
},{clock:'2026-12-29T11:38:00'});
