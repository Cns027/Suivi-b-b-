// Courses & repas : planning, ce qui manque, liste de courses, à la maison, idées, courses faites.
const {chromium}=require('playwright');const fs=require('fs');const SP=__dirname;
(async()=>{const b=await chromium.launch();const errs=[];
const page=async(init,scheme)=>{const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,colorScheme:scheme||'light'});p.on('pageerror',e=>errs.push(e.message));if(init)await p.addInitScript(init);
 await p.route('**/vendor/supabase.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(SP+'/fake-cuisine.js','utf8')}));await p.route('**/sw.js',r=>r.fulfill({status:404,body:''}));
 await p.goto('http://localhost:8772/courses/');await p.waitForTimeout(600);return p};
const check=(c,m)=>{if(!c)errs.push('TEST '+m)};
const txt=(p,s)=>p.evaluate(s=>{const e=document.querySelector(s);return e?e.innerText:''},s);
try{
 let p=await page();
 // Repas : ce qui manque pour la bolognaise et l'omelette (pas Oignon, Œufs : à la maison ; pas Sel : base).
 let a=await txt(p,'.alert');console.log('alert',a.replace(/\n/g,' | '));
 check(/Il manque 7 ingrédients/.test(a),'7 manquants');check(!/Oignon|Œufs/.test(a),'oignon/oeufs à la maison');
 await p.screenshot({path:SP+'/courses-repas.png'});
 await p.click('[data-addmissing]');await p.waitForTimeout(200);
 check(/Tout est|déjà sur la liste/.test(await txt(p,'.alert')),'après ajout');console.log('badge',await txt(p,'#badge'));
 check(await txt(p,'#badge')==='9','badge 9');
 // Marquer mangé : propose ce qui est fini.
 await p.click('[data-eat]');await p.waitForTimeout(200);check(await p.evaluate(()=>document.querySelector('#dlg').open),'feuille fini');
 await p.click('#sheet [data-fin="Oignon"]');await p.click('#sheet [value=ok]');await p.waitForTimeout(200);
 check(__=await p.evaluate(()=>__db.cuisine_items.find(i=>i.key==='oignon').list),'oignon sur la liste');
 // Choisir un repas pour une case vide.
 await p.click('.meal.add[data-meal$="|souper"]');await p.waitForTimeout(150);await p.fill('#sheet [name=q]','carbonara');await p.waitForTimeout(100);
 await p.click('#sheet [data-pick="i:carbonara"]');await p.waitForTimeout(200);
 check((await txt(p,'#vRepas')).includes('Pâtes carbonara'),'carbonara planifiée');
 // Proposer des repas pour les cases vides.
 await p.click('#vRepas > button[data-fill]');await p.waitForTimeout(150);const nprop=await p.locator('#sheet [data-k]').count();console.log('propositions',nprop);
 await p.screenshot({path:SP+'/courses-propose.png'});await p.click('#sheet [value=ok]');await p.waitForTimeout(200);
 check(await p.evaluate(()=>__db.cuisine_meals.length)>=4+nprop-1,'repas proposés enregistrés');
 // Courses : cocher, terminer.
 await p.click('[data-tab=courses]');await p.waitForTimeout(150);await p.screenshot({path:SP+'/courses-liste.png',fullPage:true});
 await p.fill('#addListIn','yaourts');await p.press('#addListIn','Enter');await p.waitForTimeout(150);
 check(await p.evaluate(()=>__db.cuisine_items.some(i=>i.key==='yaourt'&&i.rayon==='frais'&&i.list)),'yaourts ajoutés au bon rayon');
 for(const k of ['banane','yaourt'])await p.click(`[data-cart="${await p.evaluate(k=>__db.cuisine_items.find(i=>i.key===k).id,k)}"]`);
 await p.waitForTimeout(150);await p.click('#finish');await p.fill('#sheet [name=store]','Delhaize');await p.fill('#sheet [name=total]','12,50');await p.click('#sheet [value=ok]');await p.waitForTimeout(300);
 const tr=await p.evaluate(()=>__db.cuisine_trips.find(t=>t.store==='Delhaize'));console.log('trip',JSON.stringify(tr&&{total:tr.total,items:tr.items}));
 check(tr&&tr.total===12.5&&tr.items.length===2,'courses enregistrées');
 check(await p.evaluate(()=>{const b=__db.cuisine_items.find(i=>i.key==='banane');return b.home&&!b.list}),'bananes à la maison');
 await p.click('#trips summary');await p.waitForTimeout(100);console.log('trips',(await txt(p,'#trips')).split('\n').slice(0,3).join(' | '));
 // Modifier un article : Entrée = Enregistrer (pas Supprimer).
 await p.click(`[data-edit="${await p.evaluate(()=>__db.cuisine_items.find(i=>i.key==='lange').id)}"]`);await p.fill('#sheet [name=qty]','taille 3');await p.press('#sheet [name=qty]','Enter');await p.waitForTimeout(150);
 check(await p.evaluate(()=>(__db.cuisine_items.find(i=>i.key==='lange')||{}).qty==='taille 3'),'quantité modifiée par Entrée');
 // À la maison : fini.
 await p.click('[data-tab=placard]');await p.waitForTimeout(150);await p.screenshot({path:SP+'/courses-maison.png',fullPage:true});
 await p.click(`[data-fini="${await p.evaluate(()=>__db.cuisine_items.find(i=>i.key==='lait').id)}"]`);await p.waitForTimeout(150);
 check(await p.evaluate(()=>__db.cuisine_items.find(i=>i.key==='lait').list),'lait fini → liste');
 await p.click('#vPlacard [data-have="Riz"]');await p.waitForTimeout(100);check(await p.evaluate(()=>__db.cuisine_items.some(i=>i.key==='riz'&&i.home)),'riz ajouté');
 // Idées : classement, planifier, recette maison.
 await p.click('[data-tab=idees]');await p.waitForTimeout(150);await p.screenshot({path:SP+'/courses-idees.png'});
 console.log('top idée',(await txt(p,'.idea h3')));
 await p.click('[data-is=diner]');await p.click('[data-if=rapide]');await p.waitForTimeout(100);console.log('rapides midi',await p.locator('.idea').count());
 await p.click('.idea [data-plan]');await p.waitForTimeout(100);await p.click('#sheet [value=ok]');await p.waitForTimeout(150);
 await p.click('[data-newrec]');await p.fill('#sheet [name=title]','lasagnes de mamie');await p.fill('#sheet [name=ing]','Haché\nFeuilles de lasagne\nBéchamel');await p.click('#sheet [value=ok]');await p.waitForTimeout(200);
 check(await p.evaluate(()=>__db.cuisine_recipes.some(r=>r.title==='Lasagnes de mamie'&&r.ingredients.length===3)),'recette maison');
 check((await txt(p,'#vIdees')).includes('Lasagnes de mamie'),'recette visible');
 // Déplacer un repas sur une case occupée : les deux sont échangés.
 await p.click('[data-tab=repas]');await p.waitForTimeout(150);
 const d0=await p.evaluate(()=>__db.cuisine_meals.find(m=>m.title==='Spaghetti bolognaise').day);
 await p.click(`[data-meal="${d0}|souper"]`);await p.waitForTimeout(100);await p.click('#sheet [data-ps=diner]');await p.click('#sheet [value=ok]');await p.waitForTimeout(200);
 const sw=await p.evaluate(d=>__db.cuisine_meals.filter(m=>m.day===d).map(m=>m.slot+':'+m.title).sort().join(' / '),d0);console.log('échange',sw);
 check(/diner:Spaghetti bolognaise/.test(sw),'déplacé au dîner');
 await p.screenshot({path:SP+'/courses-repas2.png',fullPage:true});
 await p.close();
 // Sombre, sans données, sans famille, sans session, hors ligne.
 p=await page(()=>{window.__vide=1},'dark');await p.screenshot({path:SP+'/courses-vide-sombre.png'});check((await txt(p,'.alert')).includes('Rien de prévu'),'vide');
 await p.click('[data-fill]');await p.waitForTimeout(100);check(await p.locator('#sheet [data-k]').count()>=13,'propositions semaine vide');await p.close();
 p=await page(()=>{window.__nofam=1});check(!(await p.locator('#nofam').isHidden()),'écran sans famille');await p.close();
 p=await page(()=>{window.__nosession=1});check(!(await p.locator('#auth').isHidden()),'écran connexion');await p.fill('#email','a@b.be');await p.fill('#pw','x');await p.click('#authBtn');await p.waitForTimeout(100);console.log('login',await txt(p,'#authMsg'));await p.screenshot({path:SP+'/courses-connexion.png'});await p.close();
}catch(e){errs.push('TEST '+e.message.split('\n')[0])}
console.log('errors',errs);await b.close()})();
