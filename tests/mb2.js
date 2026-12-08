const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  await p.click('.gear'); await p.click('#addBaby');
  await p.fill('[name=bname]','Léa'); await p.fill('[name=birthDate]','2026-11-20'); await p.selectOption('[name=sex]','F');
  await p.click('#sheet button[value=ok]'); await p.waitForTimeout(400);
  // pesée pour Léa
  await p.click('.tabbar [data-tab=charts]'); await p.waitForTimeout(300);
  await p.click('#addGrowth'); await p.fill('[name=weight]','3600'); await p.fill('[name=length]','52'); await p.click('#sheet button[value=ok]'); await p.waitForTimeout(600);
  console.log('note:', await p.evaluate(()=>[...document.querySelectorAll('#growthCharts .note')].map(n=>n.innerText).join(' | ').slice(0,300)));
  await p.screenshot({path:SP+'/mb2-girl.png',fullPage:true});
  await p.click('.tabbar [data-tab=fiche]'); await p.waitForTimeout(300);
  console.log('fiche:', await p.evaluate(()=>document.querySelector('#ficheCard').innerText.slice(0,150)));
  // suppression
  await p.click('.tabbar [data-tab=home]'); await p.click('.gear'); await p.waitForTimeout(200);
  const lea = await p.evaluate(()=>__db.babies.find(b=>b.name==='Léa').id);
  await p.click(`[data-bdel="${lea}"]`); await p.waitForTimeout(200);
  console.log('disabled before', await p.isDisabled('#sheet [value=ok]'));
  await p.fill('[name=confirm]','léa'); 
  console.log('disabled after', await p.isDisabled('#sheet [value=ok]'));
  await p.screenshot({path:SP+'/mb2-del.png'});
  await p.click('#sheet [value=ok]'); await p.waitForTimeout(500);
  console.log(await p.evaluate(()=>({babies:__db.babies.length,bar:!document.querySelector('#babyBar').hidden,title:document.querySelector('#title').textContent,bid:localStorage.getItem('bid')})));
});
