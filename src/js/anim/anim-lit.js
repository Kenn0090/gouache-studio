/* ================= (0.98.24, Kenn) Lit sprites: a normal map for every frame =================
   Game engines can light 2D sprites when each frame has a normal map (Unity's Sprite Lit "_NormalMap",
   Godot's CanvasTexture normal, Unreal Paper2D lit sprites). The normal is made from the sprite itself:
   its outline gives a rounded "pillow" (Edge rounding), and its brightness gives the small detail.
   The window shows the frame lit by a light that follows the mouse; the normal maps are saved as PNG frames,
   or with the sprite sheet export (a matching _n sheet). */
const FS_SPRA=`uniform sampler2D uSrc;
void main(){ vec4 c=texelFetch(uSrc,ivec2(gl_FragCoord.xy),0); vec3 s=c.a>0.0?c.rgb/c.a:vec3(0.0); o=vec4(c.a,dot(s,vec3(.299,.587,.114))*c.a,0.0,1.0); }`;
const FS_SPRN=`uniform sampler2D uSrc; uniform sampler2D uDome; uniform sampler2D uDet; uniform float uDomeK; uniform float uDetK; uniform float uR; uniform int uInv; uniform int uDX;
float dh(ivec2 p){ ivec2 s=textureSize(uDome,0); p=clamp(p,ivec2(0),s-1); return sqrt(clamp(texelFetch(uDome,p,0).r,0.0,1.0)); }
float lh(ivec2 p){ ivec2 s=textureSize(uDet,0); p=clamp(p,ivec2(0),s-1); vec2 v=texelFetch(uDet,p,0).rg; return v.r>1e-4?v.g/v.r:0.0; }
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); float a=texelFetch(uSrc,p,0).a;
  if(a<=0.0){ o=vec4(0.5,0.5,1.0,1.0); return; }
  ivec2 X=ivec2(1,0),Y=ivec2(0,1);
  float kd=uDomeK*max(uR,1.0)*0.5, kl=(uInv==1?-1.0:1.0)*uDetK*2.0;
  float dx=(dh(p+X)-dh(p-X))*kd+(lh(p+X)-lh(p-X))*kl, dy=(dh(p+Y)-dh(p-Y))*kd+(lh(p+Y)-lh(p-Y))*kl;
  vec3 n=normalize(vec3(-dx,dy,1.0)); if(uDX==1) n.y=-n.y; // rows run down the picture: green up = +dh/drow
  o=vec4(mix(vec3(0.5,0.5,1.0),n*0.5+0.5,clamp(a*1.5,0.0,1.0)),1.0); }`;
let litProgs=null;const litP=()=>litProgs||(litProgs={a:program(FS_SPRA),n:program(FS_SPRN)});
const LIT_DEF={edge:12,round:1,detail:.6,soft:1,inv:false,dx:false};
function litSet(){let s=null;try{s=JSON.parse(localStorage.getItem('gs.litSprite')||'null');}catch(e){}return Object.assign({},LIT_DEF,s||{});}
function litSave(s){try{localStorage.setItem('gs.litSprite',JSON.stringify(s));}catch(e){}}
/* the normal map of a doc-sized picture (premultiplied target) into dst */
function litNormal(src,dst,s){const P2=litP(),w=src.w,h=src.h,mk=()=>makeTarget(w,h,canFloat?16:8,false),tA=mk(),tB=mk(),tC=mk();
  try{run(P2.a,tA,{uSrc:src.tex});gaussian(tA,tB,Math.max(.5,s.edge));if(s.soft>.3)gaussian(tA,tC,s.soft);else run(P2.a,tC,{uSrc:src.tex});
    run(P2.n,dst,{uSrc:src.tex,uDome:tB.tex,uDet:tC.tex,uDomeK:s.round,uDetK:s.detail,uR:s.edge,uInv:{int:s.inv?1:0},uDX:{int:s.dx?1:0}});}
  finally{disposeTarget(tA);disposeTarget(tB);disposeTarget(tC);}}
/* the normal map of a frame, or of a picture on a 2D canvas, as a canvas */
function litNormalCanvas(F,s,cvs){let src,own=false;
  if(cvs){const d=cvs.getContext('2d',{willReadFrequently:true}).getImageData(0,0,cvs.width,cvs.height).data,tex=uploadStraight({w:cvs.width,h:cvs.height,data:d,bits:8});src=makeTarget(doc.w,doc.h,8,false);clearTarget(src);premultInto(src,tex,[0,0],null);gl.deleteTexture(tex);own=true;}
  else src=frameFlat(F);
  const out=makeTarget(doc.w,doc.h,8,false);try{litNormal(src,out,s);return frameCanvas(null,out);}finally{if(own)disposeTarget(src);else release(src);disposeTarget(out);}}
/* light a colour picture with its normal map on the CPU (the preview): l = light direction, image space y down */
function litShade(col,nrm,out,l,s,amb){const W=col.width,H=col.height,c=col.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H),n=nrm.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H).data,d=c.data;
  const ly=s.dx?l[1]:-l[1];/* green up: the normal's +y is up on the picture */
  for(let i=0;i<d.length;i+=4){const nx=n[i]/127.5-1,ny=n[i+1]/127.5-1,nz=n[i+2]/127.5-1,k=amb+(1-amb)*Math.max(0,nx*l[0]+ny*ly+nz*l[2]);d[i]=Math.min(255,d[i]*k);d[i+1]=Math.min(255,d[i+1]*k);d[i+2]=Math.min(255,d[i+2]*k);}
  out.width=W;out.height=H;out.getContext('2d').putImageData(c,0,0);}
