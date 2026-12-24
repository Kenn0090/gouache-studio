/* ================= Rendering ================= */
let weldEndPreview=null;
let tlTouch=false;/* the canvas changed since the last timelapse picture */
function requestRender(comp){if(comp){dirtyComp=true;weldEndPreview=null;tlTouch=true;}if(!raf)raf=requestAnimationFrame(frame);}
const perf={on:false,frames:[],worst:null,last:0};
/* (0.30) Painting speed: while a stroke is being drawn, the screen is refreshed at most this often (ms apart).
   The paint itself lands exactly the same; only how often the picture is redrawn changes. */
const PAINT_GAP={balanced:33,fast:70};let lastPaintFrame=0;
function frame(){raf=0;if(typeof tabDocs!=='undefined'&&tabDocs.hold||typeof p3rHold==='function'&&(p3rHold()||startHold.on)){requestRender();return;}const t0=performance.now();
  const autoPaintGap=prefs.paintSpeed!=='best'&&stroke?.space?.viewportBounds&&doc.w*doc.h>=16777216&&allLayers().length>=4?33:0;
  /* (0.97.15, Kenn: painting on a mask with generators and filters is slow) a mask with generator or filter rows is worked out again from its first row on every redraw while you paint; redraw it less often (the paint still lands at full speed, and the result is exact when you lift) */
  const stackGap=(()=>{const M=stroke&&stroke.L&&stroke.L.maskOf&&stroke.L.maskOf.mask,S=M&&M.stack;if(!S)return 0;const n=S.filter(r=>r.on!==false&&r.kind!=='paint'&&r.kind!=='fill').length;return n?Math.min(250,60+30*n):0;})();
  const gap=Math.max(PAINT_GAP[prefs.paintSpeed]||autoPaintGap,stackGap);
  if(stroke&&gap&&t0-lastPaintFrame<gap){requestRender();return;}lastPaintFrame=t0;const gq=perf.on?perfGpuBegin():null;let tc=t0;
  try{if(stroke&&stroke.spaceDirty){stroke.spaceDirty=false;stroke.space.sync();}if(stroke&&stroke.cloneDirty)cloneUpdate();let dirtyWas=false;if(dirtyComp){composite();dirtyComp=false;dirtyWas=true;tc=performance.now();}drawView();drawUVOverlay();draw3D();if(typeof navSync==='function'){if(dirtyWas)navSoon();navSync();}const tv=performance.now();flushThumbs();if(tedit)positionEditor();
  perfFrame(t0,tc-t0,tv-tc,performance.now()-tv);}finally{if(gq)perfGpuEnd(gq);}}
let maskOverride=new Map();
/* Keep live coverage shared by every material channel, including the 3D preview. */
function withWeldMask(region,fn){const s=stroke;if(!s?.L.maskOf||strokeLive(s.o))return fn();const prev=maskOverride,T=acquireD(s.L.target.depth);let ev=null;
  const merge=()=>run(P.merge,T,Object.assign({uSrc:s.lazy?s.L.target.tex:beforeT.tex,uStrokeTex:strokeT.tex,uStroke:{int:strokeMode(s.o)},uStrokeColor:s.o.color,...tintU(),uStrokeOpacity:s.o.opacity,uLockAlpha:false},selU(s.o),tonalU(s.o)));
  try{if(region){const x=Math.max(0,region[0]-1),y=Math.max(0,region[1]-1);scissorDo([x,y,Math.min(doc.w,region[0]+region[2]+1)-x,Math.min(doc.h,region[1]+region[3]+1)-y],merge);}else merge();maskOverride=new Map(prev);
    /* (0.97.15, Kenn: the mask is not live while I paint) a Paint row of a mask with rows: the whole stack again, with the row as it is being painted, so the model follows the stroke */
    if(s.L.mrow){ev=msEval(s.L.maskOf,{row:s.L.mrow,t:T});maskOverride.set(s.L.maskOf,ev.tex);}else maskOverride.set(s.L.maskOf,T.tex);return fn();}
  finally{maskOverride=prev;if(ev)release(ev);release(T);}}
