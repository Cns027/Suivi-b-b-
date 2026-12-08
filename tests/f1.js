const SP=process.argv[2];require(SP+'/tf.js')(async p=>{
await p.click('.baby-only .a-cou');await p.click('[data-k=caca]');await p.click('[data-col=pale]');await p.screenshot({path:SP+'/f1-dlg.png'});
await p.click('#sheet [value=ok]');await p.waitForTimeout(400);
console.log('log:',await p.textContent('#homeLog li .d'));console.log('alert:',await p.locator('.alert.hot').count());await p.screenshot({path:SP+'/f1-home.png'});
await p.click('.baby-only .a-cou');console.log('colors hidden for pipi:',await p.isHidden('#colWrap'));});
