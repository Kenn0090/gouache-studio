/* ================= Bake tab =================
   The Bake workspace: settings on the right, the model large in the 3D view, the baked map on
   the canvas. Bakes stay here (shown on the model as they fill in) until they are sent to the
   document, by hand or automatically.
   Fixing a bake: two maps painted on the low-poly steer the rays pixel by pixel.
   - Skew: white keeps the averaged ray direction (no gaps at hard edges); black shoots the rays
     straight out of each face, which stops floating details (screws, panel lines) from leaning.
   - Offset: grey keeps Front and Back; lighter reaches further, darker less far.
   After each stroke the quick maps (normal, height, position…) are re-baked where you painted. */
const bk={res:{},acc:{},opts:null,kinds:[],src:null,hg:null,hgKey:null,show:'material',paint:null,maps:{skew:null,offset:null},L:{},busy:false,prog:null,
  stale:new Set(),showCage:false,cageFade:0,cageGPU:null,cageKey:null,region:null,regionBusy:false,prev3d:null,view2d:null,tint:null,grey:null,dirty:true,sentLayers:[],docBase:false};
const BK_PAINT={skew:{name:'Skew',fill:[1,1,1,1],erase:[1,1,1]},offset:{name:'Offset',fill:[.5,.5,.5,1],erase:[.5,.5,.5]}};
const BK_EMPTY={normal:[.5,.5,1,1],height:[.5,.5,.5,1],ao:[1,1,1,1],thick:[1,1,1,1]};
const bkLow=()=>bakeCfg.low||bakeViewModel();

/* ---------- workspace ---------- */
/* the Bake tab's canvas size: Size in the General tab, or the painting's */
function bakeSize(){const ps=paintDocSize(),s=bakeCfg.size;return s?[s,s]:ps;}
function bakeEnter(){const bs=bakeSize();tabDocEnter('bake',bs[0],bs[1],'Bake');if(!canFloat)toast('Baking needs 16-bit float support, which this graphics card lacks.');
  if(!['brush','erase','picker','hand'].includes(ui.tool))setTool('brush');
  const work=$('#work');bk.prev3d={on:v3.on,w:getComputedStyle(work).getPropertyValue('--pane3d')};
  if(!v3.on)toggle3D(true);if(!v3.pop){work.style.setProperty('--pane3d',Math.round(work.clientWidth*.58)+'px');}
  if(bk.paint)v3.paintOn=true;
  bakeSyncMesh();buildBakePanel();build3dPane();bk.dirty=true;v3.mapsDirty=true;v3.dirty=true;resizeGL();fit();requestRender(true);}
function bakeExit(){tabDocExit('bake');const p=bk.prev3d;bk.prev3d=null;v3.btex=null;
  if(p&&!p.on)toggle3D(false);else if(p&&!v3.pop){$('#work').style.setProperty('--pane3d',p.w||'0px');}
  /* back to the model the 3D view had (even when it closes: Convert and Paint reopen it) */
  if(v3.on||v3.mesh===bakeCfg.low)v3LoadModel(true);if(v3.on)build3dPane();v3.mapsDirty=true;v3.dirty=true;resizeGL();fit();requestRender(true);}
/* the 3D view shows the model being baked onto */
function bakeSyncMesh(){if(ui.mode!=='bake'||!v3.on)return;const C=bakeCfg,was=v3.mesh;if(C.low){const S=typeof bgLowShown==='function'?bgLowShown(C.low):C.low;if(v3.mesh!==S)v3SetMesh(S,true);}else v3LoadModel(true);if(v3.mesh!==was&&v3.on)build3dPane();v3.dirty=true;}
function bakeReset(){if(typeof lightPreviewFree==='function')lightPreviewFree();for(const k in bk.res)disposeTarget(bk.res[k]);for(const k in bk.acc)disposeTarget(bk.acc[k]);bk.res={};bk.acc={};bk.opts=null;bk.src=null;bk.kinds=[];
  if(bk.hg){bkFreeHigh(bk.hg);bk.hg=null;bk.hgKey=null;}for(const k in bk.maps)if(bk.maps[k]){disposeTarget(bk.maps[k]);bk.maps[k]=null;}bk.L={};bk.stale.clear();bk.sentLayers=[];bk.dirty=true;}

/* ---------- the maps you paint to fix the bake ---------- */
function bakeMapT(k,create){let t=bk.maps[k];if(t&&(t.w!==doc.w||t.h!==doc.h)){disposeTarget(t);t=bk.maps[k]=null;}
  if(!t&&create){t=bk.maps[k]=makeTarget(doc.w,doc.h,8,false);clearTarget(t,BK_PAINT[k].fill);}return t;}
function bakeMapL(k){const T=bakeMapT(k,true);let L=bk.L[k];if(!L||L.target!==T)L=bk.L[k]={target:T,lockAlpha:false,bakeMap:k,
    onRecord(r,rect){const u=r.undo,re=r.redo;r.undo=function(){u.call(this);bakeMapEdited(rect);};r.redo=function(){re.call(this);bakeMapEdited(rect);};bakeMapEdited(rect);}};return L;}
/* what painting in the Bake tab paints on (false: nothing, with a message already shown) */
/* the grey the brush paints skew or offset fixes with (the Bake tab has no colour panel) */
function bakePaintColor(){const val=bk.val||(bk.val={skew:0,offset:.85}),v=val[bk.paint]==null?0:val[bk.paint];return [v,v,v];}
function bakeEditTarget(){if(!bk.paint){toast('Pick Skew or Offset under “Fix the bake” to paint fixes.');return false;}if(bk.busy){toast('Wait for the bake to finish.');return false;}
  const L=bakeMapL(bk.paint);useAux(8);return {node:null,target:L.target,isMask:true,erase:BK_PAINT[bk.paint].erase,L};}
/* (0.93.4) skew and offset fixes are softened a little when the baker reads them, so the edge of a stroke never makes a hard jump */
function bakeSoftMap(k){const T=bk.maps[k];if(!T)return T;const r=bk.soft==null?3:bk.soft;if(r<=0.2)return T;
  const key=r+'|'+(bk.offVer||0)+'|'+k;bk.softC=bk.softC||{};const c=bk.softC[k];if(c&&c.key===key&&c.t.w===T.w&&c.t.h===T.h)return c.t;
  if(c)disposeTarget(c.t);const t=makeTarget(T.w,T.h,T.depth,false);gaussian(T,t,r);bk.softC[k]={key,t};return t;}
function bakeMapEdited(rect){bk.dirty=true;bk.offVer=(bk.offVer||0)+1;bk.cageKey=null;v3.dirty=true;requestRender();bakeRegion(rect);}
function bakeClearMap(k){const T=bakeMapT(k);if(!T)return;const before=captureRegionNow(T,0,0,doc.w,doc.h);clearTarget(T,BK_PAINT[k].fill);const after=captureRegionNow(T,0,0,doc.w,doc.h);
  const L=bakeMapL(k),r=regionRecord(L,before,after,0,0,doc.w,doc.h,'Clear '+BK_PAINT[k].name.toLowerCase());L.onRecord(r,[0,0,doc.w,doc.h]);pushUndo(r);toast(BK_PAINT[k].name+' map cleared.');}

/* ---------- baking ---------- */
function bakePrep(L){const C=bgCfg();const high=C.high?bgPlaceHigh(bakeAlign(C.high,L),L):null,cage=C.cage?bakeAlign(C.cage,L).pos:null;let low=Object.assign({},L);
  /* (0.96.6) bake groups (by name, material or hand): rays only find the high-poly of their own group */
  if(C.groupMode!=='off'&&high){const lg=bgLowGroups(L);low.vertPart=new Float32Array(L.verts);for(let t=0;t<lg.tri.length;t++)for(let k=0;k<3;k++)low.vertPart[L.idx[t*3+k]]=lg.tri[t];
    high.bakePart=bgHighGroups(high,L);}
  return {low,high,cage};}
/* the high-poly's search tree, kept between bakes of the same models */
async function bakeHG(L,high,low,step,needCol,whole){const source=high||(bvWidth(bakeCfg.bevel)||whole?low.whole||low:low),key=[bakeCfg.high,L.whole||L,!!(bakeCfg.match&&high),needCol?bakeCfg.idSrc||'auto':'',source.idx,bgSig()],same=k=>k&&k[0]===key[0]&&k[1]===key[1]&&k[2]===key[2]&&k[4]===key[4]&&k[5]===key[5]&&(!needCol||k[3]===key[3]);
  if(bk.hgBuild){const b=bk.hgBuild;try{await b.p;}catch(e){}if(bk.hgBuild===b)bk.hgBuild=null;}
  if(bk.hg&&same(bk.hgKey)&&(!needCol||bk.hg.hasCol))return bk.hg;if(bk.hg){bkFreeHigh(bk.hg);bk.hg=null;bk.hgKey=null;}
  const b={p:bkHighGPU(source,step,needCol)};bk.hgBuild=b;try{bk.hg=await b.p;}finally{if(bk.hgBuild===b)bk.hgBuild=null;}bk.hgKey=key;return bk.hg;}
/* where curvature comes from: the shape (default), the baked normal, or the document's normal map */
function bakeCurvSrc(high){const v=bakeCfg.curvSrc||'mesh';if(v==='normal'&&!high)return 'mesh';if(v==='doc'&&!doc.maps.includes('normal'))return 'mesh';return v;}
function bakeKinds(ks,high){const kinds=ks.filter(k=>k!=='curv');if(ks.includes('curv')){const src=bakeCurvSrc(high);if(src==='mesh')kinds.push(...(high?['cpos','cnrm']:['mcurv']));else if(src==='normal'&&!kinds.includes('normal'))kinds.push('normal');}return kinds;}
const BAKE_PREVIEWS=[['off','Off'],['wave','Wave scan']];
let bakePreviewRun=null;
function bakePreviewControl(C){return seg(BAKE_PREVIEWS,C.preview||'wave',v=>{C.preview=v;if(bk.busy&&v==='off')bakePreviewStop();},'Bake preview');}
function bakePreviewWaveActive(){return !!(bakePreviewRun&&bakePreviewRun.mode==='wave'&&bk.busy);}
function bakePreviewUniforms(){const s=bakePreviewRun;if(!s||s.mode!=='wave'||!bk.busy)return {uBakeWave:false,uBakeWaveT:0,uBakeWaveAmp:0,uBakeWaveMinY:-1,uBakeWaveMaxY:1,uBakeWaveColor:[226/255,164/255,83/255]};
  const radius=v3.mesh&&v3.mesh.radius||1,t=(performance.now()-s.start)/1000;let accent=[226/255,164/255,83/255];try{const c=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();if(c&&typeof hexRGB==='function')accent=hexRGB(c);}catch(e){}
  return {uBakeWave:true,uBakeWaveT:(t%7)/7,uBakeWaveAmp:radius*.035,uBakeWaveMinY:s.waveMinY,uBakeWaveMaxY:s.waveMaxY,uBakeWaveColor:accent};}