function maskTexOf(n){if(!n.mask||!n.mask.enabled)return null;return maskOverride.get(n)||n.mask.target.tex;}
/* selection clipping for a stroke: only when the stroke was started with an active selection */
/* how a stroke is merged: 1 paint, 2 erase, 3 dodge, 4 burn (plus the dodge/burn settings) */
function strokeMode(o){return o.tool==='erase'?2:o.tool==='dodge'?3:o.tool==='burn'?4:1;}
function tonalU(o){return o&&(o.tool==='dodge'||o.tool==='burn')?{uTonalRange:{int:o.range},uProtect:!!o.protect}:o&&(o.edgeSat>0||o.glaze>0||o.wet>0)&&o.tool==='brush'?{uEdge:o.edgeSat||0,uGlaze:o.glaze||0,uPig:o.pigment||1,uWet:o.wet||0,uMixLab:o.mixLab?1:0}:{};}
function selU(o){return o&&o.sel&&sel.t?{uSelTex:sel.t.tex,uUseSel:true}:{uSelTex:dummy,uUseSel:false};}
function chanU(o){return o&&o.chan?{uChanMode:{int:1},uChan:o.chan}:{uChanMode:{int:0},uChan:[1,1,1,1]};}
/* composite a list of layers for map k (default: the map being edited) onto acc.
   Layers with nothing in map k are skipped; clipping always uses the base colour's shape. */
/* While a stroke is being painted nothing below the painted layer changes, so the picture of
   everything underneath is made once per stroke and reused every frame. */
function strokeBranch(list){if(!stroke)return -1;let n=stroke.weldHeat?.layer||stroke.L.maskOf||stroke.L;while(n){const i=list.indexOf(n);if(i>=0)return i;n=n.parent;}return -1;}
/* References and map-driven masks can change layers below the brush. Never freeze those dependencies. */
function strokeCacheSafe(){if(!stroke)return false;if(stroke.cacheSafe===undefined)stroke.cacheSafe=!allNodes().some(n=>
  (n.fx&&n.fx.stack.some(r=>r.on!==false&&r.conv))||(typeof msHas==='function'&&msHas(n)&&(msUsesDoc(n)||n.mask.stack.some(r=>r.on!==false&&(r.kind==='ref'||r.kind==='anchor'||r.kind==='gen'&&r.p.anchor)))));
  return stroke.cacheSafe;}
function strokeCacheFor(list,k){if(!strokeCacheSafe())return null;const i=strokeBranch(list);if(i<1)return null;
  const c=stroke.cache||(stroke.cache=new Map());let maps=c.get(list);if(!maps)c.set(list,maps={});return maps[k]||(maps[k]={i,t:null});}
function dropStrokeCache(s){if(s&&s.cache){for(const maps of s.cache.values())for(const k in maps)if(maps[k].t)release(maps[k].t);s.cache=null;}}
/* A proven opaque, normal-blended fill completely replaces the rows below in this channel.
   Masks, projection holes, clipped effects and live looks keep the full ordering. */
