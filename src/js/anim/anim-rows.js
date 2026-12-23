/* ================= (0.98.27, Kenn and a friend who animates) Timeline layers =================
   "I cant figure out how to put a static background in on a layer behind him" and "time line layers so I can have multiple layered
   scenes over top of each other". A timeline layer is a row under (or over) the frames with its own few drawings: one drawing is a
   background that stays, several play one after the other (grass that sways) and start again, whatever the frames above do.
   A.rows=[{id,name,back,hold,loop,cels:[layer…]}], bottom row first. A drawing is an ordinary layer shared by the frames that show it
   (layer.shared), so painting, onion skin, exports and saving work as for any layer; arwSync() puts the right one in each frame
   after every change to the frames. */
let arwSeq=0;
const arwMake=o=>Object.assign({id:++arwSeq,name:'Background',back:true,hold:2,loop:true,cels:[]},o);
const arwCopy=rows=>(rows||[]).map(r=>Object.assign({},r,{cels:r.cels.slice()}));
const arwRows=()=>{const A=A_();return A&&A.rows||[];};
/* the timeline layer a drawing belongs to */
function arwOf(n){return n&&n.shared?arwRows().find(r=>r.cels.includes(n))||null:null;}
/* which drawing frame i shows */
function arwIndex(r,i){const k=Math.floor(i/Math.max(1,r.hold)),n=r.cels.length;return r.loop!==false?k%n:Math.min(k,n-1);}
const arwCel=(r,i)=>r.cels[arwIndex(r,i)];
/* every frame gets its drawing: rows behind at the bottom, rows in front on top, in the order of the list */
function arwPlace(A,F,i,all){const rows=A.rows||[],own=F.children.filter(c=>!all.has(c));
  const next=[...rows.filter(r=>r.back).map(r=>arwCel(r,i)),...own,...rows.filter(r=>!r.back).map(r=>arwCel(r,i))];
  if(next.length===F.children.length&&next.every((c,k)=>c===F.children[k]))return;F.children=next;for(const c of next)c.parent=F;frameDirty(F);}
function arwSync(A){const rows=A.rows||[];if(!rows.length)return;const all=new Set(rows.flatMap(r=>r.cels));for(const c of all)c.shared=true;
  A.frames.forEach((F,i)=>arwPlace(A,F,i,all));for(const F of A.frames)frameOwnLayer(F);}
/* opacity, blend mode and the eye belong to the whole row: what is set on the drawing you picked goes to the others */
function arwLook(){const L=doc.active,r=arwOf(L);if(!r||r.cels.length<2)return;let n=0;
  for(const c of r.cels){if(c===L||c.opacity===L.opacity&&c.mode===L.mode&&c.visible===L.visible)continue;c.opacity=L.opacity;c.mode=L.mode;c.visible=L.visible;c.mapModes=Object.assign({},L.mapModes);c.mapOpacities=L.mapOpacities?Object.assign({},L.mapOpacities):L.mapOpacities;n++;}
  if(n)A_().frames.forEach(frameDirty);}
/* back to the frame's own drawing (New frame, a click on a frame) */
function arwLeave(){if(ui.mode==='anim'&&arwOf(doc.active)){const F=curFrame();selectOnly(F._act&&!F._act.shared&&F.children.includes(F._act)?F._act:frameLayer(F));renderLayers();}}
function arwPick(r,i){stopPlay();ui.fsel=null;doc.active=null;showFrame(i,true);selectOnly(arwCel(r,A_().cur));renderLayers();renderTimeline();requestRender(true);}

