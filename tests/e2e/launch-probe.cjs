/* Launch into 3D Paint with a kept browser profile and say which graphics calls hold the page up, and from where.
   node launch-probe.cjs <profile folder> <tag> [seconds] [extra browser switches]   (needs a build; PROBE_ANGLE picks the ANGLE back end) */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path');
const [dir,tag,secs=90,...extra]=process.argv.slice(2),root=path.resolve(__dirname,'../../dist');
(async()=>{const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname));if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}r.setHeader('Content-Type',path.extname(f)==='.html'?'text/html':'application/octet-stream');fs.createReadStream(f).pipe(r);});
 await new Promise(r=>srv.listen(47811,'127.0.0.1',r));const angle=process.env.PROBE_ANGLE||'swiftshader';
 const c=await chromium.launchPersistentContext(path.resolve(dir),{channel:process.env.PROBE_CHANNEL||undefined,viewport:{width:1500,height:900},args:['--use-gl=angle','--use-angle='+angle,'--enable-unsafe-swiftshader','--ignore-gpu-blocklist',...extra]});
 const p=await c.newPage();await p.addInitScript(()=>{Object.defineProperty(navigator,'webdriver',{get:()=>false});window.__p3Ready=1;
  const L=window.__L={long:[],ev:[],calls:{},slow:[],prog:0,late:0};
  new PerformanceObserver(l=>{for(const e of l.getEntries())L.long.push([Math.round(e.startTime),Math.round(e.duration)]);}).observe({type:'longtask',buffered:true});
  setInterval(()=>{const sp=document.getElementById('splash'),r=document.getElementById('p3Ready'),s=(sp?'splash':'')+(r&&!r.hidden?' ready:'+[...r.querySelectorAll('li.done')].length:'');if(!L.ev.length||L.ev.at(-1)[1]!==s)L.ev.push([Math.round(performance.now()),s]);},30);
  const G=WebGL2RenderingContext.prototype;for(const k of Object.getOwnPropertyNames(G)){const d=Object.getOwnPropertyDescriptor(G,k);if(typeof d.value!=='function')continue;const f=d.value;
   G[k]=function(){const t=performance.now(),r=f.apply(this,arguments),dt=performance.now()-t;if(k==='linkProgram')L.prog++;if(dt>.5){const n=k+(k==='getProgramParameter'?':'+({35714:'link',37297:'done?'}[arguments[1]]||arguments[1]):'');const o=L.calls[n]||(L.calls[n]=[0,0]);o[0]++;o[1]+=dt;
     if(dt>40)L.slow.push([Math.round(t),n,Math.round(dt),new Error().stack.split('\n').slice(2,7).map(s=>(s.match(/at (\S+)/)||[])[1]).join('<')]);}return r;};}
  localStorage.setItem('gs.prefs',JSON.stringify({startMode:'p3d',setupDone:true,noWelcome:true}));});
 p.on('pageerror',e=>console.log('ERR',e.message));const t0=Date.now();await p.goto('http://127.0.0.1:47811/index.html',{timeout:120000});let done=null;
 while(Date.now()-t0<secs*1000){await new Promise(r=>setTimeout(r,500));done=await p.evaluate(()=>{const e=__L.ev;return e.some(x=>/ready/.test(x[1]))&&e.at(-1)[1]===''?e.at(-1)[0]:null;}).catch(()=>null);if(done)break;}
 const o=await p.evaluate(()=>{const g=document.createElement('canvas').getContext('webgl2'),e=g&&g.getExtension('WEBGL_debug_renderer_info');return {...__L,gpu:g?g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER):'none',par:!!(g&&g.getExtension('KHR_parallel_shader_compile'))};});
 console.log('=== '+tag,extra.join(' '),'|',o.gpu,'| parallel',o.par);console.log('ready at',done,'programs',o.prog,'events',JSON.stringify(o.ev));
 console.log('blocks >100ms',JSON.stringify(o.long.filter(x=>x[1]>100)),'sum',o.long.reduce((a,x)=>a+x[1],0));
 console.log('waiting per call',JSON.stringify(Object.entries(o.calls).sort((a,b)=>b[1][1]-a[1][1]).slice(0,10).map(([k,v])=>[k,v[0],Math.round(v[1])])));
 for(const s of o.slow.sort((a,b)=>b[2]-a[2]).slice(0,40).sort((a,b)=>a[0]-b[0]))console.log('  ',s.join(' '));
 await c.close();process.exit(0);})().catch(e=>{console.error(e);process.exit(1);});