function compVisibleStart(list,k){for(let i=list.length-1;i>=0;i--){const n=list[i],c=mapSolid(n,k),t=mapT(n,k,true);if(n.type==='layer'&&n.visible&&(c?c[3]===1:n.fill&&(mapLive(n,k)?fillLiveOpaque(n,k):t&&t.opaque))&&mapOpacityOf(n,k)===1&&mapModeOf(n,k)===0&&!n.clip&&!maskTexOf(n)&&!n.fx&&!lookTouches(n,k)&&!(n.cfx&&cfxOn(n,k))&&!clippedFx(list,i,k).length&&!(panState&&n.id===panState.id&&panState.maps.has(k))&&!(preview&&preview.L===n)&&!(stroke&&stroke.L===n))return i;}return 0;}
function compositeList(list,acc,k){k=k||doc.map;const edit=k===doc.map;
  let start=compVisibleStart(list,k);const cache=strokeCacheFor(list,k),sc=cache&&cache.i>start?cache:null;compStats.skipped+=start;
  if(sc&&sc.t&&sc.t.depth===acc.depth){blit(sc.t,acc,0,0,doc.w,doc.h,0,0);start=sc.i;compStats.cacheHits++;}
  for(let i=start;i<list.length;i++){if(sc&&i===sc.i&&!sc.t&&!compPart&&!scissorNow){sc.t=acquireD(acc.depth);blit(acc,sc.t,0,0,doc.w,doc.h,0,0);}
    const n=list[i],clipped=clipBaseOf(list,i);
    if(!n.visible)continue;if(clipped&&!clipped.visible)continue;
    const mt=maskTexOf(n);
    /* filter layer: changes what is below it (clipped ones are applied to their base layer instead) */
    if(n.type==='layer'&&n.fx){if(clipped||(n.fx.map!==k&&n.fx.map!=='all'))continue;const r=fxApplyLayer(n,acc,k,mt);if(r!==acc){release(acc);acc=r;}continue;}
    if(n.type==='layer'){const lk=lookTouches(n,k),cf=clippedFx(list,i,k),cx=n.cfx&&cfxOn(n,k);let live=null,solid=mapSolid(n,k),T=edit?n.target:mapT(n,k,true);
      const direct=mapLive(n,k)&&fillLiveOpaque(n,k)&&mapOpacityOf(n,k)===1&&mapModeOf(n,k)===0&&!mt&&!clipped&&(!pxfIs3D(n.fill.proj)||n.fill.maps[k].src!=='image')&&!lk&&!cf.length&&!cx&&!(panState&&n.id===panState.id&&panState.maps.has(k))&&!(preview&&preview.L===n)&&!(stroke&&stroke.L===n);
      if(mapLive(n,k)&&!direct){live=acquireD(mapDepth(k));fillDrawMap(n,k,live);T=live;}
      if(solid&&(lk||cf.length||cx||panState&&n.id===panState.id&&panState.maps.has(k)||preview&&preview.L===n)){T=mapT(n,k);solid=null;}
      if((!T||T.empty)&&!lk&&!solid&&!direct)continue;if(!T||T.empty)T=solid||direct?{tex:dummy}:emptyFor(mapDepth(k));
      let src=(edit&&preview&&!preview.off&&preview.L===n&&!preview.isMask)?previewT:T,own=null;const out=acquire(),cm=clipped?maskTexOf(clipped):null;
      if(k==='base'&&stroke?.weldHeat?.layer===n){own=acquire();weldHeatMerge(stroke,own,src,[0,0]);src=own;}
      let st=(stroke&&stroke.L===n&&!strokeLive(stroke.o))?stroke:null,ex=null,lkM=false;
      if(st&&!edit){ex=(st.o.extras||[]).find(e=>e.key===k)||null;if(!ex)st=null;}
      let pn=null;if(panState&&n.id===panState.id&&panState.maps.has(k)){pn=panShift(src);src=pn;}
      if(cf.length||lk||cx){/* the live stroke goes in first, so clipped filters and the layer's array and styles apply to it too */
        if(st){own=acquire();run(strokeMergeProgram(st),own,Object.assign({uSrc:src.tex,uStrokeTex:strokeT.tex,uStroke:{int:ex?ex.mode:strokeMode(st.o)},uStrokeColor:ex?ex.color:st.o.color,uStrokeTint:!ex&&!!st.tint,uStrokeOpacity:st.o.opacity,uLockAlpha:ex?false:n.lockAlpha},
          edit?chanU(st.o):chanU(null),ex?st.exU:selU(st.o),edit?tonalU(st.o):{},strokeMaterialU(st,k)));src=own;st=null;ex=null;}
        if(cx){const r=cfxApply(n,src,k,own?'live':src!==T?'off':undefined);if(r!==src){if(own)release(own);own=r;src=r;}}
        for(const f of cf){const r=fxApplyLayer(f,src,k,maskTexOf(f));if(r!==src){if(own)release(own);own=r;src=r;}}
        if(lk&&mt&&n.styles&&anyStyle(n)){const m=lkMasked(src,mt);if(own)release(own);own=m;src=m;lkM=true;}
        if(lk){const r=layerLook(n,src,k,src===T,lkM?mt:null);if(r.t!==src){if(own)release(own);own=r.pooled?r.t:null;src=r.t;}}}
      compStats.layerPixels+=compPart?compPartPixels:doc.w*doc.h;
      run(strokeMaterialProgram(st,true)||(direct?fillCompProgram():P.comp),out,Object.assign(direct?fillCompUniforms(n,k):{},strokeMaterialU(st,k),{uSolid:!!solid,uSolidColor:solid||[0,0,0,0],uBase:acc.tex,uLayer:src.tex,uStrokeTex:strokeT.tex,uMask:clipped?(mapT(clipped,'base')||emptyFor(8)).tex:dummy,uUseMask:!!clipped,uMask2:cm||dummy,uUseMask2:!!cm,uLMask:mt||dummy,uUseLMask:!!mt&&!lkM,
        uMode:{int:mapModeOf(n,k)},uOpacity:mapOpacityOf(n,k),uStroke:{int:st?(ex?ex.mode:strokeMode(st.o)):0},uStrokeTint:!!(st&&!ex&&st.tint),uStrokeColor:st?(ex?ex.color:st.o.color):[0,0,0],uStrokeOpacity:st?st.o.opacity:0,uLockAlpha:ex?false:n.lockAlpha},
        edit?chanU(st&&st.o):chanU(null),ex?st.exU:selU(st&&st.o),edit?tonalU(st&&st.o):{}));
      if(own)release(own);if(pn)release(pn);if(live)release(live);release(acc);acc=out;}
    else if(n.mode<0&&!(panState&&n.id===panState.id&&panState.maps.has(k))){
      if(mapOpacityOf(n,k)>=.999&&!mt)acc=compositeList(n.children,acc,k);
      else{const x=acquire();blit(acc,x,0,0,doc.w,doc.h,0,0);const r=compositeList(n.children,x,k),out=acquire();run(P.mix,out,{uA:acc.tex,uB:r.tex,uT:mapOpacityOf(n,k),uM:mt||dummy,uUseM:!!mt});release(acc);release(r);acc=out;}}
    else{const g=acquire();clearTarget(g);const r0=compositeList(n.children,g,k),r=panState&&n.id===panState.id&&panState.maps.has(k)?panShift(r0):r0,out=acquire();
      run(P.comp,out,{uBase:acc.tex,uLayer:r.tex,uStrokeTex:strokeT.tex,uMask:dummy,uUseMask:false,uLMask:mt||dummy,uUseLMask:!!mt,uMode:{int:Math.max(0,n.mode)},uOpacity:mapOpacityOf(n,k),uStroke:{int:0},uStrokeColor:[0,0,0],uStrokeOpacity:0,uLockAlpha:false});
      release(acc);release(r);if(r!==r0)release(r0);acc=out;}}
  return acc;}
