/* 0.98.25 (Georgian): editing a mask switches the colours to white / black, picked colours become grey, leaving the mask brings the colours back */
const {chromium}=require('playwright');let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.addInitScript(()=>{try{localStorage.setItem('gs.welcome','no');}catch(e){}});await p.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
 await p.goto('file://'+require('path').resolve(__dirname,'../../dist-web/index.html')+'?debug');await p.waitForTimeout(2500);
 await p.evaluate(()=>__gs.newDoc(32,32,8,[1,1,1],'tx',false));await p.waitForTimeout(300);
 const r=await p.evaluate(()=>{const G=__gs,o={},c=()=>[G.ui.fg.map(v=>+v.toFixed(3)),G.ui.bg.map(v=>+v.toFixed(3))];
   G.setFG([1,0,0]);G.ui.bg=[0,0,1];G.renderLayers();o.start=c();
   G.cmdAddMask();G.doc.active.editMask=true;G.renderLayers();o.inMask=c();
   G.setFG([1,0,0]);o.picked=c();
   G.doc.active.editMask=false;G.renderLayers();o.back=c();
   G.prefs.maskGrey=false;G.doc.active.editMask=true;G.renderLayers();o.off=c();G.prefs.maskGrey=undefined;return o;});
 console.log(JSON.stringify(r));
 ok(JSON.stringify(r.inMask)==='[[1,1,1],[0,0,0]]','editing the mask: white in front, black behind');
 ok(r.picked[0][0]===r.picked[0][1]&&r.picked[0][1]===r.picked[0][2]&&r.picked[0][0]>0.1&&r.picked[0][0]<0.4,'a red picked while masking becomes its grey ('+r.picked[0]+')');
 ok(JSON.stringify(r.back)==='[[1,0,0],[0,0,1]]','leaving the mask brings the painting colours back');
 ok(r.off[0][0]===1&&r.off[0][1]===0,'switched off in Preferences: colours stay');
 ok(!errs.length,'no errors '+errs.slice(0,2).join(' | '));await b.close();console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);})();
