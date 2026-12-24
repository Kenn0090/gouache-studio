/* ================= Mask and content stacks (like Substance Painter) =================
   A mask can hold a stack of its own rows, listed under the layer in the Layers panel: paint, fills, baked and
   converted mesh maps, ID colours, direction, gradients, noise, pictures, another layer's mask, generators (the
   Mask Builder presets) and filters. Each row has a blend mode, opacity and an eye; filters change everything below
   them. The result lands in L.mask.target, so everything that reads a mask (compositing, the 3D view, selections,
   export) works unchanged. A plain mask becomes a stack (one Paint row holding its picture) when the first row is
   added. L.mask.stack = [rows, bottom first]; a row = {id, kind, on, mode, op, p:{…settings}, t (paint/picture)}.
   Content effects (L.cfx, the blue rows) are filters on the layer's own maps, applied before it is blended.
   Paint rows keep their coverage in alpha, so a new Paint row changes nothing until you paint on it. */
const MS_MODES=[['normal','Normal','Norm'],['multiply','Multiply','Mult'],['add','Add','Add'],['subtract','Subtract','Sub'],['screen','Screen','Scrn'],['min','Min (darker)','Min'],['max','Max (lighter)','Max'],['overlay','Overlay','Ovl']];
const msModeIx=m=>Math.max(0,MS_MODES.findIndex(x=>x[0]===m));
const MS_GENS=[['edge','Edge wear'],['dirt','Dirt in cavities'],['dust','Dust on top'],['moss','Moss'],['rust','Rust streaks'],['water','Water line'],['slime','Slime'],['crud','Crud'],
  ['chips','Chipped paint'],['scratch','Scratches'],['snow','Snow on top'],['soot','Soot'],['drips','Drips and leaks'],['bleach','Sun-bleached'],['light','Light'],['linear','Linear gradient'],['radial','Radial gradient'],['comic','Comic shading'],['builder','Mask builder'],
  ['metalWear','Metal Edge Wear'],['peelingPaint','Peeling Paint'],['paintBubbles','Paint Bubbles'],['useWear','Use Wear']];
const MS_SCRATCH_TYPES=[['fine','Fine scratches'],['curved','Curved'],['dirty','Dirty and broken'],['gouge','Deep gouges'],['hatch','Cross-hatch'],['swirl','Swirl (circular)'],['hair','Hairline'],['scan','From a scan (best)']];
const MS_WEAR_GENS=['metalWear','useWear','woodWear'];
const MS_PAINT_DAMAGE=['peelingPaint','paintBubbles'];
const MS_PEEL_PRESETS=[
  ['cracked','Cracked Coat',{amount:.47,width:.4,breakup:.12,contrast:1.6,scale:6,distort:.45,crackWidth:.24,flakeLoss:.16,edgeLift:.74,stretch:0,direction:0,peelScan:'peeling-wall-scan',peelScanAmount:.85,peelScanTile:1.5}],
  ['fine','Fine Crazing',{amount:.6,width:.32,breakup:.12,contrast:1.9,scale:14,distort:.26,crackWidth:.13,flakeLoss:.05,edgeLift:.38,stretch:0,direction:0,peelScan:'peeling-wall-scan',peelScanAmount:.6,peelScanTile:4}],
  ['heavy','Heavy Peeling',{amount:.67,width:.59,breakup:.22,contrast:1.5,scale:5.5,distort:.61,crackWidth:.43,flakeLoss:.9,edgeLift:.92,stretch:.14,direction:0,peelScan:'peeling-wall-scan',peelScanAmount:.8,peelScanTile:1.5}],
  ['directional','Directional Cracks',{amount:.56,width:.45,breakup:.18,contrast:1.75,scale:8,distort:.37,crackWidth:.22,flakeLoss:.27,edgeLift:.62,stretch:.82,direction:0,peelScan:'peeling-wood-scan',peelScanAmount:.65,peelScanTile:2}]
];
const MS_PEEL_OUTPUTS=[['damage','Damage mask'],['rims','Lifted edges'],['height','Coating relief']];
const MS_BUILDER_INPUTS=[['edgeWeight','Curvature edges'],['cavityWeight','Curvature cavities'],['aoWeight','AO cavities'],
  ['directionWeight','Facing direction'],['positionWeight','Position gradient'],['heightWeight','Height'],['thicknessWeight','Thin areas']];
const MS_BUILDER_MIX=[['add','Add'],['lightest','Lightest'],['intersect','Intersect']];
/* (0.96.1, Kenn) baked maps straight from Generators, with Balance / Contrast / Invert like Painter's */
const MS_MESH_GENS=[['ao','Ambient occlusion'],['curv','Curvature'],['curv','Curvature: edges','edges'],['curv','Curvature: cavities','cavities'],['thick','Thickness'],['height','Height']];
/* the baked map if this set has one, else a converted one (cv:), else the name itself (the document's own map is used) */
function msMeshPick(k){const M=doc.meshMaps||{};return M[k]?k:M['cv:'+k]?'cv:'+k:k;}
const MS_VOL_TYPES=[['clouds','Clouds'],['cells','Cells'],['gaussian','Gaussian'],['ridged','Ridged'],['billow','Billow'],['cracks','Cracks'],['crystal','Crystal'],['marble','Marble'],['wood','Wood rings'],['spots','Spots'],['stripes','Stripes'],['perlin','Perlin']];
const MS_NOISES=[['clouds','Clouds'],['cells','Cells'],['grunge','Grunge'],['scratches','Scratches'],['streaks','Streaks'],['dots','Dots'],['fibres','Fibres']];
/* what each row kind is: its title, and its settings when new */
const MS_KINDS={
  paint:{title:'Paint',p:()=>({})},
  fill:{title:'Fill',p:()=>({v:1})},
  mesh:{title:'Mesh map',p:()=>({k:'ao',inv:false,bal:0,con:0,part:'both'})},
  id:{title:'ID colour',p:()=>({cols:[],tol:.08,soft:.04,inv:false})},
  dir:{title:'Direction',p:()=>({axis:'up',angle:50,soft:15,inv:false})},
  grad:{title:'Gradient',p:()=>({axis:'up',from:0,to:1,inv:false})},
  folder:{title:'Folder',p:()=>({})},
  layerref:{title:'Layer',p:()=>({name:'',map:'base',inv:false})},
  volume:{title:'Volume noise',p:()=>({type:'clouds',scale:4,intensity:1,macro:1,micro:1,mwAmt:0,mwDet:2,uwAmt:0,uwDet:4,samp:5,seed:5,level:0,inv:false})},
  noise:{title:'Noise',p:()=>({type:'grunge',scale:6,contrast:1.5,level:0,seed:1,tri:true,inv:false})},
  image:{title:'Picture',p:()=>({tile:1,rot:0,contrast:0,tri:false,inv:false,name:''})},
  ref:{title:'Another mask',p:()=>({name:''})},
  gen:{title:'Generator',p:()=>({g:'edge',amount:.5,width:.5,breakup:.5,contrast:1.5,scale:6,seed:1,inv:false,anchor:'',uvWrap:true})},
  /* anchor points (0.24): 'anchorpt' marks a layer's content (a blue row); 'anchor' reads it in a mask */
  anchorpt:{title:'Anchor point',p:()=>({name:''})},
  anchor:{title:'From anchor',p:()=>({name:'',ch:'height',inv:false})},
  /* (0.75.1) a material's own transparency (its picture's alpha, and its Opacity map) as a mask: where it is see-through the layers below show, in every map */
  alpha:{title:'Material transparency',p:()=>({inv:false})},
  filter:{title:'Filter'}};
/* filters a mask row can use (the ones that make sense on a black and white picture), plus our own */
const MS_FILTERS=['levels','curves','threshold','posterize','invert','blur','boxBlur','motionBlur','sharpen','highPass','edges','convolve'];
const MS_OWN_FILTERS={grow:'Grow / shrink',warp:'Warp',slope:'Slope blur'};
let msSeq=0;
function msRow(kind,o){const r=Object.assign({id:'r'+(++msSeq),kind,on:true,mode:'normal',op:1,p:MS_KINDS[kind]&&MS_KINDS[kind].p?MS_KINDS[kind].p():{}},o||{});return r;}
function msRowTitle(r){if(r.kind==='paint'&&r.p&&r.p.forRow)return r.name||'Row mask';if(r.kind==='layerref')return 'Layer “'+(r.p.name||'?')+'”';if(r.kind==='filter')return r.own?MS_OWN_FILTERS[r.own]:(FX[r.fx]?FX[r.fx].title:'Filter');
  if(r.kind==='gen')return (MS_GENS.find(g=>g[0]===r.p.g)||['','Generator'])[1];
  if(r.kind==='noise')return (MS_NOISES.find(g=>g[0]===r.p.type)||['','Noise'])[1];
  if(r.kind==='mesh')return msMeshName(r.p.k);
  if(r.kind==='image')return r.p.name||'Picture';
  if(r.kind==='ref')return 'Mask of “'+(r.p.name||'?')+'”';
  if(r.kind==='anchorpt')return '⚓ Anchor “'+(r.p.name||'?')+'”';
  if(r.kind==='anchor')return 'From anchor “'+(r.p.name||'?')+'”'+({height:' · height',shape:' · shape',colour:' · colour'}[r.p.ch]||'');
  if(r.kind==='fill')return r.p.v>=.99?'White':r.p.v<=.01?'Black':'Grey '+Math.round(r.p.v*100)+'%';
  return r.name||MS_KINDS[r.kind].title;}
/* rows that read the document's own maps (no bake yet, or the Paint tab) redo when any layer changes */
let msDocVer=0;
function msUsesDoc(L){return L.mask.stack.some(r=>{
  if(r.on===false)return false;
  if(r.kind==='mesh')return !msMeshTex(r.p.k);
  if(r.kind==='dir')return !(v3.mesh&&(ui.mode==='p3d'||v3.on));
  if(r.kind!=='gen')return false;
  const p=r.p;
  if(MS_PAINT_DAMAGE.includes(p.g)||msWeatherKind(p.g)&&p.source!=='geometry')return false;
  const painted=k=>doc.maps.includes(k)&&!msMeshTex(k)&&!msMeshTex('cv:'+k);
  if(MS_WEAR_GENS.includes(p.g))return (!msMeshTex('curvEdge')&&!msMeshTex('cv:curvEdge')&&painted('curv'))||
    ((p.cavityProtection??.75)>0||p.g==='useWear'&&p.contactAmount>0)&&painted('ao');
  if(p.g!=='builder')return !msMeshTex('curv')&&!msMeshTex('ao');
  return ((p.edgeWeight??1)||p.cavityWeight)&&painted('curv')||
    p.aoWeight&&painted('ao')||p.heightWeight&&painted('height');
});}
{const st=scheduleThumb;scheduleThumb=function(n){msDocVer++;return st(n);};}
const msMeshName=k=>k&&k.startsWith('cv:')?(P3_MESHMAP_NAMES[k.slice(3)]||k.slice(3))+' (converted)':(typeof P3_MESHMAP_NAMES!=='undefined'&&P3_MESHMAP_NAMES[k])||(MAP_DEFS[k]?MAP_DEFS[k].label:k);
const msHas=L=>!!(L&&L.mask&&L.mask.stack);

/* ---- shaders ---- */
const MS_NOISE_GLSL=`uniform float uSeed;
float h3(vec3 p){ p=fract(p*0.3183099+vec3(0.1,0.2,0.3)+uSeed*0.1371); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=0.5,s=0.0; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=0.5; } return s/0.97; }
float worley(vec3 p){ vec3 i=floor(p),f=fract(p); float d=8.0; for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z); vec3 r=g+vec3(h3(i+g),h3(i+g+11.1),h3(i+g+23.7))-f; d=min(d,dot(r,r)); } return sqrt(d); }
float noiseOf(int t,vec3 q){
  if(t==0) return fbm(q);
  if(t==1) return clamp(worley(q),0.0,1.0);
  if(t==2){ float a=fbm(q), b=fbm(q*3.1+5.0); return clamp(a*0.7+b*0.5-0.1+(1.0-worley(q*1.7))*0.25,0.0,1.0); }
  if(t==3){ vec3 s=vec3(q.x*0.08,q.y*4.0,q.z*0.08); float l=abs(fbm(s+vec3(0.0,fbm(q*0.5)*2.0,0.0))-0.5); return 1.0-smoothstep(0.0,0.035,l); }
  if(t==4) return fbm(vec3(q.x*2.5,q.y*0.15,q.z*2.5));
  if(t==5) return 1.0-smoothstep(0.15,0.3,worley(q*1.4));
  return fbm(vec3(q.x*6.0,q.y*0.4,q.z*6.0)+fbm(q)*1.5); }`;
/* the surface at each texel: world position and normal on the model (3D), or the flat texture (2D) */
const MS_SURF_GLSL=`uniform sampler2D uPos; uniform sampler2D uNrm; uniform int uHasPos; uniform vec3 uBmin; uniform vec3 uBsize; uniform sampler2D uDocN; uniform int uHasDocN; uniform vec2 uSz; uniform sampler2D uBWN; uniform int uHasBWN;
vec3 surfP(vec2 uv){ if(uHasPos==1){ vec4 P=texelFetch(uPos,ivec2(gl_FragCoord.xy),0); if(P.a>0.5) return (P.xyz-uBmin)/max(uBsize,vec3(1e-4)); } return vec3(uv.x,1.0-uv.y,0.5); }
vec3 surfN(){ /* (0.97.1, Kenn) the baked world-space normal (with the high-poly's detail) when the set has one */
  if(uHasBWN==1&&uSz.x>0.0){ vec3 b=texture(uBWN,gl_FragCoord.xy/uSz).rgb*2.0-1.0; if(dot(b,b)>0.25) return normalize(b); }
  if(uHasPos==1){ vec4 P=texelFetch(uPos,ivec2(gl_FragCoord.xy),0); if(P.a>0.5) return normalize(texelFetch(uNrm,ivec2(gl_FragCoord.xy),0).xyz+1e-5); }
  if(uHasDocN==1){ vec3 n=texture(uDocN,gl_FragCoord.xy/uSz).rgb*2.0-1.0; return normalize(vec3(n.x,n.y,n.z)); } return vec3(0.0,0.0,1.0); }
/* where a pattern is sampled: in the projection's own 3D space (World), or the texture's (UV), with its transform */
`+UDIM_GLSL+`
uniform mat4 uInv; uniform mat3 uUvM; uniform int uWorld;
vec3 surfQ(vec2 uv){ if(uWorld==1&&uHasPos==1){ vec4 P=texelFetch(uPos,ivec2(gl_FragCoord.xy),0); if(P.a>0.5) return (uInv*vec4(P.xyz,1.0)).xyz; } return vec3((uUvM*vec3(udimG(uv),1.0)).xy,0.0); }
/* "up" for the flat texture: towards the top of the texture (green of the normal map) */
vec3 upOf(){ return uHasPos==1?vec3(0.0,1.0,0.0):vec3(0.0,1.0,0.0); }`;
/* (0.98.6, Kenn/Georgian: a volume noise like Marmoset's) noise filled through 3D space, so there are no UVs and no seams: macro and micro contrast,
   macro and micro warp (amount and detail), sampling (how many octaves), intensity, seed. It lives in the projection's 3D space, so it has a gizmo. */
