// Popotes avant 1 an : question de Nubi, bouton, saisie des aliments, prochain repas, Fiche « Aliments goûtés », réaction, semaine, pédiatre, 1 an.
const tf=require('./tf.js');const ko=(c,m)=>{if(c)throw new Error(m)};
const SHOT=process.env.POPO_SHOT;
const init=(birth,set,evs)=>`(()=>{let d;Object.defineProperty(window,'__db',{get:()=>d,set(v){d=v;const b=d.babies[0],n=Date.now();b.profile={...b.profile,birthDate:'${birth}'};b.settings={...b.settings,reminders:[],...${JSON.stringify(set)}};
 d.events=${JSON.stringify(evs)}.map(([type,m,x],k)=>({id:'n'+k,baby_id:'b1',type,t:new Date(n-m*6e4).toISOString(),t_end:null,created_by:'u1',...x}));d.appointments=[]}})})()`;
const LAIT=[['bib',240,{ml:180}],['bib',420,{ml:210}],['cou',60,{kind:'pipi'}]],J=1440;
const go=(birth,set,evs,fn,o={})=>tf(async p=>{p.setDefaultTimeout(6000);p.hide=()=>p.evaluate(()=>{document.querySelector('#toast').hidden=true});p.pic=async n=>{if(SHOT){await p.hide();await p.waitForTimeout(700);if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))console.log('DÉBORDE',n);await p.screenshot({path:SHOT+'/'+n+(o.w||'')+(o.scheme||'')+'.png'})}};if(o.w)await p.setViewportSize({width:o.w,height:700});await fn(p)},{clock:'2026-12-20T15:10:00',init:init(birth,set,evs),scheme:o.scheme||'light'});
const txt=(p,s)=>p.innerText(s);
const parcours=o=>go('2026-06-28',{},LAIT,async p=>{
  // la question, puis le bouton
  ko(!await p.isVisible('#popoAsk'),'la question manque'); ko(await p.locator('#babyActs [data-open=popo]').count(),'bouton trop tôt'); ko(!await p.isVisible('#appert'),'Appert avant'); await p.pic('1-question');
  await p.click('[data-popo=oui]'); await p.waitForTimeout(400); ko(await p.isVisible('#popoAsk'),'la question reste'); ko(await p.isVisible('#appert'),'Appert encore là');
  ko((await txt(p,'#babyActs')).replace(/\s+/g,' ')!=='Biberon Popote Couche','boutons '+await txt(p,'#babyActs')); ko(!/Repas prévu vers/i.test(await txt(p,'#sinceTxt')),'prochain repas '+await txt(p,'#sinceTxt'));
  ko(await p.evaluate(()=>window.__db.babies[0].settings.popo)!=='oui','réglage non enregistré');
  // une popote : deux aliments proposés, un de la liste, un écrit
  await p.hide(); await p.click('#babyActs [data-open=popo]'); await p.waitForTimeout(200); ko(await p.locator('#sheet .gico').count()!==1,'icône'); await p.click('#ali [data-al=Carotte]'); await p.click('#ali [data-al="Pomme de terre"]'); ko(await p.locator('#ali .nw').count()!==2,'1re fois');
  await p.click('[data-almore]'); await p.click('#alAll [data-al=Fraise]'); await p.fill('#alIn','miel'); ko(!/miel avant 1 an/.test(await txt(p,'#alNote')),'alerte miel'); await p.fill('#alIn','rutabaga'); ko(await p.isVisible('#alNote'),'alerte miel reste'); await p.pic('2-liste'); await p.press('#alIn','Enter'); ko(!await p.locator('#ali [data-al=Rutabaga][aria-pressed=true]').count(),'aliment écrit');
  await p.click('[data-almore]'); await p.click('[data-q=bien]'); await p.pic('3-saisie'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(150); ko(!/Première fois : carotte, pomme de terre, fraise, rutabaga/.test(await txt(p,'#toastSub')),'bulle '+await txt(p,'#toastSub')); await p.waitForTimeout(700);
  const e=await p.evaluate(()=>window.__db.events.filter(e=>e.type==='rep').map(e=>[e.kind,e.qty,e.name].join('|')).join()); ko(e!=='gouter|bien|Carotte, Pomme de terre, Fraise, Rutabaga','base '+e);
  ko(!/Popote carotte, pomme de terre, fraise, rutabaga · bien mangé/.test((await txt(p,'#homeLog')).replace(/\s+/g,' ')),'ligne '+await txt(p,'#homeLog')); ko(!/Prochain repas vers\s*18:10\s*Dernier : popote/.test(await txt(p,'#sinceTxt')),'anneau '+await txt(p,'#sinceTxt'));
  ko(!/1\s*popote/.test(await txt(p,'#vHome .stats')),'case popote'); ko(!/m-repu/.test(await p.$eval('#hNubi .nubi',x=>x.getAttribute('class'))),'Nubi repu'); await p.pic('4-accueil');
  // journal : filtre, modification
  await p.click('.tabbar [data-tab=log]'); await p.click('[data-filter=rep]'); ko(await p.locator('#log li').count()!==1,'filtre'); ko(!/1\s*popote/.test(await txt(p,'#dStats')),'total du jour'); await p.click('#log .lr'); ko(await txt(p,'#sheet h2')!=='Modifier : popote','modifier'); ko(await p.locator('#ali [aria-pressed=true]').count()!==4,'aliments repris'); await p.pic('5-modifier');
  await p.click('#ali [data-al=Rutabaga]'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(700); ko(!/fraise · bien/.test(await txt(p,'#log')),'modif '+await txt(p,'#log'));
  // fiche et réaction
  await p.click('.tabbar [data-tab=fiche]'); await p.waitForTimeout(200); await p.pic('6-fiche'); await p.click('[data-fp=foods]'); ko(!/3 aliments goûtés/.test(await txt(p,'#foodsPage')),'liste '+await txt(p,'#foodsPage'));
  await p.click('[data-food=fraise]'); await p.click('[data-rx=Rougeurs]'); await p.pic('7-reaction'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(400); ko(!/Fraise\s*Rougeurs/.test(await txt(p,'#foodsPage')),'réaction'); ko(await p.evaluate(()=>window.__db.babies[0].settings.foodRx.fraise)!=='Rougeurs','réaction en base'); await p.pic('8-gouts');
  // semaine et pédiatre
  await p.click('.tabbar [data-tab=charts]'); await p.click('[data-sub=week]'); await p.waitForTimeout(400); const w=await txt(p,'#subWeek'); ko(!/Popotes par jour/.test(w)||/Appert/.test(w),'semaine'); await p.pic('9-semaine');
  await p.click('.tabbar [data-tab=rdv]'); await p.locator('[data-resume]:visible').first().click(); await p.waitForTimeout(500); const r=await txt(p,'#resDoc'); ko(!/Aliments goûtés/.test(r)||!/Réaction notée : Fraise, rougeurs/.test(r)||!/Popotes/.test(r),'résumé'); await p.click('#resClose');
  // désactiver dans Réglages
  await p.click('.tabbar [data-tab=home]'); await p.reg('bebe'); ko(!await p.isChecked('#popoOn'),'case réglages'); await p.pic('a-reglages'); await p.uncheck('#popoOn'); await p.waitForTimeout(300); await p.click('.tabbar [data-tab=home]'); ko(await p.isVisible('#popoAsk')||await p.locator('#babyActs [data-open=popo]').count(),'désactivation'); ko(!await p.isVisible('#appert'),'Appert ne revient pas');
},o);
const jobs=[()=>parcours({}),
 ()=>go('2026-11-29',{},LAIT,async p=>ko(await p.isVisible('#popoAsk'),'question avant 4 mois')),
 ()=>go('2026-06-28',{},LAIT,async p=>{await p.click('[data-popo=non]');await p.waitForTimeout(300);await p.reload();await p.waitForTimeout(900);ko(await p.isVisible('#popoAsk'),'la question revient')}),
 // allaitement, puis les deux ; une popote refusée ne compte pas comme un repas
 ()=>go('2026-06-28',{popo:'oui',feeding:'sein'},[['sei',100,{kind:'g',t_end:new Date('2026-12-20T13:40:00').toISOString()}],['rep',30,{kind:'diner',qty:'rien',name:'Carotte'}]],async p=>{ko((await txt(p,'#babyActs')).replace(/\s+/g,' ')!=='Tétée Popote Couche','sein');ko(/popote/.test(await txt(p,'#sinceTxt')),'popote refusée comptée');}),
 ()=>go('2026-06-28',{popo:'oui',feeding:'mixte'},LAIT,async p=>{ko((await txt(p,'#babyActs')).replace(/\s+/g,' ')!=='Tétée Biberon Popote Couche','mixte');await p.pic('b-mixte');await p.click('#alerts [data-open=feed]');ko((await txt(p,'#sheet .pick')).replace(/\s+/g,' ')!=='Tétée Biberon Popote','choix du repas')}),
 // un an passé : mode des grands, la liste reste
 ()=>go('2025-12-01',{popo:'oui'},[['rep',60*24*40,{kind:'diner',name:'Carotte, Riz'}],['rep',120,{kind:'diner',name:'pâtes, gâteau'}]],async p=>{ko(await p.isVisible('#babyActs')||await p.isVisible('#popoAsk'),'mode des grands');ko(!/Repas/.test(await txt(p,'#homeLog')),'repas');await p.click('.tabbar [data-tab=fiche]');await p.click('[data-fp=foods]');ko(!/2 aliments/.test(await txt(p,'#foodsPage')),'liste gardée '+await txt(p,'#foodsPage'))})];
if(SHOT)jobs.push(()=>parcours({scheme:'dark'}),()=>parcours({w:320}));
(async()=>{for(let i=0;i<jobs.length;i+=4)await Promise.all(jobs.slice(i,i+4).map(f=>f()))})();
