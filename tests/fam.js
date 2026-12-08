const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  await p.reg('famille'); await p.waitForTimeout(400);
  await p.evaluate(()=>document.getElementById('memList').scrollIntoView({block:'center'})); await p.waitForTimeout(300);
  console.log('liste', await p.$$eval('#memList li', l=>l.map(x=>x.textContent.trim()).join(' | ')));
  await p.screenshot({path:SP+'/fam1.png'});
  await p.click('[data-rmmem=u2]'); await p.waitForTimeout(300);
  await p.screenshot({path:SP+'/fam2.png'});
  await p.click('#sheet [value=ok]'); await p.waitForTimeout(600);
  console.log('rpc', await p.evaluate(()=>JSON.stringify(window.__rpc.filter(r=>r[0]!=='touch_seen'))));
  console.log('après', await p.$$eval('#memList li', l=>l.map(x=>x.textContent.trim()).join(' | ')), 'code', await p.textContent('#famCode'));
  await p.click('#newCode'); await p.waitForTimeout(300); await p.click('#sheet [value=ok]'); await p.waitForTimeout(400);
  console.log('toast', await p.evaluate(()=>document.querySelector('#toast').textContent));
});