const FS_MSVOL=MS_NOISE_GLSL+MS_SURF_GLSL+`
uniform int uVType; uniform float uVInt; uniform float uVMac; uniform float uVMic; uniform float uVMwA; uniform float uVMwD; uniform float uVUwA; uniform float uVUwD; uniform float uVLvl; uniform int uVOct; uniform float uScale; uniform int uNeg; in vec2 vUV;
float hv(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)+uSeed*0.137); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float vnv(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hv(i),hv(i+vec3(1,0,0)),f.x),mix(hv(i+vec3(0,1,0)),hv(i+vec3(1,1,0)),f.x),f.y),mix(mix(hv(i+vec3(0,0,1)),hv(i+vec3(1,0,1)),f.x),mix(hv(i+vec3(0,1,1)),hv(i+vec3(1,1,1)),f.x),f.y),f.z); }
float wv(vec3 p){ vec3 i=floor(p),f=fract(p); float d=8.0; for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z); vec3 r=g+vec3(hv(i+g),hv(i+g+11.1),hv(i+g+23.7))-f; d=min(d,dot(r,r)); } return sqrt(d); }
vec3 vwarp(vec3 q,float amt,float det){ if(amt<=0.0) return q; vec3 w=vec3(vnv(q*det+1.3),vnv(q*det+7.1),vnv(q*det+13.7))-0.5; return q+w*amt*2.4; }
/* nearest and second nearest feature point, and which cell the nearest belongs to */
vec3 wc(vec3 p){ vec3 i=floor(p),f=fract(p); float d1=8.0,d2=8.0,id=0.0; for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z); vec3 r=g+vec3(hv(i+g),hv(i+g+11.1),hv(i+g+23.7))-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; id=hv(i+g+5.5); } else if(d<d2) d2=d; } return vec3(sqrt(d1),sqrt(d2),id); }
/* classic Perlin gradient noise (smooth, no blobs of its own), 0..1 around 0.5 */
vec3 hgr(vec3 p){ return normalize(vec3(hv(p),hv(p+19.1),hv(p+47.3))*2.0-1.0+vec3(1e-4)); }
float pnv(vec3 x){ vec3 i=floor(x),f=fract(x),u=f*f*f*(f*(f*6.0-15.0)+10.0);
  float a=dot(hgr(i),f),b=dot(hgr(i+vec3(1,0,0)),f-vec3(1,0,0)),c=dot(hgr(i+vec3(0,1,0)),f-vec3(0,1,0)),d=dot(hgr(i+vec3(1,1,0)),f-vec3(1,1,0)),
    e=dot(hgr(i+vec3(0,0,1)),f-vec3(0,0,1)),g=dot(hgr(i+vec3(1,0,1)),f-vec3(1,0,1)),h=dot(hgr(i+vec3(0,1,1)),f-vec3(0,1,1)),k=dot(hgr(i+vec3(1,1,1)),f-vec3(1,1,1));
  return clamp(mix(mix(mix(a,b,u.x),mix(c,d,u.x),u.y),mix(mix(e,g,u.x),mix(h,k,u.x),u.y),u.z)*0.9+0.5,0.0,1.0); }
float pfbm(vec3 p,int oct,float g){ float a=0.5,s=0.0,w=0.0; for(int i=0;i<8;i++){ if(i>=oct)break; s+=a*pnv(p); w+=a; p=p*2.03+vec3(1.7,9.2,3.1); a*=g; } return s/max(w,1e-4); }
float ridge(float v){ float r=1.0-abs(2.0*v-1.0); return r*r; }
float vfbm(vec3 p,int oct,float g,int mode){ float a=0.5,s=0.0,w=0.0; for(int i=0;i<8;i++){ if(i>=oct)break; float n=vnv(p); if(mode==1)n=ridge(n); else if(mode==2)n=abs(2.0*n-1.0); s+=a*n; w+=a; p=p*2.03+vec3(1.7,9.2,3.1); a*=g; } return s/max(w,1e-4); }
void main(){ vec2 uv=gl_FragCoord.xy/uSz; vec3 q=surfQ(uv)*uScale+vec3(0.37,0.61,0.83);
  q=vwarp(q,uVMwA,uVMwD*0.3);
  vec3 qm=vwarp(q*3.0,uVUwA,uVUwD);
  float macro=0.5,micro=0.5; bool nm=uVMac>0.0,nu=uVMic>0.0;/* (0.98.9) what is switched off is not computed */
  if(uVType==1){ if(nm)macro=1.0-clamp(wv(q)*1.15,0.0,1.0); if(nu)micro=1.0-clamp(wv(qm)*1.15,0.0,1.0); }
  else if(uVType==2){ if(nm)macro=(vnv(q)+vnv(q+5.3)+vnv(q+9.1)+vnv(q+14.7))*0.25; if(nu)micro=(vnv(qm)+vnv(qm+3.9)+vnv(qm+8.3)+vnv(qm+12.1))*0.25; if(nm)macro=0.5+(macro-0.5)*2.0; micro=0.5+(micro-0.5)*2.0; }
  else if(uVType==3){ if(nm)macro=vfbm(q,2,0.5,1); if(nu)micro=vfbm(qm,uVOct,0.55,1); }
  else if(uVType==4){ if(nm)macro=vfbm(q,2,0.5,2); if(nu)micro=vfbm(qm,uVOct,0.55,2); }
  else if(uVType==5){ vec3 a=nm?wc(q):vec3(0.0),b=nu?wc(qm):vec3(0.0); if(nm)macro=1.0-smoothstep(0.0,0.14,a.y-a.x); if(nu)micro=1.0-smoothstep(0.0,0.18,b.y-b.x); }
  else if(uVType==6){ vec3 a=nm?wc(q):vec3(0.0),b=nu?wc(qm):vec3(0.0); if(nm)macro=a.z; micro=0.5*b.z+0.5*(1.0-clamp(b.x*1.2,0.0,1.0)); }
  else if(uVType==7){ float t=vfbm(q*0.8,3,0.5,0); if(nm)macro=0.5+0.5*sin(6.2831*(q.x*0.5+1.8*t)); float t2=vfbm(qm,3,0.5,0); if(nu)micro=pow(0.5+0.5*sin(6.2831*(qm.x*0.8+2.4*t2)),3.0); }
  else if(uVType==8){ float r=length(q.xz)+0.35*vfbm(q*vec3(1.0,0.35,1.0),3,0.5,0); if(nm)macro=0.5+0.5*sin(r*6.2831*1.3); if(nu)micro=vfbm(vec3(qm.x*0.4,qm.y*5.0,qm.z*0.4),uVOct,0.55,0); }
  else if(uVType==9){ vec3 a=nm?wc(q):vec3(0.0),b=nu?wc(qm):vec3(0.0); if(nm)macro=1.0-smoothstep(0.12,0.34,a.x*(0.55+0.9*a.z)); if(nu)micro=1.0-smoothstep(0.12,0.34,b.x*(0.55+0.9*b.z)); }
  else if(uVType==11){ if(nm)macro=pfbm(q,2,0.5); if(nu)micro=pfbm(qm,uVOct,0.55); }
  else if(uVType==10){ if(nm)macro=0.5+0.5*sin(6.2831*q.x); micro=0.5+0.5*sin(6.2831*qm.x*1.0+vnv(qm)*3.0); }
  else { float a=0.5,s=0.0,w=0.0; vec3 p=q; for(int i=0;i<2;i++){ s+=a*vnv(p); w+=a; p=p*2.03+vec3(1.7,9.2,3.1); a*=0.5; } if(nm)macro=s/w;
    a=0.5;s=0.0;w=0.0;p=qm; for(int i=0;i<8;i++){ if(i>=uVOct)break; s+=a*vnv(p); w+=a; p=p*2.03+vec3(1.7,9.2,3.1); a*=0.55; } if(nu)micro=s/max(w,1e-4); }
  float n=0.5+(macro-0.5)*uVMac*uVInt+(micro-0.5)*uVMic*uVInt*0.7;
  float m=clamp(n+uVLvl,0.0,1.0); if(uNeg==1) m=1.0-m; o=vec4(vec3(m),1.0); }`;
const FS_MSBLEND=`uniform sampler2D uA; uniform sampler2D uB; uniform int uMode; uniform float uOp;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); float a=texelFetch(uA,p,0).r; vec4 b4=texelFetch(uB,p,0); float cov=clamp(b4.a,0.0,1.0); float b=cov>1e-5?b4.r/cov:0.0; float r;
  if(uMode==0) r=b; else if(uMode==1) r=a*b; else if(uMode==2) r=a+b; else if(uMode==3) r=a-b; else if(uMode==4) r=1.0-(1.0-a)*(1.0-b);
  else if(uMode==5) r=min(a,b); else if(uMode==6) r=max(a,b); else r=a<0.5?2.0*a*b:1.0-2.0*(1.0-a)*(1.0-b);
  o=vec4(vec3(mix(a,clamp(r,0.0,1.0),cov*uOp)),1.0); }`;
/* one row's own picture (grey, coverage in alpha): 0 a texture's brightness, 1 a flat value, 2 direction, 3 gradient, 4 noise */
const FS_MSSRC=MS_NOISE_GLSL+MS_SURF_GLSL+`
uniform int uKind; uniform sampler2D uT; uniform float uV; uniform vec3 uDir; uniform float uA; uniform float uB; uniform float uC; uniform int uType; uniform int uTri; uniform float uScale; uniform int uNeg; in vec2 vUV;
void main(){ vec2 uv=gl_FragCoord.xy/uSz; float m=0.0,cov=1.0;
  if(uKind==0){ vec4 c=texture(uT,uv); m=c.a>1e-5?dot(c.rgb/c.a,vec3(0.299,0.587,0.114)):0.0; }
  else if(uKind==1) m=uV;
  else if(uKind==2){ float d=dot(surfN(),normalize(uDir)); m=smoothstep(uA-uB,uA+uB,d); }
  else if(uKind==3){ vec3 P=surfP(uv); float t=dot(P,abs(uDir)); if(uDir.x+uDir.y+uDir.z<0.0) t=1.0-t; float span=uB-uA; m=abs(span)<1e-4?step(uA,t):clamp((t-uA)/span,0.0,1.0); }
  else { vec3 q=surfQ(uv)*uScale; float n=noiseOf(uType,q); m=clamp((n-0.5)*uC+0.5+uV,0.0,1.0); }
  if(uNeg==1) m=1.0-m; o=vec4(vec3(m)*cov,cov); }`;
/* (0.97.20, Kenn) zone grunges: each zone's picture, with its own tiling, turn and triplanar, packed into one picture so the generator keeps within the graphics card's sampler limit */
const FS_MSZONE=MS_SURF_GLSL+`uniform sampler2D uZ0; uniform sampler2D uZ1; uniform sampler2D uZ2; uniform vec4 uZon; uniform vec4 uZT; uniform vec4 uZR; uniform vec4 uZI; uniform vec4 uZTri;
float zpic(sampler2D img,vec2 uv,float tile,float ang,float tri){ float c=cos(ang),sn=sin(ang); mat2 rot=mat2(c,sn,-sn,c);
  if((tri>0.5||uWorld==1)&&uHasPos==1){ vec4 P=texelFetch(uPos,ivec2(gl_FragCoord.xy),0);
    if(P.a>0.5){ vec3 q=(uInv*vec4(P.xyz,1.0)).xyz*tile; vec3 w=abs(surfN()); w=pow(w,vec3(4.0)); w/=max(w.x+w.y+w.z,1e-4);
      return texture(img,fract(rot*q.zy)).r*w.x+texture(img,fract(rot*q.xz)).r*w.y+texture(img,fract(rot*q.xy)).r*w.z; } }
  return texture(img,fract(rot*(surfQ(uv)*tile).xy)).r; }
uniform sampler2D uZ3; uniform vec4 uSc; uniform vec4 uScT; /* scratch scan: amount, blur level, tiling, turn · tri-planar on */
float zpicL(sampler2D img,vec2 uv,float tile,float ang,float tri,float lod){ float c=cos(ang),sn=sin(ang); mat2 rot=mat2(c,sn,-sn,c);
  if((tri>0.5||uWorld==1)&&uHasPos==1){ vec4 P=texelFetch(uPos,ivec2(gl_FragCoord.xy),0);
    if(P.a>0.5){ vec3 q=(uInv*vec4(P.xyz,1.0)).xyz*tile; vec3 w=abs(surfN()); w=pow(w,vec3(4.0)); w/=max(w.x+w.y+w.z,1e-4);
      return textureLod(img,fract(rot*q.zy),lod).r*w.x+textureLod(img,fract(rot*q.xz),lod).r*w.y+textureLod(img,fract(rot*q.xy),lod).r*w.z; } }
  return textureLod(img,fract(rot*(surfQ(uv)*tile).xy),lod).r; }
/* scratches pulled out of a scan: what stands out from the picture's own soft level, kept thin */
float scratchFromScan(vec2 uv){ float a=zpicL(uZ3,uv,uSc.z,uSc.w,uScT.x,1.1), b=zpicL(uZ3,uv,uSc.z,uSc.w,uScT.x,uSc.y);
  float c=zpicL(uZ3,uv,uSc.z*0.5,uSc.w+0.7,uScT.x,6.0);/* where the scan itself is busy: scratches come in patches, not everywhere */
  float hp=(a-b)*1.8, lo=mix(0.5,0.2,clamp(uSc.x,0.0,1.0)), gate=1.0;
  return smoothstep(lo,lo+0.1,hp)*gate; }
void main(){ vec2 uv=gl_FragCoord.xy/uSz; vec3 g=vec3(0.5);
  if(uZon.x>0.5){ g.r=zpic(uZ0,uv,uZT.x,uZR.x,uZTri.x); if(uZI.x>0.5)g.r=1.0-g.r; }
  if(uZon.y>0.5){ g.g=zpic(uZ1,uv,uZT.y,uZR.y,uZTri.y); if(uZI.y>0.5)g.g=1.0-g.g; }
  if(uZon.z>0.5){ g.b=zpic(uZ2,uv,uZT.z,uZR.z,uZTri.z); if(uZI.z>0.5)g.b=1.0-g.b; }
  o=vec4(g,uScT.y>0.5?scratchFromScan(uv):0.0); }`;