function renderNodes(list){const acc=acquire();clearTarget(acc);return compositeList(list,acc);}
let maskViewT=null,maskViewLive=false;
/* While painting a plain stroke only the part of the picture the new dabs touched is composited again (scissored),
   into the picture from the frame before. Layers whose look depends on their surroundings (filter layers, layer
   styles and arrays, content effects) need the whole picture, so then everything is composited as before. */
function compNeedsAll(list,k){const c=strokeCacheFor(list,k),start=c&&c.t?c.i:0;for(let i=start;i<list.length;i++){const n=list[i];if(!n.visible)continue;if(n.type==='layer'){if(n.fx&&(n.fx.map===k||n.fx.map==='all'))return true;if(typeof lookTouches==='function'&&lookTouches(n,k))return true;if(n.cfx&&typeof cfxOn==='function'&&cfxOn(n,k))return true;}
    else if(n.children&&compNeedsAll(n.children,k))return true;}return false;}
let compPart=false,compPartPixels=0;const compStats={parts:0,full:0,cacheHits:0,skipped:0,layerPixels:0};
/* (0.30) Painting on a mask can redo only the painted area when nothing above the painted row needs its neighbours
   and the rows underneath are already cached. Anything unusual falls back to redoing the whole picture. */
function maskPartOK(s){const L=s.L.maskOf,M=L&&L.mask;if(!M||strokeLive(s.o)||ui.viewMask||maskViewLive)return false;
  if(!s.L.mrow)return !M.stack;
  const S=M.stack;if(!S)return false;const idx=S.indexOf(s.L.mrow);if(idx<0)return false;
  for(let i=idx+1;i<S.length;i++)if(S[i].on!==false)return false;
  for(let i=0;i<idx;i++)if(S[i].on!==false&&(S[i].kind==='filter'||S[i].kind==='ref'))return false;
  if(idx>1&&!(M._pre&&M._pre.key===msKey(L)+'|'+idx))return false;
  return true;}