/* ---- changes, each one undo step ---- */
function arwBlank(name){const L=newLayerObj(name);doc.count--;L.shared=true;return L;}
/* a new row, behind or in front of the frames; from: a layer of this frame that becomes its first drawing */
function arwAdd(back,from){const A=A_();if(!A)return;if(from&&(!isLayer(from)||from.fx||!from.parent||!from.parent.frame)){toast('Pick a painted layer that sits directly in the frame.');return;}
  const n=arwRows().filter(r=>r.back===back).length,name=from?from.name:(back?'Background':'Foreground')+(n?' '+(n+1):'');
  animOp('New timeline layer',A=>{const L=from||arwBlank(name),r=arwMake({name,back,cels:[L]});
    if(from){for(const F of A.frames){const i=F.children.indexOf(from);if(i>=0)F.children.splice(i,1);if(F._act===from)F._act=null;}from.shared=true;}
    A.rows=A.rows||[];if(back)A.rows.splice(A.rows.filter(x=>x.back).length,0,r);else A.rows.push(r);doc.active=L;});
  renderLayers();toast(from?'“'+name+'” now stays '+(back?'behind':'in front of')+' every frame.':'Paint the '+(back?'background':'foreground')+' now: it shows in every frame. Click a frame to go back to it.');}
/* another drawing after the one on screen: the row then plays them one after the other */
function arwAddCel(r,copy){const A=A_();if(!A)return;const at=arwIndex(r,A.cur)+1,need=at*r.hold+1,extra=Math.max(0,need-A.frames.length);if(!animMemOk(extra+1))return;
  const src=arwCel(r,A.cur);
  animOp('New drawing',A=>{const R=A.rows.find(x=>x.id===r.id),n=R.cels.length+1,L=copy?cloneNode(src):arwBlank(R.name+' '+n);L.name=R.name+' '+n;L.shared=true;
    if(!copy){L.opacity=src.opacity;L.mode=src.mode;L.visible=src.visible;}
    R.cels.splice(at,0,L);for(let k=0;k<extra;k++)A.frames.push(frameBlankLike(A.frames[A.frames.length-1]));A.cur=at*R.hold;doc.active=L;});
  renderLayers();if(extra)toast(extra+' blank frame'+(extra===1?'':'s')+' added at the end, so the new drawing can be seen.');}
function arwDelCel(r){if(r.cels.length<2){arwDelete(r);return;}const k=arwIndex(r,A_().cur);
  animOp('Delete drawing',A=>{const R=A.rows.find(x=>x.id===r.id),[L]=R.cels.splice(k,1);for(const F of A.frames)F.children=F.children.filter(c=>c!==L);doc.active=arwCel(R,A.cur);});renderLayers();}
function arwDelete(r){animOp('Delete timeline layer',A=>{const R=A.rows.find(x=>x.id===r.id);A.rows=A.rows.filter(x=>x!==R);for(const F of A.frames){F.children=F.children.filter(c=>!R.cels.includes(c));frameDirty(F);frameOwnLayer(F);}doc.active=null;});renderLayers();}
function arwSet(r,patch,label){animOp(label||'Timeline layer',A=>{Object.assign(A.rows.find(x=>x.id===r.id),patch);});}
/* up or down in the stack; past the frames it changes between behind and in front */
function arwMove(r,d){animOp('Move timeline layer',A=>{const l=[...A.rows.filter(x=>x.back),null,...A.rows.filter(x=>!x.back)],i=l.findIndex(x=>x&&x.id===r.id),j=i+d;if(j<0||j>=l.length)return false;
  [l[i],l[j]]=[l[j],l[i]];const m=l.indexOf(null);l.forEach((x,k)=>{if(x)x.back=k<m;});A.rows=l.filter(Boolean);});}
function arwEye(r){const v=!r.cels[0].visible;for(const c of r.cels)c.visible=v;A_().frames.forEach(frameDirty);renderLayers();renderTimeline();requestRender(true);}
/* a row's drawing as an ordinary layer of this frame again (every frame keeps a copy of what it shows) */
function arwUnrow(r){if(!animMemOk(A_().frames.length))return;animOp('Separate layer in each frame',A=>{const R=A.rows.find(x=>x.id===r.id);A.rows=A.rows.filter(x=>x!==R);
  for(const F of A.frames)F.children=F.children.map(c=>{if(!R.cels.includes(c))return c;const k=cloneNode(c);k.name=c.name;k.shared=false;k.parent=F;return k;});for(const c of R.cels)c.shared=false;doc.active=null;});
  A_().frames.forEach(frameDirty);renderLayers();toast('“'+r.name+'” is separate in each frame now.');}

