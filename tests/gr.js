const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  await p.reg('bebe'); await p.selectOption('#stage','grand'); await p.waitForTimeout(300);
  await p.click('.tabbar [data-tab=home]');
  // repas
  await p.click('.big-only [data-open=rep]'); await p.click('[data-q=tout]'); await p.fill('[name=food]','pâtes'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(400);
  // pot accident + pipi
  await p.click('.big-only [data-open=pot]'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(300);
  await p.click('.big-only [data-open=pot]'); await p.click('[data-pk=acc]'); await p.click('#sheet [value=ok]'); await p.waitForTimeout(300);
  // sieste terminée
  await p.click('.big-only [data-open=slp]'); await p.click('[data-sk=sieste]');
  const now=new Date(); const t0=new Date(now-90*60000), t1=new Date(now-10*60000); const f=d=>String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
  await p.fill('[name=t]',f(t0)); await p.fill('[name=tend]',f(t1)); await p.click('#sheet [value=ok]'); await p.waitForTimeout(400);
  console.log(await p.evaluate(()=>({big:document.body.classList.contains('kid'),stats:[...document.querySelectorAll('.stat')].map(x=>x.innerText.replace('\n',' ')),since:document.querySelector('#since').textContent+' '+document.querySelector('#sinceTxt').textContent,appert:document.querySelector('#appert').hidden,alerts:[...document.querySelectorAll('#alerts .alert span')].map(x=>x.textContent)})));
  await p.screenshot({path:SP+'/gr-home.png'});
  // ongoing sleep (fake already has one) -> wake
  const w=await p.$('[data-wake]'); if(w){await w.click(); await p.waitForTimeout(400)}
  console.log('after wake alerts', await p.evaluate(()=>[...document.querySelectorAll('#alerts .alert span')].map(x=>x.textContent)));
  await p.click('.tabbar [data-tab=log]'); await p.waitForTimeout(300);
  console.log('filters', await p.evaluate(()=>[...document.querySelectorAll('#filters button')].map(b=>b.textContent).join(',')), await p.evaluate(()=>document.querySelector('#dStats').innerText));
  await p.screenshot({path:SP+'/gr-log.png'});
  await p.click('#chrome [data-for=log]'); await p.waitForTimeout(200); await p.screenshot({path:SP+'/gr-pick.png'}); await p.click('#sheet [value=cancel]');
  await p.click('.tabbar [data-tab=charts]'); await p.click('[data-sub=week]'); await p.waitForTimeout(500);
  console.log('week', await p.evaluate(()=>document.querySelector('#wkAvg').innerText.replace(/\n/g,' ')+' | '+[...document.querySelectorAll('#wkCharts h3')].map(h=>h.textContent).join(',')));
  await p.screenshot({path:SP+'/gr-week.png',fullPage:true});
  console.log('db', await p.evaluate(()=>__db.events.filter(e=>['rep','pot','slp'].includes(e.type)).slice(-5).map(e=>[e.type,e.kind,e.qty,e.name,!!e.t_end].join('/'))), await p.evaluate(()=>JSON.stringify(__db.babies[0].settings.stage)));
});
