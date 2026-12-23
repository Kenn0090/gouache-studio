/* ================= (0.98.24, Kenn) Seamless loop fixer =================
   Blends the end of the animation into its start so the loop has no jump.
   Overlap: the first frames fade in from the last ones, which are then removed (smoothest, the animation gets shorter).
   Fade into the first frame: the last frames fade towards the first one (keeps the number of frames).
   A meter shows how big the jump from the last frame to the first is, before and after, and the window plays the seam. */
/* the plan: which frames become blends. Entries {at (frame index that is replaced), A, B (frames mixed), t (amount of B)} */
function loopPlan(a,b,k,method,e){const n=b-a+1,out=[];k=clamp(Math.round(k)||1,1,Math.max(1,method==='overlap'?Math.floor((n-1)/2):n-2));
  const ez=t=>e==='io'?t*t*(3-2*t):t;
  if(method==='overlap')for(let j=0;j<k;j++)out.push({at:a+j,A:b-k+1+j,B:a+j,t:ez(j/k)});
  else for(let j=0;j<k;j++)out.push({at:b-k+1+j,A:b-k+1+j,B:a,t:ez((j+1)/(k+1))});
  return {k,list:out,drop:method==='overlap'?[b-k+1,k]:null};}
/* how different two small pictures are, 0..100 */
function loopDiff(c1,c2){const g1=c1.getContext('2d',{willReadFrequently:true}).getImageData(0,0,c1.width,c1.height).data,g2=c2.getContext('2d',{willReadFrequently:true}).getImageData(0,0,c2.width,c2.height).data;
  let d=0;for(let i=0;i<g1.length;i++)d+=Math.abs(g1[i]-g2[i]);return d/g1.length/2.55;}
function loopFix(o){const A=A_();if(!A)return false;const [a,b]=o.range||animRange(),n=b-a+1;if(n<3){toast('Needs at least three frames.');return false;}
  const plan=loopPlan(a,b,o.k,o.method,o.e);
  animOp('Seamless loop',A=>{const fr=A.frames.slice();
    for(const p of plan.list){const fa=fr[p.A],fb=fr[p.B],ta=frameOwnFlat(fa),tb=frameOwnFlat(fb),F=newFrame(),Lb=frameLayer(F);Lb.name='Loop blend';
      run(P.mix,Lb.target,{uA:ta.tex,uB:tb.tex,uT:p.t,uM:dummy.tex||dummy,uUseM:false});release(ta);release(tb);
      const orig=fr[p.at];F.hold=orig.hold;
      if(o.keep){const G=newGroupObj('Before loop blend');G.visible=false;G.open=false;for(const c of orig.children.slice())if(!c.shared)insertNode(cloneKeep(c),G);if(G.children.length)insertNode(G,F,0);}
      fr[p.at]=F;frameDirty(F);}
    if(plan.drop)fr.splice(plan.drop[0],plan.drop[1]);
    A.frames=fr;A.cur=clamp(A.cur,0,fr.length-1);ui.fsel=null;});
  toast(o.method==='overlap'?'Loop made seamless: '+plan.k+' frames now fade from the end into the start.':'Loop made seamless: the last '+plan.k+' frames now fade into the first.');return true;}
