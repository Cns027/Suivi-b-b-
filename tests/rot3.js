const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  for (const [w,h] of [[844,390],[390,844],[844,390],[390,844]]) {
    await p.setViewportSize({width:w,height:h}); await p.waitForTimeout(1400);
    const r=await p.evaluate(()=>[...document.querySelectorAll('.tabbar button')].map(b=>{const q=b.getBoundingClientRect();const e=document.elementFromPoint(q.x+q.width/2,q.y+q.height/2);return e&&e.closest('.tabbar')?1:0}).join(''));
    await p.click('.tabbar [data-tab=charts]'); await p.click('#editGrowth'); const o=await p.evaluate(()=>dlg.open); await p.keyboard.press('Escape'); await p.click('.tabbar [data-tab=home]');
    console.log(w,h,r,o, await p.evaluate(()=>document.querySelector('meta[name=viewport]').content));
  }
});