function compositeStrokePart(){const s=stroke;if(!s||!strokeCacheSafe()||!s.compDone||!compOut||compOut.w!==doc.w||compOut.h!==doc.h||(s.L.maskOf&&!maskPartOK(s))||s.L.quick||preview||ui.mode==='anim'||ui.mode==='bake'||doc.view==='material'||doc.view==='nfinal'||compNeedsAll(doc.root.children,doc.map))return false;
  let F=s.fd;if(F==='all'){if(s.L.maskOf&&!maskPartOK(s)||(s.o.extras||[]).length&&!s.o.material||strokeLive(s.o))return false;const b=s.space&&s.space.viewportBounds&&!doc.wrap&&s.space.viewportBounds(s);if(!b)return false;F=[b];}else s.fd=null;if(!F||!F.length)return true;
  const rs=doc.wrap?[[0,0,doc.w,doc.h]]:F.map(f=>{const x=Math.max(0,Math.floor(f[0])),y=Math.max(0,Math.floor(f[1]));return [x,y,Math.min(doc.w,Math.ceil(f[2]))-x,Math.min(doc.h,Math.ceil(f[3]))-y];}).filter(r=>r[2]>0&&r[3]>0);
  if(!rs.length)return true;
  if(typeof msUpdateAll==='function')msUpdateAll();
  compStats.parts+=rs.length;compPart=true;compPartPixels=rs.reduce((a,r)=>a+r[2]*r[3],0);
  if(s.L.maskOf){/* painting on a mask: the mask as it is now, and the picture, are redone only inside the union of the dirty boxes (0.30) */
    let x0=1e9,y0=1e9,x1=0,y1=0;for(const r of rs){x0=Math.min(x0,r[0]);y0=Math.min(y0,r[1]);x1=Math.max(x1,r[0]+r[2]);y1=Math.max(y1,r[1]+r[3]);}
    const tmp=[];maskOverride=new Map();
    try{scissorDo([x0,y0,x1-x0,y1-y0],()=>{const lm=acquire();tmp.push(lm);
      run(P.merge,lm,Object.assign({uSrc:s.lazy&&s.L.maskOf?s.L.target.tex:beforeT.tex,uStrokeTex:strokeT.tex,uStroke:{int:strokeMode(s.o)},uStrokeColor:s.o.color,...tintU(),uStrokeOpacity:s.o.opacity,uLockAlpha:false},selU(s.o),tonalU(s.o)));
      if(s.L.mrow){const ev=msEval(s.L.maskOf,{row:s.L.mrow,t:lm});tmp.push(ev);maskOverride.set(s.L.maskOf,ev.tex);}else maskOverride.set(s.L.maskOf,lm.tex);
      const acc=acquire();clearTarget(acc,mapDefault(doc.map));const out=compositeList(doc.root.children,acc);blit(out,compOut,x0,y0,x1-x0,y1-y0,x0,y0);release(out);});}
    finally{compPart=false;maskOverride=new Map();tmp.forEach(release);}
  }else try{for(const r of rs)scissorDo(r,()=>{const acc=acquire();clearTarget(acc,mapDefault(doc.map));const out=compositeList(doc.root.children,acc);blit(out,compOut,r[0],r[1],r[2],r[3],r[0],r[1]);release(out);});}finally{compPart=false;}
  compOut.mipDirty=true;if(compOut.hasMips&&!(doc.w&(doc.w-1))&&!(doc.h&(doc.h-1))){for(const r of rs)v3PatchMips(compOut,r);compOut.mipDirty=false;}v3Changed(rs);return true;}
