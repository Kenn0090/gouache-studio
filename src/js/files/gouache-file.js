/* ================= .gouache documents =================
   Gouache Studio's own file: everything the app knows about a document, so nothing is lost
   between sessions (maps, per-map blend modes, masks, live gradients, editable text, animation).
   Layout: "GOUACHE\0", u32 version, u32 header length, header JSON (UTF-8), then image blobs.
   Each image is stored premultiplied, cropped to where it has content, and packed on its own (files/pixel-pack.js):
   8-bit images as bytes, 16-bit images as half floats. */
const GF_MAGIC=[71,79,85,65,67,72,69,0],GF_VERSION=1;
function readRegion(t,x,y,w,h){gl.bindFramebuffer(gl.FRAMEBUFFER,t.fbo);let out;
  if(t.depth===16){const f=new Float32Array(w*h*4);gl.readPixels(x,y,w,h,gl.RGBA,gl.FLOAT,f);packedRead(t,f);out=new Uint16Array(f.length);for(let i=0;i<f.length;i++)out[i]=f2h(f[i]);out=new Uint8Array(out.buffer);}
  else{out=new Uint8Array(w*h*4);gl.readPixels(x,y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,out);}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);return out;}
function writeRegion(t,x,y,w,h,bytes){p3PaintWrite(t);t.opaque=false;gl.bindTexture(gl.TEXTURE_2D,t.tex);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  if(t.depth===16)gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,w,h,t.mono?gl.RED:t.packed?gl.RG:gl.RGBA,gl.HALF_FLOAT,packedUpload(t,new Uint16Array(bytes.buffer,bytes.byteOffset,w*h*4)));
  else gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,w,h,t.mono?gl.RED:gl.RGBA,gl.UNSIGNED_BYTE,packedUpload(t,bytes));
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);t.mipDirty=true;t.opaque=x===0&&y===0&&w===t.w&&h===t.h&&imageOpaque(bytes,t.depth);}
/* in the Bake or Convert tab, the painting is what gets saved */
async function encodeGouache(){return tabDocs.paint?withPaintDocAsync(encodeGouacheNow):encodeGouacheNow();}
/* (0.59, Kenn) a saved document remembers the session around it: the panel layout, the zoom and place of the view, and the tool */
function gfSession(){if(prefs.saveSession===false||!dk.L||ui.mode==='bake'||ui.mode==='convert'||ui.mode==='p3d')return undefined;
  try{return {mode:ui.mode,ws:dk.ws,layout:dkClone(dk.L),view:{zoom:view.zoom,x:view.x,y:view.y},tool:ui.tool};}catch(e){return undefined;}}
function gfApplySession(s){try{if(!s||s.mode!==ui.mode||!s.layout)return;
  const same=JSON.stringify(dk.L)===JSON.stringify(s.layout);if(!same){if(WS_PRESETS[s.ws]||dk.custom[s.ws]){dk.ws=s.ws;dk.modeWs[ui.mode]=s.ws;}dkApply(dkClone(s.layout));if(typeof syncWsSel==='function')syncWsSel();}
  if(s.view&&s.view.zoom>0){view.zoom=s.view.zoom;view.x=s.view.x;view.y=s.view.y;updateStatus();requestRender(true);}
  if(s.tool&&s.tool!==ui.tool&&!['pen','material','path','text'].includes(s.tool))setTool(s.tool);
  if(!same)toast('Brought back the panel layout saved with this file.');}catch(e){console.warn('session not restored',e);}}
let gfSaving=false;
const gfSaveStats={last:null};
/* what the picture being packed is (a layer's map, a mask…), for the "What's taking space" list */
let gfLabel='';
/* Do not let a layer/tab change while its pixels and editable settings are being read. The UI thread
   remains free to paint the progress cursor; other-tab and 3D-set wrappers keep their own hold flag. */
