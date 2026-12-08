const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  await p.click('.tabbar [data-tab=charts]'); await p.waitForTimeout(300);
  await p.screenshot({path:SP+'/ge-fabs.png'});
  await p.click('#editGrowth'); await p.waitForTimeout(150);
  console.log('choices', await p.evaluate(()=>[...document.querySelectorAll('.mlist button')].map(b=>b.innerText.replace(/\n/g,' ')).join(' || ')));
  await p.screenshot({path:SP+'/ge-list.png'});
  await p.click('.mlist [data-gro=g1]'); await p.waitForTimeout(150);
  console.log('opened', await p.evaluate(()=>document.querySelector('#sheet h2').textContent));
  await p.click('#sheet [value=del]'); await p.waitForTimeout(300);
  console.log('db', await p.evaluate(()=>__db.growth.map(g=>g.id).join(',')));
  await p.click('[data-sub=week]'); await p.waitForTimeout(200);
  console.log('fabs visible on week tab?', await p.isVisible('#editGrowth'));
});
