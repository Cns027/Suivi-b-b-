// Sauvegardes : date de la dernière copie, liste des notes effacées, choix, récupération, rien à récupérer, échec.
const tf=require('./tf.js');const ko=(c,m)=>{if(c)throw new Error(m)};const SHOT=process.env.SV_SHOT;
const D=`window.__deleted=[['babies','z1',{name:'Zoé',family_id:1,sort:9,profile:{birthDate:'2026-09-01'},settings:{},created_at:'2026-11-29'},41],['events','z2',{t:'2026-12-19T09:10:00Z',type:'bib',ml:150}],['events','z3',{t:'2026-12-18T11:30:00Z',type:'rep',kind:'diner',qty:'bien',name:'Carotte, Pomme de terre'}],['events','z4',{t:'2026-12-18T07:00:00Z',type:'cou',kind:'pipi',note:'<b>dehors</b> pendant la promenade'}],['milestones','z5',{on_date:'2026-12-15',title:'Premier rire'}],['appointments','z6',{at:'2026-12-22T13:00:00Z',kind:'pediatre',title:'Contrôle'}],['growth','z7',{measured_on:'2026-12-10',weight_g:6100,length_cm:62.5}],['vaccines','z8',{given_on:'2026-12-08',name:'Hexavalent'}],['questions','z9',{text:'Quand donner du poisson ?',created_at:'2026-12-08'}]].map(([tbl,id,r,n])=>({tbl,id,vu:'2026-12-19',n,rec:{id,created_by:'u1',...(tbl==='babies'?{}:{baby_id:'b1'}),...r}}));`;
const go=(init,fn,o={})=>tf(async p=>{p.setDefaultTimeout(6000);if(o.w)await p.setViewportSize({width:o.w,height:700});p.pic=async n=>{if(SHOT){await p.waitForTimeout(500);if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth||document.querySelector('#sheet').scrollWidth>document.querySelector('#sheet').clientWidth))console.log('DÉBORDE',n);await p.screenshot({path:SHOT+'/'+n+(o.w||'')+(o.scheme||'')+'.png'})}};await p.reg('compte');await p.waitForTimeout(300);await fn(p)},{clock:'2026-12-20T15:10:00',init,scheme:o.scheme||'light'});
const tout=o=>go(D,async p=>{
  ko(!/Dernière copie : cette nuit à 03:40/.test(await p.innerText('#bkBox')),'date '+await p.innerText('#bkBox')); await p.pic('1-reglages');
  await p.click('#delOpen'); await p.waitForSelector('.dels li'); const L=(await p.$$eval('.dels li',a=>a.map(x=>x.innerText.replace(/\s+/g,' ').trim())));
  ko(L.length!==9,'lignes '+L.length); for(const [i,r] of [[0,/Zoé fiche et suivi, 41 notes/],[1,/Biberon 150 ml.*sam\. 19 déc\. à \d\d:10/],[2,/carotte, pomme de terre · bien mangé|Carotte, Pomme de terre/i],[3,/<b>dehors<\/b> pendant/],[4,/Première fois Premier rire/],[5,/Pédiatre · Contrôle/],[6,/6.100 g · 62,5 cm/],[7,/Vaccin Hexavalent/],[8,/Quand donner/]])ko(!r.test(L[i]),'ligne '+i+' : '+L[i]);
  ko(await p.$$eval('.dels use',u=>u.some(x=>!document.querySelector(x.getAttribute('href')))),'icône manquante'); ko(!await p.isDisabled('#delOk'),'bouton actif sans choix'); await p.pic('2-liste');
  await p.click('.dels li:nth-child(2) label'); await p.click('.dels li:nth-child(5) label'); ko(await p.innerText('#delOk')!=='Récupérer (2)','compteur'); await p.pic('3-choix');
  await p.click('#delOk'); await p.waitForTimeout(900); ko(!/2 notes récupérées/.test(await p.innerText('#toastTxt')),'bulle '+await p.innerText('#toastTxt')); await p.pic('4-fait');
  ko(await p.evaluate(()=>window.__db.events.filter(e=>e.id==='z2').length+window.__db.milestones.filter(e=>e.id==='z5').length)!==2,'pas remis'); ko(!await p.isVisible('#bkBox'),'page quittée');
  // tout cocher : le reste, bébé compris
  await p.click('#delOpen'); await p.waitForSelector('.dels li'); await p.click('#delAll'); ko(await p.innerText('#delOk')!=='Récupérer (7)','tout cocher'); await p.click('#delOk'); await p.waitForTimeout(900);
  ko(!await p.evaluate(()=>window.__db.babies.some(b=>b.id==='z1')),'bébé pas remis'); await p.click('.tabbar [data-tab=home]'); ko(!/Zoé/.test(await p.innerText('#scrApp')),'bébé absent de la barre');
},o);
const jobs=[()=>tout({}),
 ()=>go('',async p=>{await p.click('#delOpen');await p.waitForTimeout(400);ko(!/Rien à récupérer/.test(await p.innerText('#sheet')),'vide');await p.pic('5-vide');await p.click('#sheet [value=cancel]')}),
 // annuler ne remet rien
 ()=>go(D,async p=>{await p.click('#delOpen');await p.waitForSelector('.dels li');await p.click('.dels li:nth-child(2) label');await p.click('#sheet [value=cancel]');await p.waitForTimeout(300);ko(await p.evaluate(()=>window.__rpc.some(r=>r[0]==='restore_items')),'annuler récupère')})];
if(SHOT)jobs.push(()=>tout({scheme:'dark'}),()=>tout({w:320}));
(async()=>{for(let i=0;i<jobs.length;i+=5)await Promise.all(jobs.slice(i,i+5).map(f=>f()))})();
