const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  const st=()=>p.evaluate(()=>({minis:[...document.querySelectorAll('#kidMinis .mini')].map(b=>b.textContent.trim()).join(','),opts:[...document.querySelectorAll('#feeding option')].map(o=>o.textContent).join(' / '),val:document.querySelector('#feeding').value,interval:getComputedStyle(document.querySelector('#interval').closest('label')).display}));
  await p.reg('bebe'); await p.selectOption('#stage','grand'); await p.waitForTimeout(200);
  console.log('kid default', await st());
  for (const v of ['repas','sein','mixte','bib']) { await p.selectOption('#feeding',v); await p.waitForTimeout(150); const s=await st(); console.log(v, s.minis); if(v==='repas'){await p.click('.tabbar [data-tab=home]'); await p.screenshot({path:SP+'/kf-repas.png'}); await p.click('#chrome [data-for=log]').catch(()=>{}); await p.click('.tabbar [data-tab=log]'); await p.click('#chrome [data-for=log]'); console.log(' pick', await p.evaluate(()=>[...document.querySelectorAll('[data-pick]')].map(b=>b.textContent).join(','))); console.log(' filters', await p.evaluate(()=>[...document.querySelectorAll('#filters button')].map(b=>b.textContent).join(','))); await p.click('#sheet [value=cancel]'); await p.click('.tabbar [data-tab=home]'); await p.reg('bebe'); } }
  await p.click('.tabbar [data-tab=home]'); await p.click('#kidMinis [data-open=bib]'); await p.waitForTimeout(150);
  console.log('lait dlg', await p.evaluate(()=>document.querySelector('#sheet h2').textContent+' '+[...document.querySelectorAll('[data-ml]')].map(b=>b.textContent).join(',')+' spit:'+!!document.querySelector('[data-sp]')));
  await p.click('#sheet [value=cancel]');
  await p.reg('bebe'); await p.selectOption('#feeding','repas'); await p.selectOption('#stage','bebe'); await p.waitForTimeout(200);
  console.log('back to bebe', await st(), await p.evaluate(()=>[...document.querySelectorAll('#babyActs .act')].map(b=>b.textContent).join(',')));
});
