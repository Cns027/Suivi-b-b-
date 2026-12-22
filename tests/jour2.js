// Parents : relier son enfant à la crèche avec le code parents (mauvais code refusé), puis ne plus recevoir.
const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  await p.evaluate(()=>{for(const k of ['fam','creche'])localStorage.setItem('tuto:'+k+':u1','vu')});
  await p.evaluate(()=>document.querySelector('#babyBar [data-bid="b1"]')?.click()); await p.waitForTimeout(500);
  if(await p.isVisible('#crecheDay'))throw new Error('carte crèche sans lien');
  await p.click('.tabbar [data-tab=fiche]'); await p.waitForTimeout(400); await p.click('#vFiche [data-fp=creche]'); await p.waitForTimeout(150);
  await p.click('[data-clinkopen]'); await p.waitForTimeout(300);
  await p.fill('#sheet [name=pcode]','FAUX-000000'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(500);
  console.log('faux', await p.textContent('#toastTxt')); if(!/incorrect/.test(await p.textContent('#toastTxt')))throw new Error('mauvais code accepté');
  await p.click('[data-clinkopen]'); await p.waitForTimeout(300);
  await p.fill('#sheet [name=pcode]','eli-test23'); await p.screenshot({path:SP+'/jour2-code.png'}); await p.click('#sheet [value=ok]'); await p.waitForTimeout(600);
  const fc=await p.innerText('#crecheLink'); console.log('relié', /Les Lapins/.test(fc));
  if(!/relié·e à Les Lapins/.test(fc))throw new Error('lien non fait');
  await p.click('[data-cunlink]'); await p.waitForTimeout(500);
  if(/relié·e/.test(await p.innerText('#crecheLink')))throw new Error('lien non retiré');
  if(await p.evaluate(()=>window.__db.creche_links.length))throw new Error('lien encore en base');
},{creche:'C',clink:'code'});