function bakePreviewPose(t,base){return {yaw:base.yaw+t*Math.PI*2/7,pitch:base.pitch+Math.sin(t*.42)*.025,dist:base.dist};}
function bakePreviewStart(){bakePreviewStop();const mode=bakeCfg.preview||'wave';if(mode==='off'||!v3.on||!v3.mesh)return;
  const base=Object.assign({},v3.cam),radius=v3.mesh.radius||1,start=performance.now(),settings=typeof v3s==='function'?v3s():null;let waveMinY=-radius,waveMaxY=radius;const pos=v3.mesh.pos;
  if(pos&&pos.length>=3){waveMinY=Infinity;waveMaxY=-Infinity;for(let i=1;i<pos.length;i+=3){waveMinY=Math.min(waveMinY,pos[i]);waveMaxY=Math.max(waveMaxY,pos[i]);}if(!Number.isFinite(waveMinY)||!Number.isFinite(waveMaxY)||waveMaxY-waveMinY<1e-5){waveMinY=-radius;waveMaxY=radius;}}
  const s={base,mode,start,frame:0,settings,spin:settings&&settings.spin,lastDraw:0,waveMinY,waveMaxY};bakePreviewRun=s;if(settings)settings.spin=false;
  s.hit=document.getElementById('v3Hit');s.onInput=()=>bakePreviewStop(true);if(s.hit){s.hit.addEventListener('pointerdown',s.onInput,{once:true,capture:true});s.hit.addEventListener('wheel',s.onInput,{once:true,capture:true});}
  const tick=now=>{if(bakePreviewRun!==s)return;if(!bk.busy||!v3.on||document.hidden){bakePreviewStop();return;}
    if(now-s.lastDraw>=1000/24){Object.assign(v3.cam,base,bakePreviewPose((now-start)/1000,base));v3.dirty=true;requestRender(true);s.lastDraw=now;}s.frame=requestAnimationFrame(tick);};s.frame=requestAnimationFrame(tick);
}
function bakePreviewStop(restore=true){const s=bakePreviewRun;if(!s)return;bakePreviewRun=null;cancelAnimationFrame(s.frame);if(s.hit){s.hit.removeEventListener('pointerdown',s.onInput,true);s.hit.removeEventListener('wheel',s.onInput,true);}
  if(restore)Object.assign(v3.cam,s.base);if(s.settings)s.settings.spin=!!s.spin;v3.dirty=true;if(v3.on)requestRender(true);}
/* full bake of maps ks from low-poly L */
async function runBake(L,ks,opt){opt=opt||{};const C=bakeCfg;if(bk.busy)return;if(typeof lightPreviewStop==='function')await lightPreviewStop();if(bk.busy)return;if(!canFloat){toast('Baking needs 16-bit float support, which this graphics card lacks.');return;}
  if(L.noUV){toast('The low-poly has no UVs: nothing can be baked onto it.');return;}
  if(C.cage&&(C.cage.verts!==L.verts||C.cage.tris!==(L.whole||L).tris)){toast('The cage does not match the low-poly.');return;}
  const {low,high,cage}=bakePrep(L);
  if(!high){const skip=ks.filter(k=>k==='height'||k==='normal'&&!bvWidth(C.bevel));if(skip.length)toast('Without a high-poly, '+skip.map(k=>BAKE_NAMES[k].toLowerCase()).join(' and ')+' would be flat, so '+(skip.length>1?'they are':'it is')+' skipped.');ks=ks.filter(k=>k!=='height'&&(k!=='normal'||!!bvWidth(C.bevel)));if(!ks.length)return;}
  if(ks.includes('curv')&&bakeCfg.curvSrc!==bakeCurvSrc(high))toast(bakeCfg.curvSrc==='normal'?'Curvature from the baked normal needs a high-poly, so it comes from the shape instead.':'The document has no normal map, so curvature comes from the shape instead.');
  const kinds=bakeKinds(ks,high),inTab=ui.mode==='bake';bk.curvSrc=bakeCurvSrc(high);
  if(kinds.includes('id')){const got=bakeIdSource(high||low);if(got.missing)toast(got.missing);}
  const prog={cancelled:false,f:0,msg:'Preparing…',set(f){this.f=f;bakeProgUI();},step(t){this.msg=t;bakeProgUI();}};
  let dlgBar=null;if(!inTab){dlgBar=el('div',{class:'bakebar'},el('div'));const msg=el('p',{class:'note',text:'Preparing…'});prog.set=f=>{dlgBar.firstChild.style.width=(f*100).toFixed(1)+'%';};prog.step=t=>{msg.textContent=t;};
    openDialog({title:'Baking…',body:el('div',{class:'dlg-grid'},msg,dlgBar),okLabel:null,cancelLabel:'Cancel',onCancel(){prog.cancelled=true;}});}
  bk.busy=true;bk.prog=prog;bk.tiles=0;bakeProgUI();bakeSyncMesh();bakePreviewStart();const t0=performance.now();await tick();
  /* start from a clean slate: the model fills in as tiles finish */
  for(const k in bk.res)disposeTarget(bk.res[k]);for(const k in bk.acc)disposeTarget(bk.acc[k]);bk.res={};bk.acc={};bk.stale.clear();bk.dirty=true;
  const o={bevel:C.bevel?Object.assign({},C.bevel):null,size:doc.w,sizeH:doc.h,ss:C.ss,front:C.front*.02,back:C.back*.02,average:C.average,soften:C.soften||0,cage,match:C.match&&!!high,kinds,gfb:typeof btGFB==='function'&&high?btGFB(C):null,
    curvBands:C.curvBands,curvMulti:C.curvMulti!==false,rays:C.rays,light:kinds.includes('light')?JSON.parse(JSON.stringify(lightRig())):null,aoDist:C.aoDist*.02,thickDist:C.thickDist*.02,pad:C.pad,dx:false,seed:Math.random()*10,aoSpread:C.aoSpread,thickRays:C.thickRays,curvRadius:C.curvRadius,curvStr:C.curvStr};
  let res=null;
  try{prog.step('Baking '+ks.map(k=>BAKE_NAMES[k].toLowerCase()).join(', ')+'…');
    const hg=await bakeHG(L,high,low,t=>prog.step(t),kinds.includes('id'),kinds.includes('light'));
    res=await bakeRun(low,high,Object.assign({},o,{hg,acc:bk.acc,skew:bakeSoftMap('skew'),offset:bakeSoftMap('offset'),onTile:(acc,kk)=>bakeShowPartial(acc,kk)}),prog);}
  catch(e){console.error(e);bk.busy=false;bk.prog=null;bakePreviewStop();if(!inTab)closeDialog();bakeProgUI();toast('The bake failed: '+(e.message||e));return;}
  bk.busy=false;bk.prog=null;bakePreviewStop();if(!inTab)closeDialog();
  if(!res){for(const k in bk.acc)disposeTarget(bk.acc[k]);bk.acc={};for(const k in bk.res)disposeTarget(bk.res[k]);bk.res={};bk.opts=null;bakeProgUI();bakeRefresh();toast('Bake cancelled.');return 'cancelled';}
  for(const k in bk.res)disposeTarget(bk.res[k]);bk.res=res;bk.kinds=ks;bk.opts=o;bk.src={L,low,high};bakeDerive();
  if(!ks.includes(bk.show)&&bk.show!=='material'&&!BK_PAINT[bk.show])bk.show='material';
  if(bvWidth(o.bevel)&&ks.includes('normal'))bvSetPreview(false);
  bakeRefresh();if(!opt.quiet)toast('Baked '+ks.length+' map'+(ks.length>1?'s':'')+' in '+((performance.now()-t0)/1000).toFixed(1)+' s.');
  if(!opt.quiet&&(C.autoSend||!inTab))bakeSend();
  if(bk.region){const r=bk.region;bk.region=null;bakeRegion(r);}}
/* curvature: from the shape (gcurv), the baked normal or the document's normal map; then edges and creases
   are weighted and, if asked, split into their own maps (white = strong) */
const FS_BKCURV=`uniform sampler2D uSrc; uniform float uEdges; uniform float uCreases; uniform int uMode; uniform float uStr;
void main(){ vec4 s=texelFetch(uSrc,ivec2(gl_FragCoord.xy),0); float c=(s.r-0.5)*2.0*uStr; c=c>0.0?c*uEdges:c*uCreases;
  float v=uMode==1?clamp(c,0.0,1.0):uMode==2?clamp(-c,0.0,1.0):clamp(0.5+c*0.5,0.0,1.0); o=vec4(vec3(v),1.0); }`;
let bkCurvP=null;
function bakeDerive(){const r=bk.res,C=bakeCfg;for(const k of ['curv','curvEdge','curvCrease','mcurv'])if(r[k]&&k!=='mcurv'){disposeTarget(r[k]);delete r[k];}
  const scaleKeys=[1,2,3,4,5,6].map(i=>'gcurv'+i),freeScales=()=>{for(const k of scaleKeys)if(r[k]){disposeTarget(r[k]);delete r[k];}};
  if(!bk.kinds.includes('curv')){if(r.gcurv){disposeTarget(r.gcurv);delete r.gcurv;}freeScales();return;}
  let raw=null,str=1,fromN=false;
  if(r.gcurv){raw=r.gcurv;delete r.gcurv;}
  else if(r.mcurv){raw=r.mcurv;delete r.mcurv;str=C.curvStr||1;}/* the low-poly on its own: measured at its corners */
  else{fromN=true;const fromDoc=bk.curvSrc==='doc'&&doc.maps.includes('normal'),n=fromDoc?normalComposite(false,null):r.normal;if(!n)return;
    raw=makeTarget(doc.w,doc.h,16,false);const b=acquireD(n.depth),rad=Math.max(1,C.curvRadius||3);gaussian(n,b,Math.max(.8,rad*.35));
    run(P.f_ncurv,raw,{uN:b.tex,uWrap:!!doc.wrap,uStr:1.2*(C.curvStr||1),uMode:{int:0},uStep:rad,uFlipG:!!C.curvFlip});release(b);if(fromDoc)release(n);}
  /* the curvature measured at six growing sizes (mesh bake), or from the normal at six growing steps */
  let scales=null,ownScales=false;if(typeof curvBandsOn==='function'&&curvBandsOn(C.curvBands)&&C.curvMulti!==false){
    if(scaleKeys.every(k=>r[k])){scales=scaleKeys.map(k=>r[k]);}
    else if(fromN){const fromDoc2=bk.curvSrc==='doc'&&doc.maps.includes('normal'),n2=fromDoc2?normalComposite(false,null):r.normal;
      if(n2){scales=[];for(let i=1;i<=6;i++){const t=makeTarget(doc.w,doc.h,16,false),rd=Math.min(96,Math.max(1,(C.curvRadius||3)*Math.pow(2,i))),b2=acquireD(n2.depth);gaussian(n2,b2,Math.max(.8,rd*.35));
          run(P.f_ncurv,t,{uN:b2.tex,uWrap:!!doc.wrap,uStr:1.2*(C.curvStr||1),uMode:{int:0},uStep:rd,uFlipG:!!C.curvFlip});release(b2);scales.push(t);}ownScales=true;}if(fromDoc2&&n2)release(n2);}}
  if(typeof cbBake==='function')raw=cbBake(raw,undefined,scales);/* (0.97.27) curvature detail */
  if(ownScales&&scales)scales.forEach(t=>{if(t&&t.tex)disposeTarget(t);});freeScales();
  if(!bkCurvP)bkCurvP=program(FS_BKCURV);const out=m=>{const t=makeTarget(doc.w,doc.h,doc.depth,false);run(bkCurvP,t,{uSrc:raw.tex,uEdges:C.curvEdges==null?1:C.curvEdges,uCreases:C.curvCreases==null?1:C.curvCreases,uMode:{int:m},uStr:str});return t;};
  r.curv=out(0);if(C.curvParts!==false){r.curvEdge=out(1);r.curvCrease=out(2);}disposeTarget(raw);}