/* ---- right-click a layer in Animation ---- */
function arwLayerItems(n,it){const r=arwOf(n);
  if(r)return [it('Stop sharing: a separate copy in each frame',()=>arwUnrow(r)),it('Delete this timeline layer',()=>arwDelete(r))];
  if(n.shared)return [it('Shown on all frames ✓ (make separate)',()=>animShareLayer(n,false)),it('Delete from all frames',()=>animDeleteShared(n))];
  return [it('Show on all frames',()=>animShareLayer(n,true)),...(n.fx?[]:[it('Make it a background behind all frames',()=>arwAdd(true,n))])];}
/* the Layers panel cannot pull a row's drawing out of its place: deleting removes the drawing, the rest is put back */
{const so=structOp;structOp=function(label,fn){if(ui.mode!=='anim'||!arwRows().length)return so(label,fn);
  return so(label,()=>{if(fn()===false)return false;const A=A_();const all=new Set(A.rows.flatMap(r=>r.cels));
    /* a drawing dragged into a folder comes out again */
    const out=g=>{for(const c of g.children.slice())if(c.type==='group'){c.children=c.children.filter(x=>!all.has(x));out(c);}};const F=curFrame();out(F);arwPlace(A,F,A.cur,all);frameOwnLayer(F);});};}
/* asked by the layer commands themselves; true = nothing more to do */
function arwGuard(what){if(ui.mode!=='anim'||!arwRows().length)return false;const tops=topSelected(),L=doc.active,r=tops.length&&arwOf(tops[0]);
  if(what==='delete'){if(r&&tops.every(n=>arwOf(n)===r)){arwDelCel(r);return true;}for(const n of tops)if(arwOf(n))doc.sel.delete(n);if(arwOf(doc.active))doc.active=[...doc.sel][0]||null;return false;}
  if(tops.some(arwOf)){toast(what==='merge'?'A timeline layer cannot be merged. Right-click it to make it separate in each frame first.':'A timeline layer cannot go into a folder.');return true;}
  if(what==='merge'&&tops.length<2&&L&&L.parent){const sib=L.parent.children;if(arwOf(sib[sib.indexOf(L)-1])){toast('The layer below is a timeline layer, so there is nothing in this frame to merge into.');return true;}}return false;}

/* ---- the rows on the timeline ---- */
function arwAddMenu(){const s=el('select',{class:'tlsel',id:'arwAdd','aria-label':'Add a timeline layer',title:'A background or foreground with its own drawings: one that stays, or a few that loop (grass, water, clouds)'},el('option',{value:'',text:'+ Layer…'}),
    el('option',{value:'back',text:'Background, behind the frames'}),el('option',{value:'front',text:'Foreground, in front of the frames'}),el('option',{value:'from',text:'Background from the picked layer'}));
  s.addEventListener('change',()=>{const v=s.value;s.value='';s.blur();if(v==='back')arwAdd(true);if(v==='front')arwAdd(false);if(v==='from'){if(arwOf(doc.active))toast('That is a timeline layer already.');else arwAdd(true,doc.active);}});return s;}