/* generators: the Mask Builder presets, made from curvature, AO, direction and height with noise to break them up */
const FS_MSGEN=MS_NOISE_GLSL+MS_SURF_GLSL+`
uniform sampler2D uCurv; uniform int uHasCurv; uniform sampler2D uAO; uniform int uHasAO; uniform int uG; uniform float uAmt; uniform float uWidth; uniform float uBreak; uniform float uCon; uniform float uScale; uniform int uNeg; uniform float uDist;
uniform sampler2D uCurv2; uniform int uHasCurv2; uniform vec4 uLight; uniform vec4 uGrad; uniform vec3 uAxis; uniform vec3 uCenter; uniform vec4 uComic; uniform int uComicMode;
uniform sampler2D uGTex; uniform int uHasG; uniform float uGTile; uniform int uGInv; uniform float uGRot; uniform float uGCon; uniform float uGLev;
uniform float uCavityProtection;
uniform vec3 uWearShape; // edge strength, remaining distortion, distortion frequency
uniform vec4 uWearContact; // amount and contact direction
uniform vec4 uScratch; uniform int uScratchT; uniform vec2 uScratchS; uniform vec3 uPeel; uniform vec2 uPeelDirection; uniform int uPeelOutput; uniform vec2 uBubble;
uniform sampler2D uSurfaceScan; uniform vec3 uSurfaceScanSettings;
uniform sampler2D uZone; uniform vec4 uZS; /* (0.97.20) zone grunges: R edges, G cavities, B flat areas (made by FS_MSZONE), uZS = strengths + 'on' */
uniform sampler2D uCTex; uniform int uHasC; uniform float uCTile; uniform float uCRot; /* (0.97.20) Contact wear's own grunge */
uniform vec4 uBuilderInputs[7]; uniform int uBuilderMix; uniform vec2 uBuilderRange; uniform vec3 uBuilderDirection;
uniform sampler2D uHeight; uniform sampler2D uThick; uniform sampler2D uWorldN; uniform sampler2D uPosition; uniform int uHasHeight; uniform int uHasThick; uniform int uHasWorldN; uniform int uHasPosition;
float curvOf(vec2 uv){ float c=uHasCurv==0?0.5:texture(uCurv,uv).r; if(uHasCurv==2)c=0.5+c*0.5;
  if(uHasCurv2==1) c=clamp(c+(texture(uCurv2,uv).r-0.5)*1.5,0.0,1.0); return c; }
float aoOf(vec2 uv){ return uHasAO==1?texture(uAO,uv).r:1.0; }
/* Repeat pictures in UV space or blend the three projections across the surface in World mode. */
float msProjectedPicture(sampler2D img,vec3 q,float angle){
  float c=cos(angle),s=sin(angle);
  mat2 rot=mat2(c,s,-s,c);
  if(uWorld==1&&uHasPos==1){ vec3 w=abs(surfN()); w=pow(w,vec3(4.0)); w/=max(w.x+w.y+w.z,1e-4);
    return texture(img,fract(rot*q.zy)).r*w.x+texture(img,fract(rot*q.xz)).r*w.y+texture(img,fract(rot*q.xy)).r*w.z;
  }
  return texture(img,fract(rot*q.xy)).r;
}
/* (0.97.20, Kenn) a picture that can be forced to triplanar for its own zone, whatever the row's projection */
uniform vec4 uTri; /* grunge, contact, scan, peel scan */
float msPicTri(sampler2D img,vec2 uv,float tile,float angle,float tri){
  if(tri>0.5&&uHasPos==1){ vec4 P=texelFetch(uPos,ivec2(gl_FragCoord.xy),0);
    if(P.a>0.5){ vec3 q=(uInv*vec4(P.xyz,1.0)).xyz*tile; float c=cos(angle),sn=sin(angle); mat2 rot=mat2(c,sn,-sn,c);
      vec3 w=abs(surfN()); w=pow(w,vec3(4.0)); w/=max(w.x+w.y+w.z,1e-4);
      return texture(img,fract(rot*q.zy)).r*w.x+texture(img,fract(rot*q.xz)).r*w.y+texture(img,fract(rot*q.xy)).r*w.z; } }
  return msProjectedPicture(img,surfQ(uv)*tile,angle); }
float grungeOf(vec2 uv){ float g=msPicTri(uGTex,uv,uGTile,uGRot,uTri.x);
  if(uGInv==1) g=1.0-g;
  /* (0.96.1, Kenn) contrast and level for the dropped grunge */
  float k=uGCon>=0.0?1.0+uGCon*4.0:1.0+uGCon*0.95; g=clamp((g-0.5)*k+0.5+uGLev*0.5,0.0,1.0); return g; }
/* Gap to the next cell gives each flake its own irregular outline. */
vec3 flakeCell(vec3 p){
  vec3 cell=floor(p),local=fract(p);
  float first=8.0,second=8.0,seed=0.0;
  for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec3 offset=vec3(x,y,z),id=cell+offset;
    vec3 delta=offset+vec3(h3(id),h3(id+11.1),h3(id+23.7))-local;
    float distance=dot(delta,delta);
    if(distance<first){second=first;first=distance;seed=h3(id+49.1);}
    else second=min(second,distance);
  }
  return vec3(sqrt(second)-sqrt(first),seed,sqrt(first));
}
vec2 rotateDamage(vec2 p,float angle){
  float c=cos(angle),s=sin(angle);
  return vec2(c*p.x+s*p.y,-s*p.x+c*p.y);
}
/* (0.97.24, Kenn: more scratch types) uScratchT: 0 fine, 1 curved, 2 dirty (broken, uneven), 3 deep gouges, 4 cross-hatch, 5 swirl (circular brushing), 6 hairline */
float scratchCell(vec2 p,int ty){
  vec2 cell=floor(p);
  float value=0.0;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 id=cell+vec2(x,y);
    vec3 key=vec3(id,17.1);
    float density=h3(key);
    if(density>uScratch.x)continue;
    vec2 centre=id+vec2(h3(key+7.4),h3(key+18.2));
    vec2 d=p-centre;
    d.y+=d.x*(h3(key+44.5)-0.5)*0.16;
    if(ty==1) d.y+=d.x*d.x*(h3(key+60.5)-0.5)*1.6;
    float length0=mix(0.1,0.62,h3(key+23.4))*uScratchS.x*(ty==3?1.6:ty==6?1.4:1.0);
    float thickness=mix(0.026,0.072,h3(key+91.6))*uScratchS.y*(ty==3?3.0:ty==6?0.4:1.0);
    float tip=1.0-smoothstep(length0*0.6,length0,abs(d.x));
    float broken=1.0;
    if(ty==2){ float seg=h3(vec3(floor(d.x*16.0),id.x*7.0+id.y*13.0,3.3)); broken=step(0.28,seg)*mix(0.55,1.0,seg); thickness*=mix(0.7,1.9,seg); }
    value=max(value,tip*broken*(1.0-smoothstep(thickness*0.16,thickness,abs(d.y)))*mix(0.45,1.0,h3(key+4.2)));
  }
  return value;
}
float scratchPlane(vec2 uv){
  vec2 u=rotateDamage(uv,uScratch.z);int ty=uScratchT;
  vec2 p=u*uScratch.y*vec2(0.52,2.3);
  if(ty==5){ float r=length(u)*uScratch.y*0.9; float a=atan(u.y,u.x)*uScratch.y*0.9; p=vec2(a*0.58,r*2.3); }
  float v=scratchCell(p,ty);
  if(ty==4) v=max(v,scratchCell(u.yx*uScratch.y*vec2(0.52,2.3)+vec2(17.0,5.0),ty));
  return v;
}
float scratchesOf(vec3 p,vec3 n){
  if(uWorld==0||uHasPos==0)return scratchPlane(p.xy);
  vec3 weight=pow(abs(n),vec3(4.0));
  weight/=max(weight.x+weight.y+weight.z,1e-5);
  return scratchPlane(p.zy)*weight.x+scratchPlane(p.xz)*weight.y+scratchPlane(p.xy)*weight.z;
}
void main(){ vec2 uv=gl_FragCoord.xy/uSz; vec3 P=surfP(uv),N=surfN(),surfaceQ=surfQ(uv); vec3 q=surfaceQ*uScale;
  /* (0.27) Distort: the edges and cavities read a little off to the side, following a noise, so they break up irregularly */
  /* (0.96.1, Kenn: "the UVs are breaking") on a model, Distort no longer reads the edges from a shifted spot of the texture (that
     jumps across UV seams): it pushes the edge and cavity strengths up and down with a noise laid over the model, so it stays
     continuous across seams. On a flat texture it still shifts the reading point. */
  float dShift=0.0; if(uDist>0.0&&uG<19){ if(uHasPos==1) dShift=(fbm(q*0.45+vec3(3.1,0.0,1.7))-0.5)*uDist; else { vec2 dd=vec2(fbm(q*0.45+vec3(3.1,0.0,1.7)),fbm(q*0.45+vec3(0.0,7.7,4.2)))-0.5; uv+=dd*uDist*0.05; } }
  float rawCurv=curvOf(uv);
  float c=clamp(rawCurv+dShift*0.5,0.0,1.0),edge=clamp((c-0.5)*2.0,0.0,1.0),cav=clamp((0.5-c)*2.0,0.0,1.0),ao=clamp(aoOf(uv)+dShift*0.6,0.0,1.0),occ=1.0-ao,up=dot(N,vec3(0.0,1.0,0.0)),n=uHasG==1?grungeOf(uv):fbm(q),w=uWidth;
  float zE=1.0,zC=1.0,zF=1.0;
  if(uZS.w>0.5){ vec3 zg=texture(uZone,gl_FragCoord.xy/uSz).rgb; zE=mix(1.0,smoothstep(0.15,0.8,zg.r)*1.25,uZS.x); zC=mix(1.0,smoothstep(0.15,0.8,zg.g)*1.25,uZS.y); zF=mix(1.0,smoothstep(0.15,0.8,zg.b)*1.25,uZS.z);
    edge=clamp(edge*zE,0.0,1.0); cav=clamp(cav*zC,0.0,1.0); occ=clamp(occ*zC,0.0,1.0); if(up>0.0) up*=zF; }
  float b=0.0;
  if(uG==19||uG==22){
    float cutoff=mix(0.55,0.045,uAmt)*mix(1.2,0.45,w);
    if(uWearShape.y>0.0&&(uHasCurv!=0||uHasCurv2!=0)){
      if(uWorld==1&&uHasPos==1){
        // When surface walking is unavailable, shape the edge without sampling across atlas islands.
        float noise=fbm(surfaceQ*uWearShape.z)-0.5;
        cutoff=max(0.02,cutoff+noise*uWearShape.y*0.45);
      }else{
        vec3 p=vec3(uv*uWearShape.z,0.0);
        vec2 offset=vec2(fbm(p+vec3(5.2,1.3,7.7)),fbm(p+vec3(2.9,8.4,3.3)))-0.5;
        edge=clamp((curvOf(uv+offset*uWearShape.y*0.065)-0.5)*2.0,0.0,1.0);
      }
    }
    float scanInfluence=uSurfaceScanSettings.x;
    float scan=0.5, edgeBreakup=1.0;
    if(scanInfluence>0.0){
      scan=msPicTri(uSurfaceScan,uv,uSurfaceScanSettings.y,uSurfaceScanSettings.z,uTri.z);
      // The scan opens and breaks up the band of wear along the existing convex edges.
      float abrasion=smoothstep(0.16,0.83,scan);
      cutoff=max(0.02,cutoff+mix(0.16,-0.15,abrasion)*scanInfluence);
      edgeBreakup=mix(1.0,mix(0.3,1.0,abrasion),scanInfluence);
    }
    float edgeSignal=clamp(edge*uWearShape.x,0.0,1.0);
    float edgeCore=smoothstep(0.4,0.9,edgeSignal);
    edgeBreakup=mix(edgeBreakup,max(edgeBreakup,0.68),edgeCore);
    float wear=smoothstep(cutoff,cutoff+0.24/max(uCon,0.3),edgeSignal)*edgeBreakup*min(1.0,uWearShape.x);
    float exposure=mix(1.0,smoothstep(0.1,0.9,ao),uCavityProtection);
    float textureBreakup=mix(1.0,smoothstep(0.18,0.82,n),uBreak);
    float scratches=0.0;
    if(uScratch.x>0.0){
      float edgeProximity=smoothstep(0.015,0.23,edge);
      float scratchReach=mix(edgeProximity,1.0,uScratch.w);
      scratches=(uScratchT==7&&uZS.w>0.5?texture(uZone,gl_FragCoord.xy/uSz).a:scratchesOf(q/max(0.5,uScale),N))*scratchReach;
      if(scanInfluence>0.0){
        float scuffs=smoothstep(0.51,0.92,scan)*min(1.0,uScratch.x*2.4);
        float scanReach=mix(edgeProximity,1.0,uScratch.w*uScratch.w);
        scratches=max(scratches*(1.0-0.5*scanInfluence),scuffs*scanInfluence*scanReach);
      }
    }
    float contact=0.0;
    if(uG==22&&uWearContact.x>0.0){
      float patches=uHasC==1?msPicTri(uCTex,uv,uCTile,uCRot,uTri.y):fbm(q+vec3(9.2,24.5,12.6));
      float coverage=smoothstep(0.78-uWearContact.x*0.45,0.97-uWearContact.x*0.39,patches);
      float facing=1.0;
      if(dot(uWearContact.yzw,uWearContact.yzw)>0.5&&(uHasPos==1||uHasBWN==1||uHasDocN==1))
        facing=smoothstep(0.05,0.8,dot(N,uWearContact.yzw));
      float contactDetail=mix(1.0,mix(0.25,1.0,smoothstep(0.13,0.82,scan)),scanInfluence);
      contact=coverage*facing*smoothstep(0.22,0.83,ao)*contactDetail*uWearContact.x;
    }
    b=max(max(wear,scratches),contact)*exposure*textureBreakup*min(1.0,uAmt*2.0);
    if(uNeg==1)b=1.0-b;
    o=vec4(vec3(b),1.0);return;
  }
  if(uG==20||uG==21){
    vec3 warp=vec3(vn(q*3.0),vn(q*3.0+12.4),vn(q*3.0+37.6))-0.5;
    vec3 surface=q+warp*uDist;
    float cluster=fbm(q*0.32+19.7),cutoff=1.0-uAmt;
    float softness=0.12/max(uCon,0.3);
    if(uG==20&&uPeel.x>=0.0){
      vec3 pattern=q;
      pattern.xy=rotateDamage(q.xy,uPeelDirection.x);
      pattern.x/=mix(1.0,5.0,uPeelDirection.y);
      pattern.y*=mix(1.0,1.55,uPeelDirection.y);
      vec3 chippedShape=pattern+(vec3(vn(pattern*3.0),vn(pattern*3.0+12.4),vn(pattern*3.0+37.6))-0.5)*uDist;
      vec3 flake=flakeCell(chippedShape);
      float small=vn(pattern*10.0+7.1),weathering=fbm(pattern*0.48+19.7);
      float scan=0.0,scanAmount=uSurfaceScanSettings.x;
      if(scanAmount>0.0){
        vec3 scanQ=surfaceQ*uSurfaceScanSettings.y;
        scan=msPicTri(uSurfaceScan,uv,uSurfaceScanSettings.y,uSurfaceScanSettings.z,uTri.w)-0.5;
      }
      float width=mix(0.006,0.11,uPeel.x)*mix(0.72,1.28,small)*(1.0-scan*scanAmount*0.75);
      float fracture=smoothstep(cutoff-0.34,cutoff-0.04,mix(weathering,flake.y,0.31));
      float crack=(1.0-smoothstep(width*0.25,width,flake.x))*fracture;
      float chipSignal=mix(flake.y,weathering,0.57)+0.12*(small-0.5);
      float chipCutoff=clamp(1.05-uAmt*0.65-uPeel.y*0.35,0.05,0.99);
      float chip=smoothstep(chipCutoff-softness,chipCutoff+softness,chipSignal);
      chip*=smoothstep(width,mix(0.24,0.075,w)+width,flake.x)*uPeel.y;
      float coverage=min(1.0,uAmt*4.0);
      float scanDamage=smoothstep(0.035,0.29,-scan)*scanAmount*mix(0.47,0.8,uPeel.y);
      float damage=max(max(crack,chip)*(1.0-0.14*scanAmount),scanDamage)*coverage;
      float shoulder=smoothstep(width*0.6,width*1.25+0.006,flake.x)*
        (1.0-smoothstep(width+0.025,width+0.09,flake.x));
      float scanRim=smoothstep(0.065,0.36,scan)*scanAmount*0.57;
      float rim=max(shoulder*fracture,scanRim)*(1.0-chip)*uPeel.z*coverage;
      float grunge=mix(1.0,smoothstep(0.15,0.8,n),uBreak);
      if(uPeelOutput==1)b=rim*grunge;
      else if(uPeelOutput==2){
        float grain=(mix(vn(pattern*22.0+11.3),vn(pattern*48.0+31.5),0.4)-0.5);
        float roughCoat=grain*uBreak*mix(0.18,0.42,damage);
        float scanRelief=scan*scanAmount*coverage*0.52;
        b=clamp(0.64*(1.0-damage*grunge)+rim*0.31+roughCoat+scanRelief,0.0,1.0);
      }
      else b=damage*grunge;
      if(uNeg==1)b=1.0-b;
      o=vec4(vec3(b),1.0);return;
    }
    if(uG==20){
      vec3 flake=flakeCell(surface);
      float selected=smoothstep(cutoff-softness,cutoff+softness,mix(flake.y,cluster,0.45));
      float outline=smoothstep(0.025,mix(0.31,0.06,w),flake.x);
      b=selected*outline;
    }else if(uBubble.x>=0.0){
      vec3 blister=flakeCell(surface+warp*uBubble.x*0.26);
      float weathering=fbm(q*0.23+19.7);
      float group=smoothstep(0.33,0.67,weathering);
      float selected=smoothstep(cutoff-softness,cutoff+softness,
        mix(blister.y,mix(blister.y*0.43+group*0.57,group,0.18),uBubble.y));
      float radius=mix(0.12,0.47,w)*mix(1.0,mix(0.38,1.48,blister.y),uBubble.x);
      float distance=blister.z/radius;
      float dome=sqrt(max(0.0,1.0-distance*distance));
      b=pow(dome,max(0.25,uCon))*selected;
    }else{
      float radius=mix(0.14,0.48,w)*mix(0.75,1.25,cluster);
      float distance=worley(surface)/radius;
      float dome=sqrt(max(0.0,1.0-distance*distance));
      float selected=smoothstep(cutoff-softness,cutoff+softness,cluster);
      b=pow(dome,max(0.25,uCon))*selected;
    }
    b*=mix(1.0,smoothstep(0.15,0.8,n),uBreak)*min(1.0,uAmt*4.0);
    if(uNeg==1)b=1.0-b;
    o=vec4(vec3(b),1.0);return;
  }
  if(uG==18){vec3 bn=uHasWorldN==1?normalize(texture(uWorldN,uv).rgb*2.0-1.0+1e-5):N;
    vec3 bp=uHasPosition==1?texture(uPosition,uv).rgb:P;float pos=dot(bp,abs(uAxis));if(uAxis.x+uAxis.y+uAxis.z<0.0)pos=1.0-pos;
    float span=uBuilderRange.y-uBuilderRange.x;float gradient=abs(span)<.0001?step(uBuilderRange.x,pos):clamp((pos-uBuilderRange.x)/span,0.0,1.0);
    float h=uHasHeight==1?texture(uHeight,uv).r:0.0,thin=uHasThick==1?1.0-texture(uThick,uv).r:0.0;
    float facing=clamp(smoothstep(-uWidth,uWidth+.0001,dot(bn,uBuilderDirection))*zF,0.0,1.0);
    float sources[7]=float[7](edge,cav,occ,facing,gradient,h,thin);
    bool hasCurv=uHasCurv==1||uHasCurv2==1;
    bool available[7]=bool[7](hasCurv,hasCurv,uHasAO==1,true,true,uHasHeight==1,uHasThick==1);
    float overlap=1.0; bool hasOverlap=false;
    for(int i=0;i<7;i++){
      vec4 inputSettings=uBuilderInputs[i];
      if(inputSettings.x==0.0) continue;
      float v=sources[i];
      if(available[i]){
        float contrast=inputSettings.z;
        if(inputSettings.y!=0.0||contrast!=0.0){
          float gain=contrast>=0.0?1.0+contrast*4.0:1.0+contrast*0.95;
          v=clamp((v-0.5)*gain+0.5+inputSettings.y,0.0,1.0);
        }
        if(inputSettings.w>0.5) v=1.0-v;
      }
      if(uBuilderMix==1) b=max(b,v*inputSettings.x);
      else if(uBuilderMix==2){
        if(available[i]&&inputSettings.x>0.0){ overlap*=clamp(v*inputSettings.x,0.0,1.0); hasOverlap=true; }
      }else b+=v*inputSettings.x;
    }
    if(uBuilderMix==2) b=hasOverlap?overlap:0.0;
    b=clamp(b,0.0,1.0);
    b=clamp((b-.5)*uCon+.5+(uAmt-.5)*2.0+(n-.5)*uBreak,0.0,1.0);if(uNeg==1)b=1.0-b;o=vec4(vec3(b),1.0);return;}
  if(uG==0) b=edge*(0.6+w*1.4);
  else if(uG==1) b=(occ*1.3+cav*0.8)*(0.6+w);
  else if(uG==2) b=smoothstep(0.1,0.9,up)*(0.6+w*0.8)-occ*0.2;
  else if(uG==3) b=(smoothstep(-0.1,0.8,up)*0.6+occ*0.7+cav*0.3)*(0.5+w*0.8)*(0.6+fbm(q*2.3)*0.8);
  else if(uG==4) b=(edge*0.5+occ*0.4+0.2)*fbm(vec3(q.x*3.0,q.y*0.25,q.z*3.0))*(0.8+w*1.2);
  else if(uG==5) b=1.0-smoothstep(w*0.6,w*0.6+0.08,P.y);
  else if(uG==6) b=(occ*0.9+cav*0.5+smoothstep(0.2,1.0,up)*0.3)*(0.5+w)*smoothstep(0.3,0.7,fbm(q*1.5));
  else if(uG==7) b=(occ*1.1+cav*0.6)*(0.5+w)*(0.4+noiseOf(2,q)*0.9);
  else if(uG==8) b=edge*(0.5+w*1.6)*step(0.35,1.0-worley(q*1.6))+edge*0.25;
  else if(uG==9) b=noiseOf(3,q*0.7)*(0.6+w)+edge*0.2;
  else if(uG==10) b=smoothstep(0.25-w*0.3,0.75-w*0.3,up)*1.2;
  else if(uG==11) b=(1.0-smoothstep(0.0,0.5+w*0.5,P.y))*0.7+occ*0.6;
  else if(uG==12) b=(edge*0.4+cav*0.4+occ*0.3)*fbm(vec3(q.x*4.0,q.y*0.12,q.z*4.0))*(1.0+w*1.5);
  else if(uG==13) b=smoothstep(-0.2,0.9,up)*(0.4+w*0.8)*(0.7+fbm(q*0.5)*0.6);
  if(uG>=14){
    float lambert=clamp((dot(N,normalize(uLight.xyz))+uWidth*.6)/(1.0+uWidth*.6),0.0,1.0);
    lambert*=mix(1.0,ao,clamp(uLight.w,0.0,1.0));
    if(uG==14)b=lambert;
    else if(uG==15||uG==16){
      float pos=dot(P,abs(uAxis));if(uAxis.x+uAxis.y+uAxis.z<0.0)pos=1.0-pos;
      if(uG==16)pos=length(P-uCenter)/.8660254;
      float span=uGrad.y-uGrad.x;float t=abs(span)<.0001?step(uGrad.x,pos):clamp((pos-uGrad.x)/span,0.0,1.0);
      if(uGrad.z>.5&&uGrad.z<1.5)t=t*t*(3.0-2.0*t);
      if(uGrad.z>1.5)t=floor(t*(uGrad.w-1.0)+.0001)/max(1.0,uGrad.w-1.0);
      b=uG==16?1.0-t:t;
    }else{
      float bands=max(2.0,uComic.x),shade=floor(lambert*(bands-1.0)+.0001)/(bands-1.0);
      vec3 an=abs(N);vec2 plane=an.x>an.y&&an.x>an.z?P.zy:an.y>an.z?P.xz:P.xy;
      float angle=uComic.w*.0174532925;plane=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*plane;
      vec2 cell=fract(plane*uComic.y)-.5;float d=length(cell),radius=clamp(uComic.z*(1.0-lambert),.0,.48),aa=max(fwidth(d),.003);
      float dots=(1.0-smoothstep(max(0.0,radius-aa),radius+aa,d))*step(.015,radius);
      b=uComicMode==1?1.0-step(.5,lambert):uComicMode==2?dots:clamp((1.0-shade)*.65+dots*.35,0.0,1.0);
    }
    b=clamp((b-.5)*uCon+.5+(uAmt-.5)*2.0+(n-.5)*uBreak,0.0,1.0);
    if(uNeg==1)b=1.0-b;o=vec4(vec3(b),1.0);return;
  }
  float v=b+(n-0.5)*uBreak*1.2, thr=1.0-uAmt, s=0.35/max(uCon,0.3);
  float m=smoothstep(thr-s,thr+s,v); if(uNeg==1) m=1.0-m; o=vec4(vec3(m),1.0); }`;
