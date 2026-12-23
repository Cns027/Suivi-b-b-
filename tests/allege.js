// Version allégée : pas de geste automatique des boutons, une seule page pour la couleur, crèche à part, semaine sans doublon, rendez-vous qu'on touche.
const SP=__dirname;const ko=(c,m)=>{if(c)throw new Error(m)};
require(SP+'/tf.js')(async p=>{
  p.setDefaultTimeout(6000);
  // les boutons restent calmes tant qu'on ne les touche pas (avant : un geste toutes les 3 à 6 s)
  await p.evaluate(()=>{window.__g=0;new MutationObserver(l=>{window.__g+=l.length}).observe(document.querySelector('#scrApp'),{subtree:true,attributes:true,attributeFilter:['class']});});
  await p.waitForTimeout(6600); ko(await p.evaluate(()=>[...document.querySelectorAll('.act>svg')].some(s=>s.getAttribute('class'))||window.__g>0),'un bouton bouge tout seul');
  const a=p.locator('#vHome .act:visible').first(); await a.click(); await p.waitForTimeout(300); ko(!await p.locator('#sheet .gico svg.wake').count(),'le geste au toucher a disparu'); await p.click('#sheet [value=cancel]');
  // couleur : dans Apparence seulement ; crèche : dans Compte et données
  await p.reg('bebe'); ko(await p.locator('[data-sp=bebe] .pals').count(),'couleur encore dans la page de l\'enfant');
  await p.click('.tabbar [data-tab=home]'); await p.reg('famille'); ko(/espace crèche/.test(await p.innerText('[data-sp=famille]')),'crèche encore dans Famille');
  await p.click('.tabbar [data-tab=home]'); await p.reg('compte'); await p.click('#createCreche'); ko(await p.textContent('#sheet h2')!=='Créer un espace crèche','accès crèche'); await p.click('#sheet [value=cancel]');
  // 7 derniers jours : ni « + Mesure », ni « Copier le résumé »
  await p.click('.tabbar [data-tab=charts]'); ko(!await p.isVisible('#addGrowth'),'+ Mesure absent de Croissance');
  await p.click('[data-sub=week]'); await p.waitForTimeout(400); ko(await p.isVisible('#addGrowth'),'+ Mesure sur la semaine');
  const w=await p.innerText('#subWeek'); ko(/Copier|bus par jour|Trait vertical/.test(w),'textes de la semaine'); ko(!/au biberon par jour/.test(w),'libellé du lait');
  await p.click('.tabbar [data-tab=home]'); await p.click('.tabbar [data-tab=charts]'); await p.waitForTimeout(200); ko(await p.isVisible('#addGrowth'),'+ Mesure revient sur la semaine');
  await p.click('[data-sub=gro]'); ko(!await p.isVisible('#addGrowth'),'+ Mesure ne revient pas'); await p.click('.tabbar [data-tab=log]'); ko(await p.isVisible('#addGrowth'),'+ Mesure dans le Journal');
  // Agenda : on touche la ligne pour modifier ou supprimer, avec Annuler
  await p.click('.tabbar [data-tab=rdv]'); const n=()=>p.locator('#rdvList .rl').count(), n0=await n(); ko(!n0||await p.locator('#rdvList .del').count(),'croix encore là');
  await p.locator('#rdvList .rl').first().click(); ko(await p.textContent('#sheet h2')!=='Modifier le rendez-vous','ouverture'); await p.fill('[name=place]','Clinique'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(400); ko(!/Clinique/.test(await p.innerText('#rdvList')),'modification');
  await p.locator('#rdvList .rl').first().click(); await p.click('#sheet [value=del]'); await p.waitForTimeout(400); ko(await n()!==n0-1,'suppression'); await p.click('#toast button'); await p.waitForTimeout(500); ko(await n()!==n0,'annulation');
});
