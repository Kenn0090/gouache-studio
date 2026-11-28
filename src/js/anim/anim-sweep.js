/* ================= (0.98.24, Kenn) Sweep an effect's slider across the frames =================
   Pick one slider of an animation effect, a start and an end value, the frames it runs over, the speed
   (steady, slow start, slow end, slow at both ends or a curve you drag), and whether it goes there and back
   and how many times. It writes ordinary keyframes, so they can still be edited one by one afterwards.
   While the window is open the canvas shows the sweep live; Cancel puts the old keys back. */
const ASW_SPEED=[['lin','Steady'],['in','Slow start'],['out','Slow end'],['io','Slow at both ends'],['curve','My curve']];
/* the keys of one sweep: o = {from, to, a, b (frames), back, rep, e, c:[y1,y2]} */
function afxSweepKeys(o){const a=Math.round(Math.min(o.a,o.b)),b=Math.round(Math.max(o.a,o.b)),len=b-a,back=!!o.back;
  const segPer=back?2:1;let rep=clamp(Math.round(o.rep)||1,1,64);
  /* each part needs at least one frame of its own */
  rep=Math.max(1,Math.min(rep,Math.floor(back?len/2:(len+1)/2)||1));
  const mk=(f,v,fwd)=>{const k={f,v,e:o.e||'lin'};if(k.e==='curve'){const c=o.c||[1/3,2/3];k.c=fwd?[c[0],c[1]]:[1-c[1],1-c[0]];}
    else if(!fwd)k.e=k.e==='in'?'out':k.e==='out'?'in':k.e;return k;};
  const ks=[];
  if(len<1)return [{f:a,v:o.to,e:'lin'}];
  if(back){const n=rep*2;for(let j=0;j<=n;j++){const f=Math.round(a+len*j/n),fwd=j%2===0;if(ks.length&&ks[ks.length-1].f>=f)continue;ks.push(mk(f,fwd?o.from:o.to,fwd));}}
  else{for(let k=0;k<rep;k++){const s=Math.round(a+(len+1)*k/rep),e=k===rep-1?b:Math.round(a+(len+1)*(k+1)/rep)-1;
      if(ks.length&&ks[ks.length-1].f>=s)continue;ks.push(mk(s,o.from,true));if(e>s)ks.push({f:e,v:o.to,e:'lin'});}}
  return ks;}
/* put a sweep into a key list: keys inside the sweep's frames are replaced, the rest kept */
function afxSweepMerge(old,o){const a=Math.min(o.a,o.b),b=Math.max(o.a,o.b);
  return (old||[]).filter(k=>k.f<a||k.f>b).map(k=>Object.assign({},k)).concat(afxSweepKeys(o)).sort((x,y)=>x.f-y.f);}
