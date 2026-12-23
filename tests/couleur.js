// Couleur de chaque enfant : choix dans Réglages › Apparence, l'app change de couleur avec l'enfant affiché, pastilles, réglage enregistré.
const SP=__dirname;const ko=(c,m)=>{if(c)throw new Error(m)};
const hide=p=>p.evaluate(()=>{const t=document.querySelector('#toast');if(t)t.hidden=true});
require(SP+'/tf.js')(async p=>{
  p.setDefaultTimeout(8000);
  const pal=()=>p.evaluate(()=>document.documentElement.dataset.pal||'sauge'), dots=()=>p.locator('#babyBar .bdot').count();
  // téléphone en lavande, dernière couleur vue périmée (rose) : la couleur de l'enfant affiché l'emporte
  ko(await pal()!=='lavande','couleur du téléphone perdue');
  await p.reg('apparence'); console.log(await p.textContent('#palHead')); ko(await p.textContent('#palHead')!=="Couleur d'Eli",'titre');
  await p.locator('#pals').scrollIntoViewIfNeeded(); await p.click('#pals [data-pal=ocean]'); await p.waitForTimeout(200);
  ko(await pal()!=='ocean','couleur pas appliquée'); ko(await p.locator('#pals [aria-pressed=true]').getAttribute('data-pal')!=='ocean','choix pas marqué');
  await p.screenshot({path:SP+'/co-reglages.png'});
  // nouvel enfant : une autre couleur est proposée
  await p.click('.tabbar [data-tab=home]'); await p.reg('bebe'); await p.click('#addBaby'); await p.waitForTimeout(200); const pr=await p.locator('#npals [aria-pressed=true]').getAttribute('data-pal'); console.log('proposée',pr); ko(pr==='ocean','même couleur proposée');
  await p.fill('[name=bname]','Léa'); await p.fill('[name=birthDate]','2026-12-02'); await p.click('#npals [data-pal=peche]');
  ko(await p.inputValue('[name=bname]')!=='Léa','le prénom est effacé'); ko(await pal()!=='ocean','la fenêtre change la couleur de l\'app');
  await p.screenshot({path:SP+'/co-ajout.png'}); await p.click('#sheet [value=ok]'); await p.waitForTimeout(500);
  ko(await pal()!=='peche','couleur de Léa : '+await pal()+' '+await p.innerText('#babyBar')+' '+await p.textContent('#toast')); ko(await dots()!==2,'pastilles de la barre'); await hide(p);
  await p.click('.tabbar [data-tab=home]'); await p.waitForTimeout(300); await p.screenshot({path:SP+'/co-lea.png'});
  await p.click('#babyBar button >> text=Eli'); await p.waitForTimeout(400); ko(await pal()!=='ocean','retour à Eli'); await p.screenshot({path:SP+'/co-eli.png'});
  const tc=await p.getAttribute('meta[name=theme-color]','content'); ko(tc!=='#d6dbf5','barre du téléphone '+tc);
  // changer un autre réglage ne perd pas la couleur
  await p.reg('bebe'); await p.selectOption('#feeding','mixte'); await p.waitForTimeout(200); ko(await pal()!=='ocean','couleur perdue');
  const sv=await p.evaluate(()=>window.__db.babies.map(b=>b.name+' '+b.settings.pal+' '+b.settings.feeding).join('|')); console.log('serveur',sv); ko(sv!=='Eli ocean mixte|Léa peche bib','enregistrement');
  // le choix suit l'enfant affiché
  await p.click('.tabbar [data-tab=home]'); await p.reg('apparence'); await p.screenshot({path:SP+'/co-apparence.png'});
  ko(await p.locator('#pals [aria-pressed=true]').getAttribute('data-pal')!=='ocean','choix dans Apparence');
  await p.click('#pals [data-pal=miel]'); await p.waitForTimeout(200); ko(await pal()!=='miel','couleur depuis Apparence');
  await p.click('#babyBar button >> text=Léa'); await p.waitForTimeout(300); ko(await p.textContent('#palHead')!=='Couleur de Léa','titre Léa '+await p.textContent('#palHead'));
  await p.click('#pals [data-pal=rose]'); await p.waitForTimeout(200); await p.click('#setBack'); await p.waitForTimeout(150); await p.screenshot({path:SP+'/co-menu.png'});
  const s2=await p.evaluate(()=>window.__db.babies.map(b=>b.settings.pal).join('|')); ko(s2!=='miel|rose','enregistrement depuis Apparence '+s2);
  await p.click('#babyBar button >> text=Eli'); await p.waitForTimeout(300);
  ko(await p.evaluate(()=>localStorage.getItem('palNow'))!=='miel','dernière couleur vue');
},{init:()=>{localStorage.setItem('pal','lavande');localStorage.setItem('palNow','rose')}});