/* our own mask filters: grow/shrink (min/max around), warp (pushed by noise), slope blur (smeared along a noise) */
const FS_MSOWN=MS_NOISE_GLSL+`uniform sampler2D uSrc; uniform int uOwn; uniform float uR; uniform float uS; uniform float uScale; uniform vec2 uSz;
void main(){ vec2 uv=gl_FragCoord.xy/uSz; float r=0.0;
  if(uOwn==0){ int R=int(clamp(abs(uR),0.0,12.0)); float mx=0.0,mn=1.0; for(int y=-12;y<=12;y++)for(int x=-12;x<=12;x++){ if(abs(x)>R||abs(y)>R||x*x+y*y>R*R+1) continue; float v=texture(uSrc,uv+vec2(x,y)/uSz).r; mx=max(mx,v); mn=min(mn,v); } r=uR>=0.0?mx:mn; }
  else if(uOwn==1){ vec3 q=vec3(uv*uScale,0.0); vec2 d=vec2(fbm(q),fbm(q+vec3(5.2,1.3,0.0)))-0.5; r=texture(uSrc,uv+d*uR/uSz*8.0).r; }
  else { vec3 q=vec3(uv*uScale,0.0); vec2 g=vec2(fbm(q+vec3(0.01,0.0,0.0))-fbm(q-vec3(0.01,0.0,0.0)),fbm(q+vec3(0.0,0.01,0.0))-fbm(q-vec3(0.0,0.01,0.0))); vec2 dir=normalize(g+1e-5); float s=0.0; for(int i=0;i<16;i++){ s+=texture(uSrc,uv+dir*float(i)*uR*0.25/uSz).r; } r=s/16.0; }
  o=vec4(vec3(r),1.0); }`;
/* curvature straight from the model (no bake yet): how the normal turns between neighbouring texels, per distance */
const FS_MSCURV=`uniform sampler2D uPos; uniform sampler2D uNrm; uniform float uK;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(uPos,0); vec4 P=texelFetch(uPos,p,0); if(P.a<0.5){ o=vec4(0.5,0.5,0.5,1.0); return; } vec3 N=normalize(texelFetch(uNrm,p,0).xyz+1e-5);
  float c=0.0,w=0.0; for(int r=1;r<=3;r++) for(int i=0;i<8;i++){ float a=float(i)*0.7853982; ivec2 q=clamp(p+ivec2(round(vec2(cos(a),sin(a))*float(r*2))),ivec2(0),s-1); vec4 Q=texelFetch(uPos,q,0); if(Q.a<0.5) continue;
    vec3 d=Q.xyz-P.xyz; float l2=dot(d,d); if(l2<1e-12) continue; vec3 M=normalize(texelFetch(uNrm,q,0).xyz+1e-5); float k=dot(M-N,d)/l2; float wt=1.0/(1.0+l2*uK*uK*0.0); c+=k*wt; w+=wt; }
  float v=w>0.0?c/w:0.0; o=vec4(vec3(clamp(0.5+v/uK*0.08,0.0,1.0)),1.0); }`;
let msCurvC=null;
function msModelCurv(){const tri=typeof fillPosMaps==='function'&&v3.mesh&&(ui.mode==='p3d'||v3.on)?fillPosMaps():null;if(!tri)return null;
  if(msCurvC&&msCurvC.src===tri&&msCurvC.t.w===doc.w&&msCurvC.t.h===doc.h)return msCurvC.t;if(msCurvC)disposeTarget(msCurvC.t);
  msSurf();const m=v3.mesh,sz=m._bb?Math.max(...m._bb.sz):1,t=makeTarget(doc.w,doc.h,8,false);run(msProgs().curv,t,{uPos:tri.pos.tex,uNrm:tri.nrm.tex,uK:1/Math.max(1e-4,sz)});
  msCurvC={src:tri,t};return t;}
/* an anchor's picture: brightness (height, colour) or coverage (shape, with its mask) */
const FS_MSANC=`uniform sampler2D uT; uniform sampler2D uM; uniform int uUseM; uniform int uCh; uniform int uNeg;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec4 c=texelFetch(uT,p,0); float m=uCh==1?c.a:(c.a>1e-5?dot(c.rgb/c.a,vec3(0.299,0.587,0.114)):0.5);
  if(uUseM==1) m*=texelFetch(uM,p,0).r; if(uNeg==1) m=1.0-m; o=vec4(vec3(m),1.0); }`;
/* the layer holding the anchor point of that name */
function msAnchor(name){if(!name)return null;for(const n of allNodes(doc.root))if(n.cfx&&n.cfx.some(r=>r.kind==='anchorpt'&&r.on!==false&&r.p.name===name))return n;return null;}
const msAnchorNames=()=>{const out=[];for(const n of allNodes(doc.root))for(const r of n.cfx||[])if(r.kind==='anchorpt'&&r.p.name&&!out.includes(r.p.name))out.push(r.p.name);return out;};
/* curvature of an anchor's height (so edge wear also follows painted details) */
function msAnchorCurv(name,ctx,wrap){const A=msAnchor(name),H=A&&mapT(A,'height');if(!H||H.empty)return null;return withUVWrap(wrap,[H],()=>{const t=acquireD(8),b1=blurOf(H,3),b2=blurOf(H,9);
  run(P.f_curv,t,{uH:H.tex,uB1:b1.tex,uB2:b2.tex,uStr:1.5,uMode:{int:0}});release(b1);release(b2);ctx.tmp.push(t);return t;});}
