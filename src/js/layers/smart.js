/* ================= Smart materials and smart masks (0.24) =================
   Like Substance Painter's: a smart material is a folder of layers (material layers with their mask rows,
   effects, styles and pictures) saved to the Materials tab; a click adds the whole folder, still live, so its
   generators fit whatever model it lands on. A smart mask is a mask's rows on their own, dropped onto any layer.
   Saved ones live with the materials (the browser's storage) and export as .gmat files. The built-ins are made
   of materials and generators, plus (0.34) some that fetch library materials and grunge pictures when added. */
/* ---- a layer or folder → a plain description (pictures copied as 8-bit images) ---- */
function smCap(t,reads){
  if(!t||t.empty)return null;
  const {w,h}=t,im={w,h,data:null};
  const staged=t.depth!==8||t.mono?makeTarget(w,h,8,false):null;
  try{
    if(t.mono)blit(t,staged,0,0,w,h,0,0);
    else if(staged)copyScaled(t,staged);
    if(!reads){im.data=captureRegionNow(staged||t,0,0,w,h).data;return im;}
    // Queue the read now so it captures these pixels even if the layer is edited or removed.
    reads.push(readRegionAsync(staged||t,0,0,w,h).then(data=>{im.data=data;}));
  }finally{disposeTarget(staged);}
  return im;
}
const smClone=o=>JSON.parse(JSON.stringify(o,(k,x)=>k==='t'||k[0]==='_'?undefined:x));
/* Resolving a saved material edits its node, picture table and mask rows.
   Pixel buffers are read-only inputs to the GPU. Keep them as typed arrays. */
function smCopyMask(mask){
  if(!mask.rows)return {...mask};
  return {...mask,rows:mask.rows.map(row=>({...row,p:row.p&&{...row.p}}))};
}
function smCopyTree(node){
  const copy={...node};
  if(node.kids)copy.kids=node.kids.map(smCopyTree);
  if(node.mask)copy.mask=smCopyMask(node.mask);
  if(node.fillImg)copy.fillImg={...node.fillImg};
  return copy;
}
function smSer(n,reads){const o={t:n.type==='group'?'G':'L',name:n.name,mode:n.mode,op:n.opacity,vis:n.visible!==false,clip:!!n.clip,mapModes:Object.assign({},n.mapModes||{})};
  if(n.mapOpacities&&Object.keys(n.mapOpacities).length)o.mapOpacities={...n.mapOpacities};
  if(n.type==='group'){o.open=n.open!==false;o.kids=n.children.map(c=>smSer(c,reads));}
  else if(n.fx){/* (0.78) a Hand-painted or Stylize layer: its settings */o.fx={map:n.fx.map,stack:n.fx.stack.map(it=>Object.assign(smClone(Object.assign({},it,{v:undefined})),{v:fxClean(it.v||{})}))};if(n.cfx&&n.cfx.length)o.cfx=smClone(n.cfx);}
  else{if(n.fill){o.fill=fillClone(n.fill);o.fillImg={};const lib=Object.values(n._fillImg||{}).map(t=>t&&t._lib).find(Boolean);
      /* (0.96.4, Kenn: "the Gmat file is 193mb") Library pictures are named, not copied: they come back from the Library when the smart material is added */
      if(lib){o.lib=lib;o.libAdjust=fillClone(n.fill);}
      for(const k in n._fillImg||{}){const t=n._fillImg[k];if(lib&&t&&t._lib===lib)continue;const c=smCap(t,reads);if(c)o.fillImg[k]=c;}}
    else{o.maps={};for(const k of mapKeysOf(n)){const c=smCap(mapT(n,k),reads);if(c)o.maps[k]=c;}}
    if(n.styles)o.styles=smClone(n.styles);if(n.cfx&&n.cfx.length)o.cfx=smClone(n.cfx);}
  if(n.mask)o.mask=smSerMask(n.mask,reads);return o;}
function smSerMask(m,reads){if(m.stack)return {en:m.enabled!==false,rows:m.stack.map(r=>Object.assign(smClone(r),r.t?{img:smCap(r.t,reads)}:{}))};return {en:m.enabled!==false,img:smCap(m.target,reads)};}
/* ---- a description → layers (pictures stretched to this document's size) ---- */
function smImg(im){if(!im)return null;const t=makeTarget(im.w,im.h,8,false);writeRegion(t,0,0,im.w,im.h,im.data);return t;}
function smWrite(im,target){
  if(im.w===target.w&&im.h===target.h&&target.depth===8&&!target.packed){
    writeRegion(target,0,0,im.w,im.h,im.data);
    return;
  }
  const source=smImg(im);
  try{copyScaled(source,target);}finally{disposeTarget(source);}
}
function smBuildMask(o){const m=makeMask(o.rows?0:1);m.enabled=o.en!==false;
  if(o.rows){m.stack=[];m._rows=new Set();for(const d of o.rows){const {img,...settings}=d;const r=Object.assign(msRow(d.kind),smClone(settings),{id:'r'+(++msSeq)});
      if(img){
        if(d.kind==='image'){r.t=smImg(img);setWrap(r.t,true);}
        else{r.t=makeTarget(doc.w,doc.h,m.target.depth,false);smWrite(img,r.t);}
      }else if(d._imgT&&d.kind==='image'){r.t=txCopy(d._imgT);}else if(d.kind==='paint'){r.t=makeTarget(doc.w,doc.h,m.target.depth);}
      m.stack.push(r);m._rows.add(r);}m._key=null;}
  else if(o.img)smWrite(o.img,m.target);
  return m;}