/* while baking: what is done so far, shown straight away */
function bakeShowPartial(acc,kinds){const P=bkPrograms();bk.tiles=(bk.tiles||0)+1;for(const k of kinds){const kk=k==='mcurv'?'curv':k;let t=bk.res[kk];
    if(!t){t=bk.res[kk]=makeTarget(doc.w,doc.h,16,false);}run(P.fin,t,{uSrc:acc[k].tex,uEmpty:BK_EMPTY[k]||[0,0,0,1]});}
  bk.dirty=true;v3.dirty=true;requestRender();}
/* after a fix is painted: re-bake the quick maps where it changed */
/* (0.93.4) second pass: a moment after the last stroke, AO and thickness are re-baked in the painted patch too */
function bakePass2Queue(rect){const q=bk.p2;bk.p2=q?[Math.min(q[0],rect[0]),Math.min(q[1],rect[1]),Math.max(q[0]+q[2],rect[0]+rect[2])-Math.min(q[0],rect[0]),Math.max(q[1]+q[3],rect[1]+rect[3])-Math.min(q[1],rect[1])]:rect.slice();
  clearTimeout(bk.p2t);bk.p2t=setTimeout(bakePass2,1200);}
async function bakePass2(){if(!bk.opts||!bk.src||!bk.p2)return;if(bk.busy||bk.regionBusy||bk.painting){bk.p2t=setTimeout(bakePass2,600);return;}
  const rect=bk.p2,slow=bk.opts.kinds.slice();bk.p2=null;
  const g=2+Math.ceil((bk.soft==null?3:bk.soft)*1.5),r=[Math.max(0,rect[0]-g),Math.max(0,rect[1]-g),Math.min(doc.w,rect[0]+rect[2]+g),Math.min(doc.h,rect[1]+rect[3]+g)];
  bk.regionBusy=true;bakeProgUI();const S=bk.src,prog={cancelled:false,set(){},step(){}};
  try{const hg=await bakeHG(S.L,S.high,S.low,()=>{},false);
    const res=await bakeRun(S.low,S.high,Object.assign({},bk.opts,{kinds:slow,hg,acc:bk.acc,rect:r,into:bk.res,skew:bakeSoftMap('skew'),offset:bakeSoftMap('offset')}),prog);
    if(res){for(const k in res){if(bk.res[k]&&bk.res[k]!==res[k])disposeTarget(bk.res[k]);bk.res[k]=res[k];bk.stale.delete(k);}if(bk.kinds.includes('curv')&&(res.gcurv||res.normal))bakeDerive();}}
  catch(e){console.error(e);}
  bk.regionBusy=false;bakeRefresh();if(bk.region){const q=bk.region;bk.region=null;bakeRegion(q);}}
async function bakeRegion(rect){if(!bk.opts||!bk.src)return;const g=2+Math.ceil((bk.soft==null?3:bk.soft)*1.5),r=[Math.max(0,rect[0]-g),Math.max(0,rect[1]-g),Math.min(doc.w,rect[0]+rect[2]+g),Math.min(doc.h,rect[1]+rect[3]+g)];
  if(bk.busy||bk.regionBusy){bk.region=bk.region?[Math.min(bk.region[0],rect[0]),Math.min(bk.region[1],rect[1]),Math.max(bk.region[0]+bk.region[2],rect[0]+rect[2])-Math.min(bk.region[0],rect[0]),Math.max(bk.region[1]+bk.region[3],rect[1]+rect[3])-Math.min(bk.region[1],rect[1])]:rect.slice();return;}
  const quick=bk.opts.kinds.filter(k=>k!=='ao'&&k!=='thick');for(const k of bk.opts.kinds)if(k==='ao'||k==='thick')bk.stale.add(k);bakePass2Queue(rect);
  if(!quick.length){buildBakePanel();return;}
  bk.regionBusy=true;bakeProgUI();const S=bk.src,prog={cancelled:false,set(){},step(){}};
  try{const hg=await bakeHG(S.L,S.high,S.low,()=>{},quick.includes('id'));
    const res=await bakeRun(S.low,S.high,Object.assign({},bk.opts,{kinds:quick,ss:1,hg,acc:bk.acc,rect:r,into:bk.res,skew:bakeSoftMap('skew'),offset:bakeSoftMap('offset')}),prog);
    if(res){for(const k in res){if(bk.res[k]&&bk.res[k]!==res[k])disposeTarget(bk.res[k]);bk.res[k]=res[k];}if(bk.kinds.includes('curv')&&(res.gcurv||res.normal))bakeDerive();}}
  catch(e){console.error(e);}
  bk.regionBusy=false;bakeRefresh();
  if(bk.region){const q=bk.region;bk.region=null;bakeRegion(q);}}
/* baked maps -> layers (replacing the ones sent before, if asked) */
/* Send to the painting: the ticked maps, as plain layers (no folders), scaled to the painting's size when it differs.
   As layers (the default) every grey or colour result is also in the base colour, so bakes blend with each other there
   (curvature on Overlay over AO…), and AO, curvature and height are in their own maps too. Maps only: each in its own map. */
const BK_SEND_ORDER=['normal','height','ao','curv','curvEdge','curvCrease','thick','wnormal','position','id','light'];
/* ---- where the ID map's colours come from (Other tab): separate meshes (parts), materials, vertex colours,
   or ZBrush polypaint; Auto uses vertex colours, else material colours, else one colour per part ---- */
const BK_ID_SRC=[['auto','Auto'],['part','Separate meshes'],['mat','Materials'],['uv','UV islands'],['vertex','Vertex colours'],['poly','Polypaint']];
function bakeIdHas(M){const n=M?M.pos.length/3:0,T=M?M.idx.length/3:0,pieces=M?meshIdParts(M):null,parts=pieces?.names||[],partIds=pieces?.ids;
  return {part:!!(M&&parts.length>1&&partIds&&partIds.length===T),partCount:parts.length,mat:!!(M&&M.matNames&&M.matNames.length>1&&M.triMat&&M.triMat.length===T),
    vertex:!!(M&&M.vcol&&M.vcol.length===n*4),poly:!!(M&&M.pcol&&M.pcol.length===n*4),uv:!!(M&&!M.noUV&&M.uv&&M.uv.length===n*2)};}
function bakeIdPalette(M,count,tag,names){let seed=2166136261;for(const c of String(tag)+'|'+(M.name||'mesh')+'|'+(names||[]).join('|'))seed=Math.imul(seed^c.charCodeAt(0),16777619);
  const rand=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
  const hue0=rand(),rgb=(h,s,v)=>{h=((h%1)+1)%1*6;const i=Math.floor(h),f=h-i,p=v*(1-s),q=v*(1-s*f),t=v*(1-s*(1-f));return [[v,t,p],[q,v,p],[p,v,t],[p,q,v],[t,p,v],[v,p,q]][i%6];};
  return Array.from({length:Math.max(1,count)},(_,i)=>rgb(hue0+i*.618033988749895,.72+rand()*.22,.82+rand()*.16));}
function bakeIdSource(M){const requested=bakeCfg.idSrc||'auto',h=bakeIdHas(M),T=M.idx.length/3,parts=meshIdParts(M).names,partIds=meshIdParts(M).ids;let missing=null;
  const per=(ids,names,tag)=>{const list=names&&names.length?names:['mesh'],colors=bakeIdPalette(M,list.length,tag,list),o=new Float32Array(T*3);for(let t=0;t<T;t++){const id=ids&&ids.length===T?ids[t]|0:0;o.set(colors[id]||colors[0],t*3);}return o;};
  const setPart=()=>{M.triCol=per(partIds,parts,'mesh');},setMat=()=>{M.triCol=per(M.triMat,M.matNames||['material'],'material');},fallback=()=>h.mat?setMat():setPart();
  M.col=null;M.triCol=null;let s=requested;
  if(s==='auto')s=h.vertex?'vertex':h.mat?'mat':'part';
  if(s==='vertex'||s==='poly'){const a=s==='vertex'?M.vcol:M.pcol;if(h[s])M.col=a;else{missing=(s==='vertex'?'This model has no vertex colours':'This model has no polypaint (export it from ZBrush as OBJ with Polypaint on)')+', so the ID uses materials or separate meshes.';fallback();}}
  else if(s==='part')setPart();
  else if(s==='mat')setMat();
  else if(s==='uv'){if(h.uv){const I=uwIslands(M),names=Array.from({length:I.count},(_,i)=>'UV island '+(i+1));M.triCol=per(I.ids,names,'uv');}else{missing='This model has no usable UVs, so the ID uses materials or separate meshes.';fallback();}}
  return {missing,source:s};}
/* ---- one bake per material (texture set): the low-poly's triangles of that material, the same vertices ---- */
function meshSubset(L,k,tile=null){const T=L.idx.length/3,M=L.triMat,keep=[];for(let t=0;t<T;t++)if((k==null||!M||M[t]===k)&&(!tile||(()=>{const ix=L.idx,uv=L.uv,a=ix[t*3],b=ix[t*3+1],c=ix[t*3+2],q=p3UdimAddress((uv[a*2]+uv[b*2]+uv[c*2])/3,(uv[a*2+1]+uv[b*2+1]+uv[c*2+1])/3);return q&&q.id===tile.id;})()))keep.push(t);
  const idx=new Uint32Array(keep.length*3),uv=tile&&L.uv?new Float32Array(L.uv):L.uv;if(tile&&uv)for(let i=0;i<uv.length;i+=2){uv[i]-=tile.u;uv[i+1]-=tile.v;}
  const per=(a,w)=>{if(!a)return a;const o=new a.constructor(keep.length*w);keep.forEach((t,i)=>{for(let c=0;c<w;c++)o[i*w+c]=a[t*w+c];});return o;};
  keep.forEach((t,i)=>{idx[i*3]=L.idx[t*3];idx[i*3+1]=L.idx[t*3+1];idx[i*3+2]=L.idx[t*3+2];});
  return Object.assign({},L,{idx,uv,tris:keep.length,triPart:per(L.triPart,1),triIdPart:per(L.triIdPart,1),triCol:per(L.triCol,3),triMat:per(L.triMat,1),whole:L,setRanges:null,_topo:null});}
const bkMats=L=>(L&&L.matNames&&L.matNames.length>1&&L.triMat)?L.matNames:null;
async function runBakeSets(L,ks){const names=bkMats(L);if(!names){bk.byMat=null;return runBake(L,ks);}
  for(const n in bk.byMat||{})if(n!==bk.matShow)for(const k in bk.byMat[n].res)disposeTarget(bk.byMat[n].res[k]);bk.byMat={};const t0=performance.now();
  const skip=bakeCfg.skip||{},todo=names.map((n,i)=>i).filter(i=>!skip[names[i]]);if(!todo.length){bk.byMat=null;toast('Every material is hidden. Show at least one to bake.');return;}
  for(let j=0;j<todo.length;j++){const i=todo[j];bk.res={};const r=await runBake(meshSubset(L,i),ks,{quiet:true});if(r==='cancelled'||!Object.keys(bk.res).length){bk.byMat=null;return;}
    bk.byMat[names[i]]={res:bk.res,kinds:bk.kinds,opts:bk.opts,src:bk.src};toast('Baked “'+names[i]+'” ('+(j+1)+' of '+todo.length+').');}
  bk.matShow=null;bakeShowMat(names[todo[0]]);toast('Baked '+todo.length+' material'+(todo.length>1?'s':'')+' in '+((performance.now()-t0)/1000).toFixed(1)+' s.');if(bakeCfg.autoSend)bakeSend();}