/* the value at frame f for a given key list (same maths as afxValue) */
const aswVal=(ks,f,base)=>afxValue({keys:{k:ks},v:{k:base}},'k',f);
const aswUI={last:{}};
function dlgSweep(ti,key0){const A=A_(),L=afxList(),tr=L[ti];if(!A||!tr)return;stopPlay();
  const defs=afxAnimatable(tr.id);if(!defs.length){toast('This effect has no sliders to sweep.');return;}
  const keep=JSON.parse(JSON.stringify(tr.keys)),keepV=Object.assign({},tr.v),cur0=A.cur,N=A.frames.length;
  const mem=aswUI.last[tr.id]||{};
  const o={key:key0&&defs.some(d=>d.key===key0)?key0:mem.key&&defs.some(d=>d.key===mem.key)?mem.key:defs[0].key,a:0,b:N-1,back:!!mem.back,rep:mem.rep||1,e:mem.e||'lin',c:(mem.c||[1/3,2/3]).slice()};
  const defOf=()=>defs.find(d=>d.key===o.key);
  const fillVals=()=>{const d=defOf(),ks=keep[o.key];o.from=ks&&ks.length?ks[0].v:d.min!=null?d.min:tr.v[o.key];o.to=ks&&ks.length>1?ks[ks.length-1].v:d.max!=null?d.max:tr.v[o.key];
    if(o.from===o.to)o.to=d.max!=null&&d.max!==o.from?d.max:o.from+1;};
  fillVals();
  const num=(id,lab,v,on,extra)=>{const i=el('input',Object.assign({class:'num',type:'number',step:'any',id,'aria-label':lab,value:v},extra||{}));i.addEventListener('input',()=>{if(i.value==='')return;on(+i.value);live();});return i;};
  const psel=el('select',{id:'aswKey','aria-label':'Slider to sweep'},...defs.map(d=>el('option',{value:d.key,text:d.label||d.key})));psel.value=o.key;
  const fromI=num('aswFrom','Start value',o.from,v=>o.from=v),toI=num('aswTo','End value',o.to,v=>o.to=v);
  psel.onchange=()=>{restoreKey();o.key=psel.value;fillVals();fromI.value=o.from;toI.value=o.to;live();};
  const aI=num('aswA','Start frame',o.a+1,v=>o.a=clamp(Math.round(v)-1,0,N-1),{min:1,max:N,step:1}),bI=num('aswB','End frame',o.b+1,v=>o.b=clamp(Math.round(v)-1,0,N-1),{min:1,max:N,step:1});
  const shape=el('select',{id:'aswShape','aria-label':'Direction'},el('option',{value:'once',text:'Start to end'}),el('option',{value:'back',text:'There and back'}));shape.value=o.back?'back':'once';
  shape.onchange=()=>{o.back=shape.value==='back';live();};
  const repI=num('aswRep','Times',o.rep,v=>o.rep=clamp(Math.round(v),1,64),{min:1,max:64,step:1});
  const sp=el('select',{id:'aswSpeed','aria-label':'Speed'},...ASW_SPEED.map(([v,t])=>el('option',{value:v,text:t})));sp.value=o.e;sp.onchange=()=>{o.e=sp.value;live();};
  /* the graph: value over the frames, one dot per frame; with My curve, drag the two handles */
  const G=el('canvas',{class:'aswgraph',width:520,height:110,'aria-label':'How the value moves over the frames'});
  const gx=f=>8+(G.width-16)*(N>1?f/(N-1):.5),gy=(v,lo,hi)=>G.height-10-(G.height-20)*(hi>lo?(v-lo)/(hi-lo):.5);
  const handles=()=>{const a=Math.min(o.a,o.b),b=Math.max(o.a,o.b),seg=(b-a)/((o.back?2:1)*Math.max(1,o.rep));
    return [[a+seg/3,o.c[0]],[a+seg*2/3,o.c[1]]];};
  const draw=()=>{const cw=Math.round(G.clientWidth||0);if(cw>40&&G.width!==cw)G.width=cw;/* no stretching */const g=G.getContext('2d'),W=G.width,H=G.height,cs=getComputedStyle(document.body),acc=cs.getPropertyValue('--accent').trim()||'#4af',fg=cs.color||'#ccc';
    g.clearRect(0,0,W,H);const ks=tr.keys[o.key],vals=[];for(let f=0;f<N;f++)vals.push(ks?aswVal(ks,f,tr.v[o.key]):tr.v[o.key]);
    let lo=Math.min(o.from,o.to,...vals),hi=Math.max(o.from,o.to,...vals);if(hi===lo){hi+=1;lo-=1;}
    g.globalAlpha=.12;g.fillStyle=acc;g.fillRect(gx(Math.min(o.a,o.b)),4,Math.max(2,gx(Math.max(o.a,o.b))-gx(Math.min(o.a,o.b))),H-8);g.globalAlpha=1;
    g.strokeStyle=fg;g.globalAlpha=.25;g.beginPath();g.moveTo(8,gy(o.from,lo,hi));g.lineTo(W-8,gy(o.from,lo,hi));g.moveTo(8,gy(o.to,lo,hi));g.lineTo(W-8,gy(o.to,lo,hi));g.stroke();g.globalAlpha=1;
    /* the smooth line, sampled between frames */
    g.strokeStyle=acc;g.lineWidth=2;g.beginPath();for(let s=0;s<=W;s+=2){const f=(s-8)/(W-16)*(N-1);const v=ks?aswVal(ks,clamp(f,0,N-1),tr.v[o.key]):tr.v[o.key];s?g.lineTo(s,gy(v,lo,hi)):g.moveTo(s,gy(v,lo,hi));}g.stroke();
    g.fillStyle=fg;for(let f=0;f<N;f++){g.beginPath();g.arc(gx(f),gy(vals[f],lo,hi),f===A_().cur?4:2,0,7);g.fill();}
    g.strokeStyle=fg;g.globalAlpha=.6;g.beginPath();g.moveTo(gx(A_().cur),2);g.lineTo(gx(A_().cur),H-2);g.stroke();g.globalAlpha=1;
    if(o.e==='curve'){g.fillStyle=acc;for(const [f,y] of handles()){const v=o.from+(o.to-o.from)*y;g.beginPath();g.arc(gx(f),gy(v,lo,hi),6,0,7);g.fill();}}
    G._map={lo,hi};};
  let drag=-1;
  G.addEventListener('pointerdown',e=>{const r=G.getBoundingClientRect(),sx=G.width/r.width,x=(e.clientX-r.left)*sx,y=(e.clientY-r.top)*(G.height/r.height);
    if(o.e==='curve'){const m=G._map;handles().forEach(([f,yy],i)=>{if(Math.hypot(gx(f)-x,gy(o.from+(o.to-o.from)*yy,m.lo,m.hi)-y)<12)drag=i;});}
    if(drag<0){const f=clamp(Math.round((x-8)/(G.width-16)*(N-1)),0,N-1);showFrame(f);draw();return;}
    G.setPointerCapture(e.pointerId);});
  G.addEventListener('pointermove',e=>{if(drag<0)return;const r=G.getBoundingClientRect(),y=(e.clientY-r.top)*(G.height/r.height),m=G._map;
    const v=m.lo+(m.hi-m.lo)*(G.height-10-y)/(G.height-20);o.c[drag]=clamp(o.to!==o.from?(v-o.from)/(o.to-o.from):.5,-1,2);live();});
  const endDrag=()=>{drag=-1;};G.addEventListener('pointerup',endDrag);G.addEventListener('pointercancel',endDrag);
  /* play inside the window */
  let timer=0;const play=el('button',{class:'btn sm',id:'aswPlay',text:'▶ Play',title:'Play the frames with the sweep'});
  const stop=()=>{clearTimeout(timer);timer=0;play.textContent='▶ Play';};
  const tick=()=>{const B=A_();if(!B||!dlg||dlg.title!=='Sweep across frames'){stop();return;}const f=(B.cur+1)%B.frames.length;showFrame(f);draw();timer=setTimeout(tick,B.frames[f].hold*1000/B.fps);};
  play.onclick=()=>{if(timer)stop();else{play.textContent='■ Stop';tick();}};
  const restoreKey=()=>{if(keep[o.key])tr.keys[o.key]=JSON.parse(JSON.stringify(keep[o.key]));else delete tr.keys[o.key];tr.v[o.key]=keepV[o.key];};
  function live(){repI.title='';tr.keys[o.key]=afxSweepMerge(keep[o.key],o);afxApply();requestRender(true);afxMarks();renderAnimFx();draw();}
  const row=(...c)=>el('div',{class:'frow'},...c),lab=(f,t)=>el('label',{for:f,text:t});
  const body=el('div',{class:'dlg-grid aswbox'},
    el('p',{class:'note',text:FX[tr.id].title+': pick a slider, where it starts and ends, and the frames it runs over. It makes keyframes you can still change one by one.'}),
    row(lab('aswKey','Slider'),psel,lab('aswFrom','From'),fromI,lab('aswTo','to'),toI),
    row(lab('aswA','Frames'),aI,el('span',{class:'dim',text:'to'}),bI,el('span',{class:'dim',text:'of '+N})),
    row(lab('aswShape','Moves'),shape,lab('aswRep','Times'),repI,lab('aswSpeed','Speed'),sp),
    G,row(play,el('span',{class:'dim',text:'Click the graph to see a frame. With My curve, drag the two dots.'})));
  openDialog({title:'Sweep across frames',body,float:true,wide:true,okLabel:'Make keyframes',
    onOk(){stop();const ks=afxSweepMerge(keep[o.key],o);restoreKey();aswUI.last[tr.id]={key:o.key,back:o.back,rep:o.rep,e:o.e,c:o.c.slice()};
      animOp('Sweep '+(defOf().label||o.key),B=>{const t=B.fxl[ti];if(!t)return false;t.keys[o.key]=ks;});},
    onCancel(){stop();restoreKey();showFrame(cur0);afxApply();requestRender(true);renderAnimFx();}});
  live();}
