// Accueil « l'essentiel d'abord » : prochain repas en grand, âge précis sur une ligne, 2 gros boutons, À faire groupé, 4 derniers moments.
const SP=__dirname;
const ko=(c,m)=>{if(c)throw new Error(m)};
require(SP+'/tf.js')(async p=>{
  p.setDefaultTimeout(8000);
  const e=await p.evaluate(()=>{const q=s=>document.querySelector(s),a=q('#age');return{age:a.textContent.replace(/\u00a0/g,' '),h:a.getBoundingClientRect().height,nxt:q('.nxt').textContent,sub:q('#sinceTxt').innerText,acts:[...document.querySelectorAll('#babyActs .act')].map(b=>b.textContent.trim()).join(),ronds:document.querySelectorAll('#babyMinis .rond').length,sync:q('#sync').hidden,af:q('#afaireT').textContent,n:document.querySelectorAll('#homeLog li').length,over:document.documentElement.scrollWidth-innerWidth}});
  console.log(JSON.stringify(e));
  ko(e.age!=='2 semaines, 6 jours et 17 h','âge précis'); ko(e.h>30,'âge sur deux lignes');
  ko(e.nxt!=='10:24'||!/Prochain biberon vers/.test(e.sub)||!/90 ml/.test(e.sub),'prochain biberon');
  ko(e.acts!=='Biberon,Couche'||e.ronds!==4,'boutons'); ko(!e.sync,'« Synchronisé » encore affiché');
  ko(e.n!==4,'4 derniers moments'); ko(e.over>0,'la page déborde');
  const st=await p.$$eval('#vHome .stat',l=>l.filter(x=>x.offsetParent).map(x=>x.innerText.replace(/\s+/g,' ')).join('|')); console.log('cases', st); ko(st!=='225 ml au biberon|3 biberons|2 pipis|1 caca','les 4 cases');
  // prochain biberon dépassé : le texte change
  await p.clock.setFixedTime(new Date('2026-12-20T11:00:00')); await p.evaluate(()=>window.dispatchEvent(new Event('online'))); await p.waitForTimeout(400);
  const l=await p.innerText('#sinceTxt'); console.log('retard', l.replace(/\n/g,' ')); ko(!/Biberon prévu vers/.test(l),'biberon en retard');
  ko(await p.textContent('#afaireT')!=='À faire','titre À faire');
  await p.click('.h2l [data-tab=log]'); await p.waitForTimeout(200); ko(await p.locator('#vLog').isHidden(),'Tout voir');
  // allaitement et mixte
  for(const [v,a,t] of [['sein','Tétée,Couche','Prochaine tétée|Tétée prévue'],['mixte','Tétée,Biberon,Couche','Prochain repas|Repas prévu']]){
    await p.click('.tabbar [data-tab=home]'); await p.reg('bebe'); await p.selectOption('#feeding',v); await p.waitForTimeout(400);
    await p.click('.tabbar [data-tab=home]'); await p.waitForFunction(n=>document.querySelectorAll('#babyActs .act').length===n&&document.querySelector('#babyActs [data-open=sei]'),a.split(',').length,{timeout:4000}).catch(()=>{});
    const b=await p.$$eval('#babyActs .act',x=>x.map(y=>y.textContent.trim()).join()), s=await p.innerText('#sinceTxt'); console.log(v,b,'|',s.replace(/\n/g,' '));
    ko(b!==a,'boutons '+v); if(v==='mixte')ko(!new RegExp(t).test(s),'texte '+v);
  }
},{clock:'2026-12-20T08:30:00'});
