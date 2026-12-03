/* ================= (0.98.25, Georgian) black and white while painting a mask =================
   "When you make a mask or any paint layer on a mask the colour switch should automatically change to black and white
   and you should only be able to pick up grey values." While the active layer's mask is being edited, the colours become
   white (front) and black (back), and any colour chosen or picked becomes its grey. Leaving the mask brings the painting
   colours back. Preferences › maskGrey switches it off. */
const mcol={on:false,saved:null};
const mcGrey=c=>{const v=Math.max(0,Math.min(1,.2126*c[0]+.7152*c[1]+.0722*c[2]));return [v,v,v];};
function mcMasking(){const L=typeof doc!=='undefined'&&doc&&doc.active;return !!(L&&L.mask&&L.editMask&&ui.mode!=='anim'&&prefs.maskGrey!==false);}
function mcSync(){const m=mcMasking();if(m===mcol.on)return;mcol.on=m;
  if(m){mcol.saved={fg:ui.fg.slice(),bg:ui.bg.slice()};ui.bg=[0,0,0];setFG([1,1,1]);}
  else if(mcol.saved){const s=mcol.saved;mcol.saved=null;ui.bg=s.bg.slice();setFG(s.fg.slice());}
  document.body.classList.toggle('maskcols',m);}
/* every colour set while a mask is edited is a grey */
{const f=setFG;setFG=function(rgb){if(mcMasking()&&rgb)rgb=mcGrey(rgb);const r=f.call(this,rgb);if(mcMasking()&&ui.bg&&(ui.bg[0]!==ui.bg[1]||ui.bg[1]!==ui.bg[2]))ui.bg=mcGrey(ui.bg);return r;};}
/* the layer list is drawn whenever the active layer or its mask editing changes */
{const f=renderLayers;renderLayers=function(){const r=f.apply(this,arguments);try{mcSync();}catch(e){}return r;};}
