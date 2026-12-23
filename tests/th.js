const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  p.setDefaultTimeout(6000);
  await p.reg('bebe'); await p.selectOption('#stage','grand'); await p.selectOption('#feeding','mixte'); await p.waitForTimeout(200);
  await p.click('.tabbar [data-tab=home]'); await p.reg('apparence'); await p.click('#pals [data-pal=ocean]'); await p.waitForTimeout(100);
  console.log('pal', await p.evaluate(()=>[document.documentElement.dataset.pal, getComputedStyle(document.body).backgroundColor, document.querySelector('meta[name=theme-color]').content]));
  await p.screenshot({path:SP+'/th-set.png'});
  await p.click('.tabbar [data-tab=home]'); await p.waitForTimeout(150);
  console.log('minis', await p.evaluate(()=>[...document.querySelectorAll('#kidMinis .mini')].map(b=>b.textContent.trim()).join(',')));
  await p.screenshot({path:SP+'/th-home-ocean.png'});
  await p.click('#kidMinis [data-open=more]'); await p.waitForTimeout(150);
  console.log('more', await p.evaluate(()=>[...document.querySelectorAll('[data-pick]')].map(b=>b.textContent).join(',')));
  await p.click('[data-pick=tmp]'); await p.waitForTimeout(150); console.log('opened', await p.evaluate(()=>document.querySelector('#sheet h2').textContent)); await p.click('#sheet [value=cancel]');
  await p.click('.tabbar [data-tab=log]'); await p.click('#chrome [data-for=log]'); await p.waitForTimeout(150);
  console.log('pick', await p.evaluate(()=>[...document.querySelectorAll('.pick [data-pick]')].map(b=>b.textContent).join(',')+' || autres: '+[...document.querySelectorAll('.more [data-pick]')].map(b=>b.textContent).join(',')));
  await p.screenshot({path:SP+'/th-pick.png'}); await p.click('#sheet [value=cancel]');
  console.log('filters', await p.evaluate(()=>[...document.querySelectorAll('#filters button')].map(b=>b.textContent).join(',')));
  for (const k of ['lavande','peche','miel','rose','sauge']) { await p.click('.tabbar [data-tab=home]'); await p.reg('apparence'); await p.click(`#pals [data-pal=${k}]`); await p.waitForTimeout(100); const g=await p.evaluate(()=>document.documentElement.dataset.pal||'sauge'); if(g!==k) throw new Error('palette '+k+' : '+g); await p.click('.tabbar [data-tab=home]'); await p.screenshot({path:SP+`/th-${k}.png`,clip:{x:0,y:0,width:390,height:420}}) }
  await p.reg('apparence'); await p.click('#pals [data-pal=peche]'); await p.click('.tabbar [data-tab=home]'); await p.reg('apparence'); await p.click('#modes [data-mode=dark]'); await p.click('.tabbar [data-tab=home]'); await p.waitForTimeout(100); await p.screenshot({path:SP+'/th-peche-dark.png',clip:{x:0,y:0,width:390,height:620}});
  await p.reload(); await p.waitForTimeout(800); console.log('after reload', await p.evaluate(()=>[document.documentElement.dataset.pal,document.documentElement.dataset.theme]));
});