function smBuild(o){let n;
  if(o.t==='G'){n=newGroupObj(o.name);n.open=o.open!==false;for(const k of o.kids||[]){const c=smBuild(k);insertNode(c,n);}}
  else if(o.fx){n=newFxLayerObj(o.name,smClone(o.fx.stack),o.fx.map);doc.count--;}
  else{n=newLayerObj(o.name,!!o.fill);doc.count--;
    if(o.fill){const defaults=fillDefaults(),maps=defaults.maps;n.fill=Object.assign(defaults,fillClone(o.fill));
      for(const k in maps)n.fill.maps[k]=Object.assign(maps[k],o.fill.maps&&o.fill.maps[k]||{on:false});
      if(o._fillT||(o.fillImg&&Object.keys(o.fillImg).length)){n._fillImg={};for(const k in o._fillT||{}){if(o.fillImg?.[k])continue;n._fillImg[k]=fillImgCopy(o._fillT[k]);if(o.lib)n._fillImg[k]._lib=o.lib;}
        for(const k in o.fillImg||{}){const t=smImg(o.fillImg[k]);if(t){setWrap(t,true);n._fillImg[k]=t;}}}
      wfFillFit(n);
      fillRender(n);}
    else for(const k in o.maps||{}){const im=o.maps[k];if(im&&(doc.maps.includes(k)||k==='base'))smWrite(im,ensureMapTarget(n,k));}
    if(o.styles)n.styles=smClone(o.styles);if(o.cfx)n.cfx=o.cfx.map(r=>Object.assign(msRow('filter'),smClone(r),{id:'r'+(++msSeq)}));}
  Object.assign(n,{visible:o.vis!==false,opacity:o.op==null?1:o.op,mode:o.mode==null?(o.t==='G'?-1:0):o.mode,clip:!!o.clip,mapModes:Object.assign({},o.mapModes||{}),mapOpacities:{...o.mapOpacities}});
  if(o.mask)n.mask=smBuildMask(o.mask);return n;}
/* the maps a description needs (added to the document if missing) */
function smMapsOf(o,out){out=out||new Set();if(o.fill)for(const k in o.fill.maps||{})if(o.fill.maps[k].on!==false)out.add(k);for(const k in o.maps||{})out.add(k);for(const c of o.kids||[])smMapsOf(c,out);return out;}
/* A saved standalone filter has a wrapper. Keep a folder if it contributes opacity. */
function smStandaloneEffect(o){
  return o.t==='G'&&o.kids?.length===1&&o.kids[0].fx?.map==='all'&&
    (o.op==null||o.op===1)&&!Object.keys(o.mapOpacities||{}).length;
}
/* Materials tab › a smart material: the folder goes above the active layer (a selection becomes its mask) */
function smApplyNow(rec){if(ui.mode==='anim'){toast('Smart materials are for Paint and 3D Paint.');return;}if(stroke||preview||selLive){toast('Finish the current edit first.');return;}
  const need=[...smMapsOf(rec.tree)].filter(k=>MAP_DEFS[k]&&!doc.maps.includes(k)&&!FILL_SKIP.includes(k)&&!WF_KEYS[doc.workflow==='spec'?'metal':'spec'].includes(k));
  if(need.length)setDocMaps([...doc.maps,...need],'Add maps for the smart material');
  /* a single layer that acts on every map (Hand-painted, Stylize) goes in as itself, not in a folder, so it reaches the layers below */
  const t=rec.tree,solo=smStandaloneEffect(t);
  let n;try{n=smBuild(solo?t.kids[0]:t);}catch(e){console.error('smart material',e);toast('Could not add “'+rec.name+'”: '+smWhy(e));return null;}n.name=rec.name;if(!rec.builtin&&!solo)n.smSrc=rec.id;const fromSel=sel.active&&!sel.quick&&!n.mask;
  if(fromSel){n.mask=makeMask(0);run(P.loadsel,n.mask.target,{uSrc:sel.t.tex,uWhat:{int:1},uInv:false});}
  /* above the selected layer or folder (not inside a folder that happens to be selected) */
  const A=doc.active,parent=insertAt?insertAt.parent:A&&A.parent?A.parent:doc.root,index=insertAt?insertAt.index:A&&A.parent?parent.children.indexOf(A)+1:parent.children.length;
  try{structOp('Add smart material',()=>{insertNode(n,parent,index);selectOnly(n);msEpoch++;});}catch(e){console.error('smart material',e);toast('Could not add “'+rec.name+'”: '+smWhy(e));return null;}
  toast('Added the smart material “'+rec.name+'”'+(fromSel?' in the selection.':'. Its rows stay live: change them under each layer.'));return n;}
/* built-ins that use library materials or grunge pictures fetch them first (a moment on the first use) */
/* (0.96.4, Kenn: "when I drag and drop it adds nothing") a failure says so instead of doing nothing */
function smWhy(e){const m=String(e&&e.message||e||'');return /memory|allocat|context|texture/i.test(m)?'not enough graphics memory for its pictures. Try a smaller project or close other documents.':m||'unknown error';}
function smApply(rec){let need;try{need=smNeeds(rec.tree);}catch(e){console.error('smart material',e);toast('Could not add “'+rec.name+'”: '+smWhy(e));return null;}if(!need)return smApplyNow(rec);
  const at=insertAt,root=doc.root,mode=ui.mode,workflow=doc.workflow;
  toast('Loading “'+rec.name+'”…');
  return (async()=>{
    try{
      const tree=smCopyTree(rec.tree);
      await smResolveNode(tree,mode==='bake'||mode==='convert'?null:workflow);
      if(doc.root!==root||ui.mode!==mode||doc.workflow!==workflow){
        toast('The document changed while loading “'+rec.name+'”. Try adding it again.');
        return null;
      }
      const previous=insertAt;
      insertAt=at&&(at.parent===root||inDoc(at.parent))?at:null;
      try{return smApplyNow({...rec,tree});}finally{insertAt=previous;}
    }catch(e){console.error('smart material',e);toast('Could not add “'+rec.name+'”: '+smWhy(e));return null;}
  })();}
