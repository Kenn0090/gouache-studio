/* 0.98.28 (Kenn: "stop it from freezing while loading the assets for the 3D paint section"): the big drawing programs are split, one short program per
   look, mask generator and brush kind. Every split program must draw exactly what the complete one draws, and the view must wait for a
   program that is not ready without stopping the page or showing a wrong picture. */
const {chromium}=require('playwright');
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await (await b.newContext({viewport:{width:1300,height:800}})).newPage();
 await p.addInitScript(()=>{try{localStorage.setItem('gs.p3d',JSON.stringify({size:256,layout:'3d'}));}catch(e){}});
 await p.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+require('path').resolve(__dirname,'../../dist-web/index.html')+'?debug');await p.waitForTimeout(2000);
 await p.click('#modeTabs [data-mode=p3d]',{noWaitAfter:true});await p.waitForFunction(()=>__gs.v3.mesh&&!__gs.v3.mapsDirty,null,{timeout:90000});
 await p.evaluate(()=>{const g=__gs;/* the complete program in place of the split one, for fn() */
  window.whole=(S,make,fn)=>{const was=S.pick,W=S._whole||(S._whole=make());S.pick=()=>W;try{return fn();}finally{S.pick=was;}};
  window.diff=(a,b)=>{let m=0,n=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);if(d>1)n++;if(d>m)m=d;}return [m,n];};});
 /* 1. every look of the lit model, plain and with one-channel (packed) maps */
 const looks=await p.evaluate(()=>__gs.SHADERS.map(s=>s[0]));ok(looks.length>=20,looks.length+' looks');
 for(const mono of [0,1]){await p.evaluate(m=>{window.__v3MonoPx=m?1:undefined;__gs.v3.mapsDirty=true;__gs.requestRender(true);},mono);await p.waitForTimeout(1200);let bad=[];
  for(const k of looks){const r=await p.evaluate(k=>{const g=__gs;g.doc.v3shade={kind:k,p:{}};const t=1,A=g.v3Offscreen(300,240,{time:t});const B=whole(g.P3.mesh,()=>Object.assign(g.prog3(g.P3.mesh.vs,g.P3.mesh.fs),{decodeOnly:true}),()=>g.v3Offscreen(300,240,{time:t}));return {d:diff(A,B),lit:new Set(A).size};},k);
   if(r.d[0]>1||r.lit<4)bad.push(k+' '+JSON.stringify(r));}
  ok(!bad.length,(mono?'one-channel maps: ':'')+'each look draws the same as the complete program '+bad.join(' ; '));}
 await p.evaluate(()=>{window.__v3MonoPx=undefined;__gs.doc.v3shade=null;__gs.v3.mapsDirty=true;});
 /* 2. every mask generator */
 const gen=await p.evaluate(()=>{const g=__gs,G=g.msProgs().gen,bad=[];let varied=0;for(let i=0;i<g.MS_GENS.length;i++){const u={uG:{int:i},uSeed:3,uSz:[128,128],uAmt:.55,uWidth:.5,uBreak:.3,uCon:1.2,uScale:7,uInv:{m4:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]},uUvM:{m3:[1,0,0,0,1,0,0,0,1]},uLight:[.4,.6,.7,.2],uGrad:[0,1,0,4],uAxis:[0,1,0],uCenter:[.5,.5,.5],uComic:[3,12,.45,45],uScratch:[.5,6,.3,.4],uScratchS:[1,1],uPeel:[.5,.5,.5],uWearShape:[1,.3,4],uWearContact:[.5,0,0,0],uBubble:[.4,.4],uBuilderRange:[0,1],uBuilderDirection:[0,1,0],uZS:[0,0,0,0]};
    for(const s of ['uPos','uNrm','uDocN','uBWN','uCurv','uAO','uCurv2','uGTex','uSurfaceScan','uZone','uCTex','uHeight','uThick','uWorldN','uPosition'])u[s]=g.dummy;
    const go=()=>{const t=g.makeTarget(128,128,8,false);g.run(G,t,u);const d=g.captureRegionNow(t,0,0,128,128).data;g.disposeTarget(t);return d;};const A=go(),B=whole(G,()=>g.program(G.fs),go),d=diff(A,B);if(d[0]>1)bad.push(g.MS_GENS[i][0]+d);if(new Set(A).size>3)varied++;}return {bad,varied,n:g.MS_GENS.length};});
 ok(!gen.bad.length&&gen.varied>=6,gen.n+' mask generators draw the same as the complete program ('+gen.varied+' with a pattern) '+gen.bad.join(' '));
 /* 3. the mixing brush's two programs, with every feature on by itself and all together */
 const mix=await p.evaluate(()=>{const g=__gs,N=96,pic=(f)=>{const t=g.makeTarget(N,N,8,false),d=new Uint8Array(N*N*4);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const v=f(x,y);for(let c=0;c<4;c++)d[(y*N+x)*4+c]=v[c];}const G=document.getElementById('gl').getContext('webgl2');G.bindTexture(G.TEXTURE_2D,t.tex);G.texSubImage2D(G.TEXTURE_2D,0,0,0,N,N,G.RGBA,G.UNSIGNED_BYTE,d);return t;};
  const load=pic((x,y)=>[200-x,60+y,90,230]),under=pic((x,y)=>(x>>4)%2?[30,120,200,255]:[90,60,10,128]),tip=pic((x,y)=>{const v=Math.max(0,255-6*Math.hypot(x-48,y-48))|0;return [v,v,v,255];});
  const base={uCenter:[48,48],uRadius:34,uExtent:44,uSize:[N,N],uHard:.4,uAngle:.5,uDst:under.tex,uLoad:load.tex,uSrc:under.tex,uWet:load.tex,uExt:40,uAlpha:.8,uDeposit:.9,uDocSize:[N,N],uD:N,uPick:.6,uDeplete:.1,uDry:.3,uMixLab:.5,uBristles:14,uDryB:.3};
  const F={plain:{},thick:{uThick:.8},wc:{uWC:.8,uWCEdge:.8,uWCPools:.6,uWCGran:.5,uWCBloom:.5},tooth:{uTooth:.7,uPT:{int:5},uPSc:1},paper:{uPaper:[6,1,.8]},pattern:{uPat:[9,12,1,3]},spray:{uSpray:[3,.8,11,.2],uSprayVar:.5},picture:{uTexImg:load.tex,uTexSet:[40,.8,0,1.5]},grain:{uGrain:.7,uGrainScale:[4,4],uPeriod:[64,64]},dual:{uUseDual:true,uDual:load.tex,uDualSize:[64,64],uDualAmt:.8},tip:{uUseTip:true,uTip:tip.tex}};
  F.all=Object.assign({},...Object.values(F).filter(f=>!f.uSpray));const bad=[],seen=new Set();let n=0;
  for(const name of ['mixdab','mixload'])for(const k in F){const S=g.P[name],u=Object.assign({},base,F[k]);const go=()=>{const t=g.makeTarget(N,N,8,false);g.run(S,t,u);const d=g.captureRegionNow(t,0,0,N,N).data;g.disposeTarget(t);return d;};
   const A=go(),B=whole(S,()=>g.program(S.fs,S.vs),go),d=diff(A,B);n++;let h=0;for(const v of A)h=(h*31+v)|0;seen.add(h);if(d[0]>1)bad.push(name+' '+k+' '+d);}return {bad,n,seen:seen.size};});
 ok(!mix.bad.length&&mix.seen>=16,mix.n+' mixing-brush dabs come out the same as with the complete program ('+mix.seen+' different pictures) '+mix.bad.join(' ; '));
 /* 4. a look whose program is not ready: the view keeps its picture, the page goes on, then the look appears */
 const wait=await p.evaluate(async()=>{const g=__gs,G=document.getElementById('gl').getContext('webgl2'),K=G.getExtension('KHR_parallel_shader_compile');if(!K)return {skip:1};
  g.doc.v3shade={kind:'std',p:{}};g.v3.dirty=true;g.requestRender(true);await new Promise(r=>setTimeout(r,900));g.P3.mesh.made.delete(5);const q=G.getProgramParameter.bind(G);let hold=true,asked=0;
  const target=()=>g.P3.mesh.made.get(5);G.getProgramParameter=(pr,k)=>{const t=target();if(hold&&t&&(pr===t.p||t.packedVariant&&pr===t.packedVariant.p)){asked++;if(k===K.COMPLETION_STATUS_KHR)return false;throw new Error('waited for an unfinished program');}return q(pr,k);};
  const n0=g.v3Work.scenes;g.doc.v3shade={kind:'cel',p:{}};g.v3.dirty=true;g.requestRender(true);await new Promise(r=>setTimeout(r,700));const during=g.v3Work.scenes-n0,w=g.v3.progWait;hold=false;await new Promise(r=>setTimeout(r,1500));const after=g.v3Work.scenes-n0;delete G.getProgramParameter;return {asked,during,after,w,end:g.v3.progWait};});
 console.log(JSON.stringify(wait));ok(wait.skip||wait.asked>0&&wait.during===0&&wait.w===true&&wait.after>0&&wait.end===false,'while a look is being prepared the view keeps its picture and the page never waits; then it is drawn');
 ok(!errs.length,'no page errors '+errs.join(' | '));await b.close();console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);})();
