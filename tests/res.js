const SP=__dirname;
require(SP+'/tf.js')(async p=>{
  await p.click('[data-tab=fiche]'); await p.waitForTimeout(500);
  await p.click('#vFiche [data-resume]'); await p.waitForTimeout(1200);
  await p.screenshot({path:SP+'/res1.png'});
  await p.evaluate(()=>document.getElementById('resume').scrollTo(0,700)); await p.waitForTimeout(300);
  await p.screenshot({path:SP+'/res2.png'});
  await p.click('[data-days="7"]'); await p.waitForTimeout(800);
  console.log('rows7', await p.$$eval('#resDoc table:first-of-type tbody tr', r=>r.length));
  await p.emulateMedia({media:'print'}); await p.pdf({path:SP+'/resume.pdf',format:'A4',margin:{top:'14mm',bottom:'14mm',left:'12mm',right:'12mm'}});
  await p.emulateMedia({media:'screen'});
  await p.click('#resClose'); await p.waitForTimeout(200); console.log('fermé', await p.$eval('#resume',e=>e.hidden));
});