/* Materials tab › a smart mask: it becomes the active layer's mask */
function smMaskApply(rec){if(!(rec.mask.rows||[]).some(r=>r.p&&r.p.grunge&&!r.img&&!r._imgT))return smMaskApplyNow(rec);
  const L=doc.active;if(!L||L.fx||ui.mode==='anim'){toast('Select a layer first.');return;}
  toast('Loading “'+rec.name+'”…');return (async()=>{const m=smCopyMask(rec.mask);try{await smResolveMask(m);}catch(e){toast('Could not load “'+rec.name+'”: '+(e.message||e));return;}
    if(doc.active!==L)return;smMaskApplyNow(Object.assign({},rec,{mask:m}));})();}
function smMaskApplyNow(rec){const L=doc.active;if(!L||L.fx||ui.mode==='anim'){toast('Select a layer first.');return;}
  msRecord(L,'Smart mask “'+rec.name+'”',()=>{const m=smBuildMask(rec.mask);if(L.mask){m.enabled=L.mask.enabled;}L.mask=m;L.editMask=true;L.smMaskSrc=rec.builtin?undefined:rec.id;});msEpoch++;toast('“'+L.name+'” has the smart mask “'+rec.name+'”.');}

/* ---- saving ---- */
function smAskName(title,def,fn){const inp=el('input',{type:'text',id:'smName',value:def,'aria-label':'Name'});
  openDialog({title,body:el('div',{class:'dlg-grid'},inp),okLabel:'Save',onOk(){const n=inp.value.trim();if(!n)return false;fn(n);}});setTimeout(()=>{inp.focus();inp.select();},0);}
let smSaveQueue=Promise.resolve();
async function smSaveRecipe(n,kind,name,update=false){
  const reads=[],workflow=doc.workflow,isMask=kind==='smask',mask=n.mask;
  const recipe={kind,name};
  try{
    if(isMask)recipe.mask=smSerMask(mask,reads);
    else{
      const node=smSer(n,reads);
      recipe.tree=node.t==='G'?{...node,name}:{t:'G',name,open:true,kids:[node]};
    }
    if(reads.length)toast('Saving “'+name+'”…');
    const ready=Promise.all([smSaveQueue,Promise.all(reads)]);
    const saved=ready.then(()=>{
      const rec=smPut(recipe);
      if(isMask){if(n.mask===mask)n.smMaskSrc=rec.id;}
      else n.smSrc=rec.id;
      if(!isMask)smThumbLater(rec,workflow);
      toast((update?'Updated':'Saved')+' “'+name+'” in Materials › '+(isMask?'Smart masks.':'Smart materials.'));
    });
    smSaveQueue=saved.catch(()=>{});
    await saved;
  }catch(e){
    await Promise.allSettled(reads);
    console.error('smart material save',e);
    toast('Could not save “'+name+'”: '+smWhy(e));
  }
}
function smSave(n){if(n)smAskName('Save as smart material',n.name,name=>smSaveRecipe(n,'smart',name));}
function smMaskSave(n){if(n&&n.mask)smAskName('Save as smart mask',n.name+' mask',name=>smSaveRecipe(n,'smask',name));}
/* (0.35, Kenn) right-click a folder that came from a saved smart material (or a layer whose mask came from a saved smart mask): put the changes back into the library */
function smOrigin(n,kind){if(!n)return null;const id=kind==='smask'?n.smMaskSrc:n.smSrc,nm=kind==='smask'?null:n.name;
  return matLib.list.find(r=>r.kind===kind&&!r.builtin&&(r.id===id||(!id&&nm&&r.name===nm)))||null;}
function smUpdate(n){const rec=smOrigin(n,'smart');if(!rec){toast('This folder is not from a saved smart material. Use Save as smart material.');return;}
  confirmDlg('Update smart material','Replace the saved smart material “'+rec.name+'” with this folder as it is now?','Update',()=>smSaveRecipe(n,'smart',rec.name,true));}
function smMaskUpdate(n){const rec=smOrigin(n,'smask');if(!rec||!n.mask){toast('This mask is not from a saved smart mask. Use Save mask as smart mask.');return;}
  confirmDlg('Update smart mask','Replace the saved smart mask “'+rec.name+'” with this mask as it is now?','Update',()=>smSaveRecipe(n,'smask',rec.name,true));}
function smPut(o){
  const old=matLib.list.find(r=>r.kind===o.kind&&r.name===o.name);
  const revision='s'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  const rec={id:old?old.id:revision,t:old?old.t:Date.now(),...o};
  if(rec.kind==='smart')rec.previewRev=revision;
  if(old)matLib.list[matLib.list.indexOf(old)]=rec;else matLib.list.push(rec);
  pxDeep(rec,true).then(packed=>store.tx('readwrite',st=>matLib.list.includes(rec)?st.put(packed):null,'materials')).catch(e=>{
    console.error('smart material save',e);
    toast('“'+rec.name+'” works now but could not be kept on this computer for next time: '+(e&&e.message||e));
  });
  renderMats();
  return rec;
}

