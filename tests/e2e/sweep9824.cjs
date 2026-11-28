/* 0.98.24: sweep an effect slider across frames (start/end, there and back, repeat, speed curve) */
const {chromium}=require('playwright');
const OLD=__dirname+'/';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();
 await p.route('**/*',r=>{const u=r.request().url();
  if(u.includes('pako'))return r.fulfill({path:OLD+'node_modules/pako/dist/pako.min.js',contentType:'text/javascript'});
  if(u.includes('UTIF.js'))return r.fulfill({path:OLD+'node_modules/utif/UTIF.js',contentType:'text/javascript'});
  if(u.includes('ag-psd'))return r.fulfill({path:OLD+'node_modules/ag-psd/dist/bundle.js',contentType:'text/javascript'});
  if(u.startsWith('file:'))return r.continue();return r.abort();});
 const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+e.stack));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_'))errs.push(m.text());});
 await p.goto('file://'+require('path').resolve(__dirname,'../../dist-web/index.html')+'?debug');await p.waitForTimeout(2500);
 const W=ms=>p.waitForTimeout(ms||200);
 await p.evaluate(()=>__gs.newDoc(64,64,8,[1,1,1],'s25',false));await W(300);
 await p.click('#modeTabs [data-mode=anim]');await W(300);
 await p.evaluate(()=>__gs.quickDupli(11,'after',null));await W(300);
 ok(await p.evaluate(()=>__gs.anim.frames.length)===12,'12 frames');
 /* pure key maths */
 const K=await p.evaluate(()=>{const g=__gs;const v=(ks,f)=>g.afxValue({keys:{k:ks},v:{k:0}},'k',f);
   const once=g.afxSweepKeys({from:0,to:10,a:0,b:11,e:'lin'}),back=g.afxSweepKeys({from:0,to:10,a:0,b:11,back:true,rep:1,e:'lin'}),
     rep=g.afxSweepKeys({from:0,to:10,a:0,b:11,rep:3,e:'lin'}),slow=g.afxSweepKeys({from:0,to:10,a:0,b:10,e:'in'}),
     cur=g.afxSweepKeys({from:0,to:10,a:0,b:10,e:'curve',c:[1,1]}),bk2=g.afxSweepKeys({from:0,to:10,a:2,b:10,back:true,rep:2,e:'in'});
   return {o:[v(once,0),v(once,11),v(once,5.5)],b:[v(back,0),v(back,6),v(back,11)],r:rep.map(k=>[k.f,k.v]),s:v(slow,5),c:v(cur,5),bk2:bk2.map(k=>[k.f,k.v,k.e]),
     m:g.afxSweepMerge([{f:0,v:3,e:'lin'},{f:5,v:4,e:'lin'},{f:11,v:9,e:'lin'}],{from:1,to:2,a:4,b:8,e:'lin'}).map(k=>k.f)};});
 console.log(JSON.stringify(K));
 ok(K.o[0]===0&&K.o[1]===10&&Math.abs(K.o[2]-5)<1e-6,'start to end runs 0..10');
 ok(K.b[0]===0&&K.b[1]===10&&K.b[2]===0,'there and back returns');
 ok(K.r.length===6&&K.r[0][1]===0&&K.r[1][0]===3&&K.r[2][0]===4&&K.r[2][1]===0&&K.r[5][0]===11,'repeat 3 times restarts');
 ok(K.s<3,'slow start is behind at the middle ('+K.s.toFixed(2)+')');
 ok(K.c>6,'my curve pulled up is ahead at the middle ('+K.c.toFixed(2)+')');
 ok(K.bk2.length===5&&K.bk2[1][2]==='out'&&K.bk2[0][2]==='in','back parts mirror the speed');
 ok(JSON.stringify(K.m)==='[0,4,8,11]','merge keeps keys outside the range');
 /* the window, live preview and undo */
 await p.evaluate(()=>{__gs.afxAdd('blur');});await W(300);
 const key=await p.evaluate(()=>{const tr=__gs.afxList()[0];return Object.keys(tr.v).find(k=>typeof tr.v[k]==='number');});
 await p.click('#afxSweep');await W(400);
 ok(await p.evaluate(()=>!!document.getElementById('aswKey')&&!!document.querySelector('canvas.aswgraph')),'sweep window opens with a graph');
 const k0=await p.evaluate(()=>document.getElementById('aswKey').value);
 await p.fill('#aswFrom','0');await p.fill('#aswTo','8');await p.selectOption('#aswShape','back');await W(300);
 const lv=await p.evaluate(k=>{const tr=__gs.afxList()[0];return (tr.keys[k]||[]).length;},k0);
 ok(lv===3,'live: keys while the window is open ('+lv+')');
 await p.keyboard.press('Escape');await W(300);
 ok(await p.evaluate(k=>!__gs.afxList()[0].keys[k],k0),'cancel puts the old keys back');
 await p.click('#afxSweep');await W(400);await p.fill('#aswFrom','0');await p.fill('#aswTo','8');await p.selectOption('#aswShape','back');await p.fill('#aswRep','2');await W(200);
 await p.click('#dlgOk');await W(400);
 const ks=await p.evaluate(k=>(__gs.afxList()[0].keys[k]||[]).map(x=>x.f+':'+x.v),k0);console.log(ks.join(' '));
 ok(ks.length===5,'made 5 keys for there and back twice');
 const mid=await p.evaluate(k=>__gs.afxValue(__gs.afxList()[0],k,2),k0);ok(mid>0&&mid<8,'value in between on frame 3 ('+mid.toFixed(2)+')');
 await p.keyboard.press('Control+z');await W(400);
 ok(await p.evaluate(k=>!__gs.afxList()[0].keys[k],k0),'undo removes the sweep');
 ok(!errs.length,'no errors '+errs.slice(0,3).join(' | '));
 await b.close();console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);})();
