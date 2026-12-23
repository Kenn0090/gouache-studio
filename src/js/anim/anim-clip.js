/* ================= (0.98.27, Kenn and a friend who animates) Copy, cut and paste frames =================
   "if you go to animate and you click +frame 5 times and then copy all 5 frames you cant paste it to get 10 frames": Ctrl+C only knew
   pixels. With a range picked (Shift+click) Ctrl+C / Ctrl+X / Ctrl+V now work on whole frames; right-click a frame for the same
   commands. The clipboard holds its own copies, so changing the frames afterwards does not change what is pasted. */
const acp={frames:null,anim:null,w:0,h:0,depth:0,marker:'',last:false,pick:null};
/* a range the user picked (Shift+click, Pick all, a paste) with the current frame in it: only then do Delete, Shift+D and Ctrl+C mean all of
   it. Quick dupli leaves its copies marked too, for the Tools menu, and a Delete after it must stay one frame. */
function acpPick(a,b){ui.fsel=acp.pick=[a,b];}
function acpPicked(){const A=A_();if(ui.mode!=='anim'||!A||!ui.fsel||ui.fsel!==acp.pick)return false;const [a,b]=animRange();return A.cur>=a&&A.cur<=b;}
/* Ctrl+C means frames when frames are picked and no part of the canvas is selected */
const acpCopyWanted=()=>acpPicked()&&!(sel.active&&!sel.quick);
/* what the system clipboard says decides; without a word from it, whatever was copied last */
const acpPasteWanted=txt=>ui.mode==='anim'&&!!acp.frames&&(txt?txt===acp.marker:acp.last);
function acpFree(){for(const F of acp.frames||[])for(const c of allNodes(F))if(!c.shared&&!inDoc(c))disposeLayer(c);acp.frames=null;acp.anim=null;acp.last=false;}
const acpRange=()=>acpPicked()?animRange():[A_().cur,A_().cur];
function animCopyFrames(cut,cd){const A=A_();if(!A||ui.mode!=='anim'||preview||stroke)return;const [a,b]=acpRange(),n=b-a+1;if(!animMemOk(n))return;stopPlay();acpFree();
  acp.frames=A.frames.slice(a,b+1).map(f=>{const F=frameCopy(f);F.children=F.children.filter(c=>!arwOf(c));if(F._act&&!F.children.includes(F._act))F._act=null;return F;});/* timeline layers are not copied: they fill the new frames by themselves */
  Object.assign(acp,{anim:A,w:doc.w,h:doc.h,depth:doc.depth,marker:'gouache-studio-frames:'+Date.now(),last:true});
  if(cd)cd.setData('text/plain',acp.marker);else try{navigator.clipboard.writeText(acp.marker).catch(()=>{});}catch(e){}
  if(cut)deleteFrames(a,b);toast((cut?'Cut ':'Copied ')+n+' frame'+(n===1?'':'s')+'. Ctrl+V puts '+(n===1?'it':'them')+' after the current frame.');}
/* fresh copies of the clipboard's frames, ready for this animation */
function acpTake(){const A=A_();return acp.frames.map(f=>{const F=frameCopy(f);F.children=F.children.filter(c=>!c.shared||acp.anim===A&&inDoc(c));if(!F.children.includes(F._act))F._act=null;frameOwnLayer(F);if(!F._act)F._act=frameLayer(F);return F;});}
/* where: 'after' the current frame (or the picked range), 'before' it, or 'into' the frames that are there, from the current one on */
function animPasteFrames(where){const A=A_();if(!A||ui.mode!=='anim')return;if(!acp.frames){toast('Copy some frames first: Shift+click a range, then Ctrl+C.');return;}if(preview||stroke)return;
  if(acp.w!==doc.w||acp.h!==doc.h||acp.depth!==doc.depth){toast('The copied frames are '+acp.w+' × '+acp.h+' and this canvas is '+doc.w+' × '+doc.h+(acp.depth!==doc.depth?' with another colour depth':'')+'. Copy them again from a canvas like this one.');return;}
  const n=acp.frames.length,[a,b]=acpRange();if(!animMemOk(n))return;arwLeave();
  if(where==='into'){const from=a,m=Math.min(n,A.frames.length-from),add=n-m;
    animOp('Paste into frames',A=>{const list=acpTake();for(let k=0;k<m;k++){const F=A.frames[from+k],G=list[k],mine=F.children.filter(c=>c.shared);
        F.children=[...mine,...G.children.filter(c=>!mine.includes(c))];for(const c of F.children)c.parent=F;F._act=G._act;frameDirty(F);}
      if(add)A.frames.push(...list.slice(m));A.cur=from;doc.active=null;if(n>1)acpPick(from,from+n-1);else ui.fsel=null;});
    renderLayers();toast('Pasted into '+m+' frame'+(m===1?'':'s')+(add?' and added '+add+' at the end.':'.'));return;}
  const at=where==='before'?a:b+1;
  animOp('Paste frames',A=>{A.frames.splice(at,0,...acpTake());A.cur=at;doc.active=null;if(n>1)acpPick(at,at+n-1);else ui.fsel=null;});
  renderLayers();toast('Pasted '+n+' frame'+(n===1?'':'s')+': '+A.frames.length+' in total.');}