/* ---- the built-ins: materials and generators only ---- */
const SM_F=(name,maps,o)=>Object.assign({t:'L',name,fill:{maps:Object.fromEntries(Object.entries(maps).map(([k,v])=>[k,Object.assign({on:true,src:'value'},v)])),proj:'uv',triSharp:4,hStr:1}},o||{});
/* a row is [kind,p,mode,op], or {row:{…}} for a ready row (filter rows: Warp, Slope blur, Grow) */
const SM_M=(...rows)=>({en:true,rows:rows.map(x=>x&&x.row?JSON.parse(JSON.stringify(x.row)):(([kind,p,mode,op])=>({kind,on:true,mode:mode||'normal',op:op==null?1:op,p:Object.assign(MS_KINDS[kind].p?MS_KINDS[kind].p():{},p||{})}))(x))});
const SM_OWN=(own,r,extra)=>({row:{kind:'filter',on:true,mode:'normal',op:1,own,p:Object.assign({r,scale:6,seed:7,uvWrap:true},extra||{})}});
const SM_GEN=(g,amount,width,breakup,extra)=>['gen',Object.assign({g,amount,width,breakup,contrast:1.5,scale:6,seed:3,inv:false},extra||{})];
const SM_NOISE=(type,scale,contrast,level,mode,op,extra)=>['noise',Object.assign({type,scale,contrast,level,seed:5,inv:false},extra||{}),mode,op];
const SM_FILL=v=>['fill',{v}];
const SM_BUILTIN=[
  ['Gun Metal',[SM_F('Gun metal',{base:{c:[.26,.27,.29]},rough:{v:.4},metal:{v:1}}),
    SM_F('Worn edges',{base:{c:[.62,.63,.64]},rough:{v:.22},metal:{v:1}},{mask:SM_M(SM_GEN('edge',.5,.45,.55),SM_NOISE('grunge',8,2,.1,'multiply',.7))}),
    SM_F('Grime',{base:{c:[.12,.11,.1]},rough:{v:.85},metal:{v:0}},{mask:SM_M(SM_GEN('dirt',.45,.5,.5)),op:.8})]],
  ['Steel',[SM_F('Steel',{base:{c:[.56,.57,.58]},rough:{v:.32},metal:{v:1}}),
    SM_F('Polished edges',{rough:{v:.15}},{mask:SM_M(SM_GEN('edge',.45,.4,.4))}),
    SM_F('Rough patches',{rough:{v:.55}},{mask:SM_M(SM_NOISE('clouds',3,2.5,-.1)),op:.6})]],
  ['Moss',[SM_F('Stone',{base:{c:[.47,.46,.43]},rough:{v:.82},metal:{v:0},height:{v:.5}}),
    SM_F('Stone grain',{height:{v:.62}},{mask:SM_M(SM_NOISE('grunge',10,2,0))}),
    SM_F('Moss',{base:{c:[.24,.38,.1]},rough:{v:.95},metal:{v:0},height:{v:.6}},{mask:SM_M(SM_GEN('moss',.5,.6,.6))})]],
  ['Dirt',[SM_F('Dirt',{base:{c:[.28,.21,.14]},rough:{v:.95},metal:{v:0}},{mask:SM_M(SM_GEN('dirt',.5,.6,.55),SM_NOISE('grunge',7,2,.15,'multiply',.8))})]],
  ['Dust',[SM_F('Dust',{base:{c:[.68,.64,.56]},rough:{v:.92},metal:{v:0}},{mask:SM_M(SM_GEN('dust',.5,.5,.5),SM_NOISE('clouds',6,1.5,.1,'multiply',.7))})]],
  ['Imperfections',[SM_F('Rough smudges',{rough:{v:.7}},{mask:SM_M(SM_NOISE('clouds',4,2,-.15)),op:.5}),
    SM_F('Fine scratches',{rough:{v:.2}},{mask:SM_M(SM_NOISE('scratches',3,2,0)),op:.7}),
    SM_F('Fingerprints',{rough:{v:.55}},{mask:SM_M(SM_NOISE('cells',12,2,-.2)),op:.35})]],
  ['Skin',[SM_F('Skin',{base:{c:[.82,.58,.47]},rough:{v:.52},metal:{v:0},height:{v:.5}}),
    SM_F('Redness',{base:{c:[.78,.4,.36]}},{mask:SM_M(SM_GEN('dirt',.45,.55,.6)),op:.55}),
    SM_F('Pores',{height:{v:.42},rough:{v:.6}},{mask:SM_M(SM_NOISE('dots',40,2,-.1)),op:.8}),
    SM_F('Blotches',{base:{c:[.72,.5,.42]}},{mask:SM_M(SM_NOISE('clouds',5,2,-.1)),op:.4})]],
  ['Wood',[SM_F('Wood',{base:{c:[.5,.32,.17]},rough:{v:.62},metal:{v:0},height:{v:.5}}),
    SM_F('Grain',{base:{c:[.34,.2,.1]},height:{v:.44}},{mask:SM_M(SM_NOISE('fibres',4,2.5,0)),op:.85}),
    SM_F('Varnish wear',{rough:{v:.85}},{mask:SM_M(SM_GEN('edge',.45,.5,.6))})]],
  ['Leather',[SM_F('Leather',{base:{c:[.36,.2,.12]},rough:{v:.6},metal:{v:0},height:{v:.5}}),
    SM_F('Grain',{height:{v:.44},rough:{v:.7}},{mask:SM_M(SM_NOISE('cells',30,2,0)),op:.8}),
    SM_F('Worn edges',{base:{c:[.52,.34,.22]},rough:{v:.45}},{mask:SM_M(SM_GEN('edge',.5,.5,.6))})]]];

/* ---- (0.34) richer built-ins made from the library materials and the photo grunge maps. A layer with `lib` takes
   its whole material from the bundled Library and a mask row with p.grunge takes its picture from the grunge maps;
   both are fetched when the smart material is added (smResolveNode), so the tile itself stays light. ---- */