/* A committed plain mask changes the material only inside the stroke's full UV bounds.
   Finish that region before the viewport uses it; filters/references keep the full path. */
function compositeMaskEnd(){const q=weldEndPreview;if(!q?.mask||stroke||!compOut||q.root!==doc.root||q.tex!==v3.tex||q.map!==doc.map)return false;
  const r=q.r;maskOverride=new Map();maskViewLive=false;compStats.parts++;compPart=true;compPartPixels=r[2]*r[3];
  try{scissorDo(r,()=>{const a=acquire();clearTarget(a,mapDefault(doc.map));const t=compositeList(doc.root.children,a);blit(t,compOut,r[0],r[1],r[2],r[3],r[0],r[1]);release(t);});}finally{compPart=false;}
  compOut.mipDirty=true;if(compOut.hasMips&&!(doc.w&(doc.w-1))&&!(doc.h&(doc.h-1))){v3PatchMips(compOut,r);compOut.mipDirty=false;}v3Changed([r]);return true;}
function composite(){if(compositeMaskEnd()||compositeStrokePart())return;compStats.full++;if(compOut)release(compOut);maskOverride=new Map();const tmp=[];maskViewLive=false;if(typeof msUpdateAll==='function')msUpdateAll();
  if(stroke&&stroke.L.maskOf&&!strokeLive(stroke.o)){const lm=acquire();tmp.push(lm);run(P.merge,lm,Object.assign({uSrc:stroke.lazy&&stroke.L.maskOf?stroke.L.target.tex:beforeT.tex,uStrokeTex:strokeT.tex,uStroke:{int:strokeMode(stroke.o)},uStrokeColor:stroke.o.color,...tintU(),uStrokeOpacity:stroke.o.opacity,uLockAlpha:false},selU(stroke.o),tonalU(stroke.o)));
    /* a Paint row of a mask with rows: the whole stack again, with the row as it is being painted */
    if(stroke.L.mrow){const ev=msEval(stroke.L.maskOf,{row:stroke.L.mrow,t:lm});tmp.push(ev);maskOverride.set(stroke.L.maskOf,ev.tex);if(ui.viewMask){if(!maskViewT||maskViewT.w!==doc.w||maskViewT.h!==doc.h||maskViewT.depth!==ev.depth){disposeTarget(maskViewT);maskViewT=makeTarget(doc.w,doc.h,ev.depth);}blit(ev,maskViewT,0,0,doc.w,doc.h,0,0);maskViewLive=true;}}
    else{maskOverride.set(stroke.L.maskOf,lm.tex);if(ui.viewMask){if(!maskViewT||maskViewT.w!==doc.w||maskViewT.h!==doc.h||maskViewT.depth!==lm.depth){disposeTarget(maskViewT);maskViewT=makeTarget(doc.w,doc.h,lm.depth);}blit(lm,maskViewT,0,0,doc.w,doc.h,0,0);maskViewLive=true;}}}
  if(preview&&!preview.off&&preview.isMask)maskOverride.set(preview.L,previewT.tex);
  {const acc=acquire();clearTarget(acc,ui.mode==='anim'?[0,0,0,0]:mapDefault(doc.map));compOut=compositeList(doc.root.children,acc);}
  if(ui.mode!=='anim'&&(doc.view==='material'||doc.view==='nfinal'))buildMaterialView();compOut.mipDirty=true;tmp.forEach(release);maskOverride=new Map();
  if(ui.mode==='anim'){buildOnion();if(stroke)liveFrameUpdate();}else if(onionT)onionFree();v3Changed();if(stroke){stroke.compDone=true;stroke.fd=stroke.fd==='all'?'all':null;}}
function dprNow(){return cv.height/Math.max(1,stage.clientHeight);}
function viewSource(){const A=doc.active;if(ui.viewMask&&A&&A.mask){
    if(stroke&&stroke.L.maskObj===A.mask&&maskViewLive)return {t:maskViewT,mask:true};
    if(preview&&!preview.off&&preview.isMask&&preview.L===A)return {t:previewT,mask:true};return {t:A.mask.target,mask:true};}
  return {t:compOut,mask:false};}
