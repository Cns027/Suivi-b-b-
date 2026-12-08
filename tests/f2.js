const SP=process.argv[2];require(SP+'/tf.js')(async p=>{
await p.screenshot({path:SP+'/f2-home.png'});
await p.click('#babyMinis .a-med');await p.click('[data-mn=Paracétamol]');await p.fill('[name=dose]','2,5 ml');await p.selectOption('[name=next_h]','6');await p.click('#sheet [value=ok]');await p.waitForTimeout(400);
console.log('log:',await p.textContent('#homeLog li .d'));console.log('alert:',await p.textContent('.alert.medal'));
await p.click('#babyMinis .a-med');await p.click('[data-mn=Paracétamol]');console.log('warn:',await p.textContent('#medW'),'| dose prefill:',await p.inputValue('[name=dose]'));await p.screenshot({path:SP+'/f2-dlg.png'});await p.click('#sheet [value=cancel]');
await p.click('.tabbar [data-tab=log]');await p.click('[data-filter=med]');console.log('filter med rows',await p.locator('#log li:not(.empty)').count());
});