/* (0.36.2) an eyeball per material: hidden ones are left out of the bake, so a big model can be baked in groups */
function bkMatEyes(C){const names=bkMats(bkLow());C.skip=C.skip||{};const box=el('div',{class:'p3sets bkmats',id:'bkMatEyes',title:'Materials to bake'},el('div',{class:'sub',text:'Materials to bake'}));
  for(const n of names){const b=el('button',{class:'eye p3eye',type:'button','aria-label':(C.skip[n]?'Bake ':'Leave out ')+n,'aria-pressed':String(!C.skip[n]),title:C.skip[n]?'Left out of the bake. Click to include it.':'Will be baked. Click to leave it out.'});
    b.innerHTML=C.skip[n]?eyeOff:eyeOn;b.addEventListener('click',()=>{C.skip[n]=!C.skip[n];box.replaceWith(bkMatEyes(C));});
    box.append(el('div',{class:'p3set'+(C.skip[n]?' missing':'')},b,el('span',{class:'p3sn',text:n})));}
  return box;}
/* which material's results are shown (and sent to Paint, exported, fixed) */
function bakeShowMat(n){const B=bk.byMat;if(!B||!B[n])return;if(bk.matShow&&B[bk.matShow])Object.assign(B[bk.matShow],{res:bk.res,kinds:bk.kinds,opts:bk.opts,src:bk.src});
  const E=B[n];bk.res=E.res;bk.kinds=E.kinds;bk.opts=E.opts;bk.src=E.src;bk.matShow=n;bakeRefresh();}
/* Send to 3D Paint: the low-poly and the ticked maps, each material's to its own texture set */
function bakeSendP3(){if(!Object.keys(bk.res).length){toast('Bake first.');return;}const ks=bakeSendSelected();
  if(!ks.length){toast('Tick at least one map to send.');return;}
  if(bk.byMat&&bk.matShow)Object.assign(bk.byMat[bk.matShow],{res:bk.res});
  const L=bk.src&&bk.src.L?(bk.src.L.whole||bk.src.L):bkLow(),by={};if(bk.byMat)for(const n in bk.byMat)by[n]=bk.byMat[n].res;else by['*']=bk.res;
  p3ReceiveBake(L,by,ks,!!bakeCfg.p3Layers);}
function bakeSendable(){const res=bk.res,ks=bk.kinds;return BK_SEND_ORDER.filter(k=>res[k]&&(k==='curvEdge'||k==='curvCrease'?ks.includes('curv'):ks.includes(k)));}
function bakeSendMapOn(k){return bakeCfg.send?.[k]??(k!=='curvEdge'&&k!=='curvCrease');}
function bakeSendSelected(){return bakeSendable().filter(bakeSendMapOn);}
function bakeSend(){const res=bk.res;if(!Object.keys(res).length){toast('Bake first.');return;}const asLayers=bakeCfg.sendAs!=='maps';
  const selected=bakeSendSelected(),ks=selected.filter(k=>k!=='light'||bakeCfg.lightLayer===true);
  if(!ks.length){
    if(selected.includes('light'))toast('Enable “Add baked Lighting as a layer” to send Lighting to Paint.');
    else toast('Tick at least one map to send.');
    return;
  }
  const own={normal:'normal',height:'height',ao:'ao',curv:'curv'},inBase=k=>asLayers||!own[k],hiddenK=k=>!own[k]||(k==='height'&&asLayers&&false);
  let n=0,replaced=false;
  withPaintDoc(()=>{const need=ks.map(k=>own[k]).filter(Boolean).filter(m=>!doc.maps.includes(m));if(need.length)setDocMaps([...doc.maps,...need],'Add maps for the bake');
    const mk=k=>{const name=k==='curvEdge'||k==='curvCrease'?BAKE_NAMES[k]:k==='thick'||k==='wnormal'||k==='position'||k==='id'?BAKE_NAMES[k]:'Baked '+(k==='ao'?'AO':BAKE_NAMES[k].toLowerCase());
      const L=newLayerObj(name),m=own[k]||'base';for(const x of Object.keys(L.maps))if(x!=='base'&&x!==m){disposeTarget(L.maps[x]);delete L.maps[x];}
      copyScaled(res[k],ensureMapTarget(L,m));if(m!=='base'){if(inBase(k)&&k!=='normal')copyScaled(res[k],ensureMapTarget(L,'base'));else L.blankBase=true;setMapModeOf(L,m,0);}
      if(k==='light'){L.mode=MODES.indexOf('Multiply');L.visible=true;}/* the baked light over the colour */
      L.baked=true;if(hiddenK(k)&&k!=='light')L.visible=false;return L;};
    const old=bakeCfg.replace?bk.sentLayers.filter(x=>x.parent&&allNodes().includes(x)):[];replaced=old.length>0;
    structOp(old.length?'Replace baked layers':'Bake',()=>{for(const x of old)detachNode(x);const Ls=ks.map(mk);for(const L of Ls)insertNode(L,doc.root);bk.sentLayers=Ls;n=Ls.length;
      if(ui.mode!=='bake'){const vis=Ls.filter(L=>L.visible);const last=vis[vis.length-1]||Ls[Ls.length-1];if(last)selectOnly(last);}});
    syncTargets();changedAll();refreshMapsUI();});
  if(typeof v3Changed==='function')v3Changed();
  if(ui.mode==='bake')toast((replaced?'Replaced the baked layers':'Sent '+n+' baked map'+(n>1?'s':'')+' to the painting')+(asLayers?', as layers you can blend.':'.'));
  return n;
}
/* Export: the ticked maps straight to image files (a folder on the desktop, a zip in the browser) */
async function bakeExport(){const ks=bakeSendSelected();
  if(!ks.length){toast(Object.keys(bk.res).length?'Tick at least one map to export.':'Bake first.');return;}
  let dir=null;if(platform.isDesktop){dir=await platform.pickFolder();if(!dir)return;}
  const base=pascal(((bk.src&&bk.src.L&&bk.src.L.name)||'Bake').replace(/[_\-\s]*(low|lo|lp)(poly)?$/i,''))||'Bake',W=doc.w,H=doc.h;
  const fileOf={normal:'Normal',height:'Height',ao:'AO',curv:'Curvature',curvEdge:'CurvatureEdges',curvCrease:'CurvatureCreases',thick:'Thickness',wnormal:'WorldNormal',position:'Position',id:'ID',light:'Lighting'};
  loadStart('Exporting baked maps');try{const files=[];let i=0;
    for(const k of ks){loadSet(i++/ks.length,BAKE_NAMES[k]+'…');await loadPaint();const col=k==='normal'||k==='wnormal'||k==='position'||k==='id'||k==='light',C=col?3:1;let f=readMapF(bk.res[k],col?4:1);if(C===3)f=dropAlpha(f,W*H);
      const blob=await encodeTex(W,H,f,C,'png',(k==='height'||k==='normal')&&canFloat?16:8);files.push({name:base+'_'+fileOf[k]+'.png',data:new Uint8Array(await blob.arrayBuffer())});}
    if(dir){const sep=dir.includes('\\')?'\\':'/';for(const f of files)await platform.writeFile(dir.replace(/[\\/]$/,'')+sep+f.name,f.data);toast('Saved '+files.length+' baked map'+(files.length>1?'s':'')+' to '+dir);}
    else{const r=await deliver(base+'_bake.zip',await makeZipMulti(files));toast(deliveredText(r,'Baked maps'));}}
  catch(e){console.error(e);toast('Export failed: '+(e.message||e));}finally{loadEnd();}}

/* estimate offset: bake height with a long reach, then set each pixel's reach to what it needed */
const FS_BKEST=`uniform sampler2D uH; uniform float uRange; uniform float uFront; uniform float uBack;
void main(){ vec4 h=texelFetch(uH,ivec2(gl_FragCoord.xy),0); float d=(h.r-0.5)*2.0*uRange; float need=d>0.0?d/max(uFront,1e-6):-d/max(uBack,1e-6);
  float v=clamp(need*1.25*0.5,0.04,1.0); if(abs(h.r-0.5)<1e-4) v=0.5; o=vec4(v,v,v,1.0); }`;
let bkEstP=null;
async function bakeEstimateOffset(){if(bk.busy)return;const C=bakeCfg;if(!C.high){toast('Estimating the offset needs a high-poly.');return;}const L=bkLow();if(L.noUV){toast('The low-poly has no UVs.');return;}
  const {low,high,cage}=bakePrep(L);const reach=4,f=C.front*.02,b=C.back*.02;
  const prog={cancelled:false,f:0,msg:'Estimating the offset…',set(x){this.f=x;bakeProgUI();},step(t){this.msg=t;bakeProgUI();}};bk.busy=true;bk.prog=prog;bakeProgUI();await tick();
  try{const hg=await bakeHG(L,high,low,t=>prog.step(t));
    const res=await bakeRun(low,high,{size:doc.w,sizeH:doc.h,ss:1,front:f*reach,back:b*reach,average:C.average,cage,match:C.match,kinds:['height'],rays:8,aoDist:.1,thickDist:.1,pad:4,dx:false,hg},prog);
    if(res&&res.height){if(!bkEstP)bkEstP=program(FS_BKEST);const T=bakeMapT('offset',true),before=captureRegionNow(T,0,0,doc.w,doc.h);
      const t=makeTarget(doc.w,doc.h,8,false);run(bkEstP,t,{uH:res.height.tex,uRange:Math.max(f,b)*reach,uFront:f,uBack:b});gaussian(t,T,3);disposeTarget(t);disposeTarget(res.height);
      const after=captureRegionNow(T,0,0,doc.w,doc.h),Lm=bakeMapL('offset'),r=regionRecord(Lm,before,after,0,0,doc.w,doc.h,'Estimate offset');Lm.onRecord(r,[0,0,doc.w,doc.h]);pushUndo(r);
      toast('Offset estimated. Bake again to use it; paint over it to adjust.');}}
  catch(e){console.error(e);toast('Estimating failed: '+(e.message||e));}
  bk.busy=false;bk.prog=null;bk.dirty=true;bakeRefresh();}

/* ---------- showing results: canvas and model ---------- */
const FS_BKTINT=`uniform sampler2D uB; uniform sampler2D uM; uniform int uMode; uniform int uHasB; uniform vec3 uGrey;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec4 b=uHasB==1?texelFetch(uB,p,0):vec4(uGrey,1.0); vec3 c=b.a>1e-5?b.rgb/b.a:uGrey;
  if(uMode==1){ float m=texelFetch(uM,p,0).r; c=mix(c,vec3(1.0,0.36,0.16),(1.0-m)*0.8); }
  else if(uMode==2){ float d=texelFetch(uM,p,0).r-0.5; c=d>0.0?mix(c,vec3(1.0,0.62,0.12),min(1.0,d*1.6)):mix(c,vec3(0.2,0.5,1.0),min(1.0,-d*1.6)); }
  else if(uMode==3){ float m=texelFetch(uM,p,0).r; c=vec3(m); }
  o=vec4(c,1.0); }`;
let bkTintP=null;
/* the paint map as it looks right now (with the stroke being painted) */
function bakePaintLive(k){const T=bakeMapT(k);if(!T)return null;const L=bk.L[k];
  if(stroke&&L&&stroke.L===L&&stroke.o.tool!=='smudge'){const t=acquireD(8);run(P.merge,t,Object.assign({uSrc:beforeT.tex,uStrokeTex:strokeT.tex,uStroke:{int:strokeMode(stroke.o)},uStrokeColor:stroke.o.color,...tintU(),uStrokeOpacity:stroke.o.opacity,uLockAlpha:false},tonalU(stroke.o),chanU(null),selU(stroke.o)));return {t,tmp:true};}
  return {t:T,tmp:false};}