function arwRowEl(r,A){const n=r.cels.length,cur=arwIndex(r,A.cur),many=n>1;
  const eye=el('button',{class:'eye','aria-label':'Show or hide '+r.name,title:'Show / hide',onclick:()=>arwEye(r)});eye.innerHTML=r.cels[0].visible?eyeOn:eyeOff;
  const name=el('input',{class:'arwname',value:r.name,'aria-label':'Name of the timeline layer',title:'Name'});name.addEventListener('change',()=>arwSet(r,{name:name.value.trim()||r.name},'Rename timeline layer'));
  const b=(text,title,fn)=>el('button',{class:'btn sm',text,title,onclick:fn});
  const hold=el('input',{class:'num',type:'number',min:1,max:99,value:r.hold,'aria-label':'Frames each drawing stays'});hold.addEventListener('change',()=>arwSet(r,{hold:clamp(Math.round(+hold.value)||1,1,99)},'Timeline layer speed'));
  const head=el('div',{class:'arwhead'},eye,name,el('span',{class:'dim',text:many?'Drawing '+(cur+1)+' of '+n:'Stays the same'}),b('+ Drawing','A blank drawing after this one: the row then plays its drawings one after the other',()=>arwAddCel(r,false)),b('Copy drawing','A copy of this drawing after it',()=>arwAddCel(r,true)),
    ...(many?[el('label',{class:'dim arwhold',title:'How many frames each drawing stays'},'Each stays ',hold,' frames'),el('button',{class:'tlchip'+(r.loop!==false?' on':''),text:'Loop','aria-pressed':String(r.loop!==false),title:'Start again after the last drawing. Off: the last one stays.',onclick:()=>arwSet(r,{loop:r.loop===false},'Loop')}),b('− Drawing','Delete the drawing on this frame',()=>arwDelCel(r))]:[]),
    b('▲','Move up (past the frames: in front of them)',()=>arwMove(r,1)),b('▼','Move down (past the frames: behind them)',()=>arwMove(r,-1)),b('×','Delete this timeline layer',()=>arwDelete(r)));
  const strip=el('div',{class:'arwstrip',style:'width:'+(A.frames.length*CELL)+'px'});
  /* one box for every run of frames that shows the same drawing; the parts that repeat are fainter */
  for(let i=0;i<A.frames.length;){const c=arwIndex(r,i);let j=i+1;while(j<A.frames.length&&arwIndex(r,j)===c)j++;
    const box=el('button',{class:'arwcel'+(A.cur>=i&&A.cur<j?' cur':'')+(i>=n*r.hold?' again':''),style:'left:'+(i*CELL)+'px;width:'+((j-i)*CELL-4)+'px',title:r.name+': drawing '+(c+1)+'. Click to paint on it.'},el('canvas',{width:40,height:40}),el('span',{text:many?String(c+1):''}));
    box._cel=r.cels[c];box.addEventListener('click',e=>{const x=e.detail?Math.floor((e.clientX-strip.getBoundingClientRect().left)/CELL):i0;arwPick(r,clamp(x,0,A_().frames.length-1));box.blur();});const i0=i;strip.append(box);i=j;}
  const row=el('div',{class:'arwrow'},head,strip);row._rid=r.id;return row;}
function arwRender(){const A=A_(),rows=arwRows();if(!tlParts.rowsF)return;
  tlParts.rowsF.replaceChildren(...rows.filter(r=>!r.back).reverse().map(r=>arwRowEl(r,A)));tlParts.rowsB.replaceChildren(...rows.filter(r=>r.back).reverse().map(r=>arwRowEl(r,A)));arwMark();}
/* the row being painted on is lit, also when it was picked in the Layers panel */
function arwMark(){if(ui.mode!=='anim'||!tlParts.rowsF)return;const r=arwOf(doc.active);for(const e of tlParts.scroll.querySelectorAll('.arwrow'))e.classList.toggle('on',!!r&&e._rid===r.id);tlParts.frames.classList.toggle('off',!!r);}
{const u=updateRowClasses;updateRowClasses=function(){const v=u.apply(this,arguments);if(ui.mode==='anim'&&arwRows().length){arwMark();requestRender(true);}return v;};}
/* small pictures of the drawings, read from the graphics card once per change */
const arwPics=new WeakMap();
function arwThumbs(){if(!tlParts.rowsF)return;for(const box of tlParts.scroll.querySelectorAll('.arwcel')){const L=box._cel;if(!L.target||L.target.empty||!L.target.tex)continue;const ver=L.lookVer||0;let p=arwPics.get(L);
    const draw=p=>{if(p.img)box.querySelector('canvas').getContext('2d').putImageData(p.img,0,0);};
    if(p&&p.ver===ver){draw(p);if(!p.img)p.wait.push(draw);continue;}
    const old=p;p={ver,img:null,wait:[draw]};arwPics.set(L,p);if(old)draw(old);const P0=p;
    renderThumb(L.target,buf=>{const img=new ImageData(40,40),d=img.data;for(let i=0;i<d.length;i+=4){const a=buf[i+3];if(a){d[i]=Math.min(255,buf[i]*255/a);d[i+1]=Math.min(255,buf[i+1]*255/a);d[i+2]=Math.min(255,buf[i+2]*255/a);d[i+3]=a;}}
      P0.img=img;for(const f of P0.wait)f(P0);P0.wait=[];});}}
