// Agenda : liste « À venir », au plus 4 rendez-vous après le prochain, rangés par mois.
const SP=__dirname;const ko=m=>{throw new Error(m)};
const RD=[['2026-12-10T10:00','pediatre','Déjà passé','Cabinet'],['2027-01-08T10:30','pediatre','Dr Dupont','Cabinet'],['2027-01-26T14:00','vaccin','Vaccins 8 semaines','Consultation ONE'],['2027-02-23T14:00','vaccin','','Consultation ONE'],['2027-03-05T09:15','pediatre','Contrôle des 3 mois','Cabinet'],['2027-03-23T14:00','vaccin','Vaccins 16 semaines',''],['2027-06-04T11:00','pediatre','Contrôle <b>6 mois</b>','Cabinet']];
require(SP+'/tf.js')(async p=>{
  const put=async l=>{await p.evaluate(l=>{const d=window.__db;d.appointments.length=0;l.forEach((r,i)=>d.appointments.push({id:'z'+i,baby_id:d.babies[0].id,at:new Date(r[0]).toISOString(),kind:r[1],title:r[2]||null,place:r[3]||null}));window.__live.emit('appointments',{})},l);await p.clock.runFor(500);await p.waitForTimeout(300)};
  await p.click('.tabbar [data-tab=rdv]');await put(RD);
  const t=await p.locator('#upRdv').innerText();console.log(t.replace(/\n+/g,' | '));
  if(await p.locator('#upRdv [data-rdv]').count()!==4)ko('il faut 4 rendez-vous');
  if(/Dupont|passé|6 mois/.test(t))ko('un rendez-vous en trop');
  if((await p.locator('#upRdv h3').allInnerTexts()).join().toLowerCase()!=='janvier 2027,février 2027,mars 2027')ko('mois mal rangés');
  if(!/Vaccin\n14:00 · Consultation ONE/.test(t))ko('sans précision, le type sert de titre');
  await p.screenshot({path:SP+'/agenda.png'});
  // toucher un rendez-vous l'ouvre
  await p.locator('#upRdv [data-rdv]').nth(2).click();await p.waitForTimeout(200);
  if(await p.inputValue('#sheet [name=title]')!=='Contrôle des 3 mois')ko('mauvais rendez-vous ouvert');
  await p.click('#sheet [value=cancel]');
  // un titre ne peut pas injecter du HTML
  await put(RD.slice(5));if(await p.locator('#upRdv .w b b').count())ko('titre non échappé');
  if(!/<b>6 mois/.test(await p.locator('#upRdv').innerText()))ko('titre mal affiché');
  // un seul rendez-vous à venir, ou aucun : pas de liste vide
  await put(RD.slice(0,2));if(await p.locator('#upRdv').isVisible())ko('liste affichée pour un seul rendez-vous');
  await put([]);if(await p.locator('#upRdv').isVisible())ko('liste affichée sans rendez-vous');
},{clock:'2026-12-31T10:00:00',nosw:true});
