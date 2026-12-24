/* ================= Viewer shaders, per texture set (0.26) =================
   How the model is shaded in the 3D view, chosen per texture set (so skin and armour can differ on one model):
   Standard (PBR), Skin (light wraps round and shines through thin parts, using the baked thickness), Brushed
   metal (anisotropic highlights along a direction), Velvet (a soft sheen at grazing angles), Toon (flat bands)
   and Cel (two tones), both with an outline, and a Spec/Gloss view (lit, or diffuse colour, specular colour,
   glossiness or reflections alone). Each shader has its own tab of settings in the Shader panel, and keeps
   them when you switch. Kept in the document (doc.v3shade) and so per texture set in 3D Paint. */
const SHADERS=[['std','Standard'],['skin','Skin'],['aniso','Brushed metal'],['velvet','Velvet'],['toon','Toon'],['cel','Cel'],['specgloss','Spec/Gloss'],['panner','Panner (PBR)'],['retro','Retro (N64 / PSX)'],['hologram','Hologram'],['glass','Glass'],['fur','Fur'],['iridescent','Iridescent'],['car','Car paint'],['cloth','Cloth sheen'],['wax','Wax / marble glow'],['halfcel','Halftone cel'],['ink','Ink toon'],['hatch','Comic Crosshatch']];
const SH_DEF={std:{oline:false,outline:2,ocol:[0,0,0]},skin:{oline:false,outline:2,ocol:[0,0,0],scatter:.5,strength:.6,soft:.5,thick:.5,oil:.3,surface:.45,depth:1,transmission:.5,col:[.85,.25,.18]},aniso:{amount:.7,dir:0},velvet:{sheen:.8,srough:.5,rim:1,col:[1,1,1]},
  toon:{steps:3,spec:.3,rim:.2,offset:0,col:[.45,.4,.55],outline:2,ocol:[0,0,0]},cel:{thresh:.5,soft:.06,spec:.3,rim:.15,col:[.45,.42,.55],outline:2,ocol:[0,0,0]},specgloss:{view:0},panner:{sx:0,sy:.25,play:true,layer:0,maps:{base:true,rough:true,metal:true,nfinal:true,ao:true,emis:true,opac:true}},
  retro:{bright:1,res:32,filt:1,br:5,bg:5,bb:5,dither:.6,steps:0,amb:.35,wobble:0,fog:0,fogc:[.5,.55,.65],preset:'n64'},
  hologram:{lines:40,flicker:.35,glow:1.4,opacity:.8,speed:.6,fill:.5,glitch:.5,pulse:.5,sweep:.6,col:[.2,.85,1]},glass:{refr:.5,frost:0,thick:.5,edge:1,cloud:.08,disp:.2,col:[.9,.97,1]},
  fur:{length:.5,density:90,clump:.3,wind:.3,windSpeed:1,root:.5,width:.7,tipMix:.5,gravity:.3,col:[.95,.85,.7],scatter:.7,lenVar:.5,dirVar:.35,patch:.3,patchSize:.5,patStr:1,patTile:1,gimg:null},iridescent:{strength:.8,shift:0,range:1.5,angle:.8},
  halfcel:{bands:3,soft:.1,dots:.5,dotSize:10,follow:0,depth:.55,sat:.5,tintAmt:.55,col:[.7,.25,.6],rim:.5,rimW:.35,rimCol:[1,.65,.55],spec:.3,outline:0},
  ink:{steps:2,soft:.03,shadow:.6,col:[.45,.45,.75],rim:.8,rimW:.3,rimBias:.6,rimCol:[1,.4,.35],outline:2.5,omode:0,odark:.35,ocol:[.08,.04,.05],wobble:.4},
  hatch:{spacing:8,weight:.74,bias:.54,breakup:.52,highlight:.7,range:.55,pattern:0,angle:0,gimg:null,ginv:false,
    outline:1.8,outlineOn:true,outlineOpacity:1,outlineWobble:.10,ocol:[.095,.07,.06],inkCol:[.095,.07,.06],col:[.62,.55,.49],mono:false,drift:.25,speed:1,sweep:0},
  car:{flakes:.5,size:170,coat:1,sparkle:1,coatRough:.04,peel:.3,col:[1,.85,.5]},cloth:{sheen:1,soft:.5,fibre:0,aniso:.5,weave:.4,col:[1,.9,.85]},wax:{glow:1.5,depth:.7,soft:.6,thick:.5,col:[1,.62,.3]}};