async function encodeGouacheNow(opts){if(gfSaving)throw new Error('A document is already being saved.');gfSaving=true;if(typeof sel3Free==='function')sel3Free();
  const keys=e=>{e.preventDefault();e.stopImmediatePropagation();},held=tabDocs.hold;
  const surfaces=[...new Set([window,work.ownerDocument.defaultView,...dk.pops.map(p=>p.win),...dtab.tabs.map(t=>t.win&&t.win.w),v3.pop&&v3.pop.win])].filter(w=>w&&!w.closed),covers=[];
  const stats={bounds:0,read:0,pack:0,images:0,bytes:0,total:0},t=performance.now();
  try{for(const win of surfaces){win.addEventListener('keydown',keys,true);const c=win.document.createElement('div');c.className='ascover';win.document.body.append(c);covers.push(c);}tabDocs.hold=true;
    return await encodeGouacheData(opts,stats);}finally{if(!ghProject)ghCrumb('save: finished',true);stats.total=performance.now()-t;gfSaveStats.last=stats;gfSaving=false;tabDocs.hold=held;
    for(const win of surfaces)if(win&&!win.closed)win.removeEventListener('keydown',keys,true);covers.forEach(c=>c.remove());requestRender(true);}}
async function encodeGouacheData(opts,stats){opts=opts||{};const blobs=[];let off=0;/* lean: a 3D Paint texture set (no model, no bake fixes) */
  if(typeof pathFlush==='function')pathFlush();
  await paReady();
  /* (0.57) saving is a pipeline: pictures are read back one at a time, and each goes to a packing worker straight away (a few run at once)
     while the next is being read. File positions are given out at the end, in the order the pictures were made. */
  const later=[],flying=new Set(),cap=Math.max(2,Math.min((pxWorkerState.pool.length||1)+1,doc.w*doc.h>=8e6?3:99));/* (0.76.1) at most 3 big pictures in flight on a 4096 px canvas */
  /* (0.98.16, Georgian's autosave crash) each packed picture leaves the page's memory as soon as it is ready: a Blob is kept by the
     browser (on disk when large) instead of in the page, so a big project no longer holds every picture at once while saving */
  const defer=(pr,r)=>{const e=pr.then(c=>{r.n=c.bytes.length;if(c.f)r.f=c.f;return opts.space?c.bytes:new Blob([c.bytes]);});later.push({e,r,label:gfLabel});const tr=e.then(()=>{},()=>{}).then(()=>flying.delete(tr));flying.add(tr);return r;};
  const throttle=async()=>{const t0=performance.now();while(flying.size>=cap)await Promise.race([...flying]);stats.pack+=performance.now()-t0;};
  const pack=async(t,x,y,w,h,lossy)=>{await throttle();ghCrumb('save: picture '+(stats.images+1)+' ('+w+'×'+h+', '+Math.round(stats.bytes/1048576)+' MB read so far)');const time=performance.now(),raw=await readRegionAsync(t,x,y,w,h);stats.read+=performance.now()-time;stats.bytes+=raw.byteLength;stats.images++;
    return {pr:pxPack(raw,w,h,t.depth,lossy,true)};};
  /* pictures are packed (files/pixel-pack.js): lossless, or WebP for colour and grey maps with Smaller files on */
  const put=async(t,full,lossy)=>{if(!t||t.empty)return null;const source=doc.p3&&!t._paintStale?t._paintSource:null;
    const start=performance.now(),b=full?[0,0,doc.w,doc.h]:await contentBoundsAsync(t);stats.bounds+=performance.now()-start;
    if(!b&&!source)return null;
    const [x,y,x1,y1]=b||[0,0,1,1],w=x1-x,h=y1-y,{pr}=await pack(t,x,y,w,h,lossy&&!source);
    const r=defer(pr,{r:[x,y,w,h],d:t.depth});
    if(source)r.paint=p3PaintEncode(source,defer);
    return r;};
  /* Keep ordinary pixel blobs for older app versions, without allocating/readback of a full GPU image.
     The colour hint lets new versions reopen uniform maps without expanding their storage. */
  const putSolid=async(k,color)=>{const d=mapDepth(k);stats.images++;stats.bytes+=doc.w*doc.h*(d===16?8:4);return defer(pxPackSolid(color,doc.w,doc.h,d),{r:[0,0,doc.w,doc.h],d,c:color});};
  const putRaw=async t=>{const {pr}=await pack(t,0,0,t.w,t.h,false);return defer(pr,{w:t.w,h:t.h,d:t.depth});};
  const mask=async n=>n.mask?(gfLabel=(n.name||'?')+' · mask',{en:n.mask.enabled,mono:n.mask.target.mono||undefined,lk:n.mask.link===false?0:undefined,img:await put(n.mask.target,true)}):null;
  const sharedSeen=new Map();
  const node=async n=>{if(n.shared&&n.type!=='group'){if(sharedSeen.has(n))return {t:'R',sid:sharedSeen.get(n),name:n.name};sharedSeen.set(n,sharedSeen.size+1);}/* (0.58) a layer shared by every frame is stored once */
    const base={sid:sharedSeen.get(n),name:n.name,vis:n.visible,op:n.opacity,mapOpacities:n.mapOpacities||undefined,mode:n.mode,mask:await mask(n),lockPx:n.lockPx||undefined,lockPos:n.lockPos||undefined,lockAll:n.lockAll||undefined,smSrc:n.smSrc||undefined,inst:n.inst||undefined,smMaskSrc:n.smMaskSrc||undefined,meshEdit:n.meshEdit||undefined,materialPaint:n.materialPaint||undefined};
    /* mask rows and content effects (0.23) */
    gfLabel=(n.name||'?')+' · mask rows';
    {const ms=await msEncode(n,put,putRaw);if(ms.stack)base.mstack=ms.stack;if(ms.cfx)base.cfx=ms.cfx;}
    /* (0.96.4) hidden pixels beyond the canvas */
    if(n.ext&&Object.keys(n.ext).length){base.ext={};for(const k in n.ext){const e=n.ext[k];gfLabel=(n.name||'?')+' · hidden pixels';const r=await putRaw(e.t);r.r=[0,0,e.t.w,e.t.h];r.ox=e.ox;r.oy=e.oy;r.mono=e.t.mono||undefined;base.ext[k]=r;}}
    if(n.type==='group'){const kids=[];for(const c of n.children)kids.push(await node(c));return Object.assign(base,{t:'G',open:n.open,kids,hold:n.frame?n.hold:undefined});}
    if(n.fx)return Object.assign(base,{t:'F',clip:n.clip,mapModes:n.mapModes||{},fx:{map:n.fx.map,stack:fxCleanStack(n.fx.stack)}});
    const maps={};for(const k of mapKeysOf(n)){let r;const color=mapSolid(n,k);gfLabel=(n.name||'?')+' · '+k;
      /* (0.98) a channel the material draws by itself is not written out: it is drawn again when the file opens */
      if(mapLive(n,k)){if(!gfKeepPics())r={r:[0,0,doc.w,doc.h],d:mapDepth(k),live:1};else{const tmp=acquireD(mapDepth(k));try{fillDrawMap(n,k,tmp);r=await put(tmp,true,PX_LOSSY.has(k));r.live=1;}finally{release(tmp);}}}
      else r=color?await putSolid(k,color):await put(mapT(n,k),false,PX_LOSSY.has(k));if(r)maps[k]=r;}
    /* a material layer's own images (so it stays editable after opening) */
    let fillImg;if((n.fill||n.path)&&n._fillImg){fillImg={};for(const k in n._fillImg){gfLabel=(n.name||'?')+' · material picture '+k;const t=n._fillImg[k],ref=gfKeepPics()?null:lrRefOf(t);if(ref){fillImg[k]=Object.assign({w:t.w,h:t.h,ref:1},ref);continue;}/* (0.98) a Library picture: only its name */
      const {pr}=await pack(t,0,0,t.w,t.h,!mapLive(n,k)&&PX_LOSSY.has(k));fillImg[k]=defer(pr,Object.assign({w:t.w,h:t.h},t._lib?{lib:t._lib}:{},t._libDl?{dl:t._libDl}:{}));}}
    return Object.assign(base,{t:'L',clip:n.clip,lock:n.lockAlpha,mapModes:n.mapModes||{},maps,text:n.text?cloneText(n.text):undefined,grad:n.grad||undefined,array:n.array||undefined,arrBox:n.array?n.arrBox:undefined,styles:n.styles||undefined,shape:n.shape||undefined,path:n.path||undefined,text3d:n.text3d||undefined,paths:n.path&&n.paths&&n.paths.length>1?n.paths:undefined,pathCur:n.path&&n.paths&&n.paths.length>1?n.pathCur:undefined,fill:n.fill||undefined,nrm:n.nrm||undefined,idSel:n.idSel||undefined,paper:n.paper||undefined,fillImg,hold:n.frame?n.hold:undefined});};
  const R=paintRoot(),kids=[];for(const c of R.children){kids.push(await node(c));await tick();}
  const all=allLayers(R),active=doc.active&&!doc.active.frame?allNodes(R).indexOf(doc.active):-1;
  const A=doc.anim;let anim=null;
  if(A){const frames=[],rows=[];for(const F of A.frames)frames.push(await node(F));
    for(const r of A.rows||[]){const cels=[];for(const L of r.cels)cels.push(await node(L));rows.push({name:r.name,back:r.back!==false,hold:r.hold,loop:r.loop!==false,cels});}
    anim={frames,fps:A.fps,cur:A.cur,onion:A.onion,tags:A.tags.map(t=>{const [a,b]=tagRange(t);return {name:t.name,from:a,to:b,mode:t.mode,color:t.color};}),mode:ui.mode,bg:ui.animBg,fxl:afxSave(),rows:rows.length?rows:undefined};}
  /* the 3D view's settings, and an imported model so it comes back with the document */
  let meshRec=null;if(!opts.lean&&typeof v3!=='undefined'&&v3.imported){gfLabel='3D model';const c=await streamThrough(meshPack(v3.imported),'deflate-raw');meshRec=defer(Promise.resolve({bytes:c}),{name:v3.imported.name});}
  const bakeMaps={};if(!opts.lean)for(const k of ['skew','offset'])if(bk.maps[k]){const r=await put(bk.maps[k],true);if(r)bakeMaps[k]=r;}
  const meshMaps={};for(const k in doc.meshMaps||{}){const t=doc.meshMaps[k];if(!t||t.empty)continue;gfLabel='Baked map · '+k;const r=await putRaw(t);r.r=[0,0,t.w,t.h];meshMaps[k]=r;}
  gfLabel='Project shelf (saved assets)';
  const projectAssets=paEncode(bytes=>defer(Promise.resolve({bytes}),{}));
  /* every picture is packed now: give each its place in the file, in the order it was made */
  {const t0=performance.now();for(const d of later){const bytes=await d.e,n=bytes.size!==undefined?bytes.size:bytes.length;if(opts.space){opts.space.push({label:(opts.prefix||'')+(d.label||'?'),bytes:n});continue;}d.r.o=off;off+=n;blobs.push(bytes);}stats.pack+=performance.now()-t0;}
  const head={persp:doc.persp||undefined,session:opts.lean?undefined:gfSession(),p3:!!doc.p3,meshMaps,meshMapInfo:doc.meshMapInfo,projectAssets,bakeMaps,cage:cageClone(doc.cage),v3d:doc.v3d||null,v3shade:doc.v3shade||null,guides:doc.guides&&doc.guides.length?doc.guides:undefined,dpi:doc.dpi||undefined,mesh:meshRec,app:'Gouache Studio',v:GF_VERSION,w:doc.w,h:doc.h,depth:doc.depth,wrap:doc.wrap,name:doc.name,
    maps:doc.maps,map:doc.map,view:doc.view,mapDef:doc.mapDef,workflow:doc.workflow,nrmStr:doc.nrmStr,heightReference:doc.p3?doc.heightReference:undefined,light:doc.light,tex:texCfg,kids,active,anim,layers:all.length};
  const hj=new TextEncoder().encode(JSON.stringify(head)),pre=new Uint8Array(16);pre.set(GF_MAGIC,0);const dv=new DataView(pre.buffer);dv.setUint32(8,GF_VERSION,true);dv.setUint32(12,hj.length,true);
  return new Blob([pre,hj,...blobs],{type:'application/octet-stream'});}