function drawView(){/* (0.97.29) a broken view position (infinity / not a number) would make every click miss: put the canvas back on screen */
  if(!(isFinite(view.x)&&isFinite(view.y)&&isFinite(view.zoom)&&view.zoom>0)&&typeof fit==='function'){try{fit();}catch(e){}}
  /* A view owns its clear and quad state, even when an asynchronous baker has yielded. */
  gl.disable(gl.SCISSOR_TEST);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.colorMask(true,true,true,true);gl.bindVertexArray(vao);
  bindTarget(null);gl.clearColor(themeGround[0],themeGround[1],themeGround[2],1);gl.clear(gl.COLOR_BUFFER_BIT);
  const dpr=dprNow(),z=view.zoom,vs=viewSource(),fl=cageFlatActive(),bv=ui.mode==='bake'?bakeViewTex():ui.mode==='convert'?cvViewTex():ui.mode==='photo'?phViewTex():null,T=bv||(fl?cageRenderFlat(vs.t):vs.t),DW=fl?fl.fw:doc.w,DH=fl?fl.fh:doc.h;
  gl.bindTexture(gl.TEXTURE_2D,T.tex);
  if(z<1&&T===compOut){if(compOut.mipDirty){gl.generateMipmap(gl.TEXTURE_2D);compOut.mipDirty=false;compOut.hasMips=true;}gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);}
  else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,z>=2?gl.NEAREST:gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,z>=2?gl.NEAREST:gl.LINEAR);
  const ox=view.x*dpr+stageOx(dpr),oy=view.y*dpr,ew=DW*z*dpr,eh=DH*z*dpr,t=doc.wrap&&!fl,A=vxA()||[1,0,0,1];
  const sh=chan.show,n=sh.filter(Boolean).length,single=n===1?sh.indexOf(1):-1;
  run(P.view,null,{uComp:T.tex,uR:A,uOrigin:t?[ox-(A[0]*ew+A[1]*eh),oy-(A[2]*ew+A[3]*eh)]:[ox,oy],uExtent:t?[ew*3,eh*3]:[ew,eh],uViewport:[cv.width,cv.height],
    uUV0:t?[-1,-1]:[0,0],uUV1:t?[2,2]:[1,1],uChk1:[.235,.247,.271],uChk2:[.188,.2,.22],uChkSize:Math.max(4,8*dpr),
    uShow:sh,uSingle:{int:vs.mask?-1:single},uMaskView:vs.mask,...(fl?{}:selViewU(z,dpr,t)),...(fl?{}:animViewU(vs))});
  gl.bindTexture(gl.TEXTURE_2D,T.tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  releaseSelView();drawSelOverlay();drawXfOverlay();
}
/* animation mode: onion skin under the frame, and the chosen canvas background */
function animViewU(vs){if(ui.mode!=='anim'||vs.mask)return {};const u={};if(onionT){u.uUnder=onionT.tex;u.uUseUnder=true;if(onionF){u.uFront=onionF.tex;u.uUseFront=true;}}
  if(ui.animBg==='white')u.uBg=[1,1,1,1];else if(ui.animBg==='grey')u.uBg=[.5,.5,.5,1];else if(ui.animBg==='dark')u.uBg=[.12,.12,.13,1];return u;}
/* marching ants (active selection) or red overlay (quick mask) drawn by the view shader */
let selViewTmp=null;
function selViewU(z,dpr,wrap){if(!sel.t)return {};
  if(sel.quick){let t=sel.t;
    if(stroke&&stroke.L.quick&&!strokeLive(stroke.o)){selViewTmp=acquire();run(P.merge,selViewTmp,Object.assign({uSrc:beforeT.tex,uStrokeTex:strokeT.tex,uStroke:{int:strokeMode(stroke.o)},uStrokeColor:stroke.o.color,...tintU(),uStrokeOpacity:stroke.o.opacity,uLockAlpha:false},tonalU(stroke.o)));t=selViewTmp;bindTarget(null);}
    else if(preview&&!preview.off&&preview.et&&preview.et.L.quick)t=previewT;
    return {uSel:t.tex,uSelMode:{int:2},uWrap:wrap};}
  if(typeof selLive!=='undefined'&&selLive&&selLive.overlay&&selLive.on)return {uSel:sel.t.tex,uSelMode:{int:2},uWrap:wrap};
  if(!sel.active)return {};
  return {uSel:sel.t.tex,uSelMode:{int:1},uTime:(performance.now()/1000)%1000,uPx:1/(z*dpr),uWrap:wrap};}
