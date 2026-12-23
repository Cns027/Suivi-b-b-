// Nubi réagit aux besoins : un état par situation, la bulle explique pourquoi, les notes ont leur geste.
const tf=require('./tf.js');const bad=m=>{console.log('ÉCHEC',m);process.exitCode=1};
const SHOT=process.env.NUBI_SHOT;
// [état attendu, entrées [type, début en minutes avant maintenant, champs, fin], options]
const CAS=[
 ['joie',[['bib',60],['cou',30]]],['repu',[['bib',10],['cou',30]]],['faim',[['bib',170],['cou',30]]],['grandefaim',[['bib',200],['cou',30]]],
 ['couche',[['bib',60],['cou',250]]],['vitamine',[['bib',60],['cou',30]],{vit:1}],['fatigue',[['bib',60],['cou',30],['slp',300,{kind:'sieste'},180]]],
 ['dort',[['bib',60],['cou',300],['slp',20,{kind:'sieste'}]]],['reveil',[['bib',60],['cou',30],['slp',90,{kind:'sieste'},4]]],
 ['fievre',[['bib',200],['cou',30],['tmp',60,{c:38.7}]]],['bain',[['bib',60],['cou',30],['bai',5]]],['boit',[['cou',30],['sei',6,{kind:'g'}]],{sein:1}],
 ['joie',[['bib',700],['cou',800]]]];
const run=([etat,evs,o={}],i)=>tf(async p=>{
 const m=await p.$eval('#hNubi .nubi',e=>e.getAttribute('class'));if(!m.includes('m-'+etat)||!/ vif/.test(m))bad(`cas ${i} : attendu ${etat}, vu ${m}`);
 // version douce : hors sommeil, tétée, bain et calme plat, seuls la respiration et le clignement continuent
 const sf=await p.$eval('#hNubi',e=>e.getAnimations({subtree:true}).filter(a=>a.effect.getTiming().iterations===Infinity).map(a=>a.animationName).filter(n=>!/^(d-souffle|n-cligne)$/.test(n)));
 if(sf.length&&!/^(dort|boit|bain|joie)$/.test(etat))bad('geste sans fin '+etat+' : '+sf);
 const vite=await p.$eval('#hNubi',e=>e.getAnimations({subtree:true}).filter(a=>a.effect.getTiming().duration<1000&&a.effect.getTiming().iterations>1).length);if(vite)bad('geste trop rapide '+etat);
 await p.evaluate(()=>{document.querySelector('#toast').hidden=true});
 if(SHOT)await p.screenshot({path:`${SHOT}/h-${i}-${etat}.png`,clip:{x:0,y:0,width:390,height:300}});
 await p.click('#hNubi');if(!/m-rire/.test(await p.$eval('#hNubi .nubi',e=>e.getAttribute('class'))))bad('pas de rire '+etat);
 const t=await p.textContent('#toastTxt')+' | '+await p.textContent('#toastSub');console.log(etat,'→',t);
 if(!(await p.$eval('#toastNubi .nubi',e=>e.getAttribute('class'))).includes('m-'+etat))bad('bulle '+etat);if(/undefined|NaN|Invalid/.test(t))bad('texte '+t);
 if(SHOT)await p.screenshot({path:`${SHOT}/t-${i}-${etat}.png`});
 await p.waitForTimeout(2600);if(!(await p.$eval('#hNubi .nubi',e=>e.getAttribute('class'))).includes('m-'+etat))bad('ne revient pas à '+etat);
 if(etat==='vitamine'){ // un oubli de vitamine ne tourne pas en boucle
  const vu=()=>p.$eval('#hNubi .nubi',e=>e.getAttribute('class'));
  await p.clock.fastForward(9000);await p.waitForTimeout(400);if(!/m-joie/.test(await vu()))bad('la vitamine doit s\'arrêter : '+await vu());
  if(!/Vitamine D/.test(await p.textContent('#vHome .alerts')))bad('le rappel doit rester dans À faire');
  await p.click('#hNubi');if(!/Vitamine D/.test(await p.textContent('#toastSub')))bad('touché, Nubi rappelle la vitamine');await p.waitForTimeout(2700);if(!/m-joie/.test(await vu()))bad('après le toucher '+await vu());
  await p.click('.tabbar [data-tab=log]');await p.click('.tabbar [data-tab=home]');await p.waitForTimeout(200);if(!/m-joie/.test(await vu()))bad('pas de reprise en changeant d\'onglet');
  await p.clock.fastForward(61*6e4);await p.waitForTimeout(500);if(!/m-vitamine/.test(await vu()))bad('rappel une heure après : '+await vu());
 }
 if(i===0){ // les gestes quand on note
  const vu=async(q,l)=>{const c=await p.$eval('#toastNubi .nubi',e=>e.getAttribute('class'));if(!c.includes('m-'+q))bad(l+' : '+c)};
  await p.click('#babyActs [data-open=bib]');await p.click('#sheet [value=ok]');await p.waitForTimeout(400);await vu('boit','biberon noté');
  await p.waitForTimeout(500);if(!/m-repu/.test(await p.$eval('#hNubi .nubi',e=>e.getAttribute('class'))))bad('repu après le biberon');
  await p.click('#babyMinis [data-open=bai]');await p.click('#sheet [value=ok]');await p.waitForTimeout(400);await vu('bain','bain noté');
  const ids=await p.$$eval('.nubi [id]',l=>l.map(e=>e.id));if(new Set(ids).size!==ids.length)bad('identifiants en double');
 }
},{clock:'2026-12-20T15:10:00',init:`(()=>{const E=${JSON.stringify(evs)},O=${JSON.stringify(o)};let d;Object.defineProperty(window,'__db',{get:()=>d,set(v){d=v;const b=(d.babies||[])[0],bid=b&&b.id,n=Date.now();d.events=E.map(([type,m,x,f],k)=>({id:'n'+k,baby_id:bid,type,t:new Date(n-m*6e4).toISOString(),t_end:f==null?null:new Date(n-f*6e4).toISOString(),ml:type==='bib'?90:null,kind:type==='cou'?'pipi':null,note:null,created_by:'u1',...x}));
 for(const q of [...(d.babies||[]),...d.family])if(q.settings){q.settings.interval=3;q.settings.feeding=O.sein?'sein':'bib';if(!O.vit)q.settings.reminders=[]}}})})()`});
(async()=>{for(let i=0;i<CAS.length;i+=5)await Promise.all(CAS.slice(i,i+5).map((c,k)=>run(c,i+k)))})();