/* (0.70, Kenn) Retro shader: old-school console looks for the viewport */
const RETRO_SHADER_PRESETS=[['n64','Nintendo 64',{res:32,filt:1,br:5,bg:5,bb:5,dither:.6,steps:0,amb:.4,wobble:0,fog:.25}],['psx','PlayStation',{res:64,filt:0,br:5,bg:5,bb:5,dither:.9,steps:0,amb:.35,wobble:.6,fog:.3}],['saturn','Saturn',{res:64,filt:0,br:5,bg:5,bb:5,dither:0,steps:0,amb:.35,wobble:.2,fog:0}],['dc','Dreamcast',{res:128,filt:2,br:5,bg:6,bb:5,dither:.4,steps:0,amb:.4,wobble:0,fog:0}],['chunky','Chunky 3-bit',{res:16,filt:0,br:1,bg:1,bb:1,dither:.9,steps:3,amb:.3,wobble:.3,fog:0}]];
function v3ShadeOf(D){const d=D&&D.v3shade;return d&&d.kind?d:{kind:'std',p:{}};}
function shParams(sh,k){return Object.assign({},SH_DEF[k||sh.kind]||{},(sh.p&&sh.p[k||sh.kind])||{});}
function shadeUniforms(sh,time=pnNow()){if(!sh)return Object.assign({uSkin:[.45,1,.5,0],uSh:{int:0},uShP:[0,0,0,.5],uShQ:[0,0,0,0],uShC:[1,1,1],uShD:[0,0,0],uSnap:0},pnUniforms(null));const k=sh.kind,P=shParams(sh),i=Math.max(0,SHADERS.findIndex(x=>x[0]===k));
  const v={skin:[P.scatter,P.strength,P.soft,P.thick],aniso:[P.amount,P.dir,0,.5],velvet:[P.sheen,P.srough,P.rim,.5],toon:[P.steps,0,P.spec,P.rim],cel:[P.thresh,P.soft,P.spec,P.rim],specgloss:[P.view,0,0,.5],retro:[P.res,P.filt,P.dither,0],hologram:[P.lines,P.flicker,P.glow,P.opacity],glass:[P.refr,P.frost,P.thick,P.edge],fur:[P.length,P.density,P.clump,P.wind],iridescent:[P.strength,P.shift,P.range,P.angle],car:[P.flakes,P.size,P.coat,P.sparkle],cloth:[P.sheen,P.soft,P.fibre,P.aniso],wax:[P.glow,P.depth,P.soft,P.thick],halfcel:[P.bands,P.soft,P.dots,900/Math.max(P.dotSize,1)],ink:[P.steps,P.soft,P.rimW,P.rimBias],hatch:[P.spacing,P.weight,P.bias,P.breakup]}[k]||[0,0,0,.5];
  const q={hologram:[P.speed,P.fill,P.glitch,P.pulse],glass:[P.cloud,P.disp,0,0],fur:[P.windSpeed,P.root,P.width,P.tipMix],car:[P.coatRough,P.peel,0,0],cloth:[P.weave,0,0,0],halfcel:[P.outline,P.depth,P.sat,P.tintAmt],ink:[P.outline,P.wobble,P.omode,P.odark],hatch:[P.highlight,P.range,P.drift,P.speed]}[k];
  return Object.assign({uSkin:k==='hatch'?[P.angle*Math.PI/180,0,0,0]:k==='skin'?[P.surface,P.depth,P.transmission,0]:k==='fur'?[P.gravity,P.scatter||0,P.lenVar||0,P.dirVar||0]:k==='halfcel'?[P.rim,P.rimW,P.spec,0]:k==='ink'?[...P.ocol,0]:[.45,1,.5,0],uShE:k==='hatch'?[P.mono?1:0,0,P.ginv?1:0,P.pattern]:k==='fur'?[0,0,P.patTile||1,P.patStr==null?1:P.patStr]:k==='ink'?[P.shadow,P.rim,0,0]:k==='halfcel'?[P.follow||0,0,0,0]:[0,0,0,0],uSh:{int:i},uShP:v,uShQ:q?q:k==='retro'?[P.steps||0,P.fog||0,P.amb==null?.35:P.amb,P.bright==null?1:P.bright]:[P.outline||0,P.offset||0,k==='skin'?(P.oil||0):0,0],uShC:k==='retro'?[(1<<P.br)-1,(1<<P.bg)-1,(1<<P.bb)-1]:P.col||[1,1,1],uShD:k==='hatch'?P.inkCol:k==='retro'?P.fogc:k==='hologram'?[P.sweep,0,0]:k==='fur'?[P.patch||0,P.patchSize==null?.5:P.patchSize,0]:(k==='halfcel'||k==='ink')?P.rimCol:P.ocol||[0,0,0],uSnap:k==='retro'&&P.wobble>0?320-280*P.wobble:0,uTime:time},pnUniforms(k==='panner'?P:null));}
/* (0.95) one-click presets for the newer looks: they change the settings below them, which you can then adjust */
const SH_PRESETS={
  hatch:[['field','Field ink',{spacing:8,weight:.74,breakup:.52,outline:1.8,mono:false}],['graphic','Black & white',{spacing:7,weight:.93,breakup:.35,outline:2.4,mono:true}],['dry','Dry brush',{spacing:11,weight:.78,breakup:.9,highlight:.85,range:.65,outline:1.35,mono:false,col:[.49,.57,.69]}]],
  hologram:[['cyan','Sci-fi blue',{col:[.2,.85,1],lines:40,glow:1.4,opacity:.8,flicker:.35,glitch:.5,pulse:.5,sweep:.6,fill:.5}],['green','Terminal green',{col:[.2,1,.35],lines:90,glow:1,opacity:.75,flicker:.2,glitch:.2,pulse:.2,sweep:.4,fill:.4}],['orange','Warning orange',{col:[1,.55,.1],lines:24,glow:1.8,opacity:.7,flicker:.6,glitch:.9,pulse:.8,sweep:.5,fill:.35}],['ghost','Ghost',{col:[.8,.9,1],lines:12,glow:2.2,opacity:.45,flicker:.15,glitch:0,pulse:.7,sweep:.3,fill:.2}]],
  glass:[['clear','Clear glass',{col:[.95,1,1],refr:.5,frost:0,thick:.3,edge:1,cloud:.05,disp:.1}],['frosted','Frosted',{col:[.95,.97,1],refr:.3,frost:.6,thick:.4,edge:.8,cloud:.35,disp:0}],['green','Bottle green',{col:[.25,.7,.35],refr:.55,frost:.05,thick:1.2,edge:1,cloud:.12,disp:.15}],['crystal','Crystal',{col:[1,1,1],refr:.9,frost:0,thick:.2,edge:1.4,cloud:.02,disp:.7}],['ice','Ice',{col:[.75,.9,1],refr:.6,frost:.35,thick:.8,edge:1,cloud:.3,disp:.15}]],
  fur:[['short','Short fur',{length:.25,density:140,clump:.2,wind:.1,windSpeed:1,root:.4,width:.7,tipMix:.3,gravity:.15,col:[.9,.8,.65]}],['long','Long fur',{length:.8,density:70,clump:.4,wind:.3,windSpeed:1,root:.55,width:.6,tipMix:.5,gravity:.5,col:[.95,.85,.7]}],['shaggy','Shaggy',{length:1,density:45,clump:.7,wind:.5,windSpeed:1.3,root:.6,width:.8,tipMix:.4,gravity:.7,col:[.8,.65,.5]}],['peach','Peach fuzz',{length:.12,density:220,clump:0,wind:0,windSpeed:0,root:.15,width:.5,tipMix:.6,gravity:0,col:[1,.9,.85]}],['grass','Grass',{length:.7,density:60,clump:.5,wind:.6,windSpeed:1.2,root:.5,width:.45,tipMix:.7,gravity:.1,col:[.55,.85,.3]}]],
  iridescent:[['bubble','Soap bubble',{strength:.9,shift:0,range:1.2,angle:1}],['beetle','Beetle shell',{strength:.8,shift:.55,range:2.2,angle:.7}],['oil','Oil slick',{strength:.85,shift:.2,range:3.2,angle:.5}],['pearl','Pearl',{strength:.4,shift:.1,range:.8,angle:.8}],['opal','Opal',{strength:.7,shift:.35,range:4,angle:.3}]],
  halfcel:[['comic','Comic print',{bands:3,soft:.1,dots:.5,dotSize:10,depth:.55,sat:.5,tintAmt:.55,col:[.7,.25,.6],rim:.5,rimW:.35,rimCol:[1,.65,.55],spec:.3}],['poster','Hard poster',{bands:3,soft:.02,dots:0,dotSize:10,depth:.6,sat:.8,tintAmt:.5,col:[.6,.2,.5],rim:.6,rimW:.3,rimCol:[1,.8,.5],spec:.5}],['coarse','Coarse dots',{bands:2,soft:.1,dots:.9,dotSize:20,depth:.5,sat:.4,tintAmt:.5,col:[.75,.3,.55],rim:.4,rimW:.35,rimCol:[1,.7,.6],spec:.2}],['fine','Fine screen',{bands:4,soft:.08,dots:.6,dotSize:5,depth:.5,sat:.3,tintAmt:.4,col:[.55,.35,.6],rim:.4,rimW:.3,rimCol:[1,.8,.7],spec:.3}],['soft','Soft print',{bands:5,soft:.25,dots:.3,dotSize:8,depth:.45,sat:.3,tintAmt:.35,col:[.65,.4,.55],rim:.3,rimW:.4,rimCol:[1,.8,.75],spec:.15}]],
  ink:[['bull','Inked brute',{steps:2,soft:.03,shadow:.6,col:[.45,.45,.75],rim:.8,rimW:.3,rimBias:.6,rimCol:[1,.4,.35],outline:2.5,omode:0,odark:.35,wobble:.4}],['clean','Clean lines',{steps:1,soft:.01,shadow:.5,col:[.5,.5,.8],rim:.5,rimW:.25,rimBias:.5,rimCol:[1,.75,.6],outline:2,omode:1,ocol:[.05,.05,.08],wobble:0}],['sketch','Sketchy',{steps:2,soft:.05,shadow:.55,col:[.5,.45,.7],rim:.6,rimW:.35,rimBias:.5,rimCol:[1,.6,.4],outline:3,omode:0,odark:.25,wobble:1}],['night','Night rim',{steps:2,soft:.03,shadow:.75,col:[.25,.3,.6],rim:1.2,rimW:.35,rimBias:.8,rimCol:[.4,.7,1],outline:2,omode:0,odark:.3,wobble:.3}]],
  car:[['metallic','Metallic flake',{flakes:.5,size:170,coat:1,sparkle:1,coatRough:.04,peel:.3,col:[1,.85,.5]}],['pearl','Pearl coat',{flakes:.25,size:240,coat:1,sparkle:.6,coatRough:.03,peel:.2,col:[1,1,1]}],['candy','Candy',{flakes:.35,size:200,coat:1,sparkle:1.4,coatRough:.02,peel:.15,col:[1,.4,.3]}],['matte','Satin coat',{flakes:.3,size:200,coat:.5,sparkle:.5,coatRough:.25,peel:.4,col:[.9,.9,.9]}],['glitter','Glitter',{flakes:1,size:70,coat:1,sparkle:2,coatRough:.05,peel:.2,col:[1,.95,.8]}]],
  cloth:[['satin','Satin',{sheen:1.1,soft:.35,fibre:.25,aniso:.8,weave:.1,col:[1,.95,.9]}],['silk','Silk',{sheen:1.3,soft:.25,fibre:.1,aniso:1,weave:0,col:[1,.97,.92]}],['velvet','Velvet cloth',{sheen:1.2,soft:.6,fibre:0,aniso:0,weave:.15,col:[1,.8,.85]}],['felt','Felt',{sheen:.4,soft:.9,fibre:0,aniso:0,weave:.6,col:[.9,.9,.9]}],['denim','Denim',{sheen:.5,soft:.7,fibre:.125,aniso:.2,weave:.9,col:[.75,.85,1]}]],
  wax:[['candle','Candle wax',{glow:1.5,depth:.7,soft:.6,thick:.5,col:[1,.62,.3]}],['jade','Jade',{glow:1.3,depth:.85,soft:.5,thick:.6,col:[.35,.9,.55]}],['marble','Marble',{glow:.9,depth:.5,soft:.4,thick:.4,col:[.95,.9,.85]}],['soap','Soap',{glow:1.1,depth:.65,soft:.75,thick:.5,col:[.9,.85,1]}],['honey','Honey amber',{glow:1.8,depth:.9,soft:.3,thick:.7,col:[1,.6,.15]}]]};