function isGouache(buf){const u=new Uint8Array(buf,0,Math.min(8,buf.byteLength));return u.length===8&&GF_MAGIC.every((v,i)=>u[i]===v);}
function gfHead(buf){if(!isGouache(buf))throw new Error('This is not a Gouache Studio document.');const dv=new DataView(buf),ver=dv.getUint32(8,true),hl=dv.getUint32(12,true);
  if(ver>GF_VERSION)throw new Error('This document was saved by a newer Gouache Studio. Update the app to open it.');
  const head=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,16,hl)));if(head.w>MAX_DIM||head.h>MAX_DIM)throw new Error('This document is larger than this computer can edit.');if(head.depth===16&&head.w*head.h>=268435456)throw new Error('This renderer needs 8-bit colour for 16K square documents; height can keep 16-bit precision.');return {head,data:16+hl};}
async function openGouache(buf,name){const {head,data}=gfHead(buf);if(tabDocs.paint)setMode('paint',true);
  const depth=head.depth===16&&!canFloat?8:head.depth;
  newDoc(head.w,head.h,depth,false,head.name||name,!!head.wrap);
  if(head.tex)Object.assign(texCfg,head.tex);
  if(head.cage&&head.cage.A)doc.cage=cageClone(head.cage);
  if(head.v3d)doc.v3d=Object.assign({},V3D_DEFAULTS,head.v3d);
  doc.v3shade=head.v3shade||null;doc.guides=Array.isArray(head.guides)?head.guides.map(g=>({o:g.o==="v"?"v":"h",p:+g.p||0})):[];doc.dpi=+head.dpi||72;doc.persp=head.persp||null;
  if(head.mesh){try{const raw=await streamThrough(new Uint8Array(buf,data+head.mesh.o,head.mesh.n),'deflate-raw',true);v3.imported=meshUnpack(raw,head.mesh.name||'Model');}catch(e){console.warn('model not restored',e);}}
  const {img,mk}=await gfReadInto(buf,head,data);
  for(const k in head.bakeMaps||{}){const t=bakeMapT(k,true);await img(head.bakeMaps[k],t);}
  let animMode=false;
  if(head.anim&&head.anim.frames&&head.anim.frames.length){const an=head.anim,frames=[];
    for(const o of an.frames){const F=frameUpgrade(await mk(o,null));F.frame=true;F.open=true;F.hold=o.hold||1;F.parent=null;frames.push(F);}
    doc.anim=makeAnim(frames);doc.anim.fps=an.fps||12;doc.anim.cur=clamp(an.cur||0,0,frames.length-1);if(an.onion)doc.anim.onion=Object.assign(doc.anim.onion,an.onion);
    doc.anim.tags=(an.tags||[]).filter(t=>frames[t.from]&&frames[t.to]).map(t=>({name:t.name,from:frames[t.from],to:frames[t.to],mode:t.mode||'loop',color:t.color||TAG_COLORS[0]}));
    if(an.bg)ui.animBg=an.bg;doc.anim.fxl=afxLoad(an.fxl);
    for(const r of an.rows||[]){const cels=[];for(const o of r.cels||[]){const L=await mk(o,null);if(L){L.shared=true;cels.push(L);}}if(cels.length)(doc.anim.rows=doc.anim.rows||[]).push(arwMake({name:r.name,back:r.back!==false,hold:r.hold||1,loop:r.loop!==false,cels}));}
    arwSync(doc.anim);animMode=an.mode==='anim';}
  if(head.map&&head.map!=='base'&&doc.maps.includes(head.map))setEditMap(head.map);
  if(head.view&&head.view!==doc.map&&(head.view==='material'||head.view==='nfinal'||head.view==='normal'))doc.view=head.view==='normal'?'nfinal':head.view;
  changedAll();updateStatus();fit();refreshMapsUI();buildBrushPanel();if(animMode)setMode('anim',true);
  if(head.session&&prefs.restoreSession!==false)gfApplySession(head.session);
  if(v3.on){v3.mesh=null;if(!v3.pop)build3dPane();else build3dPane();v3.mapsDirty=true;v3.dirty=true;requestRender(true);}
  toast('Opened “'+(head.name||name)+'”.');}