function bakeTint(dst,base,paintK,mode){if(!bkTintP)bkTintP=program(FS_BKTINT);const pm=paintK?bakePaintLive(paintK):null;
  run(bkTintP,dst,{uB:base?base.tex:dummy,uHasB:!!base,uM:pm?pm.t.tex:dummy,uMode:{int:pm?mode:0},uGrey:[.62,.62,.64]});if(pm&&pm.tmp)release(pm.t);}
function bkEnsure(name,depth){let t=bk[name];if(!t||t.w!==doc.w||t.h!==doc.h){if(t)disposeTarget(t);t=bk[name]=makeTarget(doc.w,doc.h,depth||8,false);}return t;}
/* canvas: the chosen baked map (normal when showing the material), tinted where fixes are painted */
function bakeViewTex(){const t=bkEnsure('view2d',8),live=stroke&&stroke.L&&stroke.L.bakeMap;
  if(bk.dirty||live||bk.busy){const k=bk.show==='material'?(bk.res.normal?'normal':Object.keys(bk.res)[0]):bk.show;
    if(BK_PAINT[k])bakeTint(t,null,k,3);else bakeTint(t,bk.res[k]||null,bk.paint,bk.paint==='skew'?1:2);}
  return t;}
/* model: lit clay with the baked normal and AO, or one map on its own */
function bakeV3Refresh(){if(bk.docBase&&v3.mapsDirty){const t=compositeMap('base');v3MapTex('base',t);release(t);v3.mapsDirty=false;bk.dirty=true;}
  const lpv=typeof lightPreviewTick==='function'&&lightPreviewTick(),lpWas=bk.lpShown;bk.lpShown=lpv;
  const live=stroke&&stroke.L&&stroke.L.bakeMap;if(!bk.dirty&&!live&&!bk.busy&&v3.btex&&lpv===lpWas)return;
  const tint=bkEnsure('tint',8),r=bk.res,T={};let unlit=false;
  if(bk.uvCheck&&typeof uvViewTarget==='function'){const vt=uvViewTarget();if(vt){T.base=vt.t;unlit=vt.unlit;}}
  if(T.base);
  else if(lpv){bakeTint(tint,lp.view,bk.paint,bk.paint==='skew'?1:2);T.base=tint;unlit=true;/* (0.95.5) live Lighting preview */}
  else if(bk.show==='material'){bakeTint(tint,bk.docBase?(v3.tex.base||null):null,bk.paint,bk.paint==='skew'?1:2);T.base=tint;if(r.normal)T.nfinal=r.normal;if(r.ao)T.ao=r.ao;}
  else if(BK_PAINT[bk.show]){bakeTint(tint,null,bk.show,3);T.base=tint;unlit=true;}
  else{bakeTint(tint,r[bk.show]||null,bk.paint,bk.paint==='skew'?1:2);T.base=tint;unlit=true;}
  v3.btex=T;v3.bunlit=unlit;bk.dirty=false;v3.dirty=true;}
function bakeRefresh(){bk.dirty=true;v3.dirty=true;requestRender(true);if(ui.mode==='bake')buildBakePanel();}

/* ---------- loading models: button, menu or drag and drop ---------- */
function bakeSetModel(key,m){if(bk.busy){toast("Wait for the bake to finish.");return;}const C=bakeCfg;C[key]=m;if(key==='high'){C.highMeshes=[m];bk.hgKey=null;bkHighViewFree();}
  toast('Loaded “'+m.name+'” as the '+(key==='high'?'high-poly':key==='low'?'low-poly':'cage')+': '+m.tris.toLocaleString()+' triangles.'+(key==='low'&&m.noUV?' It has no UVs, so nothing can be baked onto it.':'')+(key==='high'&&m.tris>6e6?' That is very large; baking will be slow.':''));
  if(key==='low')bakeSyncMesh();bk.cageKey=null;v3.dirty=true;requestRender();if(ui.mode==='bake')buildBakePanel();}
/* which slot a file belongs in, from its name (crate_low, crate_high, crate_cage) */
function bakeGuessSlot(name){const n=baseName(name).toLowerCase();if(/cage/.test(n))return 'cage';if(/(^|[_\-\s.])(high|hi|hp)(poly)?($|[_\-\s.\d])|highpoly/.test(n))return 'high';if(/(^|[_\-\s.])(low|lo|lp)(poly)?($|[_\-\s.\d])|lowpoly/.test(n))return 'low';return null;}
async function bakeDropFiles(files,key){files=[...files];const models=files.filter(f=>isModelName(f.name));if(!models.length){toast('Drop an OBJ, glTF, GLB or FBX model.');return;}
  for(const f of models){let k=key||bakeGuessSlot(f.name);if(!k){if(models.length>1){toast('Name the files “…_low” and “…_high”, or drop each one on its row.');continue;}k=bakeCfg.high?'low':'high';}
    loadModelStart(f.name);try{let m=await parseModelFile(f,files);if(k==='low')m=await uvImportCheck(m);if(k==='high'&&bakeCfg.high)bakeAddHigh(m);else bakeSetModel(k,m);}catch(e){if(e.message==='Import cancelled.')toast('Import cancelled.');else{console.warn(e);toast('“'+f.name+'” could not be loaded: '+(e.message||e));}}finally{loadEnd();}}}
function bakeDropZone(node,key){node.addEventListener('dragover',e=>{if([...e.dataTransfer.types].includes('Files')){e.preventDefault();e.stopPropagation();node.classList.add('dropon');}});
  node.addEventListener('dragleave',()=>node.classList.remove('dropon'));
  node.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();node.classList.remove('dropon');bakeDropFiles(e.dataTransfer.files,key);});}

/* ---------- the cage, drawn over the model: where the rays start ---------- */
function bakeCageDirty(){bk.cageKey=null;bakeCageFlash();}
function bakeCageGPU(){const C=bakeCfg,L=v3.mesh;if(!L||!L.pos||!L.idx)return null;const key=[L,C.cage,C.front,C.average,bk.maps.offset?bk.offVer||0:-1].join('|');
  if(bk.cageGPU&&bk.cageKey===key)return bk.cageGPU;
  if(bk.cageGPU){const g=bk.cageGPU;gl.deleteVertexArray(g.vao);gl.deleteVertexArray(g.evao);gl.deleteBuffer(g.vb);gl.deleteBuffer(g.ib);gl.deleteBuffer(g.eb);bk.cageGPU=null;}
  const n=L.pos.length/3,pos=new Float32Array(n*3);
  if(C.cage&&C.cage.verts===L.verts&&C.cage.tris===L.tris)pos.set(bakeAlign(C.cage,L).pos);
  else{const ray=bkRayDirs(L,C.average),f=C.front*.02;let off=null;
    if(bk.maps.offset){off=readRGBA8(bk.maps.offset);}
    for(let i=0;i<n;i++){let k=1;if(off&&L.uv){const x=clamp(Math.floor(L.uv[i*2]*doc.w),0,doc.w-1),y=clamp(Math.floor(L.uv[i*2+1]*doc.h),0,doc.h-1);k=off[(y*doc.w+x)*4]/255*2;}
      for(let c=0;c<3;c++)pos[i*3+c]=L.pos[i*3+c]+ray[i*3+c]*f*k;}}
  const d=new Float32Array(n*12);for(let i=0;i<n;i++){d.set(pos.subarray(i*3,i*3+3),i*12);if(L.nrm)d.set(L.nrm.subarray(i*3,i*3+3),i*12+3);}
  const at=(i,sz,o)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,sz,gl.FLOAT,false,48,o*4);};
  const vb=gl.createBuffer(),vaoC=gl.createVertexArray();gl.bindVertexArray(vaoC);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);at(0,3,0);at(1,3,3);at(2,2,6);at(3,4,8);
  const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,L.idx,gl.STATIC_DRAW);
  const edges=meshEdges(L),evao=gl.createVertexArray();gl.bindVertexArray(evao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);at(0,3,0);at(1,3,3);at(2,2,6);at(3,4,8);
  const eb=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,edges,gl.STATIC_DRAW);gl.bindVertexArray(vao);
  bk.cageKey=key;return bk.cageGPU={vao:vaoC,evao,vb,ib,eb,count:L.idx.length,ecount:edges.length};}
/* see-through blue shell with its edges, drawn after the model */
/* (0.93.4) the cage fades in when the Front/Back/Cage sliders move, stays a moment, then fades out */
function bakeCageFlash(){bk.cageT=performance.now();bk.cageHold=1;if(!bk.cageRaf)bk.cageRaf=requestAnimationFrame(bakeCageTick);v3.dirty=true;requestRender();}
function bakeCageAlpha(){if(bk.showCage)return 1;if(!bk.cageT)return 0;const t=(performance.now()-bk.cageT)/1000;return t<1?1:Math.max(0,1-(t-1)/.5);}
function bakeCageTick(){bk.cageRaf=0;const a=bakeCageAlpha();v3.dirty=true;requestRender();if(a>0&&!bk.showCage)bk.cageRaf=requestAnimationFrame(bakeCageTick);else bk.cageT=0;}
function bakeDrawCage(common){const fa=bakeCageAlpha();if(!fa||ui.mode!=='bake')return;const g=bakeCageGPU();if(!g)return;
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  useProg(P3.line,Object.assign({},common,{uUseH:false,uCol:[.35,.72,1,.14*fa]}));gl.bindVertexArray(g.vao);gl.drawElements(gl.TRIANGLES,g.count,gl.UNSIGNED_INT,0);
  useProg(P3.line,Object.assign({},common,{uUseH:false,uCol:[.45,.8,1,.55*fa]}));gl.bindVertexArray(g.evao);gl.drawElements(gl.LINES,g.ecount,gl.UNSIGNED_INT,0);
  gl.bindVertexArray(vao);gl.depthMask(true);gl.disable(gl.BLEND);}

/* ---------- panel ---------- */
/* the Bake tab's canvas size (a change clears the bake) */
function bakeSizeSeg(){const ps=paintDocSize(),opts=[[0,'Painting ('+ps[0]+(ps[0]===ps[1]?'':'×'+ps[1])+')'],[512,'512'],[1024,'1K'],[2048,'2K'],[4096,'4K'],[8192,'8K']];
  const g=seg(opts,bakeCfg.size||0,v=>{if(bk.busy){toast('Wait for the bake to finish.');buildBakePanel();return;}bakeCfg.size=v||null;bakeReset();const bs=bakeSize();tabDocResize(bs[0],bs[1],'Bake');bk.dirty=true;buildBakePanel();requestRender(true);},'Bake size');g.classList.add('themeseg');g.id='bkSize';return g;}
/* (0.52) the Bake button: a flame, big letters, and the progress fills the button while it runs */
function bakeGoButton(){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','bkico');svg.setAttribute('aria-hidden','true');
  svg.innerHTML='<path d="M12 2.5c3.4 4.3 6.6 6.8 6.6 11.2a6.6 6.6 0 0 1-13.2 0c0-2.6 1.2-4.2 2.6-5.7.3 1.7 1 2.6 1.9 3 .2-3.2 .8-5.6 2.1-8.5z"/><path class="in" d="M12 11.5c1.5 1.7 2.7 2.8 2.7 4.5a2.7 2.7 0 0 1-5.4 0c0-1.2.7-2 1.3-2.8.4.8.9 1.1 1.4 1.1z"/>';
  const b=el('button',{class:'btn primary',id:'bkGo',type:'button'},el('span',{class:'bkfill','aria-hidden':'true'}),svg,el('span',{class:'bkl',text:'Bake'}));return b;}