/* the outline for Toon and Cel: the back faces drawn slightly larger, in the outline colour */
const VS_3DOUT=VS_3D.replace('vec3 p=aP;','vec3 p=aP+aN*uOutW*(1.0+uWob*0.7*(sin(dot(aP,vec3(37.0,23.0,29.0)))*0.5+sin(dot(aP,vec3(17.0,41.0,31.0)))*0.5));').replace('uniform mat4 uVP;','uniform mat4 uVP; uniform float uOutW; uniform float uWob;');
/* only the faces turned away from the camera are drawn, so it works whichever way the model's faces wind */
const FS_3DOUT=`in vec3 vP; in vec3 vN; in vec2 vT; in vec4 vTan; uniform vec3 uCamO; uniform vec4 uCol; uniform vec4 uOutP; uniform sampler2D uBase; void main(){ if(dot(normalize(vN),normalize(uCamO-vP))>0.0) discard; vec3 c=uCol.rgb; if(uOutP.x<0.5){ vec4 b=texture(uBase,vT); vec3 a=b.a>1e-5?b.rgb/b.a:vec3(0.0); c=a*uOutP.y; c=mix(vec3(dot(c,vec3(0.3333))),c,1.25); } o=vec4(c,uCol.a); }`;
let P3OUT=null;
/* the outline a shader asks for: width in pixels, colour (mode 1 = the picked colour, 0 = a darker version of the surface colour), hand-drawn wobble */
function shOutline(sh){if(!sh)return null;const P=shParams(sh);
  if(sh.kind==='toon'||sh.kind==='cel')return {w:P.outline,mode:1,dark:0,col:P.ocol,wobble:0};
  if(sh.kind==='halfcel')return {w:P.outline,mode:0,dark:.3,col:[0,0,0],wobble:0};
  /* (0.96.6, Kenn) an outline tick on the Standard (PBR) and Skin looks, instead of new shaders */
  if((sh.kind==='std'||sh.kind==='skin')&&P.oline)return {w:P.outline==null?2:P.outline,mode:1,dark:0,col:P.ocol||[0,0,0],wobble:0};
  if(sh.kind==='ink')return {w:P.outline,mode:P.omode?1:0,dark:P.odark,col:P.ocol,wobble:P.wobble};
  if(sh.kind==='hatch'&&P.outlineOn)return {w:P.outline,mode:1,dark:0,col:P.ocol,wobble:P.outlineWobble,opacity:P.outlineOpacity};return null;}
const outlineProg=()=>P3OUT||(P3OUT=prog3(VS_3DOUT,FS_3DOUT));
function v3DrawOutlines(list,common,F,flip){const eye=v3Eye(),c=v3.cam,dist=Math.hypot(eye[0]-c.tx,eye[1]-c.ty,eye[2]-c.tz),pxW=2*dist*Math.tan(v3s().fov*Math.PI/360)/F.h;let on=false;
  for(const it of list){const sh=it.sh,O=shOutline(sh);if(!O||!(O.w>0)||O.opacity===0||!it.count||!it.T||!it.T.base)continue;
    outlineProg();on=true;
    const opacity=O.opacity??1;
    if(opacity<1){gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);}
    useProg(P3OUT,Object.assign({},common,{uOutW:O.w*pxW,uCol:[...O.col,opacity],uCamO:eye,uOutP:[O.mode,O.dark,0,0],uWob:O.wobble,uBase:it.T.base.tex}));
    gl.drawElements(gl.TRIANGLES,it.count*3,gl.UNSIGNED_INT,it.start*12);
    if(opacity<1){gl.depthMask(true);gl.disable(gl.BLEND);}
  }
  return on;}