function releaseSelView(){if(selViewTmp){release(selViewTmp);selViewTmp=null;}}

/* thumbnails */
const thumbT=makeTargetRaw(40,40);const thumbBuf=new Uint8Array(40*40*4);const thumbQ=new Set();
function makeTargetRaw(w,h){const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);const fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);return gpuTrack({tex,fbo,w,h,depth:8});}
function scheduleThumb(n){if(n){n.lookVer=(n.lookVer||0)+1;if(doc.anim&&ui.mode==='anim'){if(n.shared)doc.anim.frames.forEach(frameDirty);else{const F=curFrame();if(F)frameDirty(F);}}thumbQ.add(n);chanThumbDirty=true;}requestRender();}
let chanThumbDirty=true;
function renderThumb(target,canvas,solid){const s=Math.min(40/doc.w,40/doc.h),tw=doc.w*s,th=doc.h*s;clearTarget(thumbT);
  if(solid)scissorDo([Math.round((40-tw)/2),Math.round((40-th)/2),Math.round(tw),Math.round(th)],()=>clearTarget(thumbT,solid));
  else run(P.resample,thumbT,{uSrc:target.tex,uOffset:[(40-tw)/2,(40-th)/2],uScale:[target.w/tw,target.h/th],uTaps:{int:Math.min(8,Math.ceil(target.w/tw))}});
  /* collected when the GPU is done, so thumbnails never make painting wait */
  asyncRead(thumbT.fbo,0,0,40,40,gl.UNSIGNED_BYTE,Uint8Array,40*40*4,buf=>{if(typeof canvas==='function'){canvas(buf);return;}
    const img=new ImageData(40,40);const d=img.data;
    for(let i=0;i<d.length;i+=4){const a=buf[i+3];if(a){d[i]=Math.min(255,buf[i]*255/a);d[i+1]=Math.min(255,buf[i+1]*255/a);d[i+2]=Math.min(255,buf[i+2]*255/a);d[i+3]=a;}}
    canvas.getContext('2d').putImageData(img,0,0);});}
function flushThumbs(){
  for(const n of thumbQ){if(n.type==='layer'&&n.target&&n.target.tex){let t=n.target;
      /* a layer with only one other map (a sent bake or conversion) shows that map instead of an empty square */
      if(doc.map==='base'&&isBlankBase(n)&&n.maps){const ks=Object.keys(n.maps).filter(k=>k!=='base'&&n.maps[k]&&!n.maps[k].empty&&n.maps[k].tex);if(ks.length===1)t=n.maps[ks[0]];}
      if(mapLive(n,doc.map)){const small=!pxfIs3D(n.fill.proj),tmp=small?makeTarget(40,40,mapDepth(doc.map),false):acquireD(mapDepth(doc.map));fillDrawMap(n,doc.map,tmp);renderThumb(tmp,n.thumb);if(small)disposeTarget(tmp);else release(tmp);}else renderThumb(t,n.thumb,mapSolid(n,doc.map));}
    if(n.mask&&n.mask.target.tex)renderThumb(n.mask.target,n.mask.thumb);}
  thumbQ.clear();
  if(chanThumbDirty&&compOut&&typeof drawChannelThumbs==='function'){chanThumbDirty=false;drawChannelThumbs();}
}
function changed(L){if(L)scheduleThumb(L);renderLayers();requestRender(true);}
function changedAll(){allNodes().forEach(scheduleThumb);chanThumbDirty=true;renderLayers();requestRender(true);}