const SM_L=(name,slug,c,o)=>Object.assign({t:'L',name,lib:slug,fill:{maps:{base:{on:true,src:'value',c}},proj:'uv',triSharp:4,hStr:1}},o||{});
const SM_IMG=(id,tile,inv,mode,op)=>['image',{grunge:id,name:id,tile:tile||1,inv:!!inv},mode,op];
const SM_LIB=[
  ['Worn Steel',[SM_L('Worn steel','worn-steel',[.42,.43,.44]),
    SM_L('Polished edges','polished-steel',[.72,.73,.74],{mask:SM_M(SM_GEN('edge',.5,.45,.55),SM_IMG('light-scratches',2,false,'multiply',.9))}),
    SM_L('Rust','rusty-steel',[.36,.2,.1],{mask:SM_M(SM_GEN('dirt',.4,.5,.5),SM_IMG('rust-pits-2',2,false,'multiply',.9))}),
    SM_F('Grime',{base:{c:[.1,.09,.08]},rough:{v:.9},metal:{v:0}},{mask:SM_M(SM_GEN('dirt',.4,.5,.5),SM_IMG('grime',1,false,'multiply',.8)),op:.7})]],
  ['Rusty Painted Metal',[SM_L('Painted metal','red-painted-metal',[.5,.1,.08]),
    SM_L('Chipped through','scratched-rusty-iron',[.35,.2,.12],{mask:SM_M(SM_GEN('chips',.5,.5,.5),SM_IMG('worn-paint-1',1,false,'multiply',1))}),
    SM_F('Rust streaks',{base:{c:[.3,.15,.07]},rough:{v:.85},metal:{v:0}},{mask:SM_M(SM_IMG('leaks-3',1,false,'normal',1),SM_GEN('dirt',.5,.5,.5)),op:.75})]],
  ['Chipped Yellow Paint',[SM_L('Yellow paint','scratched-yellow-paint',[.75,.6,.1]),
    SM_L('Bare metal','damaged-iron',[.4,.4,.4],{mask:SM_M(SM_GEN('chips',.55,.5,.5),SM_IMG('worn-paint-2',1,false,'multiply',1))}),
    SM_F('Dirt',{base:{c:[.15,.12,.09]},rough:{v:.9},metal:{v:0}},{mask:SM_M(SM_GEN('dirt',.45,.5,.5),SM_IMG('stains',1,false,'multiply',.9)),op:.6})]],
  ['Aged Bronze',[SM_L('Bronze','bronze',[.55,.35,.15]),
    SM_L('Polished high points','brass',[.8,.6,.25],{mask:SM_M(SM_GEN('edge',.5,.45,.5),SM_IMG('micro-scratches',2,false,'multiply',.8))}),
    SM_L('Verdigris','oxidised-copper',[.2,.5,.42],{mask:SM_M(SM_GEN('dirt',.5,.55,.5),SM_IMG('stains',1,false,'multiply',.9))})]],
  ['Copper Patina',[SM_L('Copper','copper',[.7,.35,.2]),
    SM_L('Patina','oxidised-copper',[.2,.5,.42],{mask:SM_M(SM_GEN('dirt',.5,.6,.55),SM_IMG('rings',1,false,'multiply',.9))}),
    SM_L('Worn shine','polished-nickel',[.75,.75,.78],{mask:SM_M(SM_GEN('edge',.4,.4,.5)),op:.5})]],
  ['Battle Leather',[SM_L('Leather','worn-brown-leather',[.36,.22,.13]),
    SM_L('Scuffed edges','scuffed-leather',[.5,.35,.24],{mask:SM_M(SM_GEN('edge',.5,.5,.6),SM_IMG('brush-smears',1,false,'multiply',.9))}),
    SM_F('Dirt',{base:{c:[.16,.12,.08]},rough:{v:.9},metal:{v:0}},{mask:SM_M(SM_GEN('dirt',.5,.55,.5),SM_IMG('grime',1,false,'multiply',.9)),op:.7}),
    SM_F('Cracks',{base:{c:[.08,.05,.03]},rough:{v:.8},metal:{v:0}},{mask:SM_M(SM_IMG('cracks-1',1,false,'normal',1)),op:.6})]],
  ['Old Black Leather',[SM_L('Leather','smooth-black-leather',[.09,.09,.1]),
    SM_L('Worn through','scratched-old-leather',[.3,.24,.2],{mask:SM_M(SM_GEN('edge',.45,.4,.55),SM_IMG('brushed-scratches',1,false,'multiply',.8))}),
    SM_F('Dust',{base:{c:[.55,.5,.44]},rough:{v:.95},metal:{v:0}},{mask:SM_M(SM_GEN('dust',.5,.5,.5),SM_IMG('dust',1,false,'multiply',.8)),op:.5})]],
  ['Dirty Canvas',[SM_L('Canvas','canvas',[.6,.55,.45]),
    SM_F('Dirt',{base:{c:[.2,.16,.11]},rough:{v:.95},metal:{v:0}},{mask:SM_M(SM_GEN('dirt',.5,.55,.5),SM_IMG('grime',1,false,'multiply',.9)),op:.8}),
    SM_F('Stains',{base:{c:[.3,.22,.12]},rough:{v:.9},metal:{v:0}},{mask:SM_M(SM_IMG('stains',1,false,'normal',1)),op:.5})]],
  ['Worn Khaki Cloth',[SM_L('Cloth','khaki-cloth',[.4,.38,.25]),
    SM_L('Frayed edges','rough-cloth',[.55,.52,.4],{mask:SM_M(SM_GEN('edge',.5,.5,.6),SM_IMG('speckle',1,false,'multiply',.8))}),
    SM_F('Mud',{base:{c:[.17,.12,.08]},rough:{v:.95},metal:{v:0}},{mask:SM_M(SM_GEN('dirt',.45,.6,.5),SM_IMG('spatter',1,false,'multiply',.9)),op:.75})]],
  ['Weathered Wood',[SM_L('Wood','old-dark-wood',[.28,.18,.1]),
    SM_L('Bare wood edges','pale-wood',[.6,.45,.28],{mask:SM_M(SM_GEN('edge',.5,.5,.6),SM_IMG('fine-brushed-lines',2,false,'multiply',.7))}),
    SM_F('Grime',{base:{c:[.1,.08,.06]},rough:{v:.9},metal:{v:0}},{mask:SM_M(SM_GEN('dirt',.45,.55,.5),SM_IMG('dirt',1,false,'multiply',.9)),op:.6})]],
  ['Old Planks',[SM_L('Planks','old-planks',[.35,.27,.19]),
    SM_F('Water stains',{base:{c:[.16,.13,.1]},rough:{v:.9},metal:{v:0}},{mask:SM_M(SM_IMG('leaks-2',1,false,'normal',1),SM_GEN('dirt',.5,.5,.5)),op:.65}),
    SM_L('Mossy patches','thick-moss',[.2,.35,.1],{mask:SM_M(SM_GEN('moss',.4,.6,.6),SM_IMG('splotches',1,false,'multiply',.9))})]],
  ['Cracked Stone',[SM_L('Stone','rough-stone',[.42,.4,.37]),
    SM_F('Dark cracks',{base:{c:[.05,.05,.05]},rough:{v:1},metal:{v:0},height:{v:.2}},{mask:SM_M(SM_IMG('cracks-2',1,false,'normal',1)),op:.9}),
    SM_L('Moss','thick-moss',[.2,.35,.1],{mask:SM_M(SM_GEN('moss',.5,.6,.6),SM_IMG('splotches',1,false,'multiply',.9))})]],
  ['Snowy Rock',[SM_L('Rock','black-rock',[.12,.12,.13]),
    SM_L('Snow','fresh-snow',[.92,.94,.98],{mask:SM_M(SM_GEN('dust',.55,.55,.5),SM_IMG('spatter',1,false,'multiply',.9))})]],
  ['Muddy Ground',[SM_L('Dry mud','dry-mud',[.35,.27,.19]),
    SM_L('Wet clay','wet-clay',[.28,.2,.14],{mask:SM_M(SM_NOISE('clouds',4,2.5,-.05),SM_IMG('splotches',1,false,'multiply',.9))}),
    SM_L('Forest mud','forest-mud',[.15,.11,.08],{mask:SM_M(SM_GEN('dirt',.5,.6,.5)),op:.7})]],
  ['Stained Concrete',[SM_L('Concrete','cast-concrete',[.5,.5,.48]),
    SM_F('Stains',{base:{c:[.2,.2,.19]},rough:{v:.95},metal:{v:0}},{mask:SM_M(SM_IMG('stains',1,false,'normal',1),SM_IMG('drips',1,false,'multiply',.8)),op:.7}),
    SM_F('Cracks',{base:{c:[.08,.08,.08]},rough:{v:1},metal:{v:0},height:{v:.25}},{mask:SM_M(SM_IMG('cracks-3',1,false,'normal',1)),op:.85})]],
  ['Scuffed Plastic',[SM_L('Plastic','white-plastic',[.85,.85,.82]),
    SM_L('Scuffs','scuffed-plastic',[.6,.6,.58],{mask:SM_M(SM_GEN('edge',.5,.5,.55),SM_IMG('light-scratches',2,false,'multiply',.9))}),
    SM_F('Fingerprints',{rough:{v:.55}},{mask:SM_M(SM_IMG('fingerprints',1,false,'normal',1)),op:.5})]],
  ['Cracked Porcelain',[SM_L('Porcelain','white-porcelain',[.9,.9,.88]),
    SM_F('Crazing',{base:{c:[.35,.3,.22]},rough:{v:.6},metal:{v:0}},{mask:SM_M(SM_IMG('crazed-cracks',1,false,'normal',1)),op:.7}),
    SM_F('Tea stains',{base:{c:[.5,.38,.22]},rough:{v:.5},metal:{v:0}},{mask:SM_M(SM_IMG('stains',1,false,'normal',1),SM_GEN('dirt',.5,.5,.5)),op:.4})]],
  ['Worn Carbon',[SM_L('Carbon','carbon-weave',[.06,.06,.07]),
    SM_L('Scratches','scratched-black-plastic',[.15,.15,.16],{mask:SM_M(SM_IMG('tangled-scratches',1,false,'multiply',1),SM_GEN('edge',.5,.5,.5)),op:.9})]],
  ['Molten Rock',[SM_L('Rock','black-rock',[.1,.1,.11]),
    SM_L('Lava','lava',[.9,.35,.05],{mask:SM_M(SM_IMG('cracks-1',1,false,'normal',1))})]]];