let P_MS=null;
/* (0.98.28) one program per generator: all of them together took the driver up to 20 s */
function msProgs(){if(!P_MS)P_MS={blend:program(FS_MSBLEND),src:program(FS_MSSRC),gen:splitProgram(FS_MSGEN,undefined,u=>uNum(u.uG),k=>program(shaderFix(FS_MSGEN,'int','uG',k))),zone:program(FS_MSZONE),vol:program(FS_MSVOL),own:program(FS_MSOWN),curv:program(FS_MSCURV),anc:program(FS_MSANC)};return P_MS;}

/* ---- what the rows read: mesh maps (baked, converted, or in 2D the document's maps) and the model's surface ---- */
function msMeshTex(k){const M=doc.meshMaps||{};if(M[k])return M[k];if(k&&k.startsWith('cv:')&&M[k])return M[k];
  return null;}
/* the document's own maps as stand-ins (the Paint tab, or no bake yet) */
function msDocMap(k,ctx){if(!doc.maps.includes(k))return null;if(ctx.doc[k]===undefined){ctx.doc[k]=null;const t=compositeMap(k);ctx.doc[k]=t;ctx.tmp.push(t);}return ctx.doc[k];}
function msMeshKeys(){const M=Object.keys(doc.meshMaps||{});const d=['ao','curv','height','normal','thick'].filter(k=>!M.includes(k)&&doc.maps.includes(k)&&k!=='normal');return [...M,...d];}
function msSurf(){const tri=typeof fillPosMaps==='function'&&v3.mesh&&(ui.mode==='p3d'||v3.on)?fillPosMaps():null;
  const bwn=msMeshTex('wnormal'),B={uBWN:bwn?bwn.tex:dummy,uHasBWN:{int:bwn?1:0},uSz:[doc.w,doc.h]};/* (0.97.1) the baked world normal, for every surface user */
  if(!tri)return Object.assign({uPos:dummy,uNrm:dummy,uHasPos:{int:0},uBmin:[0,0,0],uBsize:[1,1,1]},B);
  const m=v3.mesh;if(!m._bb){const p=m.pos,mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let i=0;i<p.length;i+=3)for(let j=0;j<3;j++){mn[j]=Math.min(mn[j],p[i+j]);mx[j]=Math.max(mx[j],p[i+j]);}m._bb={mn,sz:mx.map((v,j)=>v-mn[j])};}
  return Object.assign({uPos:tri.pos.tex,uNrm:tri.nrm.tex,uHasPos:{int:1},uBmin:m._bb.mn,uBsize:m._bb.sz},B);}
function msCtx(needDoc){const ctx={tmp:[],doc:{},surf:msSurf()};const dn=needDoc===false?null:msDocMap('normal',ctx);/* (0.98.9) the document's normal map is only composited for rows that read it */
  Object.assign(ctx.surf,{uDocN:dn?dn.tex:dummy,uHasDocN:{int:dn?1:0},uSz:[doc.w,doc.h],uWorld:{int:0}},pxfUniforms('uv',null));return ctx;}
/* (0.95.5, Kenn: "make them wider like Painter") edges and cavities reach further than the sharp line the curvature map marks:
   the edge and cavity parts are blurred (wider with the row's Width) and laid over the sharp ones, so wear and dirt spread
   away from an edge the way Painter's generators do, while the edge itself stays the strongest. */
/* uBoost: faint curvature maps (most baked ones barely leave mid grey) are made more sensitive, the way Painter reads them */
const FS_MSWIDE1=`uniform sampler2D uC; uniform vec2 uSz; uniform float uBoost; void main(){ float c=texture(uC,gl_FragCoord.xy/uSz).r; o=vec4(clamp((c-0.5)*2.0*uBoost,0.0,1.0),clamp((0.5-c)*2.0*uBoost,0.0,1.0),0.0,1.0); }`;
const FS_MSWIDE2=`uniform sampler2D uS; uniform sampler2D uB; uniform float uGain; void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec2 s=texelFetch(uS,p,0).rg,b=texelFetch(uB,p,0).rg;
  vec2 w=max(s,clamp(b*uGain,0.0,1.0)); o=vec4(vec3(0.5+0.5*(w.x-w.y)),1.0); }`;
let P_MSWIDE=null;
function msWideCurv(curv,p,ctx){if(!curv||p.wide===false)return curv;const w=p.width==null?.5:p.width,key=(curv.tex&&curv)?'wide:'+w:'';ctx.wide=ctx.wide||new Map();
  if(ctx.wide.has(curv)&&ctx.wide.get(curv).has(key))return ctx.wide.get(curv).get(key);
  if(!P_MSWIDE)P_MSWIDE={a:program(FS_MSWIDE1),b:program(FS_MSWIDE2)};
  const sharp=acquireD(16),blur=acquireD(16),out=acquireD(16),r=Math.max(1.5,(.01+w*.05)*Math.max(doc.w,doc.h));
  run(P_MSWIDE.a,sharp,{uC:curv.tex,uSz:[doc.w,doc.h],uBoost:1});if(!(typeof meshConnectedBlur==='function'&&meshConnectedBlur(sharp,blur,r,r)))gaussian(sharp,blur,r);/* (0.98.4) the blur walks across seams, so islands do not cut the spread */
  /* how strong this model's edges are: the 98th percentile of the spread-out edge and cavity amounts, so faint maps are brought up to the same range as strong ones */
  const gain=msWideGain(curv,blur);run(P_MSWIDE.b,out,{uS:sharp.tex,uB:blur.tex,uGain:gain});
  release(sharp);release(blur);ctx.tmp.push(out);if(!ctx.wide.has(curv))ctx.wide.set(curv,new Map());ctx.wide.get(curv).set(key,out);return out;}
const msWideGains=new WeakMap();
function msWideGain(curv,blur){const k=msWideGains.get(curv);if(k&&k.v===(curv.ver||0)&&k.w===blur.w)return k.g;
  const N=96,t=makeTarget(N,N,8,false);copyScaled(blur,t);const d=captureRegionNow(t,0,0,N,N).data;disposeTarget(t);
  /* among the texels that have any edge (or cavity) at all, the 80th percentile is brought to full strength */
  const pick=c=>{const a=[];for(let i=0;i<d.length;i+=4)if(d[i+c]>1)a.push(d[i+c]);if(a.length<8)return 0;a.sort((x,y)=>x-y);return a[Math.floor(a.length*.8)]/255;};
  const p=Math.max(pick(0),pick(1)),g=p>0?clamp(.9/p,1.5,40):3;msWideGains.set(curv,{v:curv.ver||0,w:blur.w,g});return g;}
function msCtxFree(ctx){for(const t of ctx.tmp)if(t)release(t);}
/* a row's projection uniforms: its mode and transform */
const msPx=(r,ctx)=>{const m=pxfRowMode(r);return Object.assign({},ctx.surf,pxfUniforms(m,r.p.xf),{uWorld:{int:m==='world'?1:0}});};
function msWarpEdgeMap(src,ctx,amount,scale,seed,grow,mid){
  const dst=acquireD(src.depth);
  if(!meshConnectedWarp(src,dst,amount*0.065,scale,seed,true,grow,mid)){release(dst);return null;}
  ctx.tmp.push(dst);
  return dst;
}
const FS_MSEDGEGROW=`uniform sampler2D uSrc; uniform sampler2D uPos; uniform vec2 uSize; uniform vec2 uStep;
uniform float uEdgeMid; uniform float uSurfaceLimit;
float edgeTap(vec2 uv,vec4 p){
  if(uSurfaceLimit>0.0){
    vec4 next=texture(uPos,uv);
    if(p.a<0.5||next.a<0.5||distance(p.xyz,next.xyz)>uSurfaceLimit)return 0.0;
  }
  float v=texture(uSrc,uv).r;
  return v>uEdgeMid+0.002?v:0.0;
}
void main(){
  vec2 uv=gl_FragCoord.xy/uSize;
  vec4 p=uSurfaceLimit>0.0?texture(uPos,uv):vec4(0.0);
  float edge=max(texture(uSrc,uv).r,max(edgeTap(uv+uStep,p),edgeTap(uv-uStep,p)));
  o=vec4(vec3(edge),1.0);
}`;
let msEdgeGrowProgram=null;
function msGrowEdgeMap(src,ctx,grow,mid,wrap){
  const radius=Math.max(1,Math.round(grow*Math.min(doc.w,doc.h)));
  const x=acquireD(src.depth),y=acquireD(src.depth),surf=ctx.surf;
  if(!msEdgeGrowProgram)msEdgeGrowProgram=program(FS_MSEDGEGROW);
  const U={uPos:surf.uPos,uSize:[doc.w,doc.h],uEdgeMid:mid,
    uSurfaceLimit:surf.uHasPos.int?grow*Math.max(...surf.uBsize)*1.6:0};
  // Each stride expands the already-filled band, so narrow features survive wide growth.
  withUVWrap(wrap,[src,x,y],()=>{
    for(let step=1,remaining=radius;remaining>0;step*=3){
      const d=Math.min(step,remaining);remaining-=d;
      run(msEdgeGrowProgram,x,{...U,uSrc:src.tex,uStep:[d/doc.w,0]});
      run(msEdgeGrowProgram,y,{...U,uSrc:x.tex,uStep:[0,d/doc.h]});
      src=y;
    }
  });
  release(x);ctx.tmp.push(y);
  return y;
}
const MS_AXES={up:[0,1,0],down:[0,-1,0],x:[1,0,0],'-x':[-1,0,0],z:[0,0,1],'-z':[0,0,-1]};
function msBuilderU(p){
  const values=MS_BUILDER_INPUTS.flatMap(([key],i)=>{
    const tone=p.inputTone?.[key];
    return [p[key]??(i===0?1:0),tone?.balance??0,tone?.contrast??0,tone?.invert?1:0];
  });
  return {uBuilderInputs:{v4a:new Float32Array(values)},uBuilderMix:{int:Math.max(0,MS_BUILDER_MIX.findIndex(([key])=>key===p.combine))},
    uBuilderRange:[p.positionFrom??0,p.positionTo??1],uBuilderDirection:MS_AXES[p.directionAxis||p.gradAxis]||MS_AXES.up};
}