/* a copy of a layer (or folder) for the hidden "Before loop blend" folder */
function cloneKeep(c){const k=cloneNode(c);k.name=c.name;return k;}
function dlgLoopFix(){const A=A_();if(!A)return;stopPlay();const [a,b]=animRange(),n=b-a+1;if(n<3){toast('Needs at least three frames.');return;}
  const o={k:Math.max(1,Math.min(8,Math.floor((n-1)/4))),method:'overlap',e:'io',keep:false,range:[a,b]};
  const S=Math.min(1,200/Math.max(doc.w,doc.h)),small=new Map();
  const sm=i=>{if(!small.has(i)){const c=frameCanvas(A.frames[i]);small.set(i,scaledCanvas(c,S));}return small.get(i);};
  /* a blended small picture, the same mix as the real one (premultiplied, so see-through parts fade too) */
  const blendSm=(p)=>{const ca=sm(p.A),cb=sm(p.B),c=document.createElement('canvas');c.width=ca.width;c.height=ca.height;const g=c.getContext('2d');g.globalCompositeOperation='lighter';g.globalAlpha=1-p.t;g.drawImage(ca,0,0);g.globalAlpha=p.t;g.drawImage(cb,0,0);return c;};
  /* the frames around the seam after the fix, in play order */
  const seam=()=>{const plan=loopPlan(a,b,o.k,o.method,o.e),by=new Map(plan.list.map(p=>[p.at,p]));let idx=[];for(let i=a;i<=b;i++)idx.push(i);
    if(plan.drop)idx=idx.filter(i=>i<plan.drop[0]||i>=plan.drop[0]+plan.drop[1]);
    const m=Math.min(idx.length,plan.k+3),list=[...idx.slice(-m),...idx.slice(0,m)];
    return {plan,list:list.map(i=>by.has(i)?{c:()=>blendSm(by.get(i)),i}:{c:()=>sm(i),i}),last:idx[idx.length-1],first:idx[0],by};};
  const pv=el('canvas',{class:'lfprev',width:Math.max(1,Math.round(doc.w*S)),height:Math.max(1,Math.round(doc.h*S)),'aria-label':'The seam of the loop, playing'});
  const meter=el('div',{class:'lfmeter'}),cap=el('span',{class:'dim'});
  let timer=0,k=0,cur=null;
  const pic=(sd,i)=>{const p=sd.by.get(i);return p?blendSm(p):sm(i);};
  const refresh=()=>{cur=seam();const before=loopDiff(sm(b),sm(a)),after=loopDiff(pic(cur,cur.last),pic(cur,cur.first));
    meter.replaceChildren(el('span',{text:'Jump from the last frame to the first: '}),el('b',{text:before.toFixed(1)+'%'}),el('span',{text:' now, '}),el('b',{class:'ok',text:after.toFixed(1)+'%'}),el('span',{text:' after'}),
      el('span',{class:'dim',text:' · '+(o.method==='overlap'?(n-cur.plan.k)+' frames after (was '+n+')':n+' frames (unchanged)')}));k=0;};
  const tick=()=>{if(!dlg||dlg.title!=='Make loop seamless'){clearTimeout(timer);return;}const L=cur.list;const it=L[k%L.length];const g=pv.getContext('2d');g.clearRect(0,0,pv.width,pv.height);
    for(let y=0;y<pv.height;y+=8)for(let x=0;x<pv.width;x+=8){g.fillStyle=((x+y)/8)%2?'#888':'#aaa';g.fillRect(x,y,8,8);}g.drawImage(it.c(),0,0);
    cap.textContent='Frame '+(it.i+1)+(cur.by.has(it.i)?' (blended)':'')+(k%L.length===L.length/2?'  ← loop starts again':'');k++;timer=setTimeout(tick,1000/(A.fps||12));};
  const num=el('input',{class:'num',type:'number',min:1,max:64,step:1,id:'lfK','aria-label':'Frames to blend',value:o.k});num.addEventListener('input',()=>{o.k=clamp(Math.round(+num.value)||1,1,64);refresh();});
  const meth=el('select',{id:'lfMethod','aria-label':'How'},el('option',{value:'overlap',text:'Overlap (smoothest, removes frames)'}),el('option',{value:'fade',text:'Fade into the first frame (keeps the count)'}));meth.onchange=()=>{o.method=meth.value;refresh();};
  const sp=el('select',{id:'lfSpeed','aria-label':'Fade speed'},el('option',{value:'io',text:'Slow at both ends'}),el('option',{value:'lin',text:'Steady'}));sp.onchange=()=>{o.e=sp.value;refresh();};
  const row=(...c)=>el('div',{class:'frow'},...c);
  const body=el('div',{class:'dlg-grid lfbox'},el('p',{class:'note',text:(ui.fsel?'Frames '+(a+1)+' to '+(b+1):'All '+n+' frames')+'. The window plays the end running into the start, as it will after the fix.'}),
    row(el('label',{for:'lfMethod',text:'How'}),meth,el('label',{for:'lfK',text:'Frames to blend'}),num,el('label',{for:'lfSpeed',text:'Fade'}),sp),
    row(chk('lfKeep','Keep the old layers in a hidden folder in each blended frame',false,v=>{o.keep=v;})),
    meter);const body2=el('div',{class:'lfwrap'},body,el('div',{class:'lfpvbox'},pv,cap));
  openDialog({title:'Make loop seamless',body:body2,float:true,wide:true,okLabel:'Make it seamless',onOk(){clearTimeout(timer);return loopFix(o)===false?false:undefined;},onCancel(){clearTimeout(timer);}});
  refresh();tick();}
