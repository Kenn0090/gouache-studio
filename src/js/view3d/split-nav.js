/* ================= (0.98.25, Georgian) the 2D side of 3D Paint works like the 3D side =================
   "You might want to rethink the shortcuts in split view to match what you have in the 3D viewport: right-click drag zoom,
   Z to pick up colour etc." Over the flat texture in 3D Paint (split view or 2D only), with Substance Painter navigation:
   Alt + left or middle drag pans, Alt + right drag zooms, right or middle drag pans, holding the pick key (Z) and clicking
   picks the colour, and Ctrl + right / middle drag set the brush size and hardness / flow and rotation as on the model.
   Runs before the canvas's own handler (capture), so the 2D Paint tab keeps its Photoshop-style keys. */
const snav={hover:false,pick:false};
const snavOn=()=>ui.mode==='p3d'&&typeof v3nav!=='undefined'&&v3nav.mode!=='coat';
cv.addEventListener('pointerenter',()=>{snav.hover=true;});cv.addEventListener('pointerleave',()=>{snav.hover=false;});
cv.addEventListener('contextmenu',e=>{if(snavOn())e.preventDefault();});
cv.addEventListener('pointerdown',e=>{if(!snavOn()||ptr)return;
  const r=stage.getBoundingClientRect(),start=mode=>{e.preventDefault();e.stopImmediatePropagation();closeMenu();cv.setPointerCapture(e.pointerId);ptr=mode;};
  /* hold Z (the pick key) and click: pick the colour from the texture */
  if(snav.pick&&e.button===0){const [ix,iy]=toImage(e.clientX,e.clientY);start({mode:'pick',id:e.pointerId});pickAt(ix,iy);return;}
  /* Ctrl + right drag: size and hardness; Ctrl + middle drag: flow and rotation (left drag keeps the canvas's own Ctrl meaning) */
  if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&(e.button===2||e.button===1)&&typeof pcNavOf==='function'){const how=pcNavOf(e,true);
    if(how==='bsize'||how==='bflow'){start({mode:'pcadj',id:e.pointerId,d:{how,x0:e.clientX,y0:e.clientY}});return;}}
  if(e.altKey&&e.button===2||(e.button===2&&penPanBtn(e)&&e.altKey&&e.ctrlKey)){start({mode:'zdrag',id:e.pointerId,x0:e.clientX,y0:e.clientY,sx:e.clientX-r.left,sy:e.clientY-r.top,cum:1,moved:true,shift:false});return;}
  if((e.altKey&&(e.button===0||e.button===1))||(e.button===2&&!penPanBtn(e))){start({mode:'pan',id:e.pointerId,sx:e.clientX,sy:e.clientY,vx:view.x,vy:view.y});stage.classList.add('panning');refreshCursor();return;}},true);
cv.addEventListener('pointermove',e=>{if(!ptr||ptr.mode!=='pcadj'||e.pointerId!==ptr.id)return;e.stopImmediatePropagation();pcAdjust(ptr.d,e,cv,true);},true);
const snavUp=e=>{if(!ptr||ptr.mode!=='pcadj'||e.pointerId!==ptr.id)return;e.stopImmediatePropagation();ptr=null;if(typeof pcEnd==='function')pcEnd();};
cv.addEventListener('pointerup',snavUp,true);cv.addEventListener('pointercancel',snavUp,true);
/* the pick key held over the flat texture */
window.addEventListener('keydown',e=>{if(!snavOn()||!snav.hover||prefs.altPick===false||isTypingTarget(e.target)||e.repeat)return;const key=typeof v3PickKey==='function'&&v3PickKey();
  const combo=typeof kbCombo==='function'&&(kbCombo(e)||kbModifiers(e));if(key&&combo===key){e.preventDefault();e.stopImmediatePropagation();snav.pick=true;cv.classList.add('snavpick');}},true);
window.addEventListener('keyup',e=>{const last=String(typeof v3PickKey==='function'&&v3PickKey()||'Z').split('+').pop().toUpperCase();if(snav.pick&&(e.key||'').toUpperCase()===last){snav.pick=false;cv.classList.remove('snavpick');}},true);
window.addEventListener('blur',()=>{snav.pick=false;cv.classList.remove('snavpick');});
