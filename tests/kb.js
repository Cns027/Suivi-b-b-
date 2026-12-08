const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  const home=()=>p.evaluate(()=>({grand:[...document.querySelectorAll('#kidActs .act')].map(b=>b.textContent.trim()).join(','),petits:[...document.querySelectorAll('#kidMinis .mini')].map(b=>b.textContent.trim()).join(',')}));
  await p.reg('bebe'); await p.selectOption('#stage','grand'); await p.waitForTimeout(300);
  console.log('chips', await p.evaluate(()=>[...document.querySelectorAll('#kidBtns .chip')].map(c=>c.textContent+(c.getAttribute('aria-pressed')==='true'?'✓':'')).join(' ')));
  await p.evaluate(()=>document.getElementById('kidBtns').scrollIntoView({block:'center'}));await p.waitForTimeout(200);
  await p.screenshot({path:SP+'/kb-set.png'});
  await p.click('.tabbar [data-tab=home]'); await p.waitForTimeout(300); console.log('défaut', await home());
  await p.reg('bebe'); await p.waitForTimeout(300);
  await p.click('[data-kidbtn=pot]'); await p.click('[data-kidbtn=col]'); await p.click('[data-kidbtn=tmp]'); await p.waitForTimeout(300);
  console.log('db kidShow', await p.evaluate(()=>JSON.stringify(__db.babies[0].settings.kidShow)));
  await p.click('.tabbar [data-tab=home]'); await p.waitForTimeout(300); console.log('après choix', await home());
  await p.evaluate(()=>document.querySelector('#scrApp').scrollTo(0,560));await p.waitForTimeout(300);
  await p.screenshot({path:SP+'/kb-home.png'});
  await p.click('#kidMinis [data-open=more]'); await p.waitForTimeout(400);
  console.log('Plus', await p.evaluate(()=>[...document.querySelectorAll('#sheet [data-pick]')].map(b=>b.textContent.trim()).join(',')));
  await p.click('#sheet [value=cancel]'); await p.waitForTimeout(200);
  // tout masquer sauf repas
  await p.reg('bebe'); await p.waitForTimeout(300);
  for (const k of ['slp','cou','eau','bib','sei','tmp']) { const c=await p.$(`[data-kidbtn=${k}][aria-pressed=true]`); if(c) await c.click() }
  await p.click('.tabbar [data-tab=home]'); await p.waitForTimeout(300); console.log('juste repas', await home());
});