/* fetch what a description points at: library materials and grunge pictures */
function smNeeds(o){if(o.lib)return true;for(const r of (o.mask&&o.mask.rows)||[])if(r.p&&r.p.grunge&&!r.img)return true;for(const c of o.kids||[])if(smNeeds(c))return true;return false;}
async function smResolveMask(m){for(const r of m.rows||[]){const g=r.p&&r.p.grunge;if(g&&!r.img){const it=txItems().find(x=>x.kind==='photo'&&x.id===g);if(it){/* (0.58) the picture stays on the graphics card: copying it there is instant, reading it back to the CPU and uploading it again was the slow part */Object.defineProperty(r,'_imgT',{value:await txTarget(it),enumerable:false,writable:true});r.p.name=it.name;}}}}
async function smResolveNode(o,workflow=ui.mode==='bake'||ui.mode==='convert'?null:doc.workflow){
  if(o.lib){const rec=gmRecs.find(r=>r.bundled&&r.bundled.file===o.lib+'.gmat');
    if(rec){if(!(rec.fill&&rec.imgs))await gmLoad(rec);
      /* a Library material made for the other workflow is converted (values and pictures) as it is fetched */
      const cv=workflow==null?null:wfMatConvert(rec,workflow==='spec'?'spec':'metal'),conv=cv&&cv.converted;
      o.fill=fillClone(conv?Object.assign({},rec.fill,{maps:cv.maps}):rec.fill);
      if(o.libAdjust){const a=fillClone(o.libAdjust),tile=a.tile;delete a.tile;const maps=a.maps;delete a.maps;Object.assign(o.fill,a);if(tile!=null)for(const k in o.fill.maps)o.fill.maps[k].tile=tile;if(maps)for(const k in maps)o.fill.maps[k]=Object.assign({},o.fill.maps[k]||{},maps[k]);}
      o.fillImg=o.fillImg||{};const T=matRecTargets(rec),ft={};for(const k in T)if(T[k]&&!T[k].empty)ft[k]=T[k];Object.defineProperty(o,'_fillT',{value:ft,enumerable:false,writable:true});/* (0.58) copied on the graphics card, not read back */
      if(conv){for(const k in cv.imgs){const im=cv.imgs[k];if(im!==rec.imgs?.[k]&&!o.fillImg[k])o.fillImg[k]=im;}
        for(const k of ['rough','metal','spec','gloss'])if(!o.fill.maps[k]||!o.fill.maps[k].on)delete o.fillImg[k];}}}
  if(o.mask)await smResolveMask(o.mask);
  for(const c of o.kids||[])await smResolveNode(c,workflow);}