/* the picked frames, once more, straight after them */
function duplicateFrames(){const [a,b]=animRange(),n=b-a+1;if(!animMemOk(n))return;arwLeave();
  animOp('Duplicate frames',A=>{A.frames.splice(b+1,0,...A.frames.slice(a,b+1).map(frameCopy));A.cur=b+1;doc.active=null;if(n>1)acpPick(b+1,b+n);else ui.fsel=null;});renderLayers();}
function deleteFrames(a,b){const n=b-a+1;arwLeave();
  animOp(n>1?'Delete frames':'Delete frame',A=>{const gone=new Set(A.frames.slice(a,b+1)),old=A.frames.slice();if(gone.size===A.frames.length)A.frames.splice(a,n,frameBlankLike(A.frames[a]));else A.frames.splice(a,n);
    /* a tag keeps the frames it still has */
    A.tags=A.tags.filter(t=>{let [x,y]=[old.indexOf(t.from),old.indexOf(t.to)].sort((p,q)=>p-q);while(x<=y&&gone.has(old[x]))x++;while(y>=x&&gone.has(old[y]))y--;if(x>y)return false;t.from=old[x];t.to=old[y];return true;});
    A.cur=clamp(a,0,A.frames.length-1);doc.active=null;ui.fsel=null;});renderLayers();}
/* painting on the canvas ends the pick, so a later Delete or Ctrl+C is about the picture again */
stage.addEventListener('pointerdown',()=>{if(ui.mode==='anim'&&ui.fsel){ui.fsel=null;renderTimeline();}},true);

/* ---- right-click a frame ---- */
function animFrameMenu(e,i){const A=A_(),pop=$('#menuPop');if(!A||!A.frames[i])return;closeMenu();stopPlay();const inR=acpPicked()&&(([a,b])=>i>=a&&i<=b)(animRange());if(!inR){ui.fsel=null;arwLeave();showFrame(i);}
  const [a,b]=acpRange(),n=b-a+1,s=n>1?n+' frames':'frame',can=!!acp.frames;
  const it=(t,f,key,dis)=>el('button',{class:'mi',role:'menuitem',disabled:!!dis,onclick:()=>{pop.hidden=true;f();}},el('span'),el('span',{text:t}),el('span',{text:key||''})),sep=()=>el('div',{class:'msep'});
  pop.replaceChildren(it('New blank frame after',()=>{showFrame(b);addFrame();},'Ctrl+Shift+D'),it('Duplicate '+s,duplicateFrame,'Shift+D'),sep(),
    it('Copy '+s,()=>animCopyFrames(false),n>1?'Ctrl+C':''),it('Cut '+s,()=>animCopyFrames(true),n>1?'Ctrl+X':''),it('Paste after',()=>animPasteFrames('after'),'Ctrl+V',!can),it('Paste before',()=>animPasteFrames('before'),'',!can),it('Paste into the frames from here on',()=>animPasteFrames('into'),'',!can),sep(),
    it('Pick all frames',()=>{acpPick(0,A.frames.length-1);renderTimeline();}),it('Delete '+s,()=>deleteFrame(),'Del'));
  pop.hidden=false;pop.style.left=Math.max(4,Math.min(e.clientX,window.innerWidth-pop.offsetWidth-8))+'px';pop.style.top=Math.max(4,Math.min(e.clientY+4,window.innerHeight-pop.offsetHeight-8))+'px';
  const off=ev=>{if(!pop.contains(ev.target)){pop.hidden=true;document.removeEventListener('pointerdown',off,true);}};setTimeout(()=>document.addEventListener('pointerdown',off,true),0);}
