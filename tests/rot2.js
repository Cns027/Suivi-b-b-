const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  const vis=()=>p.evaluate(()=>[...document.querySelectorAll('#chrome [data-for]')].filter(f=>f.offsetParent||getComputedStyle(f).display!=='none').map(f=>f.dataset.for+':'+(f.id||f.className)).join(' '));
  console.log('home', await vis());
  await p.setViewportSize({width:844,height:390});
  for (const t of ['log','charts','rdv','fiche','home']) { await p.click(`.tabbar [data-tab=${t}]`); await p.waitForTimeout(150); console.log(t, await p.evaluate(()=>document.querySelector('.tabbar [aria-current]').dataset.tab), await vis()); }
  await p.click('.gear'); await p.waitForTimeout(150); console.log('set', await vis());
  await p.click('.tabbar [data-tab=log]'); await p.click('#chrome [data-for=log]'); await p.waitForTimeout(200); console.log('dlg', await p.evaluate(()=>document.querySelector('#dlg').open));
});