/* (0.95) Hologram and Glass are drawn after the solid parts and blended over them; Fur is grown in shells (the surface drawn again and again, a little further out each time, keeping only the strand dots) */
const FUR_SHELLS=24,FUR_LEN=.09;
const VS_3DFUR=VS_3D.replace('vec3 p=aP;','vec3 p=aP+aN*uOutW+uOutD*(0.45+0.55*sin(dot(aP,vec3(3.1,1.7,2.3))+uTime*uWindS));').replace('uniform mat4 uVP;','uniform mat4 uVP; uniform float uOutW; uniform vec3 uOutD; uniform float uTime; uniform float uWindS;');
let P3FUR=null;const furProg=()=>P3FUR||(P3FUR=litProgram(VS_3DFUR,FS_3D));
function v3KindOf(C,it){if(C.bake)return '';const sh=it.sh||v3ShadeOf(doc);return sh&&sh.kind||'';}
function v3DrawFur(items,g){if(!items.length)return;furProg();gl.bindVertexArray(g.vao);
  for(const [it,U] of items){const P=shParams(it.sh||v3ShadeOf(doc),'fur');
    for(let n=1;n<=FUR_SHELLS;n++){const k=n/FUR_SHELLS,w=P.length*FUR_LEN*k;
      useProg(P3FUR,Object.assign({},U,{uFurK:k,uOutW:w,uOutD:[P.wind*FUR_LEN*.6*k*k,-P.gravity*FUR_LEN*k*k,P.wind*FUR_LEN*.25*k*k],uWindS:P.windSpeed*2}));
      gl.drawElements(gl.TRIANGLES,it.count*3,gl.UNSIGNED_INT,it.start*12);}}}
function v3DrawAlpha(items,C,common,flip,g){if(!items.length)return;gl.bindVertexArray(g.vao);gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  try{for(const it of items){useProg(P3.mesh,v3MeshU(C,common,it,flip,null));gl.drawElements(gl.TRIANGLES,it.count*3,gl.UNSIGNED_INT,it.start*12);}}
  finally{gl.depthMask(true);gl.disable(gl.BLEND);}}
/* (0.94.5) Fur's own pictures, in two sampler slots Fur does not otherwise use (the viewer is at its limit of 16):
   the painted Fur mask map in the Thickness slot (Skin only), the fur pattern picture in the Opacity slot (Fur ignores the Opacity map). */
function furUniforms(U,T,sh){const P=shParams(sh,'fur'),e=U.uShE.slice();let has=U.uHas.int&~64;
  if(T.fur&&doc.maps.includes('fur')){U.uThick=T.fur.tex;e[0]=1;has&=~128;}else e[0]=0;
  const pat=P.gimg?fxdGuideTex(P):null;if(pat){U.uOpac=pat.tex;e[1]=1;}else e[1]=0;
  U.uShE=e;U.uHas={int:has};}
/* the Fur mask map: added to the document (one undo step) and chosen for painting */
function furMaskOn(){if(!doc.maps.includes('fur'))setDocMaps(doc.maps.concat('fur'),'Fur mask');}
function furMaskPaint(){furMaskOn();setEditMap('fur');if(typeof setTool==='function'&&!['brush','erase','fill','gradient'].includes(ui.tool))setTool('brush');
  toast('Painting the Fur mask: white grows fur, black stays bare. Pick Base colour in Maps to paint colour again.');renderShading();}
/* a black-and-white picture into the Fur mask of a new layer */
async function furMaskPicture(g){try{await txLoad();const it=fxdAllTex().find(x=>x.kind===g.kind&&x.id===g.id);if(!it)return;const src=await txTarget(it);furMaskOn();
    if(!P_TXLAYER)P_TXLAYER=program(FS_TXLAYER);const A=doc.active,parent=A?(A.parent||doc.root):doc.root,idx=A?parent.children.indexOf(A)+1:doc.root.children.length,L=newLayerObj('Fur mask: '+it.name);
    const sc=Math.max(doc.w,doc.h)/Math.max(src.w,src.h);run(P_TXLAYER,mapT(L,'fur'),{uSrc:src.tex,uDoc:[doc.w,doc.h],uScale:sc});L.blankBase=true;
    structOp('Fur mask from a picture',()=>{insertNode(L,parent,idx);selectOnly(L);});setEditMap('fur');changedAll();renderShading();toast('The picture is the Fur mask (layer “'+L.name+'”). Paint on it to fix spots.');}
  catch(e){toast('Could not use that picture: '+(e.message||e));}}
/* the fur pattern: drop or pick a picture, or none */
function furPatternRow(P,setP){const v={gimg:P.gimg||null};const row=fxdGuideRow(v,()=>{setP('gimg',v.gimg?{kind:v.gimg.kind,id:v.gimg.id,name:v.gimg.name}:null);renderShading();});
  if(P.gimg)row.append(el('button',{class:'btn sm',id:'furPatOff',text:'No pattern',onclick:()=>{shadeEdit(d=>{d.p.fur=Object.assign({},shParams(d,'fur'),{gimg:null});});renderShading();}}));return row;}
/* The project shelf keeps custom hatches portable across computers. The GPU copy is loaded
   before the viewport binds its framebuffer. Cache records by identity so a reopened file reloads them. */
