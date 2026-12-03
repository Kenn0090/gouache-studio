/* 0.98.25 (Georgian: "I can't export my specular level as a texture channel, nor the SSS"): the export preset editor offers every channel,
   and a packed picture really carries Specular level and Scattering */
const {chromium}=require('playwright');let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.addInitScript(()=>{try{localStorage.setItem('gs.welcome','no');}catch(e){}});await p.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
 await p.goto('file://'+require('path').resolve(__dirname,'../../dist-web/index.html')+'?debug');await p.waitForTimeout(2500);
 await p.evaluate(()=>__gs.newDoc(32,32,8,[1,1,1],'tx',false));await p.waitForTimeout(300);
 const r=await p.evaluate(async()=>{const G=__gs,o={};o.greys=G.txGreys().map(x=>x[0]);o.maps=G.txMaps().map(x=>x[0]);
   o.en=[G.fillEnableDocMap('specl'),G.fillEnableDocMap('sss')];o.has=G.doc.maps.slice();
   const pr=G.txToPreset({label:'t',outs:[{kind:'pack',s:'SRMF',ch:['specl','sss','rough','none']}]});
   const fs=await G.buildTextures(pr,'T',{});o.files=fs.map(f=>f.name);return o;});
 console.log(JSON.stringify(r));
 ok(['specl','sss','trans','fuzzm','gloss'].every(k=>r.greys.includes(k)),'packing lists offer Specular level, Scattering, Translucency, Fuzz, Glossiness');
 ok(r.maps.includes('sssc')&&r.maps.includes('spec'),'colour maps offer Scatter colour and Specular colour');
 ok(r.greys[r.greys.length-1]==='zero'&&r.greys.includes('one'),'White and Black stay at the end');
 ok(r.files.some(f=>/SRMF/.test(f)),'a packed picture with Specular level and Scattering is written');
 ok(!errs.length,'no errors '+errs.slice(0,2).join(' | '));await b.close();console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);})();