function smBuiltins(){return SM_BUILTIN.concat(SM_LIB).map(([name,kids])=>({id:'sb:'+name,kind:'smart',builtin:true,name,tree:{t:'G',name,open:true,kids:kids.map(smUpgrade)}}));}
const SMASK_BUILTIN=[['Worn edges',SM_M(SM_GEN('edge',.5,.5,.55),SM_NOISE('grunge',8,2,.1,'multiply',.7))],['Dirty cavities',SM_M(SM_GEN('dirt',.5,.55,.5),SM_NOISE('clouds',6,1.5,.1,'multiply',.7))],
  ['Dusty top',SM_M(SM_GEN('dust',.5,.5,.5),SM_NOISE('clouds',5,1.5,.1,'multiply',.7))],['Scratched',SM_M(SM_NOISE('scratches',3,2,0))],['Chipped paint',SM_M(SM_GEN('chips',.5,.5,.5))]];
const SMASK_LIB=[
  ['Chunky paint wear',SM_M(SM_GEN('chips',.46,.54,.62,{seed:81}),SM_NOISE('cells',8,2.2,-.06,'multiply',.68,{seed:83,tri:true}))],
  ['Poster pigment breakup',SM_M(SM_NOISE('clouds',4.5,1.75,-.13,'normal',.72,{seed:85,tri:true}),SM_NOISE('dots',18,1.6,.08,'multiply',.4,{seed:87,tri:true}))],
  ['Stylized edge chips',SM_M(SM_GEN('edge',.48,.38,.68,{seed:89}),SM_NOISE('grunge',9,2.1,.03,'multiply',.62,{seed:91,tri:true}))],
  ['Denim abrasion',SM_M(SM_GEN('edge',.4,.32,.7,{seed:93}),SM_NOISE('scratches',24,2.4,-.04,'multiply',.84,{seed:95,tri:true}))],
  ['Cloth crease breakup',SM_M(SM_NOISE('fibres',12,1.65,-.1,'normal',.7,{seed:97,tri:true}),SM_NOISE('streaks',7,1.4,.02,'multiply',.46,{seed:99,tri:true}))],
  ['Scratched edges',SM_M(SM_GEN('edge',.5,.45,.55),SM_IMG('light-scratches',2,false,'multiply',.9))],
  ['Scuffed edges',SM_M(SM_GEN('edge',.5,.5,.6),SM_IMG('brush-smears',1,false,'multiply',.9))],
  ['Rust streaks',SM_M(SM_IMG('leaks-3',1,false,'normal',1),SM_GEN('dirt',.5,.5,.5))],
  ['Rust pits',SM_M(SM_IMG('rust-pits-2',2,false,'normal',1),SM_GEN('dirt',.4,.5,.5))],
  ['Heavy grime',SM_M(SM_GEN('dirt',.55,.6,.5),SM_IMG('grime',1,false,'multiply',.9))],
  ['Paint chips',SM_M(SM_GEN('chips',.5,.5,.5),SM_IMG('worn-paint-1',1,false,'multiply',1))],
  ['Cracks',SM_M(SM_IMG('cracks-1',1,false,'normal',1))],
  ['Water stains',SM_M(SM_IMG('stains',1,false,'normal',1),SM_IMG('drips',1,false,'multiply',.8))],
  ['Settled dust',SM_M(SM_GEN('dust',.5,.5,.5),SM_IMG('dust',1,false,'multiply',.85))],
  ['Frost',SM_M(SM_GEN('dust',.5,.5,.5),SM_IMG('frost-veins',1,false,'multiply',1))],
  ['Fingerprints',SM_M(SM_IMG('fingerprints',1,false,'normal',1))],
  ['Dripping grime',SM_M(SM_IMG('runs-2',1,false,'normal',1),SM_GEN('dirt',.5,.5,.5))]];
function smaskBuiltins(){return SMASK_BUILTIN.concat(SMASK_LIB).map(([name,mask])=>({id:'mb:'+name,kind:'smask',builtin:true,name,mask:smMaskUpgrade(mask,name)}));}

/* ---- a small picture for the tiles: the bottom material as a ball, the layers above painted on where their
   generators would put them (edges at the rim, cavities low, dust on top, patterns as noise) ---- */
