const SP=__dirname;require(SP+'/tf.js')(async p=>{console.log('age', await p.textContent('#age')); await p.screenshot({path:SP+'/age.png',clip:{x:0,y:0,width:390,height:200}});});