/* one row's picture (grey, coverage in alpha): {t, pooled} or null */
function msSource(r,ctx,depth,ov,L,guard){const P=msProgs(),p=r.p,out=()=>acquireD(depth);
  if(r.kind==='paint'){const t=ov&&ov.row===r?ov.t:r.t;return t?{t,pooled:false}:null;}
  if(r.kind==='fill'){const o=out();clearTarget(o,[p.v,p.v,p.v,1]);return {t:o,pooled:true};}
  if(r.kind==='alpha'){const T=L&&L.fill&&typeof mapT==='function'?mapT(L,'base'):null,O=L&&L.fill&&L.fill.maps.opac&&L.fill.maps.opac.on&&doc.maps.includes('opac')?mapT(L,'opac'):null;
    if(!P_MSALPHA)P_MSALPHA=program(`in vec2 vUV; uniform sampler2D uT; uniform sampler2D uO; uniform int uHasT; uniform int uHasO; uniform int uNeg;
      void main(){ float a=1.0; if(uHasT==1)a=texture(uT,vUV).a; if(uHasO==1)a*=dot(texture(uO,vUV).rgb,vec3(0.299,0.587,0.114)); o=vec4(vec3(uNeg==1?1.0-a:a),1.0); }`);
    const o=out();run(P_MSALPHA,o,{uT:T&&!T.empty?T.tex:dummy,uHasT:{int:T&&!T.empty?1:0},uO:O&&!O.empty?O.tex:dummy,uHasO:{int:O&&!O.empty?1:0},uNeg:{int:p.inv?1:0}});return {t:o,pooled:true};}
  const lum=(tex,inv)=>{const o=out();run(P.src,o,Object.assign({uKind:{int:0},uT:tex,uNeg:{int:inv?1:0},uSeed:0},ctx.surf));return {t:o,pooled:true};};
  if(r.kind==='mesh'){let t=msMeshTex(p.k)||msDocMap(p.k,ctx),part0=null;
    /* (0.98.25) no separate edges / creases map (a set with only a Curvature map, like the Material Preview): take that part of the curvature */
    if(!t&&(p.k==='curvEdge'||p.k==='curvCrease')){t=msMeshTex('curv')||msMeshTex('cv:curv')||msDocMap('curv',ctx);if(t)part0=p.k==='curvEdge'?1:2;}
    if(!t)return null;
    /* (0.96.1, Kenn: "with controls … like in Painter") balance, contrast and, for curvature, which part */
    if(!P_MSMESH)P_MSMESH=program(`in vec2 vUV; uniform sampler2D uT; uniform int uPart; uniform float uBal; uniform float uCon; uniform int uNeg; uniform float uLo; uniform float uHi; uniform float uGam;
      void main(){ float v=dot(texture(uT,vUV).rgb,vec3(0.299,0.587,0.114)); if(uPart==1)v=clamp((v-0.5)*2.0,0.0,1.0); else if(uPart==2)v=clamp((0.5-v)*2.0,0.0,1.0);
        v=clamp((v-uLo)/max(1e-3,uHi-uLo),0.0,1.0); v=pow(v,uGam);
        float k=uCon>=0.0?1.0+uCon*4.0:1.0+uCon*0.95; v=clamp((v-0.5)*k+0.5+uBal*0.5,0.0,1.0); o=vec4(vec3(uNeg==1?1.0-v:v),1.0); }`);
    const curvy=/curv(?!Edge|Crease)/.test(p.k);
    /* (0.98.4, Kenn: "rework the curvature generator, use the baked map better, add the big/medium/small controls") the baked curvature
       goes through the detail bands (big / medium / small) and a width that spreads edges and cavities across seams, before the part is taken */
    if(curvy){const t1=cbGen(t,p,ctx);if(t1)t=t1;if(p.width>0&&p.wide!==false){const w=msWideCurv(t,{width:p.width,wide:true},ctx);if(w)t=w;}}
    const o=out();run(P_MSMESH,o,{uT:t.tex,uPart:{int:part0||(curvy?(p.part==='edges'?1:p.part==='cavities'?2:0):0)},uBal:p.bal||0,uCon:p.con||0,uNeg:{int:p.inv?1:0},uLo:p.lo||0,uHi:p.hi==null?1:p.hi,uGam:p.gam||1});return {t:o,pooled:true};}
  if(r.kind==='ref'){const o=r._ref&&r._ref.mask&&inDoc(r._ref)?r._ref:(allNodes(doc.root).find(n=>n.name===p.name&&n.mask&&n!==L)||null);if(!o||o===L||(guard||[]).includes(o))return null;r._ref=o;
    if(msHas(o))msUpdate(o,[...(guard||[]),L]);return lum(o.mask.target.tex,p.inv);}
  if(r.kind==='layerref'){const o=allNodes(doc.root).find(n=>n.name===p.name&&isLayer(n)&&n!==L);if(!o)return null;const k=p.map&&doc.maps.includes(p.map)?p.map:'base';
    if(o._fillLive&&o._fillLive[k])ensureMapTarget(o,k);const T=mapT(o,k);if(!T||T.empty)return null;return lum(T.tex,p.inv);}
  if(r.kind==='image'){if(!r.t)return null;if(!P_FILLIMG)P_FILLIMG=program(FS_FILLIMG);const pm=pxfRowMode(r),tri=pxfIs3D(pm)&&typeof fillPosMaps==='function'?fillPosMaps():null,o=out();
    run(P_FILLIMG,o,Object.assign({uSrc:r.t.tex,uTile:Math.max(.05,p.tile||1),uRot:(p.rot||0)*Math.PI/180,uContrast:p.contrast??0,uKeepA:{int:p.decal?1:0},uGrey:{int:1},uPos:tri?tri.pos.tex:dummy,uNrm:tri?tri.nrm.tex:dummy,uSharp:4,uHStr:1,uHeight:{int:0},uNormal:{int:0},uRep:{int:p.rep===false?0:1},uFront:{int:p.front?1:0}},
      tri?pxfUniforms(pm,p.xf):pxfUniforms('uv',pxfIs3D(pm)?null:p.xf)));
    if(p.inv){const o2=out();run(P.src,o2,Object.assign({uKind:{int:0},uT:o.tex,uNeg:{int:1},uSeed:0},ctx.surf));release(o);return {t:o2,pooled:true};}return {t:o,pooled:true};}
  if(r.kind==='id'){const M=doc.meshMaps&&doc.meshMaps.id;if(!M||!p.cols.length)return null;if(!P_IDSEL)P_IDSEL=program(FS_IDSEL);const o=out(),cols=new Float32Array(24);p.cols.slice(0,8).forEach((c,i)=>cols.set(c,i*3));
    run(P_IDSEL,o,{uId:M.tex,uSz:[o.w,o.h],uCols:{v3:cols},uN:{int:Math.min(8,p.cols.length)},uTol:p.tol,uSoft:p.soft,uInv:{int:p.inv?1:0}});return {t:o,pooled:true};}
  if(r.kind==='dir'){const o=out(),a=(p.angle||50)*Math.PI/180;run(P.src,o,Object.assign({uKind:{int:2},uDir:MS_AXES[p.axis]||[0,1,0],uA:Math.cos(a),uB:Math.max(.01,(p.soft||15)/90),uNeg:{int:p.inv?1:0},uSeed:0},ctx.surf));return {t:o,pooled:true};}
  if(r.kind==='g3d'){const o=out();g3Run(o,p,1,ctx.surf,p.inv);return {t:o,pooled:true};}
  if(r.kind==='grad'){const o=out();run(P.src,o,Object.assign({uKind:{int:3},uDir:MS_AXES[p.axis]||[0,1,0],uA:p.from||0,uB:p.to==null?1:p.to,uNeg:{int:p.inv?1:0},uSeed:0},ctx.surf));return {t:o,pooled:true};}
  if(r.kind==='volume'){const o=out();run(P.vol,o,Object.assign(msPx(r,ctx),{uVType:{int:Math.max(0,MS_VOL_TYPES.findIndex(n=>n[0]===p.type))},uScale:p.scale||4,uVInt:p.intensity??1,uVMac:p.macro??1,uVMic:p.micro??1,uVMwA:p.mwAmt||0,uVMwD:p.mwDet||2,uVUwA:p.uwAmt||0,uVUwD:p.uwDet||4,uVLvl:p.level||0,uVOct:{int:Math.max(1,Math.min(8,p.samp||5))},uNeg:{int:p.inv?1:0},uSeed:p.seed||1}));return {t:o,pooled:true};}
  if(r.kind==='noise'){const o=out();run(P.src,o,Object.assign(msPx(r,ctx),{uKind:{int:4},uType:{int:Math.max(0,MS_NOISES.findIndex(n=>n[0]===p.type))},uScale:p.scale||6,uC:p.contrast||1,uV:p.level||0,uNeg:{int:p.inv?1:0},uSeed:p.seed||1}));return {t:o,pooled:true};}
  if(r.kind==='anchor'){const A=msAnchor(p.name);if(!A)return null;const o=out(),ch=p.ch||'height',T=ch==='height'?mapT(A,'height'):mapT(A,'base');if(!T||T.empty)return null;
    run(msProgs().anc,o,{uT:T.tex,uM:A.mask&&A.mask.enabled!==false?A.mask.target.tex:dummy,uUseM:{int:A.mask&&A.mask.enabled!==false&&ch==='shape'?1:0},uCh:{int:ch==='shape'?1:0},uNeg:{int:p.inv?1:0}});return {t:o,pooled:true};}
  if(r.kind==='gen'){
    const o=out(),wear=MS_WEAR_GENS.includes(p.g),edgeMap=wear&&(msMeshTex('curvEdge')||msMeshTex('cv:curvEdge'));
    const paintDamage=MS_PAINT_DAMAGE.includes(p.g);
    const curvIn=!paintDamage&&(edgeMap||msMeshTex('curv')||msMeshTex('cv:curv')||msDocMap('curv',ctx)||msModelCurv());
    const curv0=curvIn&&typeof cbGen==='function'?cbGen(curvIn,p,ctx):curvIn;/* (0.97.27) curvature detail: big / medium / small */
    let curv=wear||p.g==='builder'?curv0:msWideCurv(typeof msEdgeShape==='function'?msEdgeShape(curv0,p,ctx,r):curv0,p,ctx);/* (0.97.24) edge controls */
    const ao=!paintDamage&&(msMeshTex('ao')||msMeshTex('cv:ao')||msDocMap('ao',ctx));
    let ac=!paintDamage&&p.anchor?msAnchorCurv(p.anchor,ctx,p.uvWrap!==false):null;
    let wearDistort=wear?Math.max(0,p.distort||0):0;
    let wearGrow=wear?clamp(p.edgeGrow||0,0,1)*0.045:0;
    const wearScale=Math.max(0.5,p.edgeDistortScale??9);
    if((wearDistort>0||wearGrow>0)&&ui.mode==='p3d'&&pxfRowMode(r)==='world'&&(curv||ac)){
      const warpedCurv=curv&&msWarpEdgeMap(curv,ctx,wearDistort,wearScale,p.seed||1,wearGrow,edgeMap?0:.5);
      const warpedAnchor=ac&&msWarpEdgeMap(ac,ctx,wearDistort,wearScale,p.seed||1,wearGrow,.5);
      if((!curv||warpedCurv)&&(!ac||warpedAnchor)){
        curv=warpedCurv;ac=warpedAnchor;wearDistort=0;wearGrow=0;
      }
    }
    if(wearGrow>0){
      if(curv)curv=msGrowEdgeMap(curv,ctx,wearGrow,edgeMap?0:.5,p.uvWrap!==false);
      if(ac)ac=msGrowEdgeMap(ac,ctx,wearGrow,.5,p.uvWrap!==false);
    }
    if(p.g==='woodWear'){
      msWoodRender(r,ctx,o,{curv,edgeMap,ao,anchor:ac,distort:wearDistort});
      return {t:o,pooled:true};
    }
    const height=p.g==='builder'&&p.heightWeight&&(msMeshTex('height')||msMeshTex('cv:height')||msDocMap('height',ctx));
    const thick=p.g==='builder'&&msMeshTex('thick'),wn=p.g==='builder'&&msMeshTex('wnormal'),pos=p.g==='builder'&&msMeshTex('position');
    const [scanId,scanAmount,scanTile,scanAngle]=wear
      ?[p.metalScan,p.metalScanAmount??.65,p.metalScanTile??2,p.metalScanAngle??0]
      :p.g==='peelingPaint'&&p.crackWidth!=null
        ?[p.peelScan,p.peelScanAmount??.65,p.peelScanTile??2,-(p.direction??0)]
        :[null,0,1,0];
    const ownScan=wear&&p.sgimg?msGrungeTex(p,'sgimg'):null;/* (0.97.20) any grunge as the scan */
    const peelOwn=p.g==='peelingPaint'&&p.pgimg?msGrungeTex(p,'pgimg'):null;
    const scan=scanAmount>0&&(wear&&p.sgimg?ownScan:peelOwn||msSurfaceScanTex(scanId));
    const cTex=wear&&p.cgimg?msGrungeTex(p,'cgimg'):null;
    /* zone grunges (edges, cavities, flat areas) */
    const zk=[['egimg','e'],['vgimg','v'],['fgimg','f']],zt=zk.map(([k])=>msGrungeTex(p,k));
    /* (0.97.24) scratches extracted from a scan picture (default for the wear generators) */
    const scrOn=wear&&(p.scratchType||'scan')==='scan'&&(p.scratchAmount??0)>0,scrT=scrOn?msGrungeTex(p,'scrimg',p.scrimg||MS_SCR_DEFAULT):null;
    if(scrT&&!scrT._gsm){scrT._gsm=true;gl.bindTexture(gl.TEXTURE_2D,scrT.tex);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);}
    const zOn=zt.some(Boolean)||!!scrT;
    let zT=null;
    if(zOn){zT=acquireD(8);
      run(P.zone,zT,Object.assign({uZ0:zt[0]?zt[0].tex:dummy,uZ1:zt[1]?zt[1].tex:dummy,uZ2:zt[2]?zt[2].tex:dummy,uZ3:scrT?scrT.tex:dummy,uSc:[p.scratchAmount??0,2.2+(p.scratchThick??1)*1.6,Math.max(.15,(p.scratchScale??34)/90),(p.scratchAngle??0)*Math.PI/180],uScT:[p.sctri?1:0,scrT?1:0,0,0],uZon:[zt[0]?1:0,zt[1]?1:0,zt[2]?1:0,0],
        uZT:zk.map(([,c])=>p[c+'tile']||1).concat(1),uZR:zk.map(([,c])=>(p[c+'rot']||0)*Math.PI/180).concat(0),uZI:zk.map(([,c])=>p[c+'inv']?1:0).concat(0),uZTri:zk.map(([,c])=>p[c+'tri']?1:0).concat(0)},msPx(r,ctx)));}
    withUVWrap(p.uvWrap!==false,[curv,ac,ao,height,thick,wn,pos],()=>run(P.gen,o,Object.assign({uG:{int:Math.max(0,MS_GENS.findIndex(g=>g[0]===p.g))},uCurv:curv?curv.tex:dummy,uHasCurv:{int:edgeMap?2:curv?1:0},uCurv2:ac?ac.tex:dummy,uHasCurv2:{int:ac?1:0},uAO:ao?ao.tex:dummy,uHasAO:{int:ao?1:0},
      uCavityProtection:p.cavityProtection??.75,
      uWearShape:[Math.max(0,p.edgeStrength??1),wearDistort,wearScale],
      uWearContact:[p.contactAmount??0,...(MS_AXES[p.contactAxis]||[0,0,0])],
      uScratch:[p.scratchAmount??0,p.scratchScale??34,(p.scratchAngle??0)*Math.PI/180,p.scratchReach??.35],uScratchT:{int:Math.max(0,MS_SCRATCH_TYPES.findIndex(([k])=>k===(p.scratchType||'scan')))},uScratchS:[p.scratchLen??1,p.scratchThick??1],
      uPeel:[p.crackWidth??-1,p.flakeLoss??0,p.edgeLift??0],
      uPeelDirection:[(p.direction??0)*Math.PI/180,p.stretch??0],
      uPeelOutput:{int:Math.max(0,MS_PEEL_OUTPUTS.findIndex(([key])=>key===p.peelOutput))},
      uZone:zT?zT.tex:dummy,uZS:[p.eamt??.7,p.vamt??.7,p.famt??.7,zT?1:0],uTri:[p.gtri?1:0,p.ctri?1:0,p.stri?1:0,p.ptri?1:0],uCTex:cTex?cTex.tex:dummy,uHasC:{int:cTex?1:0},uCTile:p.ctile||1,uCRot:(p.crot||0)*Math.PI/180,uSurfaceScan:scan?scan.tex:dummy,uSurfaceScanSettings:[scan?scanAmount:0,scanTile,scanAngle*Math.PI/180],
      uBubble:[p.sizeVariation??(p.clumping==null?-1:.82),p.clumping??.85],
      ...(p.g==='builder'?msBuilderU(p):{}),uHeight:height?height.tex:dummy,uThick:thick?thick.tex:dummy,uWorldN:wn?wn.tex:dummy,uPosition:pos?pos.tex:dummy,uHasHeight:{int:height?1:0},uHasThick:{int:thick?1:0},uHasWorldN:{int:wn?1:0},uHasPosition:{int:pos?1:0},
      uLight:[Math.sin((p.lightAz??-35)*Math.PI/180)*Math.cos((p.lightEl??45)*Math.PI/180),Math.sin((p.lightEl??45)*Math.PI/180),Math.cos((p.lightAz??-35)*Math.PI/180)*Math.cos((p.lightEl??45)*Math.PI/180),p.occlude??.25],
      uGrad:[p.gradFrom??0,p.gradTo??1,['linear','smooth','bands'].indexOf(p.gradStyle||'smooth'),p.bands??3],uAxis:MS_AXES[p.gradAxis||'up']||[0,1,0],uCenter:[p.centerX??.5,p.centerY??.5,p.centerZ??.5],
      uComic:[p.bands??3,p.dots??28,p.dotSize??.45,p.dotAngle??45],uComicMode:{int:['shade','shadow','dots'].indexOf(p.comicStyle||'shade')},
      uAmt:p.amount,uWidth:p.width,uBreak:p.breakup,uCon:p.contrast,uDist:p.distort||0,uScale:p.scale||6,uSeed:p.seed||1,uNeg:{int:p.inv?1:0},...msGrungeU(p)},msPx(r,ctx))));if(zT)release(zT);return {t:o,pooled:true};}
  return null;}
const msSurfaceScans=new Map([...TX_PAINT_SCANS,...TX_METAL_SCANS,...TX_WEAR_SCANS].map(({slug,name})=>[slug,{kind:'photo',id:slug,name}]));
function msSurfaceScanTex(slug){
  const scan=msSurfaceScans.get(slug);
  if(!scan)return null;
  txCachePin(scan);
  const t=txCacheGet('photo:'+slug);
  if(!t&&!scan.loading){
    scan.loading=txTarget(scan).then(()=>{msEpoch++;changedAll();}).catch(()=>{}).finally(()=>{scan.loading=null;});
  }
  return t;
}
/* (0.95.7) the generator's own grunge picture: loaded from Textures (cached on the graphics card); the mask is worked out
   again once it has arrived */
const MS_SCR_DEFAULT={kind:'photo',id:'grunge-scored-steel-scratches',name:'Scored steel scratches'};
function msGrungeTex(p,key,ref){const g=ref||(p&&p[key||'gimg']);if(!g||typeof txCacheGet!=='function')return null;txCachePin(g);const t=txCacheGet(g.kind+':'+g.id);if(t)return t;
  if(!g._busy){Object.defineProperty(g,'_busy',{value:true,writable:true,enumerable:false,configurable:true});
    txLoad().then(()=>{const it=fxdAllTex().find(x=>x.kind===g.kind&&x.id===g.id);return it&&txTarget(it);}).then(r=>{g._busy=false;if(r){msEpoch++;changedAll();}}).catch(()=>{g._busy=false;});}
  return null;}