/* which maps to send or export, and the buttons */
/* (0.52) the three buttons sit under Bake: they are off while a bake runs or nothing is ticked */
function bakeSendSync(){
  const selected=bakeSendSelected();
  for(const id of ['bkSend','bkSendP3','bkExport']){
    const b=document.getElementById(id);
    if(b)b.disabled=bk.busy||!selected.some(k=>id!=='bkSend'||k!=='light'||bakeCfg.lightLayer===true);
  }
}
function bakeLightLayerOption(id){
  return chk(id,'Add baked Lighting as a layer',bakeCfg.lightLayer===true,v=>{bakeCfg.lightLayer=v;bakeSendSync();});
}
function bakeSendBox(){const box=el('div',{class:'dlg-grid',id:'bkSendBox'}),have=bakeSendable(),t=bakeCfg.send||(bakeCfg.send={});
  box.append(el('div',{class:'sub',text:'Maps to send or export'}),bakeLightLayerOption('bkLightLayer'));
  if(!have.length){box.append(el('p',{class:'note',text:'Bake first: the maps you bake can then be ticked here.'}));return box;}
  box.append(el('div',{class:'chips'},...have.map(k=>chk('bks_'+k,BAKE_NAMES[k],bakeSendMapOn(k),v=>{t[k]=v;bakeSendSync();}))),
    chk('bkP3Layers','Also add other maps as layers in 3D Paint',!!bakeCfg.p3Layers,v=>{bakeCfg.p3Layers=v;}));
  box.title='Sent maps arrive as plain layers (no folders), scaled to the painting when its size differs. In 3D Paint they always become the set’s mesh maps. In the browser, Export gives a zip.';
  return box;}
/* (0.52, Kenn) one bar at the top that stays in view: a big Bake button, the progress, and Send to Paint · Send to 3D Paint · Export */
function bakeActionBar(go,prog){return el('div',{class:'bkbar',id:'bkBar'},go,prog,
  el('div',{class:'bksend'},el('button',{class:'btn',id:'bkSend',text:'Send to Paint',title:'Add the ticked maps to the painting as layers',onclick:bakeSend}),
    el('button',{class:'btn',id:'bkSendP3',text:'Send to 3D Paint',title:'Send the low-poly and the ticked maps to 3D Paint: each material’s maps to its own texture set',onclick:bakeSendP3}),
    el('button',{class:'btn',id:'bkExport',text:'Export…',title:'Save the ticked maps as image files',onclick:bakeExport})));}

/* ---- (0.52) Compare: another program's normal map (Marmoset…) against the baked one ----
   Every pixel gets the angle between the two normals; white = 10° or more. Both green directions are tried and the closer one is used. */
const FS_NCMP=`uniform sampler2D uA; uniform sampler2D uB; uniform int uFlip; uniform int uStat;
void main(){ vec2 uv=gl_FragCoord.xy/vec2(textureSize(uA,0)); vec3 a=normalize(texture(uA,uv).rgb*2.0-1.0+vec3(1e-6)), b=texture(uB,uv).rgb*2.0-1.0; if(uFlip==1) b.y=-b.y; b=normalize(b+vec3(1e-6));
  float deg=degrees(acos(clamp(dot(a,b),-1.0,1.0))); float off=max(degrees(acos(clamp(a.z,-1.0,1.0))),degrees(acos(clamp(b.z,-1.0,1.0))));
  o=uStat==1?vec4(clamp(deg/10.0,0.0,1.0),clamp(off/10.0,0.0,1.0),0.0,1.0):vec4(vec3(clamp(deg/10.0,0.0,1.0)),1.0); }`;
let P_NCMP=null;
function bakeCompareStats(d){let sum=0,n=0,u1=0,u2=0,u5=0;for(let i=0;i<d.length;i+=4){if(d[i+1]<5)continue;const a=d[i]/255*10;sum+=a;n++;if(a<1)u1++;if(a<2)u2++;if(a<5)u5++;}
  return {n,mean:n?sum/n:0,u1:n?u1/n:1,u2:n?u2/n:1,u5:n?u5/n:1};}