async function litSaveFrames(s,frames){const A=A_(),full=frames||afxRenderAll(A),files=[];toast('Making the normal maps…');await tick0();
  for(let k=0;k<full.length;k++){const c=litNormalCanvas(null,s,full[k]);files.push({name:slug(doc.name)+'_n_'+String(k).padStart(3,'0')+'.png',data:new Uint8Array(await (await cvsToBlob(c)).arrayBuffer())});}
  const r=await deliver(slug(doc.name)+'_normals.zip',await makeZipMulti(files));toast(deliveredText(r,'Normal maps'));}
function dlgLitSprites(){const A=A_();if(!A)return;stopPlay();const s=litSet();
  const S=Math.min(1,360/Math.max(doc.w,doc.h)),pv=el('canvas',{class:'litprev','aria-label':'The frame lit by a light that follows the mouse'});
  let fi=A.cur,col=null,nrm=null,light=[-.5,-.5],view='lit',timer=0;
  const colOf=i=>scaledCanvas(frameCanvas(A.frames[i]),S),nrmOf=i=>scaledCanvas(litNormalCanvas(A.frames[i],s),S);
  const draw=()=>{if(!col)col=colOf(fi);if(!nrm)nrm=nrmOf(fi);const g=pv.getContext('2d');pv.width=col.width;pv.height=col.height;g.fillStyle='#202024';g.fillRect(0,0,pv.width,pv.height);
    if(view==='nrm'){g.drawImage(nrm,0,0);return;}if(view==='col'){g.drawImage(col,0,0);return;}
    const lz=.55,len=Math.hypot(light[0],light[1],lz),l=[light[0]/len,light[1]/len,lz/len],o=document.createElement('canvas');litShade(col,nrm,o,l,s,+amb.value/100);g.drawImage(o,0,0);
    g.fillStyle='#ffd24a';g.beginPath();g.arc((light[0]*.5+.5)*pv.width,(light[1]*.5+.5)*pv.height,5,0,7);g.fill();};
  pv.addEventListener('pointermove',e=>{const r=pv.getBoundingClientRect();light=[((e.clientX-r.left)/r.width)*2-1,((e.clientY-r.top)/r.height)*2-1];if(view==='lit')draw();});
  const again=()=>{nrm=null;litSave(s);clearTimeout(again.t);again.t=setTimeout(draw,60);};
  const sl=(id,label,key,min,max,step,fmt)=>makeSlider({id,label,min,max,step,value:s[key],fmt,onInput:v=>{s[key]=v;again();}}).el;
  const amb=el('input',{type:'range',id:'litAmb','aria-label':'Ambient light',min:0,max:80,value:25});amb.addEventListener('input',draw);
  const vsel=el('select',{id:'litView','aria-label':'Show'},el('option',{value:'lit',text:'Lit (move the mouse)'}),el('option',{value:'nrm',text:'Normal map'}),el('option',{value:'col',text:'Colour'}));vsel.onchange=()=>{view=vsel.value;draw();};
  const gsel=el('select',{id:'litGreen','aria-label':'Green channel'},el('option',{value:'gl',text:'Green up (Unity, Godot)'}),el('option',{value:'dx',text:'Green down (Unreal)'}));gsel.value=s.dx?'dx':'gl';gsel.onchange=()=>{s.dx=gsel.value==='dx';again();};
  const play=el('button',{class:'btn sm',id:'litPlay',text:'▶ Play'}),stop=()=>{clearTimeout(timer);timer=0;play.textContent='▶ Play';};
  const tick=()=>{if(!dlg||dlg.title!=='Lit sprites'){stop();return;}fi=(fi+1)%A.frames.length;col=nrm=null;draw();timer=setTimeout(tick,A.frames[fi].hold*1000/A.fps);};
  play.onclick=()=>{if(timer)stop();else{play.textContent='■ Stop';tick();}};
  const save=el('button',{class:'btn',id:'litSaveBtn',text:'Save normal maps (PNG frames)',onclick:()=>{stop();litSaveFrames(s);}});
  const row=(...c)=>el('div',{class:'frow'},...c);
  const body=el('div',{class:'litbox'},
    el('div',{class:'litleft'},pv,row(play,el('label',{for:'litView',text:'Show'}),vsel),row(el('label',{for:'litAmb',text:'Ambient'}),amb)),
    el('div',{class:'dlg-grid litright'},el('p',{class:'note',text:'Makes a normal map for every frame so the sprite reacts to lights in the game. The outline gives the rounded shape, the brightness gives the detail.'}),
      el('div',{class:'litsl'},sl('litEdge','Edge rounding','edge',1,64,1,v=>v+' px'),sl('litRound','Rounded shape','round',0,3,.05),sl('litDetail','Detail from brightness','detail',0,3,.05),sl('litSoft','Detail softness','soft',0,8,.25,v=>v+' px')),
      row(chk('litInv','Dark parts stick out',s.inv,v=>{s.inv=v;again();}),el('label',{for:'litGreen',text:'Engine'}),gsel),
      el('p',{class:'note dim',text:'File › Export sprite sheet can also save a matching normal-map sheet (tick “Normal-map sheet”).'}),save));
  openDialog({title:'Lit sprites',body,float:true,wide:true,okLabel:'Done',onOk(){stop();litSave(s);},onCancel(){stop();litSave(s);}});draw();}