const shHatchTextures=new WeakMap();
function shHatchTexture(sh,assets){
  if(sh?.kind!=='hatch')return null;
  const ref=sh.p?.hatch?.gimg;if(!ref)return null;
  const rec=assets?.find(a=>a.kind==='tex'&&a.rec.id===ref.id)?.rec;
  if(!rec)return null;
  if(shHatchTextures.has(rec))return shHatchTextures.get(rec);
  shHatchTextures.set(rec,null);
  pxDeep(rec,false).then(im=>{
    if(!(im.data instanceof Uint8Array)||im.data.length!==im.w*im.h*4)return;
    const tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,im.w,im.h,0,gl.RGBA,gl.UNSIGNED_BYTE,im.data);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
    gl.generateMipmap(gl.TEXTURE_2D);
    shHatchTextures.set(rec,tex);
    v3.dirty=true;requestRender();
  }).catch(e=>{console.warn('Could not load hatch texture',e);});
  return null;
}
function shHatchTextureRows(P,setP){
  const v={gimg:P.gimg||null,ginv:!!P.ginv},root=doc.root;
  const controls=fxdGuideRow(v,async()=>{
    const ref=v.gimg;
    const current=()=>controls.isConnected&&doc.root===root&&v.gimg===ref;
    if(!current())return;
    if(!ref||ref.kind==='project'){setP('ginv',v.ginv);return;}
    try{
      const source=await fxdTextureTarget(ref);
      if(!source||!current())return;
      const id=ref.kind+':'+ref.id;
      if(!doc.projectAssets?.some(a=>a.kind==='tex'&&a.rec.id===id)){
        const w=source.w,h=source.h,data=captureRegionNow(source,0,0,w,h).data;
        await paRemember('tex',{id,name:ref.name,w,h,data,t:Date.now()},doc);
      }
      if(!current())return;
      shadeEdit(d=>{d.p.hatch={...shParams(d,'hatch'),gimg:{kind:'project',id,name:ref.name},ginv:v.ginv};});
      renderShading();
    }catch(e){toast('Could not attach the hatch texture: '+(e.message||e));}
  });
  controls.id='shHatchTexture';
  controls.querySelector('b').textContent='Drop a hatch texture';
  controls.querySelector('label.chk span').textContent='Invert texture';
  if(P.gimg)controls.append(el('button',{class:'btn sm',id:'shHatchClear',text:'Use built-in pattern',onclick:()=>{v.gimg=null;setP('gimg',null);renderShading();}}));
  return controls;
}
/* does a shader move by itself (so the view must keep drawing)? */
function shMoves(sh){if(!sh)return false;const P=shParams(sh);return (sh.kind==='hologram'&&(P.speed>0||P.flicker>0||P.glitch>0||P.pulse>0||P.sweep>0))||(sh.kind==='fur'&&P.wind>0&&P.windSpeed>0)||(sh.kind==='hatch'&&P.speed>0&&(P.drift>0||P.sweep>0));}
/* ---- the Shader panel: a tab per shader, each with its own settings ---- */
function shadeEdit(fn){const d=doc.v3shade||(doc.v3shade={kind:'std',p:{}});if(!d.p)d.p={};const hatch=d.kind==='hatch';fn(d);if(ui.mode==='p3d'&&(hatch||d.kind==='hatch'))p3.metadataVer=(p3.metadataVer||0)+1;v3.dirty=true;requestRender();}
function renderShading(){const box=document.getElementById('shadeBody');if(!box)return;const sh=v3ShadeOf(doc),k=sh.kind,P=shParams(sh);
  const setP=(key,v)=>shadeEdit(d=>{d.p[k]=Object.assign({},shParams(d,k),{[key]:v});});
  const sl=(key,label,min=0,max=1,step=.01,fmt)=>makeSlider({id:'sh_'+key,label,min,max,step,value:P[key],fmt:fmt||pct,onInput:v=>setP(key,v)}).el;
  const colr=(key,label)=>el('div',{class:'frow'},el('span',{text:label}),colourBtn('sh_'+key,()=>P[key],c=>setP(key,c),label));
  const who=ui.mode==='p3d'&&typeof p3!=='undefined'&&p3.sets[p3.cur]?'texture set “'+p3.sets[p3.cur].name+'”':'this document';
  /* a drop-down list of the shaders (Kenn); each keeps its own settings below it */
  const tabs=el('select',{id:'shKind',class:'shsel','aria-label':'Shader'},...SHADERS.map(([id,l])=>el('option',{value:id,text:l})));tabs.value=k;tabs.onchange=()=>{const v=tabs.value,apply=()=>{shadeEdit(d=>{d.kind=v;});renderShading();};
    /* (0.51.31) Spec/Gloss is the set's workflow too: switching converts its maps (as in the Maps dialog) before the shader changes */
    if(v==='specgloss'&&doc.workflow!=='spec'){wfAsk('spec',()=>{if(doc.workflow==='spec')apply();else renderShading();});renderShading();return;}
    apply();};
  const body=el('div',{class:'dlg-grid'});
  if(k==='std')body.append(el('p',{class:'note',text:'Physically based shading (metal/roughness), lit by the environment chosen below.'}));
  if(k==='skin')body.append(seg([['natural','Natural skin'],['soft','Soft skin'],['wax','Wax']],null,id=>{const presets={natural:{scatter:.5,strength:.6,soft:.5,oil:.3,surface:.45,depth:1,transmission:.5,col:[.85,.25,.18]},soft:{scatter:.7,strength:.8,soft:.65,oil:.15,surface:.55,depth:1.4,transmission:.35,col:[1,.35,.22]},wax:{scatter:.85,strength:.9,soft:.8,oil:.1,surface:.3,depth:.6,transmission:.8,col:[1,.72,.4]}};shadeEdit(d=>{d.p.skin=presets[id];});renderShading();},'Skin preset'),sl('surface','Surface roughness',.08,1),sl('depth','Scatter depth',.1,4,.05,v=>v.toFixed(2)),sl('transmission','Transmission'),sl('scatter','Scatter'),sl('strength','Strength'),sl('soft','Softness'),sl('oil','Oily sheen'),colr('col','Subsurface colour'),
    ...(doc.meshMaps&&doc.meshMaps.thick?[el('p',{class:'note',text:'Thin parts glow, from the baked Thickness map.'})]:[sl('thick','Thickness'),el('p',{class:'note',text:'Bake a Thickness map (Bake mesh maps) so thin parts like ears glow on their own.'})]));
  if(k==='std'||k==='skin'){const on=!!P.oline;body.append(chk('sh_oline','Outline',on,v=>{setP('oline',v);renderShading();}),...(on?[sl('outline','Outline width',.5,10,.5,v=>v+' px'),colr('ocol','Outline colour')]:[]));}
  if(k==='aniso')body.append(sl('amount','Stretch',-1,1,.01,v=>Math.round(v*100)+'%'),sl('dir','Direction',0,1,.01,v=>Math.round(v*360)+'°'),el('p',{class:'note',text:'Highlights stretch along the model’s UV direction, turned by Direction, like brushed or spun metal.'}));
  if(k==='velvet')body.append(sl('sheen','Sheen',0,2,.01),sl('srough','Sheen softness'),sl('rim','Rim',0,3,.05,v=>v.toFixed(2)),colr('col','Sheen colour'));
  if(k==='toon')body.append(sl('steps','Bands',1,6,1,v=>String(v)),sl('offset','Band shift',-1,1,.01,v=>v.toFixed(2)),colr('col','Shadow colour'),sl('spec','Highlight'),sl('rim','Rim light'),sl('outline','Outline',0,10,.5,v=>v?v+' px':'off'),colr('ocol','Outline colour'));
  if(k==='cel')body.append(sl('thresh','Shadow line'),sl('soft','Edge softness',0,.5,.01),colr('col','Shadow colour'),sl('spec','Highlight'),sl('rim','Rim light'),sl('outline','Outline',0,10,.5,v=>v?v+' px':'off'),colr('ocol','Outline colour'));
  if(k==='specgloss')body.append((()=>{const g=seg([[0,'Lit'],[1,'Diffuse'],[2,'Specular'],[3,'Gloss'],[4,'Reflections']],P.view,v=>{setP('view',+v);},'Spec/Gloss view');g.classList.add('themeseg');return g;})(),
    el('p',{class:'note',text:'See the diffuse colour, the specular colour, the glossiness or the reflections alone, as a Specular/Gloss material would store them.'}));
  if(k==='retro')body.append(el('p',{class:'note',text:'An old-school console look: a small grid of texels, console filtering, 15/16-bit colour with a dither, a plain light and fog. Pick a console, then adjust.'}),
    el('div',{class:'chips'},...RETRO_SHADER_PRESETS.map(([id,name,o])=>el('button',{class:'chip'+(P.preset===id?' on':''),id:'shRetro_'+id,text:name,onclick:()=>{shadeEdit(d=>{d.p.retro=Object.assign({},shParams(d,'retro'),o,{preset:id});});renderShading();}}))),
    sl('res','Texture size',4,256,1,v=>v+' texels across'),seg([[0,'None (PSX)'],[1,'3-point (N64)'],[2,'Bilinear']],P.filt,v=>setP('filt',+v),'Texture filtering'),
    sl('br','Red bits',1,8,1,v=>v+' bits'),sl('bg','Green bits',1,8,1,v=>v+' bits'),sl('bb','Blue bits',1,8,1,v=>v+' bits'),sl('dither','Dither',0,1.5,.01),
    sl('steps','Light bands',0,8,1,v=>v?String(v):'smooth'),sl('amb','Ambient light',0,1,.01),sl('bright','Brightness',.4,2,.01),sl('wobble','Vertex wobble',0,1,.01,v=>v?Math.round(v*100)+'%':'off'),sl('fog','Fog',0,1,.01,v=>v?Math.round(v*100)+'%':'off'),colr('fogc','Fog colour'));
  if(SH_PRESETS[k])body.append(el('div',{class:'chips'},...SH_PRESETS[k].map(([id,name,o])=>el('button',{class:'chip'+(P.preset===id?' on':''),id:'shPre_'+id,text:name,title:'Set this look’s settings to '+name,onclick:()=>{shadeEdit(d=>{d.p[k]=Object.assign({},shParams(d,k),o,{preset:id});});renderShading();}}))));
  if(k==='hologram')body.append(el('p',{class:'note',text:'A see-through projected look: glowing edges, moving scan lines and a flicker. The model behind it shows through.'}),colr('col','Colour'),sl('opacity','See-through (1 = most solid)'),sl('glow','Edge glow',0,3,.05,v=>v.toFixed(2)),sl('lines','Scan lines',4,160,1,v=>String(v)),sl('speed','Scan speed',0,3,.05,v=>v.toFixed(2)),sl('flicker','Flicker'),sl('glitch','Glitch slices'),sl('pulse','Edge pulse'),sl('sweep','Sweep band'),sl('fill','Body glow'));
  if(k==='glass')body.append(el('p',{class:'note',text:'Bends the sky and shows the model’s own back parts through it. Use the normal map for ripples.'}),colr('col','Tint'),sl('refr','Bending'),sl('frost','Frost'),sl('thick','Thickness (tint depth)',0,2,.05,v=>v.toFixed(2)),sl('edge','Edge reflections',0,2,.05,v=>v.toFixed(2)),sl('cloud','Cloudiness'),sl('disp','Colour split'));
  if(k==='fur')body.append(el('p',{class:'note',text:'Fur grown from the surface in layers. The base colour map colours it; the tip colour fades in towards the ends. More strands cost more on big models.'}),sl('length','Length'),sl('density','Strands',8,260,1,v=>String(v)),sl('width','Strand thickness'),sl('clump','Clumping'),sl('root','Dark roots'),colr('col','Tip colour'),sl('tipMix','Tip colour amount'),sl('wind','Wind'),sl('windSpeed','Wind speed',0,4,.05,v=>v.toFixed(2)),sl('gravity','Droop'),
    el('div',{class:'sub',text:'Uneven fur'}),sl('scatter','Random placement'),sl('lenVar','Random length'),sl('dirVar','Random direction'),sl('patch','Patches (thick and thin areas)'),sl('patchSize','Patch size'),
    el('div',{class:'sub',text:'Fur mask'}),el('p',{class:'note',text:doc.maps.includes('fur')?'The Fur mask map is on: white grows fur, black stays bare. Paint it like any map, or put a picture in it.':'Paint where fur grows (white) and where it does not (black), or use a black-and-white picture.'}),
    el('div',{class:'chips'},el('button',{class:'btn sm',id:'furPaint',text:'Paint the fur mask',onclick:()=>furMaskPaint()}),el('button',{class:'btn sm',id:'furPic',text:'Mask from a picture…',onclick:()=>fxdPickTexture(g=>furMaskPicture(g))})),
    el('div',{class:'sub',text:'Fur pattern'}),el('p',{class:'note',text:'A picture that gives the fur its general look: light parts grow long, thick fur, dark parts short and sparse. The sliders amplify it.'}),
    furPatternRow(P,setP),...(P.gimg?[sl('patStr','Pattern strength',0,2,.01),sl('patTile','Pattern tiling',.25,8,.05,v=>v.toFixed(2)+'×')]:[]));
  if(k==='iridescent')body.append(el('p',{class:'note',text:'Colour that shifts with the angle you look from, like a soap bubble, beetle shell or oil slick.'}),sl('strength','Strength'),sl('range','Colour range',.2,5,.05,v=>v.toFixed(2)),sl('shift','Colour shift'),sl('angle','Angle effect'));
  if(k==='car')body.append(el('p',{class:'note',text:'A coloured base under a glossy clear coat, with metallic flakes that sparkle as you move.'}),sl('coat','Clear coat'),sl('coatRough','Coat roughness',0,.5,.01),sl('peel','Orange peel'),sl('flakes','Flake amount'),sl('size','Flake size (smaller number = bigger)',10,300,1,v=>String(v)),sl('sparkle','Flake sparkle',0,2,.05,v=>v.toFixed(2)),colr('col','Flake colour'));
  if(k==='cloth')body.append(el('p',{class:'note',text:'Soft sheen on fabric. Set Fibre direction and Satin streak for satin or silk; leave streak low for felt and velvet-like cloth.'}),sl('sheen','Sheen',0,2,.01),sl('soft','Softness'),sl('aniso','Satin streak'),sl('fibre','Fibre direction',0,1,.01,v=>Math.round(v*360)+'°'),sl('weave','Weave pattern'),colr('col','Sheen colour'));
  if(k==='eye')body.append(...eyePanel(P,sl,colr,setP));
  if(k==='wax')body.append(el('p',{class:'note',text:'Light travelling through the surface, like wax, jade or marble. A baked Thickness map makes thin parts glow more.'}),colr('col','Glow colour'),sl('glow','Glow',0,2,.01),sl('depth','How far light travels'),sl('soft','Surface softness'),sl('thick','Thickness'));
  if(k==='halfcel')body.append(el('p',{class:'note',text:'Flat colour steps with comic-print dots where the light fades into shadow. Shadows turn warmer and more saturated instead of grey. The dots are on the model’s surface (they follow its texture layout); turn on Dots follow the colour to make dark parts of the picture get bigger dots.'}),sl('bands','Light steps',1,6,1,v=>String(v)),sl('soft','Step edge softness',0,.5,.01),sl('dots','Dotted fade',0,1,.01,v=>v?Math.round(v*100)+'%':'off'),sl('dotSize','Dot size',3,60,1,v=>String(v)),sl('follow','Dots follow the colour',0,1,.01,v=>v?Math.round(v*100)+'%':'off'),sl('depth','Shadow depth'),sl('sat','Shadow colour boost'),colr('col','Shadow tint'),sl('tintAmt','Shadow tint amount'),sl('spec','Highlight'),sl('rim','Rim light'),sl('rimW','Rim width'),colr('rimCol','Rim colour'),sl('outline','Outline',0,10,.5,v=>v?v+' px':'off'));
  if(k==='ink')body.append(el('p',{class:'note',text:'A hand-inked look: hard-edged shadow shapes in a cool colour, a coloured rim light along the edges, and a dark coloured outline that can wobble like a pen line.'}),sl('steps','Shadow shapes',1,3,1,v=>String(v)),sl('soft','Shape edge softness',0,.3,.005),sl('shadow','Shadow strength'),colr('col','Shadow colour'),sl('rim','Rim light'),sl('rimW','Rim width'),sl('rimBias','Rim follows the light'),colr('rimCol','Rim colour'),sl('outline','Outline',0,10,.5,v=>v?v+' px':'off'),seg([[0,'Dark of each colour'],[1,'One colour']],P.omode?1:0,v=>{setP('omode',+v);renderShading();},'Outline colour'),...(P.omode?[colr('ocol','Outline colour')]:[sl('odark','Outline darkness',.05,.8,.01)]),sl('wobble','Hand-drawn wobble'));
  if(k==='hatch')body.append(
    sl('spacing','Hatch spacing',4,24,1,v=>v+' px'),sl('weight','Ink strength'),sl('bias','Shadow coverage'),sl('breakup','Ink breakup'),
    colr('col','Shadow tint'),colr('inkCol','Ink colour'),sl('highlight','Highlight strength'),sl('range','Highlight coverage'),
    el('div',{class:'sub',text:'Hatch texture'}),
    seg([[0,'Crosshatch'],[1,'Parallel'],[2,'Etched']],P.gimg?null:P.pattern,v=>{shadeEdit(d=>{d.p.hatch={...shParams(d,'hatch'),pattern:+v,gimg:null};});renderShading();},'Built-in hatch pattern'),
    shHatchTextureRows(P,setP),sl('angle','Rotation',-180,180,1,v=>v+'°'),
    el('div',{class:'sub',text:'Outline'}),chk('shHatchOutline','Show outline',P.outlineOn,v=>setP('outlineOn',v)),
    sl('outline','Width',0,8,.25,v=>v?v+' px':'off'),sl('outlineOpacity','Opacity'),sl('outlineWobble','Wobble'),colr('ocol','Outline colour'),
    chk('shHatchMono','Black & white',P.mono,v=>setP('mono',v)),
    el('div',{class:'sub',text:'Motion'}),sl('drift','Ink motion'),sl('sweep','Key light sweep',0,90,1,v=>v?v+'°':'off'),
    sl('speed','Animation speed',0,3,.05,v=>v?v.toFixed(2)+'×':'paused'));
  if(k==='panner')body.append(...pnPanelRows(P,setP,sl));
  if(ui.mode==='p3d'&&typeof bevelSection==='function')body.append(bevelSection(renderShading,'sh'));
  body.append(el('div',{class:'chips resetrow'},el('button',{class:'btn sm',id:'shReset',text:'Reset this shader',title:'Put this shader’s settings back to how they start',onclick:()=>{shadeEdit(d=>{delete d.p[k];});renderShading();}})));
  /* (0.27, Kenn) the environment (HDRI) lives here too: the lighting the shaders are seen in */
  const envS=(id,label,key,min,max,step,fmt)=>makeSlider({id,label,min,max,step,value:v3s()[key],fmt,onInput:v=>{v3s()[key]=v;v3.dirty=true;requestRender();}}).el;
  const envPart=typeof envSettingsBox==='function'?[el('div',{class:'sub',text:'Environment'}),el('p',{class:'note',text:'The HDRI lighting the model. Shift + right-drag in the 3D view turns it.'}),envSettingsBox(envS,'sh')]:[];
  box.replaceChildren(el('p',{class:'note',text:'Shader for '+who+'. Each shader keeps its own settings.'}),tabs,body,...envPart,el('div',{class:'chips',id:'shVpBtns'},...['v3lights','v3cam','v3post','v3rt'].map(id=>el('button',{class:'btn sm',type:'button',id:'shOpen_'+id,text:{v3lights:'Lights…',v3cam:'Camera…',v3post:'Post FX…',v3rt:'Ray tracing…'}[id],onclick:e=>vpOpen(id,e.currentTarget)}))),el('p',{class:'note',text:'Studio lighting and your lights, the camera (depth of field) and the post effects have their own panels, also opened from the 3D view’s top bar.'}));}
