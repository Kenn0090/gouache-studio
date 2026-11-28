/* ================= (0.98.24, Kenn) Move, turn and scale a layer across the frames =================
   Pick a layer in the current frame, set where it starts and where it ends (position, turn, size, opacity),
   the frames it runs over and the speed (same choices as the effect sweep, with there and back and repeat).
   Each frame in the range gets its own copy of the layer, placed for that frame; the original stays in the undo.
   The window has its own preview: drag the picture to set the end (or the start), the dots show the path. */
const atwUI={last:null};
/* where the layer sits at time t (0 = start, 1 = end): an image-space matrix, y down */
function atwMatrix(o,t,C){const L=(a,b)=>a+(b-a)*t,s=Math.max(1e-4,L(o.from.scale,o.to.scale)/100),r=L(o.from.rot,o.to.rot)*Math.PI/180,c=Math.cos(r)*s,n=Math.sin(r)*s;
  const dx=L(o.from.x,o.to.x),dy=L(o.from.y,o.to.y);
  /* p' = C + d + R S (p - C) */
  return [c,-n,C[0]+dx-(c*C[0]-n*C[1]), n,c,C[1]+dy-(n*C[0]+c*C[1]), 0,0,1];}
const atwOp=(o,t)=>(o.from.op+(o.to.op-o.from.op)*t)/100;
/* time (0..1) for each frame of the range, from the sweep keys */
function atwTimes(o){const ks=afxSweepKeys({from:0,to:1,a:o.a,b:o.b,back:o.back,rep:o.rep,e:o.e,c:o.c}),out=[];for(let f=o.a;f<=o.b;f++)out.push(clamp(aswVal(ks,f,0),-1,2));return out;}
/* draw layer picture `src` into `dst` moved by the image-space matrix M */
function atwDraw(src,dst,M){const H=inv3(M);if(!H)return;/* targets are stored with row 0 at the top, like the picture */
  run(P.xform,dst,{uSrc:src.tex,uH0:H.slice(0,3),uH1:H.slice(3,6),uH2:H.slice(6,9),uInterp:{int:1},uSS:{int:2},uWrap:false,uRect:[0,0,0,0],uDoc:[doc.w,doc.h],uOutside:[0,0,0,0],uBase:dummy,uUseBase:false});}
function atwCentre(L,mode){if(mode==='canvas')return [doc.w/2,doc.h/2];const b=contentBounds(L.target);if(!b)return [doc.w/2,doc.h/2];
  return [(b[0]+b[2])/2,(b[1]+b[3])/2];}
/* do it: one undo step */
function animTween(o){const A=A_();if(!A)return false;const L=o.layer,F0=A.frames[A.cur];if(!L||L.parent!==F0){toast('Pick a layer that sits straight in this frame (not inside a folder).');return false;}
  const N=A.frames.length,extra=Math.max(0,o.b-(N-1));if(extra&&!animMemOk(extra))return false;
  const C=atwCentre(L,o.pivot),T=atwTimes(o);
  animOp('Move layer across frames',A=>{for(let k=0;k<extra;k++)A.frames.push(frameCopy(A.frames[A.frames.length-1]));
    for(let f=o.a;f<=o.b;f++){const F=A.frames[f];let i=F.children.indexOf(L);if(i<0)i=F.children.findIndex(c=>c.type==='layer'&&!c.fx&&c.name===L.name);
      const t=T[f-o.a],NL=newLayerObj(L.name);doc.count--;Object.assign(NL,{opacity:clamp(L.opacity*atwOp(o,t),0,1),mode:L.mode,clip:L.clip,visible:L.visible,lockAlpha:L.lockAlpha});
      atwDraw(L.target,NL.target,atwMatrix(o,t,C));
      const old=i>=0?F.children[i]:null;if(i>=0)F.children[i]=NL;else F.children.push(NL);NL.parent=F;if(!old||F._act===old)F._act=NL;frameDirty(F);}
    A.cur=clamp(A.cur,0,A.frames.length-1);});
  return true;}