/* the maps, settings and layers of a document into the current (blank, right-sized) one; returns the image and layer readers */
async function gfReadInto(buf,head,data){
  Object.assign(doc,{maps:head.maps||['base'],mapDef:head.mapDef||{},workflow:head.workflow==='spec'?'spec':'metal',nrmStr:head.nrmStr!=null?head.nrmStr:8,light:head.light||{az:135,el:40}});if(head.p3)doc.p3=true;
  const ref=head.heightReference;
  doc.heightReference=head.p3&&Array.isArray(ref)&&ref.length===2&&ref.every(v=>Number.isInteger(v)&&v>0&&v<=16384)?ref:undefined;
  const img=async(r,t,L,k)=>{if(!r)return;const [x,y,w,h]=r.r;
    if(L&&x===0&&y===0&&w===doc.w&&h===doc.h&&Array.isArray(r.c)&&r.c.length===4&&r.c.every(Number.isFinite)){setMapSolid(L,k,fillSolidColor(k,r.c));return;}
    const raw=await pxUnpack(new Uint8Array(buf,data+r.o,r.n),w,h,r.d||8,r.f);
    /* Older documents also compact truly uniform fill images, checking every pixel, before GPU upload. */
    if(L&&!r.paint&&x===0&&y===0&&w===doc.w&&h===doc.h){const a=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),step=r.d===16?8:4,v=a.getUint32(0,true),v2=step===8?a.getUint32(4,true):0;let same=true;
      for(let i=step;i<raw.byteLength;i+=step)if(a.getUint32(i,true)!==v||step===8&&a.getUint32(i+4,true)!==v2){same=false;break;}
      if(same){const c=step===8?Array.from({length:4},(_,i)=>h2fLut()[a.getUint16(i*2,true)]):Array.from(raw.subarray(0,4),v=>v/255);setMapSolid(L,k,fillSolidColor(k,c));return;}}
    if(typeof t==='function')t=t();
    if(r.d===t.depth)writeRegion(t,x,y,w,h,raw);
    else{
      /* 16-bit projects can open on GPUs without float targets. */
      const n=w*h*4,out=t.depth===16?new Uint16Array(n):new Uint8Array(n);
      if(r.d===16){const hv=new Uint16Array(raw.buffer,raw.byteOffset,n),lut=h2fLut();for(let i=0;i<n;i++)out[i]=clamp(Math.round(lut[hv[i]]*255),0,255);}
      else for(let i=0;i<n;i++)out[i]=f2h(raw[i]/255);
      writeRegion(t,x,y,w,h,new Uint8Array(out.buffer));
    }
    if(head.p3&&r.paint)await p3PaintDecode(t,r.paint,b=>new Uint8Array(buf,data+b.o,b.n));
  };
  const sharedMap=new Map(),redraw=[];/* (0.98) material layers whose channels were not stored and have no live source: drawn again below */
  const mk=async(o,parent)=>{let n;
    if(o.t==='R'){const sh=sharedMap.get(o.sid);if(sh&&parent)insertNode(sh,parent);return sh;}
    if(o.t==='G'){n=newGroupObj(o.name);n.open=o.open!==false;}
    else if(o.t==='F'){n=newFxLayerObj(o.name,(o.fx.stack||[]).filter(it=>it.conv?CONVERTERS[it.conv]:FX[it.id]),o.fx.map);n.clip=!!o.clip;n.mapModes=Object.assign({},o.mapModes||{});}
    else{n=newLayerObj(o.name,!!o.fill);n.clip=!!o.clip;n.lockAlpha=!!o.lock;n.nrm=!!o.nrm;n.mapModes=Object.assign({},o.mapModes||{});
      if(o.text)n.text=o.text;if(o.grad)n.grad=o.grad;if(o.array){n.array=o.array;n.arrBox=o.arrBox||null;}if(o.styles)n.styles=o.styles;if(o.shape)n.shape=o.shape;if(o.text3d)n.text3d=o.text3d;if(o.path){n.path=o.path;if(Array.isArray(o.paths)&&o.paths.length){n.paths=o.paths;n.pathCur=Math.min(o.pathCur|0,o.paths.length-1);n.path=n.paths[n.pathCur];}else{n.paths=[n.path];n.pathCur=0;}}if(o.fill)n.fill=o.fill;if(o.idSel)n.idSel=o.idSel;if(o.paper)n.paper=o.paper;
      if(o.fillImg){n._fillImg={};for(const k in o.fillImg){const r=o.fillImg[k];if(r.ref&&r.n==null){n._fillImg[k]=await lrPicture(r,k);continue;}const raw=await pxUnpack(new Uint8Array(buf,data+r.o,r.n),r.w,r.h,8,r.f),t=makeTarget(r.w,r.h,8,true);writeRegion(t,0,0,r.w,r.h,raw);if(r.lib)t._lib=r.lib;if(r.dl)t._libDl=r.dl;n._fillImg[k]=t;}}
      for(const k in o.maps||{}){if(k!=='base'&&!doc.maps.includes(k))continue;const r=o.maps[k];if(r.live&&fillLiveSource(n,k))setMapLive(n,k);else if(r.live&&r.n==null){if(!redraw.includes(n))redraw.push(n);}else await img(r,()=>ensureMapTarget(n,k),o.fill?n:null,k);}}
    Object.assign(n,{visible:o.vis!==false,opacity:o.op==null?1:o.op,mapOpacities:Object.assign({},o.mapOpacities),mode:o.mode==null?(o.t==='G'?-1:0):o.mode});n.lockPx=!!o.lockPx;n.lockPos=!!o.lockPos;n.lockAll=!!o.lockAll;n.smSrc=o.smSrc;if(o.inst)n.inst=o.inst;n.smMaskSrc=o.smMaskSrc;n.materialPaint=o.materialPaint;if(o.meshEdit&&typeof o.meshEdit.setID==='string'&&typeof o.meshEdit.key==='string'){n.meshEdit=Object.assign({},o.meshEdit);n.meshMap=o.meshEdit.key;n.baked=true;}
    if(o.mask){n.mask=makeMask(1,o.mask.mono);n.mask.enabled=o.mask.en!==false;if(o.mask.lk===0)n.mask.link=false;await img(o.mask.img,n.mask.target);}
    await msDecode(n,o,img,async r=>{const raw=await pxUnpack(new Uint8Array(buf,data+r.o,r.n),r.w,r.h,r.d||8,r.f),t=makeTarget(r.w,r.h,8,true);writeRegion(t,0,0,r.w,r.h,raw);return t;});
    if(o.ext){n.ext={};for(const k in o.ext){const r=o.ext[k],t=makeTarget(r.w,r.h,r.d===16&&canFloat?16:8,false,false,!!r.mono);await img(r,t);n.ext[k]={t,ox:r.ox|0,oy:r.oy|0};}}
    if(o.sid){n.shared=true;sharedMap.set(o.sid,n);}
    if(parent)insertNode(n,parent);
    if(o.t==='G')for(const c of o.kids||[])await mk(c,n);
    return n;};
  doc.meshMapInfo=head.meshMapInfo||{};doc.projectAssets=paDecode(head.projectAssets,r=>new Uint8Array(buf.slice(data+r.o,data+r.o+r.n)));
  if(head.meshMaps&&Object.keys(head.meshMaps).length){doc.meshMaps={};for(const k in head.meshMaps){const r=head.meshMaps[k],w=r.w||doc.w,h=r.h||doc.h,t=makeTarget(w,h,r.d===16&&canFloat?16:8,false);await img(r,t);doc.meshMaps[k]=t;}}
  for(const o of head.kids||[]){await mk(o,doc.root);await tick();}
  if(!allLayers().length){const L=newLayerObj('Background');insertNode(L,doc.root);}
  syncTargets();
  for(const n of redraw){try{fillRender(n);}catch(e){console.warn('material layer',e);}}
  const nodes=allNodes(doc.root);selectOnly(nodes[head.active]||allLayers().slice(-1)[0]);doc.count=allLayers().length;
  return {img,mk};}