function msGrungeU(p){const t=msGrungeTex(p);return {uGTex:t?t.tex:dummy,uHasG:{int:t?1:0},uGTile:p.gtile||1,uGInv:{int:p.ginv?1:0},uGRot:(p.grot||0)*Math.PI/180,uGCon:p.gcon||0,uGLev:p.glev||0};}
/* a filter row on the picture so far */
function msFilter(r,acc){const o=acquireD(acc.depth);
  if(r.own==='slope'&&r.p?.slope){FX.slopeBlur.render(acc,o,r.p.slope,{});return o;}
  if(r.own==='warp'&&typeof meshConnectedWarp==='function'&&ui.mode==='p3d'&&!window.__oldWarp){const p=r.p||{};if(meshConnectedWarp(acc,o,p.r==null?3:p.r,p.scale||6,p.seed||1))return o;}
  if(r.own==='slope'&&typeof meshConnectedSlope==='function'&&ui.mode==='p3d'&&!window.__oldWarp){const p=r.p||{};if(meshConnectedSlope(acc,o,{amt:(p.r==null?3:p.r)*3.75,steps:16,mode:0,guide:1,freq:p.scale||6,seed:p.seed||1}))return o;}
  if(r.own){const P=msProgs(),p=r.p||{};withUVWrap(p.uvWrap!==false,[acc],()=>run(P.own,o,{uSrc:acc.tex,uOwn:{int:['grow','warp','slope'].indexOf(r.own)},uR:p.r==null?3:p.r,uScale:p.scale||6,uSz:[doc.w,doc.h],uSeed:p.seed||1}));return o;}
  const F=FX[r.fx];if(!F){release(o);return null;}F.render(acc,o,r.v||fxDefaults(F),{mask:true});return o;}
/* the whole stack → a picture (pooled). ov = {row, t}: that Paint row's picture while it is being painted */
/* while a Paint row is being painted, everything under it stays the same: that part is worked out once (msPre) and each frame starts from it */
function msPreFree(M){if(M._pre){disposeTarget(M._pre.t);M._pre=null;}}
/* a row's own mask: white where unpainted (the row shows), painted black hides it, painted white shows it */
const FS_MSRMK=`uniform sampler2D uS; uniform sampler2D uM; void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec4 s=texelFetch(uS,p,0); vec4 m=texelFetch(uM,p,0); float cov=clamp(m.a,0.0,1.0); float v=cov>1e-5?m.r/cov:1.0; o=s*mix(1.0,clamp(v,0.0,1.0),cov); }`;
/* (0.98.9, Kenn: "set up the masks like Marmoset") the stack is one flat list, but a row can sit INSIDE a folder (par = the folder's id) or INSIDE another row's own mask
   stack (mkOf = that row's id); both nest as deep as you like. Old files marked a row's single paint mask with p.forRow: that still reads as mkOf. */
const msKeyOf=r=>r.mkOf?'m:'+r.mkOf:r.par?'f:'+r.par:(r.p&&r.p.forRow?'m:'+r.p.forRow:'root');
const msIsRowMask=r=>msKeyOf(r)[0]==='m';
const msIn=(S,key)=>S.filter(r=>msKeyOf(r)===key);
const msMaskRowsOf=(S,r)=>msIn(S,'m:'+r.id);
const msRowMaskOf=(S,r)=>msMaskRowsOf(S,r)[0]||null;
/* the row at the top level that holds this one (a painted row inside a folder or a mask redoes its holder) */
function msTopOf(S,row){let g=0;while(row&&msKeyOf(row)!=='root'&&g++<64){const k=msKeyOf(row);const up=S.find(x=>x.id===k.slice(2));if(!up)break;row=up;}return row;}
/* every row that lives inside this one (folder children and mask rows, all the way down) */
function msInside(S,id){const out=[],ids=new Set([id]);let grew=true;while(grew){grew=false;for(const r of S){if(ids.has(r.id))continue;const k=msKeyOf(r);if(k!=='root'&&ids.has(k.slice(2))){ids.add(r.id);out.push(r);grew=true;}}}return out;}
function msSetBox(row,c){delete row.mkOf;delete row.par;if(row.p&&row.p.forRow)delete row.p.forRow;if(c&&c.mkOf)row.mkOf=c.mkOf;else if(c&&c.par)row.par=c.par;}
const msBoxOf=r=>r.mkOf||(r.p&&r.p.forRow)?{mkOf:r.mkOf||r.p.forRow}:r.par?{par:r.par}:null;
function msAddRowMask(L,rowId,black){if(!msHas(L))return null;let comp=null;
  msRecord(L,'Add a mask to the row',()=>{const S=L.mask.stack,par=S.find(r=>r.id===rowId);if(!par||msMaskRowsOf(S,par).length)return false;
    comp=msNewPaintRow(L);comp.mkOf=rowId;comp.name='Mask of '+msRowTitle(par);if(black)clearTarget(comp.t,[0,0,0,1]);S.splice(S.indexOf(par)+1,0,comp);L.mask._rows.add(comp);});
  if(comp){ui.msSel={L,where:'m',id:comp.id};L.editMask=true;renderLayers();if(typeof renderMatEd==='function')renderMatEd(true);}return comp;}
function msRemoveRowMask(L,rowId){msRecord(L,'Delete the row\u2019s mask',()=>{const S=L.mask.stack,gone=new Set(msMaskRowsOf(S,S.find(r=>r.id===rowId)||{id:'-'}).flatMap(r=>[r,...msInside(S,r.id)]));if(!gone.size)return false;L.mask.stack=S.filter(r=>!gone.has(r));if(L.mask.stack.length===0)L.mask.stack=[];});}
/* a folder around a row (the row keeps its place) */
function msGroupRow(L,rowId){let f=null;msRecord(L,'Group into a folder',()=>{const S=L.mask.stack,r=S.find(x=>x.id===rowId);if(!r)return false;f=msRow('folder',{name:'Folder'});msSetBox(f,msBoxOf(r));S.splice(S.indexOf(r),0,f);msSetBox(r,{par:f.id});});
  if(f){ui.msSel={L,where:'m',id:f.id};renderLayers();}return f;}
function msUngroupRow(L,rowId){msRecord(L,'Take out of the folder',()=>{const S=L.mask.stack,r=S.find(x=>x.id===rowId),f=r&&r.par&&S.find(x=>x.id===r.par);if(!r||!f)return false;msSetBox(r,msBoxOf(f));const i=S.indexOf(r);S.splice(i,1);S.splice(S.indexOf(f)+1,0,r);});}
function msIntoFolder(L,rowId,folderId){msRecord(L,'Move into a folder',()=>{const S=L.mask.stack,r=S.find(x=>x.id===rowId),f=S.find(x=>x.id===folderId);if(!r||!f||f.kind!=='folder'||r===f||msInside(S,r.id).includes(f))return false;msSetBox(r,{par:f.id});});}
function msEval(L,ov,guard){const M=L.mask,S=M.stack,d=M.target.depth;
  const ctx=S.some(r=>r.on!==false&&!['paint','fill','filter','alpha','id','anchor'].includes(r.kind))?msCtx(S.some(r=>r.on!==false&&!['paint','fill','filter','alpha','id','anchor','noise','volume','image','mesh','ref','grad','folder','layerref'].includes(r.kind))):{tmp:[]};
  let acc=acquireD(d);clearTarget(acc,[0,0,0,1]);
  let from=0;
  const prow=ov&&ov.row?msTopOf(S,ov.row):null;/* (0.98.6) painting a row inside a folder or a mask redoes the row that holds it */
  if(!ov||!ov.row)msPreFree(M);
  else if(ov.upTo==null){const idx=S.indexOf(prow);
    if(idx>1){const key=msKey(L)+'|'+idx;
      if(!M._pre||M._pre.key!==key||M._pre.t.depth!==d){msPreFree(M);const pre=msEval(L,{row:S[idx],t:null,upTo:idx},guard);M._pre={key,t:makeTarget(doc.w,doc.h,d)};blit(pre,M._pre.t,0,0,doc.w,doc.h,0,0);release(pre);}
      blit(M._pre.t,acc,0,0,doc.w,doc.h,0,0);from=idx;}}
  try{acc=msRun(L,S,'root',acc,ctx,d,ov,guard,from,ov?ov.upTo:null);}
  finally{msCtxFree(ctx);}
  return acc;}
/* one container of rows (the top level, a folder, or a row's own mask), blended in order onto acc */
function msRun(L,S,key,acc,ctx,d,ov,guard,from,upTo){const P=msProgs();
  for(let ri=from||0;ri<S.length;ri++){const r=S[ri];if(upTo!=null&&ri>=upTo)break;if(r.on===false||msKeyOf(r)!==key)continue;let s=null;
    if(r.kind==='folder'){const init=acquireD(d);clearTarget(init,[0,0,0,1]);s={t:msRun(L,S,'f:'+r.id,init,ctx,d,ov,guard),pooled:true};}
    else if(r.kind==='filter'){const f=msFilter(r,acc);if(!f)continue;s={t:f,pooled:true};}
    else if(r.kind==='gen'&&msWeatherKind(r.p.g))s=msWeatherSource(r,ctx,d,L,guard,acc);
    else s=msSource(r,ctx,d,ov,L,guard);
    if(!s)continue;
    /* the row's own mask: its rows, evaluated from white, multiply the row's picture */
    if(msMaskRowsOf(S,r).some(x=>x.on!==false)){const init=acquireD(d);clearTarget(init,[1,1,1,1]);const mres=msRun(L,S,'m:'+r.id,init,ctx,d,ov,guard);
      if(!P.rmk)P.rmk=program(FS_MSRMK);const o2=acquireD(d);run(P.rmk,o2,{uS:s.t.tex,uM:mres.tex});release(mres);if(s.pooled)release(s.t);s={t:o2,pooled:true};}
    const o=acquireD(d);run(P.blend,o,{uA:acc.tex,uB:s.t.tex,uMode:{int:msModeIx(r.mode)},uOp:r.op==null?1:r.op});if(s.pooled)release(s.t);release(acc);acc=o;}
  return acc;}
/* keep L.mask.target up to date: redone when the rows, the layer, the mesh maps or the model change */
function msKey(L){const M=doc.meshMaps||{};return [L.lookVer||0,JSON.stringify(L.mask.stack,(k,x)=>k==='t'||k[0]==='_'?undefined:x),Object.keys(M).map(k=>k+(M[k].tex?1:0)).join(),doc.w,doc.h,
  v3.mesh&&(ui.mode==='p3d'||v3.on)?v3.mesh.name+v3.mesh.idx.length+(typeof p3Range==='function'&&ui.mode==='p3d'?p3Range().start:0):'',msEpoch,msUsesDoc(L)?msDocVer:'',L.mask.stack.some(r=>r.kind==='anchor'||(r.kind==='gen'&&r.p.anchor))?L.mask.stack.map(r=>{const A=msAnchor(r.kind==='anchor'?r.p.name:r.p.anchor);return A?A.lookVer||0:'';}).join(':'):'',(L.mask.stack.find(r=>r.kind==='ref'||r.kind==='layerref')?allNodes(doc.root).map(n=>n.mask&&n.mask._key?n.lookVer:'').join(','):'')].join('|');}
let msEpoch=0;let P_MSMESH=null;let P_MSALPHA=null;
function msUpdate(L,guard){if(!msHas(L))return;const k=msKey(L);if(L.mask._key===k)return;L.mask._key=k;const r=msEval(L,null,guard);blit(r,L.mask.target,0,0,doc.w,doc.h,0,0);release(r);if(L.mask.thumb)thumbQ.add(L);}
function msUpdateAll(){for(const n of allNodes(doc.root))if(msHas(n))msUpdate(n);}

/* ---- turning a plain mask into a stack, adding and removing rows (each one undo step) ---- */
function msSnap(L){const M=L.mask;return {mask:M,target:M?M.target:null,stack:M&&M.stack?M.stack.map(r=>({r,d:JSON.stringify(r,function(k,x){return (this===r&&k==='t')||k[0]==='_'?undefined:x;})})):null,cfx:(L.cfx||[]).map(r=>({r,d:JSON.stringify(r,(k,x)=>k[0]==='_'?undefined:x)}))};}
function msRestore(L,s){if(L.live&&!lm.on)return;L.mask=s.mask;if(s.mask){s.mask.target=s.target;s.mask.stack=s.stack?s.stack.map(x=>Object.assign(x.r,JSON.parse(x.d),{t:x.r.t})):null;s.mask._key=null;}
  L.cfx=s.cfx.map(x=>Object.assign(x.r,JSON.parse(x.d)));L.lookVer=(L.lookVer||0)+1;if(L.live&&typeof liveMaskSync==='function')liveMaskSync();}
function msRecord(L,label,fn){const b=msSnap(L);if(fn()===false)return false;const a=msSnap(L);
  pushUndo({label,refs:[L],masks:[b.mask,a.mask].filter(Boolean),undo(){msRestore(L,b);},redo(){msRestore(L,a);}});if(L.mask)L.mask._key=null;changed(L);return true;}
/* a plain mask becomes a stack: its picture is the first Paint row */
function msMakeStack(L){const M=L.mask;if(!M||M.stack)return;const t=M.target;M.target=makeTarget(doc.w,doc.h,t.depth);blit(t,M.target,0,0,doc.w,doc.h,0,0);
  M.stack=[msRow('paint',{t,name:'Paint'})];M._rows=M._rows||new Set();M._rows.add(M.stack[0]);M._key=null;}
/* a new, empty Paint row (transparent: it changes nothing until painted) */
function msNewPaintRow(L){const r=msRow('paint',{name:'Paint'});r.t=makeTarget(doc.w,doc.h,L.mask.target.depth);clearTarget(r.t,[0,0,0,0]);(L.mask._rows||(L.mask._rows=new Set())).add(r);return r;}
/* add a row to the mask (making the mask, or the stack, when there is none): above the selected row, else on top */
function msAdd(L,kind,o,label,initialMask){if(!isLayer(L)&&!(L&&L.type==='group'))return null;let row=null;L.fxFold=false;/* (0.97.1) a new row shows */
  msRecord(L,label||('Add '+(o&&o.fx&&FX[o.fx]?FX[o.fx].title:o&&o.own?MS_OWN_FILTERS[o.own]:MS_KINDS[kind].title).toLowerCase()+' to the mask'),()=>{
    if(!L.mask){
      L.mask=makeMask(initialMask??(kind==='paint'?1:0));
      if(initialMask===undefined){L.mask.stack=[];L.mask._rows=new Set();}
    }
    msMakeStack(L);
    row=kind==='paint'?msNewPaintRow(L):msRow(kind,o);if(kind==='paint'&&o)Object.assign(row,o,{t:row.t});
    if(kind==='filter'&&row.fx&&!row.v&&FX[row.fx])row.v=fxDefaults(FX[row.fx]);
    /* a new row goes next to the selected one, in its folder or its own mask; a folder that is selected takes it inside */
    const S=L.mask.stack,selR=ui.msSel&&ui.msSel.L===L&&ui.msSel.where==='m'?S.find(x=>x.id===ui.msSel.id):null;
    if(selR){if(selR.kind==='folder')msSetBox(row,{par:selR.id});else msSetBox(row,msBoxOf(selR));S.splice(S.indexOf(selR)+1,0,row);}else S.push(row);
    (L.mask._rows||(L.mask._rows=new Set())).add(row);L.editMask=true;});
  if(row)msSelect(L,'m',row.id);return row;}
