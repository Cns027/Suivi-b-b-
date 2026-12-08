const SP=__dirname; const out=process.argv[2]||'bulle';
require(SP+'/tf.js')(async p=>{ await p.click('#apInfo'); await p.waitForTimeout(400);
 const r=await p.evaluate(()=>{const b=document.getElementById('apSub').getBoundingClientRect();const a=document.querySelector('#babyActs .act').getBoundingClientRect(),x=a.left+a.width/2,y=Math.min(b.bottom,a.bottom)-8;const top=document.elementFromPoint(x,y);return 'bulle '+Math.round(b.top)+'-'+Math.round(b.bottom)+' · au-dessus: '+(top.closest('#apSub')?'la bulle':top.className||top.tagName)});
 if(!/la bulle/.test(r)) throw new Error('bulle cachée : '+r); console.log(r); await p.screenshot({path:SP+'/'+out+'.png',clip:{x:0,y:150,width:390,height:420}}); });