function smPreviewEl(rec,S){const S0=S||56;{const u=rec.builtin&&typeof SM_THUMBS!=='undefined'&&SM_THUMBS['smart:'+rec.name];if(u)return el('img',{class:'matprev',src:u,width:S0,height:S0,alt:''});}if(rec.thumb){const i=el('img',{class:'matprev',src:rec.thumb,width:S0,height:S0,alt:''});return i;}
  if(!rec.builtin)return el('span',{class:'matprev',style:'width:'+S0+'px;height:'+S0+'px','aria-hidden':'true'});
  S=Math.min(1024,Math.max(256,S0*4));
  const kids=rec.tree?rec.tree.kids:[],base=kids.find(k=>k.fill&&k.fill.maps.base)||kids[0],cv2=el('canvas',{class:'matprev',width:S,height:S,style:'width:'+S0+'px;height:'+S0+'px','aria-hidden':'true'});
  const hp=base&&base.fx&&base.fx.stack&&base.fx.stack.find(it=>it.id==='handPaint'),hv=hp&&Object.assign({},typeof HP_DEFAULTS!=='undefined'?HP_DEFAULTS:{},hp.v);
  const bf=hv?{maps:{base:{on:true,c:hv.base},rough:{on:true,v:hv.rOn?hv.rBase:.6},metal:{on:true,v:hv.mOn?hv.mBase:0}}}:base&&base.fill?Object.assign({maps:{}},base.fill):{maps:{base:{on:true,c:[.6,.6,.6]}}},pv=matPreviewEl(()=>bf,()=>({}),S,1),x=cv2.getContext('2d');x.drawImage(pv.el,0,0,S,S);
  const id=x.getImageData(0,0,S,S),D=id.data,h=(a,b)=>{const s=Math.sin(a*12.9898+b*78.233)*43758.5453;return s-Math.floor(s);},vn=(u,v)=>{const i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j;return (h(i,j)*(1-f)+h(i+1,j)*f)*(1-g)+(h(i,j+1)*(1-f)+h(i+1,j+1)*f)*g;};
  for(const k of kids){if(k===base||!k.fill||!k.fill.maps.base||!k.mask)continue;const c=k.fill.maps.base.c||[.5,.5,.5],row=(k.mask.rows||[]).find(r=>r.kind==='gen'||r.kind==='noise'),op=k.op==null?1:k.op;
    for(let y=0;y<S;y++)for(let x0=0;x0<S;x0++){const nx=(x0+.5)/S*2-1,ny=1-(y+.5)/S*2,rr=nx*nx+ny*ny;if(rr>1)continue;const nz=Math.sqrt(1-rr),n=vn(x0/S*S0/5,y/S*S0/5);let m=0;
      if(row&&row.kind==='gen'){const g=row.p.g;m=g==='edge'||g==='chips'?(1-nz)*1.6+(n-.5):g==='dust'||g==='snow'||g==='moss'?ny*1.4+(n-.5)*.8:(nz*.6+ny*-.6)+(n-.5)}else m=n*1.3-.2;
      m=clamp((m-.5)*3+.5,0,1)*op;const p=(y*S+x0)*4;for(let j=0;j<3;j++)D[p+j]=D[p+j]*(1-m)+Math.pow(c[j],1/2.2)*255*m;}}
  x.putImageData(id,0,0);return cv2;}
function smaskPreviewEl(rec,S){const S0=S||56;{const u=(rec.builtin||rec.thumb)&&(rec.thumb||typeof SM_THUMBS!=='undefined'&&SM_THUMBS['smask:'+rec.name]);if(u)return el('img',{class:'matprev',src:u,width:S0,height:S0,alt:''});}S=Math.min(1024,Math.max(256,S0*4));const cv2=el('canvas',{class:'matprev',width:S,height:S,style:'width:'+S0+'px;height:'+S0+'px','aria-hidden':'true'}),x=cv2.getContext('2d'),id=x.createImageData(S,S),D=id.data;
  const rows=rec.mask.rows||[],g=(rows.find(r=>r.kind==='gen')||{p:{}}).p.g;
  for(let y=0;y<S;y++)for(let x0=0;x0<S;x0++){const nx=(x0+.5)/S*2-1,ny=1-(y+.5)/S*2,rr=nx*nx+ny*ny,p=(y*S+x0)*4;if(rr>1){D[p+3]=0;continue;}const nz=Math.sqrt(1-rr),n=Math.abs(Math.sin((x0*1.7+y*.9)*S0/S)*Math.cos((y*1.3-x0*.4)*S0/S));
    let m=g==='edge'||g==='chips'?(1-nz)*1.7+(n-.5)*.6:g==='dust'?ny*1.4+(n-.5)*.5:g==='dirt'?(-ny*.5+.5)*.9+(n-.5)*.6:n;m=clamp((m-.5)*3+.5,0,1);D[p]=D[p+1]=D[p+2]=40+m*200;D[p+3]=255;}
  x.putImageData(id,0,0);return cv2;}

/* .gmat for smart ones: every picture ({w,h,data}) as a PNG, and back */
async function smImgsOut(o,key){if(!o||typeof o!=='object')return o;if(o.data&&o.w&&o.h){const c=document.createElement('canvas');c.width=o.w;c.height=o.h;const x=c.getContext('2d'),id=x.createImageData(o.w,o.h),d=o.data;
    for(let i=0;i<d.length;i+=4){const a=d[i+3]||1;id.data[i]=Math.min(255,d[i]*255/a);id.data[i+1]=Math.min(255,d[i+1]*255/a);id.data[i+2]=Math.min(255,d[i+2]*255/a);id.data[i+3]=d[i+3];}x.putImageData(id,0,0);const nu=key==='normal'?pxNormalURL(c):null;return nu?{w:o.w,h:o.h,png:nu,n2:1}:{w:o.w,h:o.h,png:pxDataURL(c,key)};}
  if(Array.isArray(o)){const a=[];for(const v of o)a.push(await smImgsOut(v,key));return a;}const r={};for(const k in o)r[k]=await smImgsOut(o[k],k);return r;}
async function smImgsIn(o){if(!o||typeof o!=='object')return o;if(o.png&&o.w&&o.h){const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error('bad image'));i.src=o.png;});
    if(o.n2)return {w:o.w,h:o.h,data:pxNormalRead(img,o.w,o.h)};
    const c=document.createElement('canvas');c.width=o.w;c.height=o.h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);const d=x.getImageData(0,0,o.w,o.h).data,out=new Uint8Array(d.length);
    for(let i=0;i<d.length;i+=4){const a=d[i+3];out[i]=d[i]*a/255;out[i+1]=d[i+1]*a/255;out[i+2]=d[i+2]*a/255;out[i+3]=a;}return {w:o.w,h:o.h,data:out};}
  if(Array.isArray(o)){const a=[];for(const v of o)a.push(await smImgsIn(v));return a;}const r={};for(const k in o)r[k]=await smImgsIn(o[k]);return r;}