/* ================= (0.97.26) painted Skin channels and Specular level in the 3D view =================
   The 3D view's shader has no free picture inputs (16 is the limit), so the new channels are packed into inputs that
   the look already reads: for Skin, the thickness input carries R thickness, G translucency, B scattering, and the
   opacity input carries the scatter colour (RGB) with the opacity in A (uHas bit 512). Specular level rides in the
   metallic picture's G (bit 1024; Metal/Rough only). The packed pictures are remade only when a source changes. */
const FS_CHPACK=`uniform sampler2D uA; uniform sampler2D uB; uniform sampler2D uC; uniform sampler2D uD; uniform vec4 uHasA; uniform vec4 uV; uniform vec3 uCol; uniform int uPass; uniform vec2 uSz;
void main(){ vec2 uv=gl_FragCoord.xy/uSz;
  if(uPass==0){ o=vec4(uHasA.x>0.5?texture(uA,uv).r:uV.x, uHasA.y>0.5?texture(uB,uv).r:1.0, uHasA.z>0.5?texture(uC,uv).r:1.0, uHasA.w>0.5?texture(uD,uv).r:1.0); return; }
  if(uPass==1){ vec3 c=uCol; if(uHasA.x>0.5){ vec4 s=texture(uA,uv); if(s.a>1e-5) c=mix(uCol,s.rgb/s.a,clamp(s.a,0.0,1.0)); } o=vec4(c, uHasA.y>0.5?texture(uB,uv).r:1.0); return; }
  if(uPass==3){ o=vec4(uHasA.x>0.5?texture(uA,uv).r:uV.x, uHasA.y>0.5?texture(uB,uv).r:uV.y, uHasA.z>0.5?texture(uC,uv).r:uV.z, uHasA.w>0.5?texture(uD,uv).r:uV.w); return; }
  o=vec4(uHasA.x>0.5?texture(uA,uv).r:uV.x, uHasA.y>0.5?texture(uB,uv).r:0.5, 0.0, 1.0); }`;
