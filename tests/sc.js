const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  const m=()=>p.evaluate(()=>{const t=document.querySelector('.tabbar').getBoundingClientRect(),s=document.querySelector('#scrApp');return {tabTop:Math.round(t.top),tabBottom:Math.round(t.bottom),scrTop:Math.round(s.scrollTop),max:s.scrollHeight-s.clientHeight,winY:scrollY,bodyH:document.documentElement.scrollHeight}});
  console.log('start', await m());
  await p.mouse.move(200,400); await p.mouse.wheel(0,3000); await p.waitForTimeout(300);
  console.log('scrolled bottom', await m());
  const last=await p.evaluate(()=>{const li=[...document.querySelectorAll('#homeLog li')].pop().getBoundingClientRect();return Math.round(li.bottom)});
  console.log('last log item bottom (should be <= tabTop)', last);
  await p.screenshot({path:SP+'/sc-bottom.png'});
  await p.click('.tabbar [data-tab=log]'); await p.waitForTimeout(200);
  console.log('after tab change', await m(), 'fab', await p.evaluate(()=>Math.round(document.querySelector('#chrome [data-for=log]').getBoundingClientRect().bottom)));
  await p.mouse.wheel(0,2000); await p.waitForTimeout(200); console.log('log scrolled', await m());
  // second baby -> sticky babybar
  await p.click('.tabbar [data-tab=home]'); await p.click('#vHome .gear'); await p.click('#addBaby'); await p.fill('[name=bname]','Léa'); await p.click('#sheet button[value=ok]'); await p.waitForTimeout(400);
  await p.click('.tabbar [data-tab=home]'); await p.mouse.wheel(0,1500); await p.waitForTimeout(200);
  console.log('babybar top while scrolled', await p.evaluate(()=>Math.round(document.querySelector('#babyBar').getBoundingClientRect().top)), await m());
  await p.screenshot({path:SP+'/sc-baby.png'});
});
