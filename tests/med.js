// mesure : l'icône du médicament reste dans son cadre pendant toute l'animation (bouton, fenêtre, journal)
const SP=__dirname;require(SP+'/tf.js')(async p=>{
  const check=async(sel,frameSel)=>{let worst=0;for(let i=0;i<14;i++){const r=await p.evaluate(([s,f])=>{const ic=document.querySelector(s),fr=ic&&ic.closest(f);if(!ic||!fr)return null;const a=ic.getBoundingClientRect(),b=fr.getBoundingClientRect();return Math.max(b.left-a.left,a.right-b.right,b.top-a.top,a.bottom-b.bottom)},[sel,frameSel]);if(r!==null)worst=Math.max(worst,r);await p.waitForTimeout(50)}return worst.toFixed(1)};
  await p.evaluate(()=>document.querySelector('#scrApp').scrollTo(0,640));await p.waitForTimeout(300);
  const b=await p.locator('#babyMinis .a-med').boundingBox();await p.mouse.move(b.x+b.width/2,b.y+b.height/2);await p.mouse.down();
  console.log('bouton: dépasse de', await check('#babyMinis .a-med svg','.a-med'),'px');await p.mouse.up();await p.waitForTimeout(200);
  console.log('fenêtre: dépasse de', await check('#sheet .gico svg','.gico'),'px');
});