function msRemove(L,where,id){msRecord(L,'Delete '+(where==='m'?'mask':'effect')+' row',()=>{const S=where==='m'?L.mask.stack:L.cfx;const i=S.findIndex(r=>r.id===id);if(i<0)return false;const gone=where==='m'?new Set([S[i],...msInside(S,id)]):new Set([S[i]]);if(where==='m')L.mask.stack=S.filter(r=>!gone.has(r));else L.cfx=S.filter(r=>!gone.has(r));});
  if(ui.msSel&&ui.msSel.id===id)ui.msSel=null;renderMatEd(true);}
/* dragging a row onto another: in the same folder or mask it takes that place; onto a folder from outside it goes inside; onto a row elsewhere it joins that row's folder or mask */
function msDropRow(L,id,targetId){msRecord(L,'Move row',()=>{const S=L.mask.stack,r=S.find(x=>x.id===id),t=S.find(x=>x.id===targetId);if(!r||!t||r===t||msInside(S,r.id).includes(t))return false;
  if(msKeyOf(t)!==msKeyOf(r)){if(t.kind==='folder')msSetBox(r,{par:t.id});else msSetBox(r,msBoxOf(t));}
  S.splice(S.indexOf(r),1);S.splice(Math.max(0,S.indexOf(t)),0,r);});}
function msMove(L,where,id,to){msRecord(L,'Move row',()=>{const S=where==='m'?L.mask.stack:L.cfx;const i=S.findIndex(r=>r.id===id);if(i<0)return false;const [r]=S.splice(i,1);S.splice(clamp(to,0,S.length),0,r);});}
/* Flatten mask: keep the result, drop the rows */
function msFlatten(L){if(!msHas(L))return;msUpdate(L);msRecord(L,'Flatten mask',()=>{L.mask.stack=null;});}
/* content effects: filters on the layer's own maps */
function cfxAdd(L,fx,maps='all'){if(!isLayer(L))return null;let row=null;
  msRecord(L,'Add '+(FX[fx]?FX[fx].title:'effect').toLowerCase()+' to “'+L.name+'”',()=>{row=msRow('filter',{fx,v:fxDefaults(FX[fx]),maps});L.cfx=L.cfx||[];L.cfx.push(row);L.editMask=false;});
  if(row){L.fxFold=false;msSelect(L,'c',row.id);}return row;}
/* the selected row (it shows in Properties; painting goes into a selected Paint row) */
function msSelect(L,where,id){ui.msSel={L,where,id};if(where==='m'){L.editMask=true;}if(doc.active!==L){selectOnly(L);}renderLayers();if(typeof showPanel==='function')showPanel('matEd');renderMatEd(true);requestRender(true);}
function msRowOf(sel){if(!sel||!sel.L)return null;const S=sel.where==='m'?(sel.L.mask&&sel.L.mask.stack):sel.L.cfx;return S?S.find(r=>r.id===sel.id)||null:null;}
/* where painting on a stacked mask goes: the selected Paint row, else the top Paint row, else a new one on top */
function msPaintRow(L){const S=L.mask.stack,cur=msRowOf(ui.msSel);if(cur&&cur.kind==='paint'&&ui.msSel.L===L&&S.includes(cur))return cur;
  for(let i=S.length-1;i>=0;i--)if(S[i].kind==='paint'&&S[i].on!==false&&msKeyOf(S[i])==='root')return S[i];
  const r=msNewPaintRow(L);S.push(r);ui.msSel={L,where:'m',id:r.id};renderLayers();return r;}

/* ---- content effects in compositing ---- */
const cfxOn=(n,k)=>!!(n.cfx&&n.cfx.some(r=>r.on!==false&&r.kind==='filter'&&cfxMaps(r,k)));
const cfxMaps=(r,k)=>r.maps==='all'?k!=='normal':Array.isArray(r.maps)?r.maps.includes(k):k==='base';
/* (0.29) the layer's effects are worked out once and kept: painting on another layer, or the view changing, no longer redoes a slow
   filter (oil paint, painterly…) every frame. mode 'live' = the layer itself is being painted: the last result stands until the stroke ends;
   mode 'off' = a preview is on the layer, so nothing is kept. */
function cfxKey(n,k,src){const hp=n.cfx.some(r=>r.fx==='handPaint');return [n.lookVer||0,k,src.depth,doc.w,doc.h,JSON.stringify(n.cfx,(a,x)=>a==='t'||a[0]==='_'?undefined:x),hp?(typeof msEpoch!=='undefined'?msEpoch:0)+':'+(typeof v3!=='undefined'&&v3.mesh&&v3.mesh.idx?v3.mesh.idx.length:0)+':'+Object.keys(doc.meshMaps||{}).join(','):''].join('|');}
function cfxDrop(n){const c=n&&n._cxc;if(c){for(const k in c)if(c[k].t)disposeTarget(c[k].t);n._cxc=null;}}
function cfxApply(n,src,k,mode){const key=mode==='off'?null:cfxKey(n,k,src),c=n._cxc&&n._cxc[k];
  if(c&&c.t&&c.t.w===doc.w&&c.t.h===doc.h&&c.t.depth===src.depth&&(mode==='live'||c.key===key)){const o=acquireD(src.depth);blit(c.t,o,0,0,doc.w,doc.h,0,0);return o;}
  let cur=src;
  for(const r of n.cfx){if(r.on===false||r.kind!=='filter'||!cfxMaps(r,k))continue;const F=FX[r.fx];if(!F)continue;const o=acquireD(src.depth);F.render(cur,o,r.v||fxDefaults(F),{k,layer:n});
    let res=o;if((r.op==null?1:r.op)<.999){res=acquireD(src.depth);run(P.mix,res,{uA:cur.tex,uB:o.tex,uT:r.op,uM:dummy,uUseM:false});release(o);}
    if(cur!==src)release(cur);cur=res;}
  if(key&&cur!==src&&mode!=='live'){n._cxc=n._cxc||{};let e=n._cxc[k];if(!e||!e.t||e.t.w!==doc.w||e.t.h!==doc.h||e.t.depth!==src.depth){if(e&&e.t)disposeTarget(e.t);e=n._cxc[k]={t:makeTarget(doc.w,doc.h,src.depth)};}blit(cur,e.t,0,0,doc.w,doc.h,0,0);e.key=key;}
  return cur;}

/* ---- files: rows as settings, Paint rows and pictures as images ---- */
async function msEncode(L,put,putRaw){const out={};if(msHas(L)){out.stack=[];for(const r of L.mask.stack){const d=JSON.parse(JSON.stringify(r,function(k,x){return (this===r&&k==='t')||k[0]==='_'?undefined:x;}));/* only the row's own picture (t) is left out: a projection's translation is also called t */
    if(r.t){if(r.kind==='image')d.pic=await putRaw(r.t);else d.img=await put(r.t,true);}out.stack.push(d);}}
  if(L.cfx&&L.cfx.length)out.cfx=L.cfx.map(r=>JSON.parse(JSON.stringify(r,(k,x)=>k[0]==='_'?undefined:x)));return out;}
async function msDecode(n,o,img,getRaw){if(o.cfx)n.cfx=o.cfx.map(r=>Object.assign(msRow('filter'),r,{id:'r'+(++msSeq)}));
  if(o.mstack&&n.mask){n.mask.stack=[];n.mask._rows=new Set();for(const d of o.mstack){const r=Object.assign(msRow(d.kind),d,{id:'r'+(++msSeq)});delete r.img;
    delete r.pic;if(d.img){r.t=makeTarget(doc.w,doc.h,d.img.d||8);clearTarget(r.t,[0,0,0,0]);await img(d.img,r.t);}else if(d.pic)r.t=await getRaw(d.pic);
    n.mask.stack.push(r);n.mask._rows.add(r);}n.mask._key=null;}}
/* every picture a mask holds, for freeing */
function maskDispose(m){if(!m)return;msPreFree(m);disposeTarget(m.target);if(m._rows)for(const r of m._rows)if(r.t)disposeTarget(r.t);m._rows=null;}

/* changing a row's settings: live, and one undo step once you pause (or do something else) */
const msEd={L:null,snap:null,timer:0,label:''};
function msEdit(L,row,fn,label){if(msEd.L!==L||!msEd.snap){msCommit();msEd.L=L;msEd.snap=msSnap(L);msEd.label=label||('Change '+msRowTitle(row).toLowerCase());}
  fn(row);if(L.mask)L.mask._key=null;L.lookVer=(L.lookVer||0)+1;requestRender(true);v3.dirty=true;clearTimeout(msEd.timer);msEd.timer=setTimeout(msCommit,700);if(L.live&&typeof liveMaskSync==='function')liveMaskSync();}
function msCommit(){clearTimeout(msEd.timer);msEd.timer=0;const L=msEd.L,b=msEd.snap;msEd.snap=null;if(!L||!b)return;const a=msSnap(L);
  if(JSON.stringify(a.stack&&a.stack.map(x=>x.d))===JSON.stringify(b.stack&&b.stack.map(x=>x.d))&&JSON.stringify(a.cfx.map(x=>x.d))===JSON.stringify(b.cfx.map(x=>x.d)))return;
  pushUndo({label:msEd.label,refs:[L],masks:[a.mask].filter(Boolean),undo(){msRestore(L,b);},redo(){msRestore(L,a);}});}

function msGenDefaults(g){
  const base={...MS_KINDS.gen.p(),g};
  if(g==='woodWear')return {...base,...msWoodDefaults()};
  if(msWeatherKind(g))return {...base,...msWeatherDefaults(g)};
  if(g==='metalWear')return {...base,amount:.65,width:.55,breakup:.28,contrast:2,cavityProtection:.75,distort:.3,edgeStrength:1.25,edgeGrow:0,edgeDistortScale:9,
    scratchAmount:.24,scratchScale:34,scratchAngle:18,scratchReach:.36,
    metalScan:'metal-gouged-iron-scan',metalScanAmount:.7,metalScanTile:2,metalScanAngle:0};
  if(g==='useWear')return {...msGenDefaults('metalWear'),g,amount:.72,width:.54,edgeStrength:.85,edgeGrow:.28,distort:.25,
    contactAmount:.72,contactAxis:'',scale:5,breakup:.18,scratchAmount:.16,scratchReach:.48,
    metalScan:'grunge-scuffed-steel',metalScanAmount:.6,metalScanTile:2};
  if(g==='peelingPaint')return {...base,...MS_PEEL_PRESETS[0][2],peelPreset:MS_PEEL_PRESETS[0][0],peelOutput:'damage'};
  if(g==='paintBubbles')return {...base,amount:.62,width:.5,breakup:.1,contrast:1.1,scale:21,distort:.17,sizeVariation:.82,clumping:.85};
  if(g==='builder')return {...base,amount:.5,width:.25,breakup:.2,contrast:1,edgeWeight:1,cavityWeight:0,aoWeight:0,directionWeight:0,positionWeight:0,heightWeight:0,thicknessWeight:0,gradAxis:'up',positionFrom:0,positionTo:1};
  if(['light','linear','radial','comic'].includes(g))return {...base,amount:.5,width:.25,breakup:0,contrast:1,lightAz:-35,lightEl:45,occlude:.25,gradAxis:'up',gradFrom:0,gradTo:1,gradStyle:'smooth',centerX:.5,centerY:.5,centerZ:.5,bands:3,dots:28,dotSize:.45,dotAngle:45,comicStyle:'shade'};
  return base;
}
/* (0.58) the mask shaders are big: compile them while the app is idle after start-up, not when the first smart mask is added */
(typeof requestIdleCallback==='function'?(f=>requestIdleCallback(f,{timeout:12000})):(f=>setTimeout(f,6000)))(()=>{try{if(!stroke&&!xf)msProgs();}catch(e){}
  progLater(MS_GENS.map((g,i)=>()=>msProgs().gen.pick({uG:{int:i}})));});

/* A dropped texture stays editable as a picture row; adding it is one undo step. */
function msAddImageTarget(L,t,name){
  matFlush();const r=msAdd(L,'image',{t,p:Object.assign(MS_KINDS.image.p(),{name})},'Add '+name+' to the mask');
  if(!r){disposeTarget(t);return null;}L.fxFold=false;msSelect(L,'m',r.id);renderLayers();renderMatEd(true);requestRender(true);return r;
}

/* (0.97.11, Kenn) "Fill white / Fill black" in the mask menus clears the mask itself (its Paint row, or the selection) instead of adding a Fill row:
   a layer with no mask gets a plain white (reveal all) or black (hide all) one */
function maskFillTo(L,v){if(!L)return;if(!L.mask){if(doc.active!==L)selectOnly(L);cmdAddMask(v?1:0);renderLayers();return;}
  /* (0.97.24, Kenn) Fill black / Fill white act like Clear mask: the whole mask, its effect rows included, becomes plain black or white */
  if(doc.active!==L)selectOnly(L);const old=L.mask,next=makeMask(v?1:0),edit=L.editMask,view=ui.viewMask;next.enabled=old.enabled;
  const r={label:v?'Fill mask white':'Fill mask black',refs:[L],masks:[old,next],undo(){L.mask=old;L.editMask=edit;ui.viewMask=view;ui.msSel=null;},redo(){L.mask=next;L.editMask=true;ui.msSel=null;}};
  r.redo();pushUndo(r);changed(L);renderLayers();renderMatEd&&renderMatEd(true);toast(v?'Mask filled white: everything shows.':'Mask filled black: everything is hidden. Paint white to reveal.');}

/* (0.98.6, Kenn: "move a mask, filter, paint or fill from one layer to another, like Marmoset") the row (and its own mask) goes to the top of
   another layer's mask or effects: one undo step covering both layers */
function msMoveRowToLayer(src,where,id,dst){if(!src||!dst||src===dst)return false;const S0=where==='m'?(src.mask&&src.mask.stack):src.cfx;const r=S0&&S0.find(x=>x.id===id);if(!r)return false;
  if(where==='m'&&!isLayer(dst)&&dst.type!=='group'){toast('Pick a layer or a group.');return false;}
  const from=hist.undo.length,moved=where==='m'?[r,...msInside(S0,r.id)]:[r],gone=new Set(moved);
  const ok=msRecord(src,'Move row to another layer',()=>{const i=S0.indexOf(r);if(i<0)return false;const keep=S0.filter(x=>!gone.has(x));if(where==='m'){src.mask.stack=keep;if(src.mask._rows)for(const x of moved)src.mask._rows.delete(x);}else src.cfx=keep;});
  if(!ok)return false;
  msRecord(dst,'Move row to another layer',()=>{if(where==='m'){if(!dst.mask){dst.mask=makeMask(0);dst.mask.stack=[];dst.mask._rows=new Set();}msMakeStack(dst);msSetBox(r,null);dst.mask.stack.push(...moved);(dst.mask._rows||(dst.mask._rows=new Set()));for(const x of moved)dst.mask._rows.add(x);dst.editMask=true;}
    else{dst.cfx=dst.cfx||[];dst.cfx.push(r);}dst.fxFold=false;});
  undoMerge(from,'Move row to another layer');selectOnly(dst);dst.editMask=where==='m';ui.msSel={L:dst,where,id:r.id};renderLayers();if(typeof renderMatEd==='function')renderMatEd(true);return true;}
