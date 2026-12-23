/* start-up in the section picked with "Always start in": waits for the window to settle, then switches */
const {chromium}=require('playwright');
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await (await b.newContext({viewport:{width:1300,height:800}})).newPage();
 await p.route('**/*',r=>{const u=r.request().url();if(u.startsWith('file:'))return r.continue();return r.abort();});
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 /* (0.98.27) every frame: is the 2D page showing without the start-up screen over it? */
 await p.addInitScript(()=>{window.__bare=0;window.__msg='';const f=()=>{const s=document.getElementById('splash'),b=document.body;if(s&&!s.classList.contains('out')){const m=s.querySelector('.spmsg');if(m)window.__msg=m.textContent;}else if(b&&document.getElementById('app')&&!b.classList.contains('p3dmode'))window.__bare++;requestAnimationFrame(f);};requestAnimationFrame(f);localStorage.setItem('gs.prefs',JSON.stringify({startMode:'p3d',setupDone:true,noWelcome:true}));});
 await p.goto('file://'+require('path').resolve(__dirname,'../../dist-web/index.html'));
 await p.waitForTimeout(1500);
 
 await p.waitForTimeout(6000);
 ok(await p.evaluate(()=>document.body.classList.contains('m-p3d')),'it switched to 3D Paint after the window settled');
 const st=await p.evaluate(()=>({bare:window.__bare,msg:window.__msg,gone:!document.querySelector('#splash:not(.out)')}));
 ok(st.bare===0,'the 2D page never showed on the way ('+st.bare+' frames)');ok(st.msg==='Opening 3D Paint…'&&st.gone,'the start-up screen said what it was opening, then left '+JSON.stringify(st));
 ok(errs.length===0,'no errors '+errs.join('|').slice(0,200));
 await b.close();process.exit(fails?1:0);})();
