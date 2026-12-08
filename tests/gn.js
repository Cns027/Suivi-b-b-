const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  await p.click('.tabbar [data-tab=charts]'); await p.waitForTimeout(300);
  console.log('list present?', await p.evaluate(()=>!!document.querySelector('#growthList')), 'charts', await p.locator('.gchart').count());
  await p.click('#editGrowth'); await p.click('.mlist [data-gro=g2]'); await p.fill('[name=weight]','3200'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(300);
  console.log('edit', await p.evaluate(()=>__db.growth.find(g=>g.id==='g2').weight_g));
  await p.click('#editGrowth'); await p.click('.mlist [data-gro=g1]'); await p.click('#sheet [value=del]'); await p.waitForTimeout(300);
  console.log('del', await p.evaluate(()=>__db.growth.map(g=>g.id).join(',')));
  await p.click('#editGrowth'); await p.click('.mlist [data-birthedit]'); await p.waitForTimeout(150); console.log('birth', await p.evaluate(()=>document.querySelector('#sheet').dataset.kind));
  await p.click('#sheet [value=cancel]'); await p.mouse.wheel(0,3000); await p.waitForTimeout(200);
  await p.screenshot({path:SP+'/gn.png'});
});