async function bakeCompare(){const R=bk.res&&bk.res.normal;if(!R){toast('Bake the normal map first.');return;}
  const fs=await pickFiles('image/*',false,'A normal map',['png','jpg','jpeg','webp','tga','tif','tiff','bmp']),f=fs[0];if(!f)return;
  let t;try{t=await fileTarget(f);}catch(e){toast('Could not read '+f.name+': '+(e.message||e));return;}
  try{if(!P_NCMP)P_NCMP=program(FS_NCMP);gl.bindTexture(gl.TEXTURE_2D,t.tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    const W=R.w,H=R.h,tries=[0,1].map(fl=>{const o=makeTarget(W,H,8,false),q=makeTarget(W,H,8,false);run(P_NCMP,q,{uA:R.tex,uB:t.tex,uFlip:{int:fl},uStat:{int:1}});const st=bakeCompareStats(readRGBA8(q));disposeTarget(q);run(P_NCMP,o,{uA:R.tex,uB:t.tex,uFlip:{int:fl},uStat:{int:0}});return {fl,o,st};});
    tries.sort((a,b)=>a.st.mean-b.st.mean);const best=tries[0];for(const x of tries)if(x!==best)disposeTarget(x.o);
    const st=best.st,pc=v=>Math.round(v*100)+'%';
    withPaintDoc(()=>{const L=newLayerObj('Normal difference (white = 10° or more)');copyScaled(best.o,ensureMapTarget(L,'base'));L.baked=true;insertNode(L,doc.root);syncTargets();changedAll();renderLayers();});
    disposeTarget(best.o);
    const body=el('div',{class:'dlg-grid'},el('p',{class:'note',text:f.name+' against the baked normal map'+(best.fl?' (its green channel points the other way, so it was flipped to compare)':'')+':'}),
      el('p',{text:'Average difference: '+st.mean.toFixed(2)+'°'}),el('p',{text:'Within 1°: '+pc(st.u1)+' · within 2°: '+pc(st.u2)+' · within 5°: '+pc(st.u5)}),
      el('p',{class:'note',text:'Counted where either map is not flat. A picture of the difference was added to the painting as a new layer: white is 10° or more.'}));
    openDialog({title:'Compare normal maps',body,okLabel:'OK',cancelLabel:null});
  }finally{disposeTarget(t);}}

function bakeProgUI(){const box=$('#bkProg');if(!box)return;const p=bk.prog;
  if(p||bk.regionBusy){box.hidden=false;box.querySelector('.bakebar div').style.width=((p?p.f:0.5)*100).toFixed(1)+'%';box.querySelector('.note').textContent=p?p.msg:'Updating where you painted…';}
  else box.hidden=true;const b=$('#bkGo');if(b){const l=b.querySelector('.bkl');if(l)l.textContent=bk.busy?'Cancel':'Bake';b.classList.toggle('primary',!bk.busy);b.classList.toggle('busy',!!bk.busy);b.style.setProperty('--p',((p?p.f:bk.busy?.5:0)*100).toFixed(1)+'%');}bakeSendSync();}
function buildBakePanel(){const box=$('#bakeBody');if(!box)return;box.replaceChildren();const C=bakeCfg;
  const row=(label,ctrl)=>el('div',{class:'frow'},el('label',{text:label}),ctrl);
  const modelSel=(key,opts)=>{const s=el('select',{'aria-label':key,id:'bk_'+key});const draw=()=>{s.replaceChildren(...opts().map(([v,t])=>el('option',{value:v,text:t})));s.value=C[key]&&C[key].name?'file':opts()[0][0];};
    const load=async()=>{try{const m=await bakePickModel(key==='low'?{uv:true}:{});if(m)bakeSetModel(key,m);}catch(e){if(e.message==='Import cancelled.')toast('Import cancelled.');else{console.warn(e);toast('This model could not be loaded: '+(e.message||e));}}draw();info();};
    s.onchange=async()=>{if(s.value==='load'){await load();return;}if(s.value!=='file'){C[key]=null;if(key==='high')C.highMeshes=[];}info();if(key==='low')bakeSyncMesh();};draw();
    const btn=el('button',{class:'btn sm',text:'Load…',id:'bk_'+key+'Load',title:'Load a model file (OBJ, glTF, GLB, FBX), or drop one here'});btn.onclick=load;
    const wrap=el('div',{class:'bkmodel'},s,btn);if(key==='high')wrap.append(el('button',{class:'btn sm',id:'bk_highAdd',text:'Add…',title:'Add another high-poly mesh to bake together',disabled:bk.busy,onclick:async()=>{try{const m=await bakePickModel();if(m)bakeAddHigh(m);}catch(e){toast('Could not add this mesh: '+(e.message||e));}}}));bakeDropZone(wrap,key);return wrap;};
  const lowOpts=()=>[['view','Model in the 3D view ('+bakeViewModel().name+')'],...(C.low?[['file',C.low.name+' · '+C.low.tris.toLocaleString()+' triangles']]:[]),['load','Load a model file…']];
  const highOpts=()=>[['none','None: bake the low-poly on its own'],...(C.high?[['file',C.high.name+' · '+C.high.tris.toLocaleString()+' triangles']]:[]),['load','Load a model file…']];
  const cageOpts=()=>[['none','Push out by the front distance'],...(C.cage?[['file',C.cage.name]]:[]),['load','Load a cage model…']];
  const inf=el('p',{class:'note'});
  const info=()=>{const L=bkLow();const bits=[];if(L.noUV)bits.push('The low-poly has no UVs: nothing can be baked onto it.');
    if(C.cage&&(C.cage.verts!==L.verts||C.cage.tris!==L.tris))bits.push('The cage must be the low-poly pushed outwards: same vertices and triangles ('+L.verts+' / '+L.tris+'). This one does not match.');
    if(C.match){const lp=new Set((L.partNames||[]).map(partBase)),hp=new Set(((C.high||{}).partNames||[]).map(partBase));const both=[...lp].filter(x=>hp.has(x));
      bits.push(both.length?'Matching '+both.length+' part'+(both.length>1?'s':'')+' by name: '+both.slice(0,6).join(', ')+(both.length>6?'…':'')+'.':'No part names match between the models (use names like “crate_low” and “crate_high”).');}
    inf.textContent=bits.join(' ');};
  const S=(id,label,key,min,max,step,fmt)=>makeSlider({id,label,min,max,step,value:C[key],fmt,onInput:v=>{C[key]=v;}}).el;
  const on=k=>'';/* (0.97) the tick is on the map's row in Maps (an empty string: append(null) would write "null") */
  const note=t=>el('p',{class:'note',text:t});
  /* one tab of settings per map, plus the ones they share */
  const TABS=[['general','General'],['normal','Normal'],['ao','AO'],['curv','Curvature'],['height','Height'],['thick','Thickness'],['wnormal','World normal'],['position','Position'],['id','ID'],['light','Lighting']];
  const baking=t=>!!C.kinds[t];
  const tabPage=T=>{const pg=el('div',{class:'dlg-grid bktab',id:'bkTab_'+T});
    if(T==='general')pg.append(el('div',{class:'sub',text:'Size'}),bakeSizeSeg(),
      makeSlider({id:'bkFront',label:'Front',min:0,max:20,step:.1,value:C.front,fmt:v=>v.toFixed(1)+'%',onInput:v=>{C.front=v;bakeCageDirty();}}).el,makeSlider({id:'bkBack',label:'Back',min:0,max:20,step:.1,value:C.back,fmt:v=>v.toFixed(1)+'%',onInput:v=>{C.back=v;bakeCageFlash();}}).el,
      chk('bkAvg','Average ray directions',C.average,v=>{C.average=v;bakeCageDirty();}),
      el('div',{class:'sub',text:'Anti-aliasing'}),seg([[1,'1×'],[2,'4×'],[4,'16×']],C.ss,v=>{C.ss=v;},'Anti-aliasing'),S('bkPad','Padding','pad',0,64,1,v=>v+'px'),
      el('div',{class:'sub',text:'Send to the document as',title:'Layers: each bake is also a layer in the base colour, so you can blend them (curvature on Overlay over AO). AO, curvature and height go into their own maps too.'}),seg([['layers','Layers'],['maps','Maps only']],C.sendAs==='maps'?'maps':'layers',v=>{C.sendAs=v;},'Send as'),
      el('div',{class:'chips'},chk('bkAuto','Send results automatically',C.autoSend,v=>{C.autoSend=v;}),chk('bkRepl','Replace the last baked layers',C.replace,v=>{C.replace=v;})));
    if(T==='normal')pg.append(on('normal'),makeSlider({id:'bkSoften',label:'Soften normals',min:0,max:1,step:.05,value:C.soften||0,fmt:v=>v<.02?'off':Math.round(v*100)+'%',onInput:v=>{C.soften=v;}}).el,note('Smooths the low-poly’s hard edges while baking (like Marmoset’s Soften normals): the edge bakes as a soft gradient. Smooth the model the same way in your engine.'),bevelBakeControls(),note('Tangent-space normal, OpenGL style (green up). For engines that want DirectX, flip green when exporting (File › Export textures).'));
    if(T==='ao')pg.append(on('ao'),S('bkRays','Rays','rays',8,256,8,v=>String(v)),S('bkAoD','Reach','aoDist',1,100,1,v=>v+'%'),S('bkAoS','Spread','aoSpread',.1,1,.05,pct),
      note('Rays: how many each pixel sends (more is smoother, slower). Reach: how far they look. Spread: narrower keeps the shading to deep cavities.'));
    if(T==='curv'){const flip=chk('bkCurvFlip','Flip green',!!C.curvFlip,v=>{C.curvFlip=v;});flip.hidden=C.curvSrc==='mesh';
      pg.append(on('curv'),el('div',{class:'sub',text:'From'}),seg([['mesh','The shape'],['normal','Baked normal'],['doc','Normal map']],C.curvSrc||'mesh',v=>{C.curvSrc=v;flip.hidden=v==='mesh';},'Curvature from'),
        note('The shape: measured on the high-poly (or the low-poly on its own), right on mirrored and flipped UVs. Baked normal: from the normal baked with it. Normal map: from the document’s own normal map. Flip green if edges and creases come out swapped on some parts.'),
        flip,S('bkCurvR','Radius','curvRadius',1,32,1,v=>v+' px'),S('bkCurvS','Strength','curvStr',.1,4,.05,pct),S('bkCurvE','Edges','curvEdges',0,2,.05,pct),S('bkCurvC','Creases','curvCreases',0,2,.05,pct),el('div',{class:'sub',text:'Curvature detail'}),chk('bkCurvMulti','Measure each size from the model (richer detail; needs a re-bake)',C.curvMulti!==false,v=>{C.curvMulti=v;}),...(typeof curvBandsSliders==='function'?curvBandsSliders(()=>C.curvBands,(k,v)=>{C.curvBands=Object.assign({},C.curvBands||{},{[k]:v});},'bkCb_'):[]),
        chk('bkCurvParts','Also make edges-only and creases-only maps',C.curvParts!==false,v=>{C.curvParts=v;}),
        note('Radius: how far around each point it looks (small: thin sharp edges; large: broad soft ones). Edges and Creases set the light and dark sides on their own.'));}
    if(T==='height')pg.append(on('height'),note('How far the high-poly is above (light) or below (dark) the low-poly, within Front and Back (Geometry).'));
    if(T==='thick')pg.append(on('thick'),S('bkThR','Rays','thickRays',8,256,8,v=>String(v)),S('bkThD','Reach','thickDist',1,100,1,v=>v+'%'),note('White is thick, dark is thin. Reach: how deep it looks.'));
    if(T==='wnormal')pg.append(on('wnormal'),note('The direction each point faces in the world (red = X, green = Y, blue = Z), not bent by the UVs. Masks use it for things like dust on top.'));
    if(T==='position')pg.append(on('position'),note('Where each point is inside the model’s box, as a colour gradient (red = X, green = Y, blue = Z). Masks use it for gradients from bottom to top or side to side.'));
    if(T==='id'){const M=C.high||bkLow(),h=bakeIdHas(M),have=[h.part&&'separate meshes ('+h.partCount+')',h.mat&&'materials ('+M.matNames.length+')',h.uv&&'UVs',h.vertex&&'vertex colours',h.poly&&'polypaint'].filter(Boolean),sources=BK_ID_SRC.filter(([k])=>k!=='uv'||h.uv);
      pg.append(on('id'),el('div',{class:'sub',text:'ID colours from'}),(()=>{const g=seg(sources,C.idSrc||'auto',v=>{C.idSrc=v;},'ID colours from');g.classList.add('themeseg');g.id='bkIdSrc';return g;})(),
        note('The '+(C.high?'high-poly':'low-poly')+' has: '+(have.length?have.join(', '):'one mesh, no materials or colours')+'. Separate meshes: one unique colour per disconnected piece, including pieces joined into one imported object. Materials: one colour per material. UV islands: one colour per connected UV island. Vertex colours: the colours painted on its vertices. Polypaint: ZBrush polypaint (export the OBJ with Polypaint on). Auto: vertex colours, then materials, then separate meshes.'),
        note('In 3D Paint, masks can pick these colours: Alt+click a mask, then ID colour.'));}
    if(T==='light')pg.append(lightTabPage(on('light'),note));
    return pg;};
  /* (0.97, Kenn, with Painter and Marmoset screenshots: no tabs, a "mix"): Marmoset's group tree on top, then foldable sections.
     Maps are ticked rows; ⚙ unfolds that map's settings right under it (several may be open), 🔍 shows that map on the model. */
  const mopen=C.mapOpen||(C.mapOpen={});if(C.tab&&C.tab!=='general'){mopen[C.tab]=true;C.tab=null;}/* an old saved tab opens its map once */
  const secOpen=bkSecState();
  const sec=(id,title,kids,tip)=>{const open=secOpen[id]!==false,body=el('div',{class:'bksecb',hidden:!open},...kids.filter(x=>x!=null&&x!==''&&x!==false));
    const arrow=el('span',{class:'bksecarr',text:open?'▾':'▸'});
    const h=el('button',{class:'bksech',type:'button',id:'bkSec_'+id,'aria-expanded':String(open),title:tip||'',onclick:()=>{const o=body.hidden;body.hidden=!o;arrow.textContent=o?'▾':'▸';h.setAttribute('aria-expanded',String(o));secOpen[id]=o;bkSecSave(secOpen);}},arrow,el('span',{text:title}));
    return el('section',{class:'bksec',id:'bkS_'+id},h,body);};
  const BK_LIST=['normal','ao','curv','height','thick','wnormal','position','id','light'];
  const mapRow=k=>{const pane=el('div',{class:'bkmapset',id:'bkMapSet_'+k,hidden:!mopen[k]}),fill=()=>{if(!pane.firstChild)pane.append(tabPage(k));};if(mopen[k])fill();
    const gear=el('button',{class:'btn sm bkgear'+(mopen[k]?' on':''),type:'button',id:'bkGear_'+k,text:'⚙',title:BAKE_NAMES[k]+' settings','aria-label':BAKE_NAMES[k]+' settings','aria-expanded':String(!!mopen[k]),
      onclick:()=>{mopen[k]=!mopen[k];fill();pane.hidden=!mopen[k];gear.classList.toggle('on',!!mopen[k]);gear.setAttribute('aria-expanded',String(!!mopen[k]));if(k==='light'){bk.dirty=true;v3.dirty=true;requestRender(true);}}});
    const has=!!(bk.res[k]||(k==='curv'&&bk.res.curv));
    const look=el('button',{class:'btn sm bklook'+(bk.show===k?' on':''),type:'button',id:'bkLook_'+k,text:'🔍',disabled:!has,title:has?(bk.show===k?'Back to the lit material':'Show the baked '+BAKE_NAMES[k].toLowerCase()+' on the model'):'Bake it first to look at it','aria-label':'Show '+BAKE_NAMES[k]+' on the model','aria-pressed':String(bk.show===k),onclick:()=>bakeLookAt(k)});
    return el('div',{class:'bkmap','data-k':k},el('div',{class:'bkmaph'},chk('bkm_'+k,BAKE_NAMES[k],!!C.kinds[k],v=>{C.kinds[k]=v;}),gear,look),pane);};
  const go=bakeGoButton();
  go.onclick=()=>{if(bk.busy){if(bk.prog)bk.prog.cancelled=true;return;}const L=bkLow();const ks=Object.keys(C.kinds).filter(k=>C.kinds[k]);if(!ks.length){toast('Pick at least one map.');return;}if(C.perMat!==false&&bkMats(L))runBakeSets(L,ks);else{bk.byMat=null;runBake(L,ks);}};
  const prog=el('div',{id:'bkProg',hidden:true},el('p',{class:'note'}),el('div',{class:'bakebar'},el('div')));
  const uvc=uvCard(bkLow());if(uvc)box.append(uvc);
  box.append(el('div',{class:'btwide',id:'btWide'},...btPanel()));
  /* Geometry */
  const hv=bk.showHigh||'off',hiBtn=(id,t,on,tip,fn)=>el('button',{class:'btn sm'+(on?' on':''),type:'button',id,text:t,'aria-pressed':String(on),title:tip,disabled:!C.high,onclick:fn});
  const setHv=v=>{bk.showHigh=v;v3.dirty=true;requestRender();buildBakePanel();};
  const geo=[row('Cage',modelSel('cage',cageOpts)),upSelect('bkUp',v=>{for(const k of ['low','high','cage'])if(C[k]&&C[k].upTurns!==undefined)bakeSetModel(k,upApply(C[k],v));}),upTurnRow(),smoothingRow('bkSm_'),
    el('div',{class:'chips'},hiBtn('bkShowHi','Show high',hv!=='off','Show the high-poly in the view (like Marmoset’s Show High)',()=>setHv(hv==='off'?'over':'off')),
      hiBtn('bkHideLo','Hide low',hv==='only','Hide the low-poly so only the high-poly shows',()=>setHv(hv==='only'?'over':'only')),
      chk('bkShowCage','Show the cage',bk.showCage,v=>{bk.showCage=v;v3.dirty=true;requestRender();})),
    ...(C.high?[row('High-poly view',(()=>{const g=seg([['off','Off'],['over','See-through'],['only','Only']],hv,v=>setHv(v),'Show the high-poly');g.id='bkShowHigh';return g;})())]:[]),
    makeSlider({id:'bkFront',label:'Front',min:0,max:20,step:.1,value:C.front,fmt:v=>v.toFixed(1)+'%',onInput:v=>{C.front=v;bakeCageDirty();}}).el,makeSlider({id:'bkBack',label:'Back',min:0,max:20,step:.1,value:C.back,fmt:v=>v.toFixed(1)+'%',onInput:v=>{C.back=v;bakeCageFlash();}}).el,
    chk('bkAvg','Average ray directions',C.average,v=>{C.average=v;bakeCageDirty();}),row('Bake preview',bakePreviewControl(C)),note('The preview rotates the model while it bakes. Camera motion does not change the bake results.'),inf,
    bkMats(bkLow())?chk('bkPerMat','Bake each material separately ('+bkMats(bkLow()).length+')',C.perMat!==false,v=>{C.perMat=v;}):null,
    bkMats(bkLow())&&C.perMat!==false?bkMatEyes(C):null];
  /* Output */
  const out=[el('div',{class:'sub',text:'Size'}),bakeSizeSeg(),el('div',{class:'sub',text:'Anti-aliasing'}),seg([[1,'1×'],[2,'4×'],[4,'16×']],C.ss,v=>{C.ss=v;},'Anti-aliasing'),S('bkPad','Padding','pad',0,64,1,v=>v+'px'),
    el('div',{class:'sub',text:'Send to the document as',title:'Layers: each bake is also a layer in the base colour, so you can blend them (curvature on Overlay over AO). AO, curvature and height go into their own maps too.'}),seg([['layers','Layers'],['maps','Maps only']],C.sendAs==='maps'?'maps':'layers',v=>{C.sendAs=v;},'Send as'),
    el('div',{class:'chips'},chk('bkAuto','Send results automatically',C.autoSend,v=>{C.autoSend=v;}),chk('bkRepl','Replace the last baked layers',C.replace,v=>{C.replace=v;})),bakeSendBox().valueOf()];
  /* Maps */
  const have=Object.keys(bk.res).filter(k=>!/^(m|g)curv\d*$/.test(k)),maps=[el('div',{class:'bkmaps',id:'bkList',title:'Alt + click a tick: only this one. Alt + click again: all the others.'},...BK_LIST.map(mapRow))];
  if(have.length||bk.maps.skew||bk.maps.offset){const opts=[['material','Material (lit)'],...have.map(k=>[k,k==='curv'?'Curvature':BAKE_NAMES[k]]),...Object.keys(BK_PAINT).filter(k=>bk.maps[k]).map(k=>[k,BK_PAINT[k].name+' map'])];
    const sh=el('select',{id:'bkShow','aria-label':'Show'},...opts.map(([v,t])=>el('option',{value:v,text:t})));sh.value=opts.some(o=>o[0]===bk.show)?bk.show:'material';
    sh.onchange=()=>{bk.show=sh.value;uvw.view='off';bk.uvCheck=false;bk.dirty=true;v3.dirty=true;requestRender();buildBakePanel();};maps.push(row('Show',sh),...(bk.res.normal?[el('button',{class:'btn',id:'bkCompare',text:'Compare with a normal map…',title:'Pick a normal map made elsewhere (Marmoset…) and see how far the baked one is from it',onclick:bakeCompare})]:[]),el('p',{class:'note',text:'C steps through the maps on the model.'}));
    if(bk.show==='material')maps.push(el('div',{class:'chips'},chk('bkDocBase','Use the document’s base colour',bk.docBase,v=>{bk.docBase=v;v3.mapsDirty=true;bk.dirty=true;requestRender(true);})));}
  if(bk.byMat)maps.push(row('Material',(()=>{const s2=el('select',{id:'bkMat','aria-label':'Material'},...Object.keys(bk.byMat).map(n=>el('option',{value:n,text:n})));s2.value=bk.matShow;s2.onchange=()=>bakeShowMat(s2.value);return s2;})()));
  if(bk.stale.size)maps.push(el('p',{class:'note warn',text:[...bk.stale].map(k=>BAKE_NAMES[k]).join(' and ')+' will update on the next full bake.'}));
  /* Fix the bake */
  const fix=[seg([['off','Off'],['skew','Skew'],['offset','Offset']],bk.paint||'off',v=>{bk.paint=v==='off'?null:v;
      if(bk.paint){bakeMapT(bk.paint,true);v3.paintOn=true;if(!['brush','erase'].includes(ui.tool))setTool('brush');}bk.dirty=true;buildBakePanel();if(v3.on)build3dPane();requestRender();},'Paint fixes')];
  if(bk.paint==='skew')fix.push(el('p',{class:'note',text:'Paint black over details that come out smeared or leaning (screws, bolts, panel lines): the rays there shoot straight out of the surface. White keeps the averaged direction, which avoids gaps at hard edges. The Eraser paints white.'}));
  if(bk.paint==='offset')fix.push(el('p',{class:'note',text:'Grey keeps Front and Back. Lighter reaches further (for parts of the high-poly that were missed); darker reaches less far (for detail leaking in from nearby parts). The Eraser paints grey.'}));
  if(bk.paint){const vk=bk.paint,val=bk.val||(bk.val={skew:0,offset:.85});fix.push(makeSlider({id:'bkPaintVal',label:'Paint',min:0,max:1,step:.01,value:val[vk],fmt:v=>v<.02?'black':v>.98?'white':Math.round(v*100)+'%',onInput:v=>{val[vk]=v;}}).el,
    makeSlider({id:'bkSoft',label:'Edge softness',min:0,max:12,step:.5,value:bk.soft==null?3:bk.soft,fmt:v=>v<.2?'hard':v.toFixed(1)+' px',onInput:v=>{bk.soft=v;bk.offVer=(bk.offVer||0)+1;}}).el,
    el('p',{class:'note',text:'Paint on the model in the 3D view (Alt+drag turns it) or on the map on the left. After each stroke the bake updates where you painted.'}));}
  const bt=(t,f,dis)=>{const b=el('button',{class:'btn sm',text:t});b.disabled=!!dis;b.onclick=f;return b;};
  fix.push(el('div',{class:'row wrap'},bt('Estimate offset',bakeEstimateOffset,!C.high||bk.busy),bt('Clear skew',()=>bakeClearMap('skew'),!bk.maps.skew),bt('Clear offset',()=>bakeClearMap('offset'),!bk.maps.offset)));
  box.append(el('div',{class:'bksecs',id:'bkSecs'},
    sec('geo','Geometry',geo,'The cage, the up axis, showing the high-poly and how far rays reach'),
    sec('out','Output',out,'Size, anti-aliasing, padding and where the results go'),
    sec('maps','Maps',maps,'Tick the maps to bake; ⚙ shows a map’s settings, 🔍 shows it on the model'),
    sec('fix','Fix the bake',fix,'Paint skew and offset fixes on the model'),
    sec('log','Bake log',[bkLogPanel()],'What is happening, what matched by name, and how long each bake took')));
  box.prepend(bakeActionBar(go,prog));bakeSendSync();
  info();
  bakeProgUI();}
/* which Bake panel sections are folded (kept between runs) */
function bkSecState(){try{return JSON.parse(localStorage.getItem('gs.bkSec')||'{}')||{};}catch(e){return {};}}
function bkSecSave(o){try{localStorage.setItem('gs.bkSec',JSON.stringify(o));}catch(e){}}
/* 🔍: that map on the model (again: back to the lit material) */
function bakeLookAt(k){if(!bk.res[k]){toast('Bake '+BAKE_NAMES[k].toLowerCase()+' first to look at it.');return;}bk.show=bk.show===k?'material':k;uvw.view='off';bk.uvCheck=false;bk.dirty=true;v3.dirty=true;requestRender(true);buildBakePanel();}

/* Keep the file coordinates of every high mesh; normalising each import separately must not move it. */
function bakeMergeHigh(list){if(list.length===1)return list[0];if(!list.length)return null;
  const first=list[0],N=list.reduce((n,m)=>n+m.pos.length/3,0),T=list.reduce((n,m)=>n+m.idx.length/3,0);
  const r={name:list.length+' high-poly meshes',pos:new Float32Array(N*3),nrm:new Float32Array(N*3),uv:new Float32Array(N*2),tan:new Float32Array(N*4),idx:new Uint32Array(T*3),triPart:new Uint32Array(T),triIdPart:new Uint32Array(T),triMat:new Uint32Array(T),bvSurfaceIds:new Uint32Array(T),partNames:[],idPartNames:[],matNames:[],xf:first.xf,verts:N,tris:T,radius:0};
  for(const key of ['vcol','pcol'])if(list.some(m=>m[key])){r[key]=new Float32Array(N*4);r[key].fill(1);}
  if(list.some(m=>m.triCol)){r.triCol=new Float32Array(T*3);r.triCol.fill(1);}
  let vo=0,to=0,surface=0,meshNo=0;for(const m of list){const n=m.pos.length/3,t=m.idx.length/3,a=bakeAlign(m,first),idNames=m.idPartNames||m.partNames||[m.name||'mesh'],idIds=m.triIdPart||m.triPart,idMap=new Map();
    for(let i=0;i<t;i++){const id=Math.min(Math.max(0,idIds&&idIds.length===t?idIds[i]|0:0),Math.max(0,idNames.length-1));let mapped=idMap.get(id);if(mapped===undefined){mapped=r.idPartNames.length;idMap.set(id,mapped);r.idPartNames.push((meshNo+1)+' · '+(m.name||'Mesh')+' / '+(idNames[id]||('part '+(id+1))));}r.triIdPart[to+i]=mapped;}
    r.pos.set(a.pos,vo*3);r.nrm.set(m.nrm,vo*3);r.uv.set(m.uv,vo*2);r.tan.set(m.tan,vo*4);
    for(let i=0;i<m.idx.length;i++)r.idx[to*3+i]=m.idx[i]+vo;
    for(const [names,ids] of [['partNames','triPart'],['matNames','triMat']]){const local=m[names]&&m[names].length?m[names]:[m.name],map=local.map(name=>{let i=r[names].indexOf(name);if(i<0){i=r[names].length;r[names].push(name);}return i;});for(let i=0;i<t;i++)r[ids][to+i]=map[m[ids]?m[ids][i]:0]||0;}
    const parts=m.bvSurfaceIds||m.triPart,ids=new Map();for(let i=0;i<t;i++){const p=parts?parts[i]:0;if(!ids.has(p))ids.set(p,surface++);r.bvSurfaceIds[to+i]=ids.get(p);}
    for(const key of ['vcol','pcol'])if(m[key]&&r[key])r[key].set(m[key],vo*4);if(m.triCol&&r.triCol)r.triCol.set(m.triCol,to*3);
    vo+=n;to+=t;meshNo++;}
  for(let i=0;i<r.pos.length;i+=3)r.radius=Math.max(r.radius,Math.hypot(r.pos[i],r.pos[i+1],r.pos[i+2]));return r;}
function bakeAddHigh(m){if(bk.busy){toast('Wait for the bake to finish.');return;}const list=(bakeCfg.highMeshes|| (bakeCfg.high?[bakeCfg.high]:[])).concat(m);const high=bakeMergeHigh(list);bakeCfg.highMeshes=list;bakeCfg.high=high;bk.hgKey=null;bkHighViewFree();bakeRefresh();toast('Added '+m.name+' · '+list.length+' high-poly meshes.');}
function bakeHighList(){const box=el('div',{class:'highmeshes',id:'bkHighMeshes'}),list=bakeCfg.highMeshes||(bakeCfg.high?[bakeCfg.high]:[]);box.hidden=list.length<2;
  list.forEach((m,i)=>box.append(el('div',{class:'highmesh'},el('span',{text:m.name+' · '+m.tris.toLocaleString()+' triangles',title:m.name}),el('button',{class:'btn sm',text:'×','aria-label':'Remove high-poly '+m.name,disabled:bk.busy,onclick:()=>{if(bk.busy)return;const next=list.filter((_,j)=>j!==i);const high=bakeMergeHigh(next);bakeCfg.highMeshes=next;bakeCfg.high=high;bk.hgKey=null;bkHighViewFree();bakeRefresh();}}))));return box;}

