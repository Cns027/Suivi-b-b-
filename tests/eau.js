const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  await p.reg('bebe'); await p.selectOption('#stage','grand'); await p.selectOption('#feeding','repas'); await p.waitForTimeout(200); await p.click('.tabbar [data-tab=home]');
  console.log('minis', await p.evaluate(()=>[...document.querySelectorAll('#kidMinis .mini')].map(b=>b.textContent.trim()).join(',')));
  await p.click('#kidMinis [data-open=eau]'); await p.click('[data-ml="150"]'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(300);
  await p.click('#kidMinis [data-open=eau]'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(300);
  await p.click('#kidMinis [data-open=col]'); console.log('col preset', await p.evaluate(()=>document.querySelector('[data-mk][aria-pressed=true]').textContent)); await p.fill('[name=food]','banane'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(300);
  await p.click('.big-only [data-open=rep]'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(300);
  console.log(await p.evaluate(()=>({line:document.querySelector('#kidLine').hidden?'(caché)':document.querySelector('#kidLine').textContent,stats:[...document.querySelectorAll('.stat')].map(x=>x.innerText.replace('\n',' ')).join(' | '),log:[...document.querySelectorAll('#homeLog li .d')].slice(0,4).map(x=>x.textContent).join(' / ')})));
  await p.screenshot({path:SP+'/eau-home.png'});
  await p.click('.tabbar [data-tab=log]'); await p.waitForTimeout(200);
  console.log('dstats', await p.evaluate(()=>document.querySelector('#dStats').innerText.replace(/\n/g,' | ')), '| filters', await p.evaluate(()=>[...document.querySelectorAll('#filters button')].map(b=>b.textContent).join(',')));
  await p.click('.tabbar [data-tab=charts]'); await p.click('[data-sub=week]'); await p.waitForTimeout(400);
  console.log('week', await p.evaluate(()=>[...document.querySelectorAll('#wkCharts h3')].map(h=>h.textContent).join(',')));
  console.log('txt', await p.evaluate(()=>weekText().split('\n').pop()));
});