function dlgTween(){const A=A_();if(!A)return;stopPlay();const L=activeLayer(),F0=A.frames[A.cur];
  if(!L||L.parent!==F0||L.fx){toast('Pick a painted layer that sits straight in this frame (not inside a folder), then try again.');return;}
  const N=A.frames.length,m=atwUI.last;
  const o={layer:L,a:A.cur,b:Math.min(N-1,A.cur+Math.max(1,(m&&m.len)||Math.min(11,N-1-A.cur)))||A.cur,back:!!(m&&m.back),rep:(m&&m.rep)||1,e:(m&&m.e)||'io',c:[1/3,2/3],pivot:(m&&m.pivot)||'layer',
    from:{x:0,y:0,rot:0,scale:100,op:100},to:m?Object.assign({},m.to):{x:Math.round(doc.w/4),y:0,rot:0,scale:100,op:100}};
  if(o.b<=o.a)o.b=o.a+Math.min(11,Math.max(1,N-1));/* past the end: frames are added */
  /* pictures for the preview: the frame without the layer, and the layer on its own */
  const vis=L.visible;L.visible=false;let bg,fg;try{const ft=frameFlat(F0);bg=frameCanvas(null,ft);release(ft);}finally{L.visible=vis;}fg=frameCanvas(null,L.target);
  let C=atwCentre(L,o.pivot);
  const PW=380,s=Math.min(PW/doc.w,340/doc.h),cv=el('canvas',{class:'atwprev',width:Math.round(doc.w*s),height:Math.round(doc.h*s),'aria-label':'Preview: drag the picture to set where it ends'});
  let pf=o.b,drag=null,which='to';
  const draw=()=>{const g=cv.getContext('2d'),T=atwTimes(o);g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height);
    for(let y=0;y<cv.height;y+=8)for(let x=0;x<cv.width;x+=8){g.fillStyle=((x+y)/8)%2?'#888':'#aaa';g.fillRect(x,y,8,8);}
    g.drawImage(bg,0,0,cv.width,cv.height);
    const put=(t,a)=>{const M=atwMatrix(o,t,C);g.setTransform(s*M[0],s*M[3],s*M[1],s*M[4],s*M[2],s*M[5]);g.globalAlpha=a*clamp(atwOp(o,t),0,1);g.drawImage(fg,0,0);g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;};
    put(0,.3);put(1,.3);put(pf>=o.a&&pf<=o.b?T[pf-o.a]:0,1);
    g.fillStyle='#ffcc33';g.strokeStyle='#ffcc33';g.beginPath();T.forEach((t,i)=>{const M=atwMatrix(o,t,C),x=(M[0]*C[0]+M[1]*C[1]+M[2])*s,y=(M[3]*C[0]+M[4]*C[1]+M[5])*s;i?g.lineTo(x,y):g.moveTo(x,y);});g.stroke();
    T.forEach((t,i)=>{const M=atwMatrix(o,t,C),x=(M[0]*C[0]+M[1]*C[1]+M[2])*s,y=(M[3]*C[0]+M[4]*C[1]+M[5])*s;g.beginPath();g.arc(x,y,o.a+i===pf?5:2.5,0,7);g.fill();});
    lab.textContent='Frame '+(pf+1)+(pf>=N?' (new)':'');};
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,v:Object.assign({},o[which])};});
  cv.addEventListener('pointermove',e=>{if(!drag)return;const r=cv.getBoundingClientRect(),k=cv.width/r.width/s;o[which].x=Math.round(drag.v.x+(e.clientX-drag.x)*k);o[which].y=Math.round(drag.v.y+(e.clientY-drag.y)*k);syncNums();draw();});
  const up=()=>{drag=null;};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  const lab=el('span',{class:'dim'});
  /* numbers */
  const nums={};const num=(side,k,lab,step)=>{const i=el('input',{class:'num',type:'number',step:step||1,id:'atw_'+side+'_'+k,'aria-label':(side==='from'?'Start ':'End ')+lab,value:o[side][k]});
    i.addEventListener('input',()=>{if(i.value==='')return;o[side][k]=+i.value;draw();});nums[side+k]=i;return i;};
  const syncNums=()=>{for(const side of ['from','to'])for(const k of ['x','y','rot','scale','op'])if(nums[side+k])nums[side+k].value=o[side][k];};
  const rowFor=side=>el('div',{class:'frow atwrow'},el('b',{text:side==='from'?'Start':'End'}),el('label',{text:'Move x'}),num(side,'x','move x'),el('label',{text:'y'}),num(side,'y','move y'),
    el('label',{text:'Turn °'}),num(side,'rot','turn'),el('label',{text:'Size %'}),num(side,'scale','size'),el('label',{text:'Opacity %'}),num(side,'op','opacity'));
  const fI=(id,lab,v,on)=>{const i=el('input',{class:'num',type:'number',step:1,min:1,id,'aria-label':lab,value:v+1});i.addEventListener('input',()=>{if(i.value==='')return;on(Math.max(0,Math.round(+i.value)-1));pf=clamp(pf,o.a,o.b);draw();});return i;};
  const aI=fI('atwA','Start frame',o.a,v=>o.a=Math.min(v,N-1)),bI=fI('atwB','End frame',o.b,v=>o.b=Math.max(v,o.a+1));
  const shape=el('select',{id:'atwShape','aria-label':'Direction'},el('option',{value:'once',text:'Start to end'}),el('option',{value:'back',text:'There and back'}));shape.value=o.back?'back':'once';shape.onchange=()=>{o.back=shape.value==='back';draw();};
  const repI=el('input',{class:'num',type:'number',min:1,max:64,step:1,id:'atwRep','aria-label':'Times',value:o.rep});repI.addEventListener('input',()=>{o.rep=clamp(Math.round(+repI.value)||1,1,64);draw();});
  const sp=el('select',{id:'atwSpeed','aria-label':'Speed'},...ASW_SPEED.filter(x=>x[0]!=='curve').map(([v,t])=>el('option',{value:v,text:t})));sp.value=o.e==='curve'?'io':o.e;sp.onchange=()=>{o.e=sp.value;draw();};
  const piv=el('select',{id:'atwPivot','aria-label':'Turn and size around'},el('option',{value:'layer',text:'the middle of the layer'}),el('option',{value:'canvas',text:'the middle of the canvas'}));piv.value=o.pivot;piv.onchange=()=>{o.pivot=piv.value;C=atwCentre(L,o.pivot);draw();};
  const dragSel=el('select',{id:'atwDrag','aria-label':'Dragging the preview moves'},el('option',{value:'to',text:'the end'}),el('option',{value:'from',text:'the start'}));dragSel.onchange=()=>{which=dragSel.value;};
  let timer=0;const play=el('button',{class:'btn sm',id:'atwPlay',text:'▶ Play'});const stop=()=>{clearTimeout(timer);timer=0;play.textContent='▶ Play';};
  const tick=()=>{if(!dlg||dlg.title!=='Move a layer across frames'){stop();return;}pf=pf>=o.b?o.a:pf+1;draw();timer=setTimeout(tick,1000/(A_().fps||12));};
  play.onclick=()=>{if(timer)stop();else{play.textContent='■ Stop';tick();}};
  const scrub=el('input',{type:'range',id:'atwScrub','aria-label':'Preview frame',min:0,max:1000,value:1000});scrub.addEventListener('input',()=>{pf=Math.round(o.a+(o.b-o.a)*(+scrub.value/1000));draw();});
  const row=(...c)=>el('div',{class:'frow'},...c);
  const body=el('div',{class:'dlg-grid atwbox'},
    el('p',{class:'note',text:'“'+L.name+'” moves from the start to the end over the frames. Every frame gets its own copy of the layer; frames past the end are added as copies of the last frame.'}),
    rowFor('from'),rowFor('to'),
    row(el('label',{for:'atwA',text:'Frames'}),aI,el('span',{class:'dim',text:'to'}),bI,el('label',{for:'atwShape',text:'Moves'}),shape,el('label',{for:'atwRep',text:'Times'}),repI,el('label',{for:'atwSpeed',text:'Speed'}),sp),
    row(el('label',{for:'atwPivot',text:'Turn and size around'}),piv,el('label',{for:'atwDrag',text:'Dragging moves'}),dragSel),
    );const body2=el('div',{class:'atwwrap'},body,el('div',{class:'atwright'},cv,row(play,scrub,lab)));
  openDialog({title:'Move a layer across frames',body:body2,float:true,wide:true,okLabel:'Make frames',
    onOk(){stop();atwUI.last={len:o.b-o.a,back:o.back,rep:o.rep,e:o.e,pivot:o.pivot,to:Object.assign({},o.to)};return animTween(o)===false?false:undefined;},onCancel(){stop();}});
  draw();}
/* (0.98.24) Tools menu: the new animation helpers */
(function addTweenTools(){const m=document.querySelector('select[aria-label="Frame tools"]');if(!m)return;
  m.append(el('option',{value:'tween',text:'Move a layer across frames…'}),el('option',{value:'loopfix',text:'Make loop seamless…'}),el('option',{value:'lit',text:'Lit sprites (normal maps)…'}));
  const pick=v=>{if(v==='tween')dlgTween();if(v==='loopfix')dlgLoopFix();if(v==='lit')dlgLitSprites();};
  /* runs before the menu's own handler (capture on the target), which clears the value */
  m.addEventListener('change',()=>{const v=m.value;if(!['tween','loopfix','lit'].includes(v))return;m.value='';m.blur();pick(v);},{capture:true});})();