let P_CHPACK=null;const chPk=new WeakMap(),chIds=new WeakMap();let chIdN=0;
const chId=t=>{if(!t)return '-';if(!chIds.has(t))chIds.set(t,++chIdN);return chIds.get(t)+'.'+(t._studioVer||0);};
/* (0.98.17, Georgian: video memory climbed to 24 GB after switching shaders) the packed copies are kept in chPkAll so a shader switch can free
   them (chPackFreeUnused in chpack-free.js) and dropped texture sets give theirs back (chPkGone); the skin's thickness/light pack is soft, so it is
   made at most 4096 × 4096 */
const chPkAll=new Set(),chPkGone=typeof FinalizationRegistry!=='undefined'?new FinalizationRegistry(c=>{chPkAll.delete(c);for(const k in c)if(c[k]&&c[k].t)disposeTarget(c[k].t);}):null;
let chFrame=null;const CH_SOFT={skinA:1};
function chPackRun(T,slot,key,w,h,U){if(CH_SOFT[slot]&&w*h>16777216){const f=Math.sqrt(16777216/(w*h));w=Math.max(1,Math.round(w*f));h=Math.max(1,Math.round(h*f));}
  let c=chPk.get(T);if(!c){chPk.set(T,c={});chPkAll.add(c);if(chPkGone)chPkGone.register(T,c);}if(chFrame){if(!chFrame.has(c))chFrame.set(c,new Set());chFrame.get(c).add(slot);}let e=c[slot];
  if(e&&e.key===key&&e.t.w===w&&e.t.h===h)return e.t;
  /* this runs while the model is being drawn: keep the drawing target, viewport, vertex setup, program and depth/blend state */
  const fb=gl.getParameter(gl.FRAMEBUFFER_BINDING),vp=gl.getParameter(gl.VIEWPORT),va=gl.getParameter(gl.VERTEX_ARRAY_BINDING),pr=gl.getParameter(gl.CURRENT_PROGRAM),dt=gl.isEnabled(gl.DEPTH_TEST),bl=gl.isEnabled(gl.BLEND),cf=gl.isEnabled(gl.CULL_FACE),dm=gl.getParameter(gl.DEPTH_WRITEMASK),po=gl.isEnabled(gl.POLYGON_OFFSET_FILL),eb=gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING);
  try{if(!e||e.t.w!==w||e.t.h!==h){if(e)disposeTarget(e.t);e=c[slot]={t:makeTarget(w,h,8,true),key:''};}
    if(dt)gl.disable(gl.DEPTH_TEST);if(bl)gl.disable(gl.BLEND);if(cf)gl.disable(gl.CULL_FACE);if(po)gl.disable(gl.POLYGON_OFFSET_FILL);gl.bindVertexArray(vao);
    if(!P_CHPACK)P_CHPACK=program(FS_CHPACK);run(P_CHPACK,e.t,Object.assign({uA:dummy,uB:dummy,uC:dummy,uD:dummy,uHasA:[0,0,0,0],uV:[0,0,0,0],uCol:[1,1,1],uSz:[w,h]},U));}
  finally{gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(vp[0],vp[1],vp[2],vp[3]);gl.bindVertexArray(va);if(eb)gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);gl.useProgram(pr);if(dt)gl.enable(gl.DEPTH_TEST);if(bl)gl.enable(gl.BLEND);if(cf)gl.enable(gl.CULL_FACE);if(po)gl.enable(gl.POLYGON_OFFSET_FILL);gl.depthMask(dm);}
  gl.bindTexture(gl.TEXTURE_2D,e.t.tex);gl.generateMipmap(gl.TEXTURE_2D);e.t.hasMips=true;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  e.key=key;return e.t;}
