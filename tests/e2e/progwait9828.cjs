/* 0.98.28: opening 3D Paint never asks the driver about a drawing program that is still being prepared (that stops the page until it is done). The
   software card has no such answer, so this test plays a slow driver: every program needs a while, and asking too early is counted. */
const {chromium}=require('playwright');
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await (await b.newContext({viewport:{width:1300,height:800}})).newPage();
 await p.addInitScript(()=>{try{localStorage.setItem('gs.p3d',JSON.stringify({size:256,layout:'3d'}));localStorage.setItem('gs.prefs',JSON.stringify({setupDone:true,startMode:'p3d',noWelcome:true}));}catch(e){}
  window.__p3Ready=true;window.__p3rFrame=5000;window.__p3NoWarm=true;window.__slow=900;const S=window.__drv={early:[],at:new Map(),made:0};
  const G=WebGL2RenderingContext.prototype,ge=G.getExtension,gp=G.getProgramParameter,lp=G.linkProgram;const C=0x91B1;
  G.getExtension=function(n){return n==='KHR_parallel_shader_compile'?{COMPLETION_STATUS_KHR:C}:ge.call(this,n);};
  G.linkProgram=function(q){S.at.set(q,performance.now()+window.__slow);S.made++;return lp.call(this,q);};
  G.getProgramParameter=function(q,k){const left=(S.at.get(q)||0)-performance.now();if(k===C)return left<=0;if(left>0){S.early.push([Math.round(performance.now()),new Error().stack.split('\n').slice(2,8).map(l=>l.trim().replace(/\(?file:.*html[^:]*/,'')).join(' < ')]);}return gp.call(this,q,k);};});
 await p.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());const errs=[];p.on('pageerror',e=>errs.push(e.message));
 const url='file://'+require('path').resolve(__dirname,'../../dist-web/index.html');await p.goto(url);
 await p.waitForFunction(()=>{const s=document.getElementById('splash'),r=document.getElementById('p3Ready');if(r&&!r.hidden)window.__sawReady=true;return document.body.classList.contains('m-p3d')&&(!s||s.classList.contains('out'))&&window.__sawReady&&r.hidden;},null,{timeout:70000,polling:100});
 const st=await p.evaluate(()=>({made:__drv.made,early:__drv.early,t:Math.round(performance.now())}));
 console.log('programs',st.made,'open after',st.t,'ms, asked too early',st.early.length);for(const e of st.early.slice(0,14))console.log('   ',e[0],e[1].slice(0,330));
 ok(st.made>100,'3D Paint opens by itself ('+st.made+' programs)');ok(!st.early.length,'nothing waited for a program that was still being prepared');
 /* another look: the view keeps its picture until the program is there */
 await p.goto(url+'?debug');await p.waitForTimeout(1500);await p.evaluate(()=>{window.__slow=1;__gs.prefs.p3Ready=false;__gs.setMode('p3d');});await p.waitForFunction(()=>__gs.v3.mesh&&!__gs.v3.mapsDirty&&__gs.v3Work.scenes>0,null,{timeout:40000});await p.waitForTimeout(1000);
 const w=await p.evaluate(async()=>{const g=__gs,nap=t=>new Promise(r=>setTimeout(r,t));__drv.early.length=0;window.__slow=2500;const n0=g.v3Work.scenes;g.doc.v3shade={kind:'cel',p:{}};g.v3.dirty=true;g.requestRender(true);await nap(1000);
  const during=g.v3Work.scenes-n0,waiting=g.v3.progWait;for(let i=0;i<60&&g.v3Work.scenes===n0;i++)await nap(100);return {during,waiting,after:g.v3Work.scenes-n0,end:g.v3.progWait,early:__drv.early.length,from:__drv.early.map(e=>e[1])};});
 console.log(JSON.stringify(w));ok(w.during===0&&w.waiting===true&&w.after>0&&w.end===false&&!w.early,'a new look: the view keeps its picture while it is prepared, then shows it');
 ok(!errs.length,'no page errors '+errs.join(' | '));await b.close();console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);})();