function chPackUniforms(U,T,sh,it){if(!T||!T.base)return;const has=k=>!!T[k]&&(T!==v3.tex||doc.maps.includes(k)),w=T.base.w,h=T.base.h;
  if(sh&&sh.kind==='skin'&&(has('sss')||has('trans')||has('sssc')||has('fuzzm'))){const P=shParams(sh),thick=it&&it.thick||null,col=P.col||[.85,.25,.18],op=has('opac')?T.opac:null;
    const a=chPackRun(T,'skinA',[chId(thick),chId(has('trans')&&T.trans),chId(has('sss')&&T.sss),chId(has('fuzzm')&&T.fuzzm),P.thick,w,h].join('|'),w,h,{uA:thick?thick.tex:dummy,uB:has('trans')?T.trans.tex:dummy,uC:has('sss')?T.sss.tex:dummy,uD:has('fuzzm')?T.fuzzm.tex:dummy,uHasA:[thick?1:0,has('trans')?1:0,has('sss')?1:0,has('fuzzm')?1:0],uV:[P.thick,0,0,0],uPass:{int:0}});
    const b=chPackRun(T,'skinB',[chId(has('sssc')&&T.sssc),chId(op),col.join(),w,h].join('|'),w,h,{uA:has('sssc')?T.sssc.tex:dummy,uB:op?op.tex:dummy,uHasA:[has('sssc')?1:0,op?1:0,0,0],uCol:col,uPass:{int:1}});
    U.uThick=a.tex;U.uOpac=b.tex;U.uUseSafeMip=false;U.uHas={int:(U.uHas.int|512)&~128};}
  if(has('specl')&&doc.workflow!=='spec'&&!(U.uHas.int&256)){const m=has('metal')?T.metal:null,d=mapDefault('metal')[0];
    const t=chPackRun(T,'met',[chId(m),chId(T.specl),d,w,h].join('|'),w,h,{uA:m?m.tex:dummy,uB:T.specl.tex,uHasA:[m?1:0,1,0,0],uV:[d,0,0,0],uPass:{int:2}});
    U.uMetal=t.tex;U.uHas={int:U.uHas.int|2|1024};}}
