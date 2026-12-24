/* ================= Fill (material) layers =================
   Like Substance Painter's fill layers: one layer that fills every map it has switched on (base colour,
   roughness, metallic, height, normal, emissive, opacity…) with a value or colour, or with an image. Images are
   laid out by the UVs (tiled, turned) or triplanar: projected from the three axes of the model and blended, so
   there are no seams. Height images make bump detail (the normal follows the height), with a strength. What shows
   is decided by the mask, so painting on a fill layer paints its mask. The layer stays live: double-click it to
   change the material. L.fill = {maps:{k:{on,src,c,v,tile,rot,name}},proj,triSharp,hStr,name};
   the chosen images are L._fillImg[k] (kept in .gouache files). */
/* projections (0.23.1): 0 UV (uUvM: offset/turn/scale), 1 triplanar, 2 planar, 3 spherical; uInv takes a world position
   into the projection's own space (its offset, rotation and scale) */
/* (0.97.30, per-tile UDIM sizes) canvas UV → the same point in the plain grid of UV tiles, so UV patterns repeat once per tile
   whatever size each tile has (uniforms from udimGU in view3d/udim-atlas.js; uUdN 0 = unchanged) */
const UDIM_GLSL=`
#ifndef UDIM_G
#define UDIM_G
uniform int uUdN; uniform vec4 uUdP[32]; uniform vec4 uUdG[32];
vec2 udimG(vec2 uv){ for(int i=0;i<32;i++){ if(i>=uUdN) break; vec4 r=uUdP[i]; vec2 l=(uv-r.xy)/r.zw;
    if(l.x>=0.0&&l.y>=0.0&&l.x<1.0&&l.y<1.0){ vec4 g=uUdG[i]; return g.xy+l*g.zw; } } return uv; }
#endif
`;
const FS_FILLIMG=UDIM_GLSL+`uniform sampler2D uSrc; uniform vec2 uUdimT; uniform float uTile; uniform float uRot; uniform float uUvRot; uniform float uContrast; uniform int uGrey; uniform int uProj; uniform sampler2D uPos; uniform sampler2D uNrm; uniform sampler2D uTan;
uniform float uSharp; uniform float uHStr; uniform int uHeight; uniform int uNormal; uniform mat4 uInv; uniform mat3 uNrmInv; uniform mat3 uUvM; uniform int uRep; uniform int uFront; uniform int uKeepA; uniform vec4 uCyl; uniform float uCrop; uniform sampler2D uWarp; uniform vec4 uWarpD; uniform int uNearest; in vec2 vUV;
bool wrapOut(vec2 t){ if(uCyl.w<0.5) return false; if(uCyl.w<1.5) return t.x<0.0||t.x>1.0||t.y<0.0||t.y>1.0; if(uCyl.w<2.5) return t.y<0.0||t.y>1.0; return t.x<0.0||t.x>1.0; }
vec2 nearestUV(vec2 t){ vec2 sz=vec2(textureSize(uSrc,0)); return (floor(t*sz)+0.5)/sz; }
uniform int uOneCh; uniform int uPick;
/* (0.98.3, Kenn) a grey channel can read any channel of a picture (a mix map): 1 red, 2 green, 3 blue, 4 alpha, 5 brightness */
vec4 monoX(vec4 v){ if(uPick>0){ vec3 c=v.a>1e-6?v.rgb/v.a:vec3(0.0); float g=uPick==1?c.r:uPick==2?c.g:uPick==3?c.b:uPick==4?v.a:dot(c,vec3(0.2126,0.7152,0.0722)); return vec4(vec3(g),1.0); } return uOneCh==1?vec4(v.rrr,1.0):v; }/* (0.95.2) a one-channel grey picture */
vec4 samp(vec2 t){ float c=cos(uRot),s=sin(uRot); t=mat2(c,s,-s,c)*(t-0.5)+0.5; if(uNearest==1) return monoX(textureLod(uSrc,nearestUV(t),0.0)); return monoX(texture(uSrc,t)); }
vec4 sampL(vec2 t){ float c=cos(uRot),s=sin(uRot); t=mat2(c,s,-s,c)*(t-0.5)+0.5; if(uNearest==1) t=nearestUV(t); return monoX(textureLod(uSrc,t,0.0)); }
vec2 fillSlope(vec4 sampleN){
  if(sampleN.a<=1e-6)return vec2(0.0);
  vec3 n=clamp((sampleN.rgb/sampleN.a-0.5)*(1.0+uContrast)+0.5,0.0,1.0)*2.0-1.0;
  // Red points along +U. Green points toward the top of the image, opposite +V.
  float c=cos(uRot),s=sin(uRot);
  return mat2(c,-s,s,c)*vec2(n.x,-n.y)/max(n.z,0.08);
}
vec3 fillProjectedNormal(ivec2 q,vec3 N,vec3 slope){
  mat3 m=transpose(mat3(uInv));
  vec3 worldSlope=mat3(normalize(m[0]),normalize(m[1]),normalize(m[2]))*slope;
  vec4 tn=texelFetch(uTan,q,0);
  vec3 t=tn.xyz-N*dot(N,tn.xyz);
  if(!(dot(t,t)>1e-8))return vec3(0.5,0.5,1.0);
  vec3 T=normalize(t),B=cross(N,T)*(tn.w<0.0?-1.0:1.0);
  // Keep the unperturbed surface normal, even where several projections meet.
  return normalize(vec3(dot(worldSlope,T),dot(worldSlope,B),1.0))*0.5+0.5;
}
void main(){ vec4 s; float coverage=1.0;
  if(uProj>=1){ ivec2 q=ivec2(gl_FragCoord.xy); vec4 P=texelFetch(uPos,q,0); if(P.a<0.5){ o=vec4(0.0); return; }
    vec3 L=(uInv*vec4(P.xyz,1.0)).xyz;
    vec3 Nworld=normalize(texelFetch(uNrm,q,0).xyz+1e-5),N=normalize(uNrmInv*Nworld+1e-5);
    if(uProj==1){ vec3 w=pow(abs(N),vec3(uSharp)); w/=max(w.x+w.y+w.z,1e-5); vec3 p=L*uTile*0.5;
      vec4 x=samp(p.zy),y=samp(p.xz),z=samp(p.xy);
      s=x*w.x+y*w.y+z*w.z;
      if(uNormal==1){
        vec2 sx=fillSlope(x),sy=fillSlope(y),sz=fillSlope(z);
        vec3 slope=vec3(0.0,sx.y,sx.x)*w.x+vec3(sy.x,0.0,sy.y)*w.y+vec3(sz,0.0)*w.z;
        float a=uKeepA==1?s.a:1.0;
        o=vec4(fillProjectedNormal(q,Nworld,slope)*a,a); return;
      }}
    else if(uProj==2){ vec2 t=vec2(L.x*0.5+0.5,0.5-L.y*0.5); if(uKeepA==1&&abs(L.z)>1.0){ o=vec4(0.0); return; }
      if(uFront==1){ vec3 Nl=normalize(mat3(uInv)*texelFetch(uNrm,q,0).xyz+1e-5); if(uKeepA==1?abs(Nl.z)<0.5:Nl.z<0.15){ o=vec4(0.0); return; } }/* decals: the model's stored normals may point either way, the thin slab above keeps a sticker to the surface under it */ if(uRep==0&&(t.x<0.0||t.y<0.0||t.x>1.0||t.y>1.0)){ o=vec4(0.0); return; } if(wrapOut(t*uTile)||(uCrop>0.5&&(abs(L.x)>1.0||abs(L.y)>1.0))){ o=vec4(0.0); return; } s=samp(t*uTile); }
    else if(uProj==5){ if(abs(L.z)>uWarpD.x){ o=vec4(0.0); return; }
      if(uFront==1){ vec3 Nl=normalize(mat3(uInv)*texelFetch(uNrm,q,0).xyz+1e-5); if(uKeepA==1?abs(Nl.z)<0.5:Nl.z<0.15){ o=vec4(0.0); return; } }
      vec2 uv=vec2(L.x*0.5+0.5,0.5-L.y*0.5); bool ok=true;
      if(uWarpD.w>0.5){ vec2 g=(L.xy+uWarpD.z)/(2.0*uWarpD.z)*uWarpD.w-0.5; ivec2 i0=ivec2(floor(g)); vec2 f=fract(g); vec2 acc=vec2(0.0); float ws=0.0; int n=int(uWarpD.w);
        for(int j=0;j<2;j++) for(int i=0;i<2;i++){ ivec2 c=i0+ivec2(i,j); if(c.x<0||c.y<0||c.x>=n||c.y>=n) continue; vec4 t4=texelFetch(uWarp,c,0); if(t4.z<0.5) continue; float wgt=(i==0?1.0-f.x:f.x)*(j==0?1.0-f.y:f.y); acc+=t4.xy*wgt; ws+=wgt; }
        if(ws>0.001) uv=acc/ws; else ok=false; }
      if(!ok&&uCrop>0.5){ o=vec4(0.0); return; }
      vec2 t=uv*uTile; if(wrapOut(t)){ o=vec4(0.0); return; } float k=1.0-smoothstep(min(uWarpD.y,0.999),1.0,abs(L.z)/uWarpD.x); s=samp(t)*k; }
    else if(uProj==4){
      float radius=length(L.xz),ang=radius>1e-6?atan(L.x,L.z):0.0,span=radians(max(uCyl.x,1.0));
      if(abs(ang)>span*0.5||(uCrop>0.5&&abs(L.y)>1.0)){ o=vec4(0.0); return; }
      vec2 t=vec2(ang/span+0.5,0.5-L.y*0.5)*uTile;
      if(wrapOut(t)){ o=vec4(0.0); return; }
      vec3 radial=radius>1e-6?vec3(L.x,0.0,L.z)/radius:vec3(0.0);
      if(uCyl.z>0.5)coverage=smoothstep(0.0,max(0.02,1.0-uCyl.y),dot(N,radial));
      if(coverage<=1e-6){ o=vec4(0.0); return; }
      // The angular coordinate jumps by one turn at the wrap seam. As with
      // spherical projection, use the base mip to avoid a false filtering stripe.
      s=sampL(t);
      if(uNormal==1){
        vec2 slope=fillSlope(s);
        vec3 detail=vec3(radial.z,0.0,-radial.x)*slope.x-vec3(0.0,slope.y,0.0);
        float a=coverage*(uKeepA==1?s.a:1.0);
        o=vec4(fillProjectedNormal(q,Nworld,detail)*a,a); return;
      }}
    else { vec3 d=normalize(L+vec3(0.0,0.0,1e-6)); vec2 t=vec2(atan(d.x,d.z)/6.2831853+0.5,0.5-asin(clamp(d.y,-1.0,1.0))/3.1415927); s=sampL(t*uTile); } }
  else s=samp((uUvM*vec3((uUdimT.x>0.0&&uUdimT!=vec2(1.0))?vUV*uUdimT:udimG(vUV),1.0)).xy*uTile);
  vec3 c=s.a>1e-6?s.rgb/s.a:vec3(0.0);
  if(uGrey==1){ float g=dot(c,vec3(0.299,0.587,0.114)); g=clamp(0.5+(g-0.5)*(1.0+uContrast),0.0,1.0); if(uHeight==1) g=clamp(0.5+(g-0.5)*uHStr,0.0,1.0); float a=coverage*(uKeepA==1?s.a:1.0); o=vec4(vec3(g)*a,a); return; }
  c=clamp(0.5+(c-0.5)*(1.0+uContrast),0.0,1.0);
  if(uNormal==1){ vec3 n=normalize(c*2.0-1.0); if(uProj==0){ float a=uRot-uUvRot,cs=cos(a),sn=sin(a); n.xy=mat2(cs,-sn,sn,cs)*n.xy; } c=n*0.5+0.5; o=uKeepA==1?vec4(c*s.a,s.a):vec4(c,1.0); return; }
  o=vec4(c*s.a,s.a)*coverage; }`;
let P_FILLIMG=null,fillCount=0;
/* maps a fill can fill (curvature is a measurement, not a material) */
/* (0.37.1) Tint & adjust: recolours the material's colour after it is drawn (the mock-up's Recolour section) */
const FS_FILLTINT=`uniform sampler2D uSrc; uniform vec3 uTint; uniform float uAmt; uniform int uMode; uniform vec4 uAdj;
vec3 hueRot(vec3 c,float a){ float cs=cos(a),sn=sin(a); vec3 k=vec3(0.57735); return c*cs+cross(k,c)*sn+k*dot(k,c)*(1.0-cs); }
void main(){ vec4 c=texelFetch(uSrc,ivec2(gl_FragCoord.xy),0); vec3 x=c.a>0.0?c.rgb/c.a:c.rgb; float l=dot(x,vec3(.299,.587,.114)); vec3 t=uTint, r=x;
  if(uAmt>0.0){ if(uMode==0) r=x*t; else if(uMode==1) r=clamp(t*(l/max(dot(t,vec3(.299,.587,.114)),.03)),0.0,1.0);
    else if(uMode==2) r=mix(2.0*x*t,1.0-2.0*(1.0-x)*(1.0-t),step(.5,x));
    else r=l<.5?mix(t*.12,t,l*2.0):mix(t,mix(t,vec3(1.0),.7),l*2.0-1.0);
    r=mix(x,r,uAmt); }
  r=(r-.5)*(1.0+uAdj.x)+.5+uAdj.y; float l2=dot(r,vec3(.299,.587,.114)); r=mix(vec3(l2),r,1.0+uAdj.z); if(abs(uAdj.w)>1e-4) r=hueRot(r,uAdj.w);
  o=vec4(clamp(r,0.0,1.0)*c.a,c.a); }`;
let P_FILLTINT=null;
const fillTintOn=f=>!!f&&((f.tint&&f.tint.on&&f.tint.amt>0)||(f.adj&&(f.adj.con||f.adj.bri||f.adj.sat||f.adj.hue)));
function fillTintPost(L){const f=L.fill;if(!fillTintOn(f)||!f.maps.base||!f.maps.base.on)return;const T=mapT(L,'base');if(!T||T.empty)return;
  if(!P_FILLTINT)P_FILLTINT=program(FS_FILLTINT);const opaque=T.opaque,tmp=acquire(),tn=f.tint&&f.tint.on?f.tint:{amt:0,c:[1,1,1],mode:'multiply'},a=f.adj||{};
  run(P_FILLTINT,tmp,{uSrc:T.tex,uTint:tn.c||[1,1,1],uAmt:tn.amt||0,uMode:{int:['multiply','colorize','overlay','gradient'].indexOf(tn.mode||'multiply')},uAdj:[a.con||0,(a.bri||0)*.5,a.sat||0,(a.hue||0)*Math.PI/180]});
  blit(tmp,T,0,0,T.w,T.h,0,0);T.opaque=opaque;release(tmp);}
const FILL_SKIP=['curv'];
const fillMapsOf=()=>doc.maps.filter(k=>!FILL_SKIP.includes(k));
function fillDefaults(){const m={};for(const k of MAP_ORDER){if(FILL_SKIP.includes(k))continue;const d=MAP_DEFS[k].def;
    m[k]={on:k==='base'||k==='rough'||k==='metal'||k==='spec'||k==='gloss',src:k==='normal'?'image':'value',c:k==='base'?ui.fg.slice():k==='spec'?[.22,.22,.22]:k==='emis'?[0,0,0]:k==='sssc'?[.85,.25,.18]:k==='specc'?[.22,.22,.22]:MAP_DEFS[k].user?[.5,.5,.5]:null,v:d==null?.5:d,tile:1,rot:0,con:0};}
  /* (0.97.30, Kenn) “Hide the bumps below” starts off; Preferences › Painting can make it start on. Saved materials keep their own. */
  return {maps:m,proj:'uv',triSharp:4,hStr:1,coverH:typeof prefs!=='undefined'&&prefs.coverBumps===true};}
const fillClone=f=>JSON.parse(JSON.stringify(f));
/* Match the storage rounding of the previous cleared image, including 8-bit flat normals. */
function fillSolidColor(k,c){return mapDepth(k)===16?c.map(v=>h2fLut()[f2h(v)]):c.map(v=>Math.round(clamp(v,0,1)*255)/255);}
/* where each texel of the texture sits on the model (and which way it faces), for triplanar: the model drawn in UV space */
const VS_FILLPOS=`#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT; layout(location=3) in vec4 aTan; uniform vec2 uShift; uniform float uUVs; out vec3 vP; out vec3 vN; out vec4 vTan;
void main(){ vP=aP; vN=aN; vTan=aTan; gl_Position=vec4((aT*uUVs-uShift)*2.0-1.0,0.0,1.0); }`;
const FS_FILLDIL=`uniform sampler2D uSrc; uniform bool uTangent;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(uSrc,0); vec4 c=texelFetch(uSrc,p,0);
  // Tangent alpha is the sign of the UV frame. -1 on a mirrored island is valid.
  if(abs(c.a)>0.5){ o=c; return; }
  vec4 acc=vec4(0.0),nearest=vec4(0.0); int distance=3;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec4 n=texelFetch(uSrc,clamp(p+ivec2(i,j),ivec2(0),s-1),0);
    if(abs(n.a)<=0.5)continue;
    if(uTangent){ int d=i*i+j*j; if(d<distance){nearest=n;distance=d;} }
    else acc+=vec4(n.rgb,1.0);
  }
  o=uTangent?nearest:(acc.a>0.0?vec4(acc.rgb/acc.a,1.0):vec4(0.0)); }`;
let P_FILLPOS=null,fillPosC=null,fillPosLimit='';
function fillPosProgs(){return P_FILLPOS||(P_FILLPOS={pos:prog3(VS_FILLPOS,'in vec3 vP; in vec3 vN; in vec4 vTan; void main(){ o=vec4(vP,1.0); }'),nrm:prog3(VS_FILLPOS,'in vec3 vP; in vec3 vN; in vec4 vTan; void main(){ o=vec4(normalize(vN),1.0); }'),tan:prog3(VS_FILLPOS,'in vec4 vTan; void main(){ o=vec4(vTan.xyz,vTan.w<0.0?-1.0:1.0); }'),dil:program(FS_FILLDIL)});}
function fillPosMaps(){const m=v3.mesh,g=v3.gpu;if(!m||!g||m.noUV)return null;const R=ui.mode==='p3d'&&typeof p3Range==='function'?p3Range():{start:0,count:m.idx.length/3},uvs=(v3s().uvs)||1;
  const key=[m.name,m.idx.length,R.start,R.count,doc.w,doc.h,uvs].join();if(fillPosC&&fillPosC.key===key&&fillPosC.m===m)return fillPosC;
  /* The desktop renderer cannot allocate a 2 GiB or larger image. Position maps use four 32-bit channels. */
  if(doc.w*doc.h>=134217728){if(fillPosLimit!==key){fillPosLimit=key;toast('3D projection needs smaller textures on this renderer. At 16K, use UV projection.');}return null;}
  fillPosLimit='';
  if(fillPosC){disposeTarget(fillPosC.pos);disposeTarget(fillPosC.nrm);disposeTarget(fillPosC.tan);}
  fillPosProgs();
  /* 32-bit float images must be read unfiltered (nearest), or they read as zero */
  const mk=depth=>{const t=makeTarget(doc.w,doc.h,depth,false);gl.bindTexture(gl.TEXTURE_2D,t.tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);return t;},pos=mk(32),nrm=mk(32),tan=mk(16),tmp=mk(32);
  for(const [t,pr] of [[pos,P_FILLPOS.pos],[nrm,P_FILLPOS.nrm],[tan,P_FILLPOS.tan]]){clearTarget(t,[0,0,0,0]);
    for(let j=0;j<uvs;j++)for(let i=0;i<uvs;i++){useProg(pr,{uShift:[i,j],uUVs:uvs});bindTarget(t);gl.disable(gl.BLEND);gl.bindVertexArray(g.vao);gl.drawElements(gl.TRIANGLES,R.count*3,gl.UNSIGNED_INT,R.start*12);}
    gl.bindVertexArray(vao);
    /* a few texels of padding past the UV edges, so seams don't show */
    for(let n=0;n<4;n++){run(P_FILLPOS.dil,tmp,{uSrc:t.tex,uTangent:t===tan});blit(tmp,t,0,0,doc.w,doc.h,0,0);}}
  disposeTarget(tmp);fillPosC={key,m,pos,nrm,tan};return fillPosC;}
/* A live image channel is rendered into a borrowed output, never into every material layer. */
function fillLiveSource(L,k){const f=L.fill,s=f&&f.maps[k];if(!s||!s.on||!['image','baked','conv'].includes(s.src)||k==='base'&&fillTintOn(f))return null;
  const t=s.src==='image'?fillMonoize(L,k):doc.meshMaps&&doc.meshMaps[s.mm];return t&&t.tex?t:null;}
function fillLiveOpaque(L,k){const f=L.fill,s=f&&f.maps[k],img=fillLiveSource(L,k);return !!img&&!f.decal&&(!pxfIs3D(f.proj)||s.src!=='image')&&(MAP_DEFS[k].grey||k==='normal'||!!img.opaque);}
let P_FILLCOMP=null;
/* UV sampling can feed the composite directly. Quantize as the former intermediate texture did. */
/* (0.98.6, Kenn/Georgian: apply a texture to only one UDIM tile) a picture channel can be limited to some tiles (s.tiles = their ids; none = all).
   fillTileOff gives the canvas rectangles (pixels) of the tiles that are NOT chosen; those stay empty. */
function fillTileOff(s){if(!s||!s.tiles||!s.tiles.length||typeof udimImgBox!=='function')return null;const B=udimImgBox();if(!B)return null;
  const off=B.B.tiles.filter(T=>!s.tiles.includes(T.id)).map(T=>udimTileRect(B.name,T,doc.w,doc.h));return off.length?off:null;}
function fillTileClear(T,s){const off=fillTileOff(s);if(!off)return false;for(const R of off)scissorDo(R,()=>clearTarget(T,[0,0,0,0]));T.opaque=false;return true;}
function fillTileU(s){const off=fillTileOff(s)||[],a=new Float32Array(64);off.slice(0,16).forEach((R,i)=>{a[i*4]=R[0];a[i*4+1]=R[1];a[i*4+2]=R[2];a[i*4+3]=R[3];});return {uTON:{int:Math.min(16,off.length)},uTO:{v4a:a}};}
function fillCompProgram(){if(!P_FILLCOMP){const sample=FS_FILLIMG.replace('void main(){ vec4 s;','vec4 fillSample(){ vec4 s;').replace(/o=([^;]+);\s*(?:return;)?/g,'return $1;');
    P_FILLCOMP=program(sample+`uniform int uFillDepth; uniform int uTON; uniform vec4 uTO[16];
vec4 fillSampleT(){ vec4 c=fillSample(); vec2 f=gl_FragCoord.xy; for(int i=0;i<16;i++){ if(i>=uTON)break; vec4 r=uTO[i]; if(f.x>=r.x&&f.y>=r.y&&f.x<r.x+r.z&&f.y<r.y+r.w) return vec4(0.0); } return c; }
vec4 fillQuant(vec4 c){ if(uFillDepth==16) return vec4(unpackHalf2x16(packHalf2x16(c.rg)),unpackHalf2x16(packHalf2x16(c.ba))); return roundEven(clamp(c,0.0,1.0)*255.0)/255.0; }
`+FS_COMP.replace('texelFetch(uLayer,p,0)','fillQuant(fillSampleT())'));P_FILLCOMP.defaults=P.comp.defaults;}return P_FILLCOMP;}
const fillChanIdx=(s,k)=>MAP_DEFS[k]&&MAP_DEFS[k].grey?({r:1,g:2,b:3,a:4,lum:5}[s&&s.ch]||0):0;
function fillCompUniforms(L,k){const f=L.fill,s=f.maps[k],bk=s.src==='baked'||s.src==='conv';return Object.assign(fillTileU(s),{uSrc:fillLiveSource(L,k).tex,uOneCh:{int:fillLiveSource(L,k).mono?1:0},uPick:{int:fillChanIdx(s,k)},uUdimT:fillUdimT(fillLiveSource(L,k),s,bk),uTile:bk?1:Math.max(.05,s.tile||1),uRot:bk?0:(s.rot||0)*Math.PI/180,uContrast:s.con||0,uGrey:{int:MAP_DEFS[k].grey?1:0},uPos:dummy,uNrm:dummy,uTan:dummy,uRep:{int:f.rep===false?0:1},uFront:{int:f.front?1:0},uKeepA:{int:f.decal?1:0},uSharp:f.triSharp||4,uHStr:f.hStr==null?1:f.hStr,uHeight:{int:k==='height'?1:0},uNormal:{int:k==='normal'?1:0},uFillDepth:{int:mapDepth(k)}},pxfUniforms('uv',bk||pxfIs3D(f.proj)?null:f.xf));}
function fillDrawMap(L,k,T){const f=L.fill,s=f.maps[k],grey=MAP_DEFS[k].grey,bk=s.src==='baked'||s.src==='conv',img=fillLiveSource(L,k),tri=pxfIs3D(f.proj)&&!bk?fillPosMaps():null;
  if(!img){clearTarget(T);return;}if(!P_FILLIMG)P_FILLIMG=program(FS_FILLIMG);
  run(P_FILLIMG,T,Object.assign({uSrc:img.tex,uOneCh:{int:img.mono?1:0},uPick:{int:fillChanIdx(s,k)},uUdimT:fillUdimT(img,s,bk),uTile:bk?1:Math.max(.05,s.tile||1),uRot:bk?0:(s.rot||0)*Math.PI/180,uContrast:s.con||0,uGrey:{int:grey?1:0},uPos:tri?tri.pos.tex:dummy,uNrm:tri?tri.nrm.tex:dummy,uTan:tri?tri.tan.tex:dummy,uRep:{int:f.rep===false?0:1},uFront:{int:f.front?1:0},uKeepA:{int:f.decal?1:0},
    uSharp:f.triSharp||4,uHStr:f.hStr==null?1:f.hStr,uHeight:{int:k==='height'?1:0},uNormal:{int:k==='normal'?1:0}},(tri&&!bk?pxfUniforms(f.proj,f.xf):pxfUniforms('uv',bk||pxfIs3D(f.proj)?null:f.xf))));T.opaque=(!tri||bk)&&!f.decal&&(grey||k==='normal'||!!img.opaque);fillTileClear(T,s);
}
/* redraw a fill layer's maps from its settings (image maps need their picture in memory) */
/* (0.95.2, Kenn: smaller 4K textures) a grey channel's picture (roughness, metal, AO, height…) is kept in ONE channel on the graphics card:
   a quarter of the memory, no loss (Preferences › Memory and disk). Done the first time it is drawn; copies keep the one channel. */
function fillMonoize(L,k){const img=L._fillImg&&L._fillImg[k];if(!img||img.mono||img.packed||img.depth===16||prefs.monoGrey===false||!MAP_DEFS[k]||!MAP_DEFS[k].grey||img.w*img.h<65536)return img;
  /* (0.98.3) a picture whose channels differ (a mix map) stays in colour so any channel can be chosen; only real greys become one channel */
  {const ms=L.fill&&L.fill.maps&&L.fill.maps[k];if(ms&&ms.ch&&ms.ch!=='auto')return img;
   if(img._greyChecked===undefined){const sm=makeTarget(32,32,8,false);try{copyScaled(img,sm);const d=captureRegionNow(sm,0,0,32,32).data;let diff=0;for(let i=0;i<d.length;i+=4){diff=Math.max(diff,Math.abs(d[i]-d[i+1]),Math.abs(d[i+1]-d[i+2]));}img._greyChecked=diff<4&&d.every((v,i)=>i%4!==3||v>=250);}finally{disposeTarget(sm);}}
   if(!img._greyChecked)return img;}
  const m=makeTarget(img.w,img.h,8,true,false,true);blit(img,m,0,0,img.w,img.h,0,0);m.opaque=true;if(img._instSrc)m._instSrc=img._instSrc;lrTag(m,img);disposeTarget(img);L._fillImg[k]=m;return m;}
function fillImgCopy(s){const t=makeTarget(s.w,s.h,8,true,false,!!s.mono);blit(s,t,0,0,s.w,s.h,0,0);lrTag(t,s);return t;}
function fillRender(L,only){const f=L.fill;if(!f)return;
  for(const k of fillMapsOf()){if(only&&k!==only)continue;const s=f.maps[k]||(f.maps[k]=fillDefaults().maps[k]);
    /* Hide the bumps below: a flat height and normal even where the material has none of its own (decals only cover their outline) */
    if(!s.on&&f.coverH!==false&&!f.decal&&(k==='height'||k==='normal')&&doc.maps.includes(k)){setMapSolid(L,k,fillSolidColor(k,k==='normal'?[.5,.5,1,1]:[.5,.5,.5,1]));continue;}
    if(!s.on){const t=mapT(L,k,true);if(t&&!t.empty)disposeTarget(t);delete L.maps[k];if(L._fillSolid)delete L._fillSolid[k];if(L._fillLive)delete L._fillLive[k];if(k===doc.map)L.target=emptyFor(mapDepth(k));continue;}
    if(s.src==='value'&&!(k==='base'&&fillTintOn(f))){const c=k==='normal'?[.5,.5,1]:MAP_DEFS[k].grey?[s.v,s.v,s.v]:(s.c||[s.v,s.v,s.v]);setMapSolid(L,k,fillSolidColor(k,[...c,1]));continue;}
    if(k==='normal'&&!(s.src==='baked'||s.src==='conv'?doc.meshMaps&&doc.meshMaps[s.mm]:L._fillImg&&L._fillImg[k])){setMapSolid(L,k,fillSolidColor(k,[.5,.5,1,1]));continue;}
    if(fillLiveSource(L,k)){setMapLive(L,k);continue;}
    if(L._fillLive)delete L._fillLive[k];const tri=pxfIs3D(f.proj)?fillPosMaps():null,T=ensureMapTarget(L,k),grey=MAP_DEFS[k].grey;
    if(s.src==='g3d'){g3FillRun(L,k,T);T.opaque=true;continue;}
    if(s.src==='image'||s.src==='baked'||s.src==='conv'){const bk=s.src==='baked'||s.src==='conv',img=bk?doc.meshMaps&&doc.meshMaps[s.mm]:fillMonoize(L,k);if(!img){if(k==='normal')clearTarget(T,[.5,.5,1,1]);continue;}if(!P_FILLIMG)P_FILLIMG=program(FS_FILLIMG);
      run(P_FILLIMG,T,Object.assign({uSrc:img.tex,uOneCh:{int:img.mono?1:0},uPick:{int:fillChanIdx(s,k)},uUdimT:fillUdimT(img,s,bk),uTile:bk?1:Math.max(.05,s.tile||1),uRot:bk?0:(s.rot||0)*Math.PI/180,uContrast:s.con||0,uGrey:{int:grey?1:0},uPos:tri?tri.pos.tex:dummy,uNrm:tri?tri.nrm.tex:dummy,uTan:tri?tri.tan.tex:dummy,uRep:{int:f.rep===false?0:1},uFront:{int:f.front?1:0},uKeepA:{int:f.decal?1:0},
        uSharp:f.triSharp||4,uHStr:f.hStr==null?1:f.hStr,uHeight:{int:k==='height'?1:0},uNormal:{int:k==='normal'?1:0}},(tri&&!bk?pxfUniforms(f.proj,f.xf):pxfUniforms('uv',bk||pxfIs3D(f.proj)?null:f.xf))));T.opaque=(!tri||bk)&&!f.decal&&(grey||k==='normal'||!!img.opaque);fillTileClear(T,s);continue;}
    if(k==='normal'){clearTarget(T,[.5,.5,1,1]);continue;}
    const c=grey?[s.v,s.v,s.v]:(s.c||[s.v,s.v,s.v]);clearTarget(T,[c[0],c[1],c[2],1]);}
  if(!only||only==='base')fillTintPost(L);
  if(doc.map==='base')delete L.blankBase;L.lookVer=(L.lookVer||0)+1;scheduleThumb(L);requestRender(true);}
/* Layer › New fill layer (and the fill button under the layers): fills everything; a selection becomes its mask.
   preset: a material {name, maps:{k:{c|v|src…}}, proj, triSharp, hStr, imgs:{k:target}} fills with it and skips the dialog */
const layerOpacitySettings=L=>({op:L.opacity,mapOpacities:L.mapOpacities?{...L.mapOpacities}:undefined});
function cmdNewFillLayer(preset){if(ui.mode==='anim'){toast('Fill layers are available in Paint mode.');return;}
  if(ui.mode!=='paint'&&ui.mode!=='p3d'&&typeof setMode==='function')setMode('paint',true);
  const L=newLayerObj(preset&&preset.name||'Fill '+(++fillCount),true);doc.count--;L.fill=fillDefaults();
  if(preset?.op!=null)L.opacity=preset.op;
  if(preset?.mapOpacities)L.mapOpacities={...preset.mapOpacities};
  /* (0.94.6, Kenn) a new material in 3D Paint is a plain neutral grey (50%) and nothing else switched on */
  if(!preset&&ui.mode==='p3d'){const m=L.fill.maps;for(const k in m)m[k].on=false;if(m.base)Object.assign(m.base,{on:true,src:'value',c:[.5,.5,.5]});}
  if(preset&&preset.maps){for(const k in L.fill.maps)L.fill.maps[k].on=false;for(const k in preset.maps)if(L.fill.maps[k])Object.assign(L.fill.maps[k],{on:true,src:'value'},preset.maps[k]);
    for(const k of ['proj','triSharp','hStr','xf','rep','front','decal','coverH'])if(preset[k]!=null)L.fill[k]=JSON.parse(JSON.stringify(preset[k]));L.fill.name=preset.name;
    if(preset.imgs){L._fillImg={};for(const k in preset.imgs)L._fillImg[k]=fillImgCopy(preset.imgs[k]);}
    wfFillFit(L);
    const need=Object.keys(L.fill.maps).filter(k=>L.fill.maps[k].on&&!doc.maps.includes(k)&&MAP_DEFS[k]&&!(WF_KEYS[doc.workflow==='spec'?'metal':'spec'].includes(k)));
    if(need.length)setDocMaps([...doc.maps,...need],'Add maps for the material');}
  fillRender(L);
  /* (0.27, Kenn: "materials shouldn't have a mask by default") a mask only when there is a selection to keep it in;
     painting on a material without one does nothing (fillNoMask) */
  const fromSel=sel.active&&!sel.quick;if(fromSel){const m=makeMask(1);run(P.loadsel,m.target,{uSrc:sel.t.tex,uWhat:{int:1},uInv:false});L.mask=m;L.editMask=true;}
  structOp(preset?'Add material':'New fill layer',()=>{const [p,i]=insertPoint();insertNode(L,p,i);selectOnly(L);});
  changed(L);if(!preset)dlgFillLayer(L,true);else{renderLayers();toast('Added “'+L.name+'”'+(fromSel?' in the selection.':'.'));}return L;}
/* ---- the Material panel (a tab beside Colour): edits the selected material layer live, on the canvas and the model.
   Changes become one undo step when you pause (or pick another layer). Each channel is a colour or value, an image,
   or one of the texture set's baked mesh maps. ---- */
const MAT_CH=['base','rough','metal','height','normal','emis','opac','spec','gloss','ao','specl','specc','sss','sssc','trans','fuzzm',...MAP_USER];
const matEd={L:null,snap:null,timer:0,shown:null,open:{},openAll:(()=>{try{return localStorage.getItem('gs.matOpen')==='all';}catch(e){return false;}})()};
function matEdSnap(L){const keys=fillMapsOf(),S={};for(const k of keys){const t=mapT(L,k,true);S[k]=!mapSolid(L,k)&&t&&!t.empty?captureRegion(t,0,0,doc.w,doc.h):null;}
  return {f:fillClone(L.fill),C:fillClone(L._fillSolid||{}),V:fillClone(L._fillLive||{}),S,I:Object.assign({},L._fillImg||{}),n:L.name,keys};}
function matEdBegin(L){if(matEd.snap&&matEd.L===L)return;matEdCommit();matEd.L=L;matEd.snap=matEdSnap(L);}
function fillEnableDocMap(k){
  if(!MAP_DEFS[k]||FILL_SKIP.includes(k)||WF_KEYS[doc.workflow==='spec'?'metal':'spec'].includes(k))return false;
  if(!doc.maps.includes(k)){
    matEdCommit();
    setDocMaps([...doc.maps,k],'Add '+MAP_DEFS[k].label+' for the material');
  }
  return true;
}
function matEdCommit(){clearTimeout(matEd.timer);matEd.timer=0;const L=matEd.L,B=matEd.snap;matEd.snap=null;if(!L||!B||!L.fill)return;
  const I=L._fillImg||{},sameImg=Object.keys(I).length===Object.keys(B.I).length&&Object.keys(I).every(k=>I[k]===B.I[k]);
  if(JSON.stringify(B.f)===JSON.stringify(L.fill)&&B.n===L.name&&sameImg)return;
  const A=matEdSnap(L),keys=[...new Set([...B.keys,...A.keys])];
  const put=X=>{L.fill=fillClone(X.f);L._fillImg=Object.assign({},X.I);L.name=X.n;
    for(const k of keys){const s=X.S[k];if(X.V[k])setMapLive(L,k);else if(X.C[k])setMapSolid(L,k,X.C[k]);else if(s)restoreRegion(s,ensureMapTarget(L,k),0,0);else{const t=mapT(L,k,true);if(t&&!t.empty)disposeTarget(t);delete L.maps[k];if(L._fillSolid)delete L._fillSolid[k];if(L._fillLive)delete L._fillLive[k];if(k===doc.map)L.target=emptyFor(mapDepth(k));}}
    L.lookVer=(L.lookVer||0)+1;changed(L);renderLayers();if(matEd.shown===L)renderMatEd(true);if(typeof instSync==='function')instSync(L);};
  pushUndo({label:'Material',refs:[L],snaps:[...Object.values(B.S),...Object.values(A.S)].filter(Boolean),undo(){put(B);},redo(){put(A);}});if(typeof instSync==='function')instSync(L);/* (0.95) linked copies in other texture sets follow */}
/* images a channel shows: its own picture, or the baked mesh map it uses */
function fillImgsOf(L){const o=Object.assign({},L._fillImg||{}),M=doc.meshMaps||{},f=L.fill;if(f)for(const k in f.maps){const s=f.maps[k];if(s&&(s.src==='baked'||s.src==='conv')&&M[s.mm])o[k]=M[s.mm];}return o;}
function renderMatEd(force){const box=document.getElementById('matEdBody');if(!box)return;const L=doc.active;
  /* a mask or effect row selected in the Layers panel: its settings */
  let row=typeof msRowOf==='function'&&ui.msSel&&(ui.msSel.L===L||ui.msSel.L.live)?msRowOf(ui.msSel):null;
  /* (0.94.7, Kenn) a Hand-painted material shows its look's settings straight away (Material channels switches to the usual channels) */
  if(!row&&L&&typeof hpMatRow==='function'&&matEd.hpChan!==L){const hr=hpMatRow(L);if(hr){row=hr;ui.msSel={L,where:'c',id:hr.id};}}
  /* (0.27) only rebuild when a different row is picked: rebuilding while a slider is dragged took the slider away from the mouse */
  if(row){if(!force&&matEd.shownRow===row&&matEd.shown===null&&box.childElementCount)return;if(matEd.L&&matEd.L!==L)matEdCommit();matEd.shown=null;matEd.shownRow=row;box.replaceChildren();msRowEditor(box,ui.msSel.L,ui.msSel.where,row);return;}
  matEd.shownRow=null;
  if(!force&&matEd.shown===L&&box.childElementCount&&!(L&&L.fill&&!box.querySelector('.matHead')))return;
  if(matEd.L&&matEd.L!==L)matEdCommit();matEd.shown=L;
  /* an adjustment (Hue / Saturation) layer or another filter layer */
  if(isLayer(L)&&L.fx&&typeof isAdjHsl==='function'){if(isAdjHsl(L))renderAdjEd(box,L);else renderFxPlain(box,L);return;}
  if(!isLayer(L)||!L.fill){box.replaceChildren(el('p',{class:'note',text:'Select a material (fill) layer, or a mask or effect row under a layer, to change it here.'}),
    el('div',{class:'chips'},el('button',{class:'btn sm',id:'matEdNew',text:'New material',onclick:()=>cmdNewFillLayer()}),el('button',{class:'btn sm',text:'Materials…',onclick:()=>showPanel('mats')})));return;}
  const W=L.fill,prev=matPreviewEl(()=>L.fill,()=>fillImgsOf(L));
  /* every change: remember the state before the first one, redraw, and make the undo step after a pause */
  const edit=(fn,k,redraw)=>{matEdBegin(L);fn();if(k!==false){fillRender(L,k||undefined);prev.redraw();}clearTimeout(matEd.timer);matEd.timer=setTimeout(matEdCommit,700);if(redraw)renderMatEd(true);};
  box.replaceChildren();
  const nm=el('input',{type:'text',id:'fl_name',value:L.name,'aria-label':'Material name'});nm.addEventListener('input',()=>edit(()=>{L.name=nm.value||L.name;W.name=L.name;renderLayers();},false));
  {const hr=typeof hpMatRow==='function'?hpMatRow(L):null;if(hr)box.append(el('div',{class:'chips'},el('button',{class:'btn sm',id:'hpMatLook',text:'Hand-painted look settings…',onclick:()=>{matEd.hpChan=null;msSelect(L,'c',hr.id);}})));}
  /* (0.97.24, Kenn) start a new material from here, or put this one back to a plain default (one undo step) */
  const resetMat=()=>edit(()=>{const d=fillDefaults();if(ui.mode==='p3d'){for(const k in d.maps)d.maps[k].on=false;if(d.maps.base)Object.assign(d.maps.base,{on:true,src:'value',c:[.5,.5,.5]});}
    d.name=L.name;for(const k of Object.keys(W))delete W[k];Object.assign(W,d);L._fillImg={};toast('Material put back to its defaults.');},undefined,true);
  box.append(el('div',{class:'chips'},el('button',{class:'btn sm',id:'matEdNewHere',text:'New material',title:'Start a new, plain material layer',onclick:()=>cmdNewFillLayer()}),
    el('button',{class:'btn sm',id:'matEdReset',text:'Reset to default',title:'Put this material back to a plain default: grey colour, no pictures, default settings (you can undo it)',onclick:resetMat})));
  box.append(el('div',{class:'matHead'},prev.el,el('div',{class:'dlg-grid'},nm,
    el('div',{class:'sub',text:'Projection'}),(()=>{const g=seg(PXF_MODES,W.proj||'uv',v=>edit(()=>{W.proj=v;if(pxfIs3D(v)&&!fillPosMaps())toast('This projection needs a model: open the 3D view or 3D Paint. Until then images follow the UVs.');},null,true),'Projection');g.classList.add('tight');g.id='fl_proj';return g;})(),
    W.proj==='tri'?makeSlider({id:'fl_sharp',label:'Blend',min:1,max:16,step:.5,value:W.triSharp||4,fmt:v=>v<3?'soft':v>9?'sharp':'medium',onInput:v=>edit(()=>{W.triSharp=v;})}).el:null,
    W.proj==='planar'?el('div',{class:'chips'},chk('fl_rep','Repeat',W.rep!==false,v=>edit(()=>{W.rep=v;},null)),chk('fl_front','Front faces only',!!W.front,v=>edit(()=>{W.front=v;},null))):null,
    pxfFields(()=>pxfOf(W),fn=>edit(()=>fn(pxfOf(W)),null),W.proj||'uv',()=>renderMatEd(true),!!W.decal))));
  /* Tint & adjust: what most people change, straight under the projection */
  {const TN=W.tint||(W.tint={on:false,mode:'multiply',c:[.77,.42,.18],amt:.7}),AJ=W.adj||(W.adj={con:0,bri:0,sat:0,hue:0}),fold=(id,title,on,body)=>{const open=matEd.open[id]!==false&&(matEd.open[id]||on||matEd.openAll);
      const card=el('div',{class:'fillcard tint'+(open?' open':'')},el('div',{class:'fillhead',onclick:e=>{if(e.target.closest('.chk'))return;matEd.open[id]=!card.classList.contains('open');card.classList.toggle('open',matEd.open[id]);}},
        el('span',{class:'chev',text:'▸'}),el('span',{class:'nm',text:title}),el('span',{class:'v',id:id+'_v'})),body);return card;};
    const tb=el('div',{class:'fillbody'},
      seg([['multiply','Multiply'],['colorize','Colorize'],['overlay','Overlay'],['gradient','Gradient']],TN.mode||'multiply',v=>edit(()=>{TN.mode=v;TN.on=true;},'base',true),'Tint mode'),
      el('div',{class:'frow'},el('label',{text:'Colour'}),colourBtn('fl_tint_c',()=>TN.c,c=>edit(()=>{TN.c=c;TN.on=true;},'base'),'Tint colour')),
      makeSlider({id:'fl_tint_a',label:'Amount',min:0,max:1,step:.01,value:TN.amt,fmt:pct,onInput:v=>edit(()=>{TN.amt=v;TN.on=v>0;},'base')}).el,
      el('div',{class:'chips'},...[['Rust',[.77,.42,.18]],['Moss',[.30,.49,.29]],['Blue steel',[.23,.44,.88]],['Gold',[.79,.64,.29]]].map(([n,c])=>el('button',{class:'btn sm',text:n,onclick:()=>edit(()=>{TN.c=c.slice();TN.on=true;if(!TN.amt)TN.amt=.7;},'base',true)})),
        el('button',{class:'btn sm',id:'fl_tint_off',text:'None',onclick:()=>edit(()=>{TN.on=false;},'base',true)})));
    const aj=(id,label,key,min,max,fm)=>makeSlider({id,label,min,max,step:key==='hue'?1:.01,value:AJ[key]||0,fmt:fm,onInput:v=>edit(()=>{AJ[key]=v;},'base')}).el;
    const ab=el('div',{class:'fillbody'},aj('fl_adj_con','Contrast','con',-1,1,pct),aj('fl_adj_bri','Brightness','bri',-1,1,pct),aj('fl_adj_sat','Saturation','sat',-1,1,pct),aj('fl_adj_hue','Hue shift','hue',-180,180,v=>Math.round(v)+'°'),el('div',{class:'chips resetrow'},el('button',{class:'btn sm',id:'fl_adj_reset',text:'Reset',title:'Back to no adjustment',onclick:()=>edit(()=>{Object.assign(AJ,{con:0,bri:0,sat:0,hue:0});},'base',true)})));
    const t1=fold('fl_tint','Tint',TN.on,tb),t2=fold('fl_adj','Adjust',fillTintOn({adj:AJ}),ab);
    t1.querySelector('.fillhead').append(chk('fl_tint_on','',!!TN.on,v=>edit(()=>{TN.on=v;if(v&&!TN.amt)TN.amt=.7;matEd.open.fl_tint=v;},'base',true)));
    t1.querySelector('.v').textContent=TN.on?(TN.mode||'multiply')+' '+Math.round(TN.amt*100)+'%':'off';t2.querySelector('.v').textContent=fillTintOn({adj:AJ})?'on':'contrast, brightness…';
    box.append(el('div',{class:'sub',text:'Tint & adjust'}),t1,t2);}
  const M=doc.meshMaps||{},mks=Object.keys(M).filter(k=>!k.startsWith('cv:')),cks=Object.keys(M).filter(k=>k.startsWith('cv:')),keys=MAT_CH.filter(k=>(k==='height'||fillMapsOf().includes(k))&&!WF_KEYS[doc.workflow==='spec'?'metal':'spec'].includes(k));
  if(ui.mode==='p3d'&&doc.p3){const spec=doc.workflow==='spec',hand=doc.p3Setup==='handpainted';box.append(el('div',{class:'sub p3-material-section',text:(hand?'Hand-painted · ':'')+(spec?'Spec Gloss parameters':'PBR parameters')}));}
  for(const k of keys){const s=W.maps[k]||(W.maps[k]=fillDefaults().maps[k]),grey=MAP_DEFS[k].grey,isN=k==='normal',inputTex=s.src==='image'?L._fillImg&&L._fillImg[k]:s.src==='baked'||s.src==='conv'?M[s.mm]:null;
    const enabled=s.on&&doc.maps.includes(k);
    const row=el('div',{class:'fillbody'}),open=!!(enabled&&(matEd.open[k]||matEd.openAll)),card=el('div',{class:'fillcard fillrow'+(open?' open':'')+(enabled?'':' off')});
    card.dataset.materialChannel=k;card.title='Drop an image here for '+MAP_DEFS[k].label;
    card.addEventListener('dragover',e=>{if(![...e.dataTransfer.types].includes('Files'))return;e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect='copy';card.classList.add('material-drop');});
    card.addEventListener('dragleave',e=>{if(!card.contains(e.relatedTarget))card.classList.remove('material-drop');});
    card.addEventListener('drop',async e=>{e.preventDefault();e.stopPropagation();card.classList.remove('material-drop');const fs=[...e.dataTransfer.files].filter(fillImageFile);if(!fs.length){toast('Drop an image onto a material channel.');return;}
      /* (0.94.7, Kenn) several pictures at once: each goes to the channel its name says (BaseColor, Roughness, Normal…); the rest to this channel */
      if(fs.length===1&&L.fill.maps[k]&&(L.fill.maps[k].src==='conv'||L.fill.maps[k].src==='baked')&&typeof mcDropImage==='function'){const cs=L.fill.maps[k];matEdBegin(L);if(cs.src==='conv'){await mcDropToConvert(fs[0]);return;}/* (0.98.13, Kenn) a picture dropped on Converted opens the Convert tab with it, ready to convert */
        if(await mcDropImage(L,k,cs,fs[0],cs.src,()=>{edit(()=>{matEd.open[k]=true;},k,true);matEdCommit();}))toast('Added “'+fs[0].name+'” as a mesh map.');return;}
      const plan=[];let left=null;for(const f of fs){const c=typeof miChannel==='function'&&fs.length>1?miChannel(f.name):null;if(c&&L.fill.maps[c.k]&&!plan.some(x=>x[0]===c.k))plan.push([c.k,f]);else if(!left)left=f;}
      if(left&&!plan.some(x=>x[0]===k))plan.push([k,left]);
      for(const [ck,f] of plan){const cs=L.fill.maps[ck];await fillUseImage(L,ck,cs,f,()=>{edit(()=>{cs.on=true;matEd.open[ck]=true;},ck,true);matEdCommit();});}
      if(plan.length>1)toast('Put '+plan.length+' pictures into '+plan.map(([ck])=>MAP_DEFS[ck].label).join(', ')+'.');});
    const sumTxt=!enabled?'Off':s.src==='value'?(grey?Math.round(s.v*100)/100:'Colour'):s.src==='baked'?'Mesh map':s.src==='conv'?'Converted':s.src==='g3d'?'3D gradient':(s.name?'Image':'No image'),sw=enabled&&s.src==='value'?(grey?[s.v,s.v,s.v]:(s.c||[.5,.5,.5])):[.5,.5,.5];
    card.append(el('div',{class:'fillhead',onclick:e=>{if(e.target.closest('.chk'))return;matEd.open[k]=!card.classList.contains('open');card.classList.toggle('open',matEd.open[k]);}},
      el('span',{class:'chev',text:'▸'}),el('span',{class:'sw',style:'background:rgb('+sw.map(x=>Math.round(clamp(x,0,1)*255)).join(',')+')'}),el('span',{class:'nm',text:MAP_DEFS[k].label}),el('span',{class:'v',text:String(sumTxt)}),
      chk('fl_on_'+k,'',!!enabled,v=>{
        if(v&&!fillEnableDocMap(k))return;
        edit(()=>{s.on=v;matEd.open[k]=v;if(v&&isN&&s.src==='value')s.src='image';},k,true);
      })),row);
    if(enabled){const srcs=[...(isN?[]:[['value',grey?'Value':'Colour']]),['image','Image'],['baked','Mesh map'],['conv','Converted'],...(isN?[]:[['g3d','3D gradient']])];
      row.append(seg(srcs,s.src,v=>{
        edit(()=>{s.src=v;if(v==='baked'&&!(M[s.mm]&&!s.mm.startsWith('cv:')))s.mm=mks.find(x=>x===k)||(isN?'normal':mks.find(x=>x!=='normal'))||mks[0];if(v==='conv'&&!(M[s.mm]&&s.mm.startsWith('cv:')))s.mm=cks.find(x=>x==='cv:'+k)||cks[0];},k,true);},'Fill '+MAP_DEFS[k].label+' with'));
      if(s.src==='value'&&!isN){if(grey)row.append(makeSlider({id:'fl_v_'+k,label:k==='metal'?'Metallic':k==='rough'?'Roughness':k==='height'?'Height':k==='gloss'?'Glossiness':'Level',min:0,max:1,step:.01,value:s.v,fmt:pct,onInput:v=>edit(()=>{s.v=v;},k)}).el);
        else row.append(el('div',{class:'frow'},el('label',{text:'Colour'}),colourBtn('fl_c_'+k,()=>s.c||[.5,.5,.5],c=>edit(()=>{s.c=c;},k),MAP_DEFS[k].label+' colour')));}
      else if(s.src==='g3d'){if(!W.g3)W.g3=g3Default();row.append(g3Box({L,g:W.g3,row:null},grey));}
      else if(s.src==='conv'){
        /* the maps made by Filter › Mesh maps from material, as tiles */
        if(!cks.length)row.append(el('p',{class:'note',text:'No converted maps yet. Drop a picture here to convert it, or right-click a material layer › Mesh maps from this material.'}),el('button',{class:'btn sm',text:'Make them…',onclick:()=>dlgMatConvert(L)}));
        else row.append(el('div',{class:'cvtiles'},...cks.map(x=>el('button',{class:'cvtile'+(s.mm===x?' on':''),id:'fl_cv_'+k+'_'+x.slice(3),'aria-pressed':String(s.mm===x),text:msMeshName(x).replace(' (converted)',''),onclick:()=>edit(()=>{s.mm=x;},k,true)}))),
        el('div',{class:'chips'},el('button',{class:'btn sm',type:'button',id:'fl_cvl_'+k,text:'Send as layer',title:'Put the selected converted map in the layer stack as a layer',disabled:!M[s.mm],onclick:()=>mcSendLayer(s.mm)})),
        el('p',{class:'note',text:'Drop a picture here to open it in the Convert tab and make maps from it.'}));}
      else if(s.src==='baked'){
        if(!mks.length)row.append(el('p',{class:'note',text:'No baked maps in this texture set yet. Drop a picture here, or bake in the Bake tab and press Send to 3D Paint.'}));
        else{const pick=el('select',{id:'fl_mm_'+k,'aria-label':MAP_DEFS[k].label+' from the baked map'},...mks.map(x=>el('option',{value:x,text:(typeof P3_MESHMAP_NAMES!=='undefined'&&P3_MESHMAP_NAMES[x])||x})));
          pick.value=M[s.mm]?s.mm:mks[0];pick.onchange=()=>edit(()=>{s.mm=pick.value;},k);row.append(pick,el('button',{class:'btn sm',id:'fl_mml_'+k,text:'Send as layer',onclick:()=>mcSendLayer(pick.value)}),el('p',{class:'note',text:'Drop a picture here to add it as a mesh map.'}));
          if(k==='height')row.append(makeSlider({id:'fl_hs',label:'Bump strength',min:0,max:4,numericMax:20,step:.05,value:W.hStr==null?1:W.hStr,fmt:pct,onInput:v=>edit(()=>{W.hStr=v;},k)}).el);}}
      else{const has=!!(L._fillImg&&L._fillImg[k]);
        row.append(el('div',{class:'row wrap'},(()=>{const nm=el('span',{class:'note',text:s.name||(isN?'No normal map yet':'No image')});nm._hpv=()=>L._fillImg&&L._fillImg[k]?{t:L._fillImg[k],name:s.name||MAP_DEFS[k].label}:null;return nm;})(),el('button',{class:'btn sm',text:'Choose image…',id:'fl_img_'+k,onclick:()=>{matEdBegin(L);fillPickImage(L,k,s,()=>edit(()=>{},k,true));}}),...(isN?[]:[el('button',{class:'btn sm',text:'Textures…',id:'fl_tx_'+k,title:'Pick one from the Textures library (grunge, patterns, your own)',onclick:()=>txPickDlg(k)})])));
        if(has&&MAP_DEFS[k].grey&&!isN&&!L._fillImg[k].mono){const sg=seg([['auto','Auto'],['r','Red'],['g','Green'],['b','Blue'],['a','Alpha'],['lum','Brightness']],s.ch||'auto',v=>edit(()=>{s.ch=v;},k),'Take this channel of the picture');sg.id='fl_ch_'+k;sg.title='Which channel of the picture this map reads (for a mix map: roughness in green, metal in blue…)';row.append(el('div',{class:'frow'},el('label',{text:'Channel'}),sg));}
        if(has&&typeof udimImgBox==='function'&&udimImgBox())row.append(fillTilesRow(L,k,s,edit));
        if(has)row.append(makeSlider({id:'fl_t_'+k,label:W.proj==='tri'?'Scale':'Tile',min:.25,max:1000,numericMin:.01,numericMax:Infinity,step:.25,value:s.tile||1,fmt:v=>v+'×',onInput:v=>edit(()=>{s.tile=v;},k)}).el,
          makeSlider({id:'fl_r_'+k,label:'Turn',min:-180,max:180,step:1,value:s.rot||0,fmt:v=>v+'°',onInput:v=>edit(()=>{s.rot=v;},k)}).el);
        else if(s.name)row.append(el('p',{class:'note',text:'Choose the image again to change its tiling.'}));
        if(k==='height'&&has)row.append(makeSlider({id:'fl_hs',label:'Bump strength',min:0,max:4,numericMax:20,step:.05,value:W.hStr==null?1:W.hStr,fmt:pct,onInput:v=>edit(()=>{W.hStr=v;},k)}).el,
          el('p',{class:'note',text:'Height makes bump detail: the normal follows it, on the model and in exported normal maps.'}));}
      if(k==='height'&&s.src==='value')row.append(el('p',{class:'note',text:'Use a mask, image, or gradient to vary the height and create bumps.'}));
      if(inputTex)row.append(makeSlider({id:'fl_con_'+k,label:'Contrast',min:-1,max:1,step:.01,value:s.con||0,fmt:v=>Math.round(v*100)+'%',onInput:v=>edit(()=>{s.con=v;},k)}).el);}
    box.append(card);}
  if(fillHasAlpha(L))box.append(chk('fl_alpha','Cut out by the material’s transparency',fillAlphaOn(L),v=>{matEdCommit();fillAlphaMask(L,v);renderMatEd(true);}),
    el('p',{class:'note',text:'This material’s picture has see-through parts. Tick this to add a mask from its transparency, so the layers under show through in every map (colour, roughness, normal…).'}));
  box.append(chk('fl_cover','Hide the bumps below',W.coverH!==false,v=>edit(()=>{W.coverH=v;},null)),
    el('p',{class:'note',text:'On: this material covers the height and normal detail of the layers under it. Off: its bumps are added on top of theirs.'}));
  const miss=['rough','metal','normal','emis','opac'].filter(k=>!doc.maps.includes(k)&&!(doc.workflow==='spec'&&(k==='rough'||k==='metal')));
  if(miss.length)box.append(el('div',{class:'chips'},el('span',{class:'note',text:'Add a map:'}),...miss.map(k=>el('button',{class:'btn sm',text:MAP_DEFS[k].label,onclick:()=>{matEdCommit();setDocMaps([...doc.maps,k],'Add a map for the material');fillRender(L);renderMatEd(true);}}))));
  box.append(el('div',{class:'chips'},el('button',{class:'btn sm',id:'fl_save',text:'Save to Materials',title:'Keep this material in the Materials tab for other layers and projects',onclick:()=>{matEdCommit();if(typeof matSaveFromFill==='function')matSaveFromFill(L,L.fill);}})),
    el('p',{class:'note',text:'Painting on a material layer paints its mask: black hides the material, white shows it.'}));}
/* (0.75.1) materials with see-through parts: a tick adds / removes a mask row made from their transparency */
function fillHasAlpha(L){const f=L&&L.fill;if(!f)return false;const o=f.maps.opac;if(o&&o.on)return true;if(f.decal)return true;
  const t=L._fillImg&&L._fillImg.base;if(!f.maps.base||!f.maps.base.on||f.maps.base.src!=='image'||!t)return false;
  if(L._alphaChk&&L._alphaChk.t===t)return L._alphaChk.has;const s=makeTarget(64,64,8,false);copyScaled(t,s);const d=captureRegionNow(s,0,0,64,64).data;disposeTarget(s);
  let has=false;for(let i=3;i<d.length;i+=4)if(d[i]<250){has=true;break;}L._alphaChk={t,has};return has;}
const fillAlphaOn=L=>!!(L&&L.mask&&L.mask.stack&&L.mask.stack.some(r=>r.kind==='alpha'));
function fillAlphaMask(L,on){if(!isLayer(L)||!L.fill||fillAlphaOn(L)===!!on)return;
  msRecord(L,on?'Cut out by transparency':'Remove the transparency cut-out',()=>{
    if(on){if(!L.mask){L.mask=makeMask(1);L.mask._rows=new Set();L.mask._alphaMade=true;const f=msRow('fill');L.mask.stack=[f];L.mask._rows.add(f);}else msMakeStack(L);
      const r=msRow('alpha',{mode:'multiply'});L.mask.stack.push(r);L.mask._rows.add(r);}
    else{L.mask.stack=L.mask.stack.filter(r=>r.kind!=='alpha');
      /* a mask made only for this, and not painted since, goes away again */
      if(L.mask._alphaMade&&L.mask.stack.every(r=>r.kind==='fill')){L.mask=null;L.editMask=false;if(ui.viewMask)ui.viewMask=false;return;}}
    L.mask._key=null;L.lookVer=(L.lookVer||0)+1;});
  changed(L);renderLayers();requestRender(true);}
/* the layer's material: brings the Material panel forward on it (double-click a material layer, Fill settings…) */
function dlgFillLayer(L){L=L||doc.active;if(!isLayer(L)||!L.fill){toast('Select a fill layer.');return;}if(doc.active!==L){selectOnly(L);renderLayers();}
  showPanel('matEd');renderMatEd(true);}
/* the panel follows the selected layer */
/* (0.27) picking another layer (which only restyles the rows) also shows it here; this used to happen only by luck */
function matEdFollow(){if((matEd.shown!==doc.active&&!(matEd.shown===null&&matEd.shownRow&&typeof msRowOf==='function'&&ui.msSel&&msRowOf(ui.msSel)===matEd.shownRow))||(doc.active&&doc.active.fill&&!document.querySelector('#matEdBody .matHead')))renderMatEd();}
{const ur=updateRowClasses;updateRowClasses=function(...a){const r=ur.apply(this,a);matEdFollow();return r;};}
{const rl=renderLayers;renderLayers=function(...a){const r=rl.apply(this,a);if((matEd.shown!==doc.active&&!(matEd.shown===null&&matEd.shownRow&&typeof msRowOf==='function'&&ui.msSel&&msRowOf(ui.msSel)===matEd.shownRow))||(doc.active&&doc.active.fill&&!document.querySelector('#matEdBody .matHead')))renderMatEd();return r;};}
const fillImageFile=f=>/^image\//.test(f.type)||/\.(png|jpe?g|webp|tga|tiff?|bmp|psd|exr|hdr|dds)$/i.test(f.name);
async function fillUseImage(L,k,s,f,done){const root=doc.root,W=L.fill;let t;try{t=await fileTarget(f);}catch(e){toast('Could not read '+f.name+': '+(e.message||e));return;}
  if(doc.root!==root||!inDoc(L)||L.fill!==W||W.maps[k]!==s){disposeTarget(t);toast('The material changed while the image was loading. Drop it again.');return;}
  if(!fillEnableDocMap(k)){disposeTarget(t);toast('This material cannot use the '+MAP_DEFS[k].label+' channel.');return;}
  matEdBegin(L);setWrap(t,true);L._fillImg=L._fillImg||{};L._fillImg[k]=t;s.src='image';s.name=f.name;done();}
async function fillPickImage(L,k,s,done){const fs=await pickFiles('image/*',false,'Images',['png','jpg','jpeg','webp','tga','tif','tiff','bmp','psd','exr','hdr']);const f=fs[0];if(!f){done();return;}await fillUseImage(L,k,s,f,done);}
/* painting, filters and fills on a fill layer go to its mask */
/* painting, filling or a gradient on a material without a mask: the material itself is made from its settings,
   so the paint goes into a new black mask (Kenn: paint white to reveal, like Substance) (one undo step) */
/* (0.28, Kenn) a material layer without a mask: painting, filling and gradients do nothing at all (it is made from its
   settings; add a mask to show it in places) */
function fillNoMask(){const n=doc.active;return ui.mode!=='bake'&&!sel.quick&&isLayer(n)&&!!n.fill&&!n.mask&&!n.fx;}
function fillMaskEdit(n){if(isLayer(n)&&n.fill&&n.mask&&!n.editMask)n.editMask=true;}
/* Convert to pixels: the layer keeps what it shows now and becomes a normal layer */
function fillRasterize(L){if(!L||!L.fill)return;const f=L.fill;for(const k of mapKeysOf(L))if(mapSolid(L,k)||mapLive(L,k))ensureMapTarget(L,k);L.fill=null;pushUndo({label:'Convert fill to pixels',refs:[L],undo(){L.fill=f;renderLayers();},redo(){L.fill=null;renderLayers();}});renderLayers();}
/* Preview shading samples the original material maps on the GPU. Read back only the
   small finished preview, never a full document or a CPU copy of each material map. */
let P_MATPREVIEW=null;
const FS_MATPREVIEW=`uniform vec2 uSize; uniform sampler2D uBase; uniform sampler2D uRough; uniform sampler2D uMetal; uniform sampler2D uHeight; uniform sampler2D uNormal;
uniform int uBaseOn; uniform int uRoughOn; uniform int uMetalOn; uniform int uHeightOn; uniform int uNormalOn;
uniform vec3 uColor; uniform float uR; uniform float uM; uniform float uH;
uniform vec2 uBaseTile; uniform vec2 uRoughTile; uniform vec2 uMetalTile; uniform vec2 uHeightTile; uniform vec2 uNormalTile;
uniform vec4 uRot; uniform float uNormalRot;
vec2 uvAt(vec2 uv,vec2 tile,float angle){float a=cos(angle),b=sin(angle);return mat2(a,b,-b,a)*(uv*tile-.5)+.5;}
vec3 sampleColor(sampler2D im,vec2 uv){vec4 c=texture(im,uv);return c.a>1e-6?c.rgb/c.a:vec3(0);}
void main(){vec2 q=vec2(gl_FragCoord.x/uSize.x*2.0-1.0,1.0-gl_FragCoord.y/uSize.y*2.0);float rr=dot(q,q);if(rr>=1.0){o=vec4(0);return;}
vec3 N=vec3(q,sqrt(1.0-rr));vec2 uv=vec2(.5+atan(N.x,N.z)/6.2831853,.5-asin(N.y)/3.1415927);uv.x*=2.0;
vec3 T=normalize(vec3(N.z,0,-N.x)),B=normalize(cross(N,T));vec3 bump=vec3(0,0,1);
if(uNormalOn==1){bump=sampleColor(uNormal,uvAt(uv,uNormalTile,uNormalRot))*2.0-1.0;float a=cos(uNormalRot),b=sin(uNormalRot);bump.xy=mat2(a,-b,b,a)*bump.xy;}
if(uHeightOn==1){vec2 t=uvAt(uv,uHeightTile,uRot.w),e=1.0/vec2(textureSize(uHeight,0));float hx=sampleColor(uHeight,t+vec2(e.x,0)).r-sampleColor(uHeight,t-vec2(e.x,0)).r,hy=sampleColor(uHeight,t+vec2(0,e.y)).r-sampleColor(uHeight,t-vec2(0,e.y)).r;bump.xy+=vec2(-hx,hy)*uH*6.0;}
N=normalize(T*bump.x+B*bump.y+N*max(bump.z,.001));vec3 c=uBaseOn==1?sampleColor(uBase,uvAt(uv,uBaseTile,uRot.x)):uColor;c=pow(max(c,vec3(0)),vec3(2.2));
float r=clamp(uRoughOn==1?sampleColor(uRough,uvAt(uv,uRoughTile,uRot.y)).r:uR,.04,1.0),mt=clamp(uMetalOn==1?sampleColor(uMetal,uvAt(uv,uMetalTile,uRot.z)).r:uM,0.0,1.0);
vec3 L=normalize(vec3(-.5,.6,.65)),H=normalize(L+vec3(0,0,1));float nl=max(0.0,dot(N,L)),nh=max(0.0,dot(N,H)),sp=pow(nh,2.0+(1.0-r)*(1.0-r)*120.0)*(1.0-r*.7)*(.3+mt*.7);
float Ry=2.0*N.z*N.y,sky=(.25+.75*clamp(Ry*.5+.5,0.0,1.0))*(1.0-r*.55)+r*.2,fr=pow(1.0-clamp(N.z,0.0,1.0),3.0),amb=.18+.1*N.y;
vec3 spec=mix(vec3(.04+.5*fr*(1.0-r)),c,mt),color=c*(1.0-mt)*(nl*.9+amb)+spec*(sp*1.6+sky*mix(.8,1.1,mt));float alpha=clamp((1.0-rr)*uSize.x*.5,0.0,1.0);o=vec4(pow(clamp(color,0.0,1.0),vec3(1.0/2.2))*alpha,alpha);}`;
/* (0.51) Spec/Gloss material: the same conversion the viewer makes (FS_SG2MR in core/workflow.js), on the material's own values,
   so the preview shows its Specular colour and Glossiness */
function matSgValues(f){const val=k=>{const s=f.maps?.[k];return s&&s.on&&s.src==='value'?s:null;};
  const D=f.maps?.base?.on?(f.maps.base.c||[.7,.7,.7]):[.72,.72,.72],sp=val('spec'),gl=val('gloss');
  const S=sp?(sp.c||[.22,.22,.22]):[.22,.22,.22],g=gl?gl.v:(f.maps?.gloss?.v??.5);
  const lin=c=>Math.pow(Math.max(c,0),2.2),lum=c=>Math.sqrt(.299*c[0]*c[0]+.587*c[1]*c[1]+.114*c[2]*c[2]);
  const Dl=D.map(lin),Sl=S.map(lin),oms=1-Math.max(...Sl),dl=lum(Dl),sl=lum(Sl);
  let m=0;if(sl>=.04){const a=.04,b=dl*oms/(1-a)+sl-2*a,c=a-sl,q=Math.max(b*b-4*a*c,0);m=Math.min(1,Math.max(0,(-b+Math.sqrt(q))/(2*a)));}
  const bd=Dl.map(x=>x*oms/(1-.04)/Math.max(1-m,1e-4)),bs=Sl.map(x=>(x-.04*(1-m))/Math.max(m,1e-4));
  const B=[0,1,2].map(i=>Math.min(1,Math.max(0,bd[i]+(bs[i]-bd[i])*m*m)));
  return {color:B.map(x=>Math.pow(x,1/2.2)),metal:m,rough:Math.min(1,Math.max(0,1-g))};}
const matPreviewProg=()=>P_MATPREVIEW||(P_MATPREVIEW=program(FS_MATPREVIEW));
function matPreviewPixels(f,I,S){matPreviewProg();const U={uSize:[S,S],uColor:f.maps?.base?.on?(f.maps.base.c||[.7,.7,.7]):[.72,.72,.72],uR:f.maps?.rough?.on?(f.maps.rough.v??.5):.5,uM:f.maps?.metal?.on?(f.maps.metal.v??0):0,uH:f.hStr??1},keys=['base','rough','metal','height','normal'],rots=[];
  if(doc.workflow==='spec'){const sg=matSgValues(f);U.uColor=sg.color;U.uR=sg.rough;U.uM=sg.metal;}
for(const k of keys){const m=f.maps?.[k],name=k[0].toUpperCase()+k.slice(1),on=!!(m?.on&&m.src!=='value'&&I[k]?.tex);U['u'+name]=on?I[k].tex:dummy;U['u'+name+'On']={int:on?1:0};U['u'+name+'Tile']=[m?.tile??1,m?.tile??1];rots.push((m?.rot||0)*Math.PI/180);}U.uRot=rots.slice(0,4);U.uNormalRot=rots[4];const t=makeTarget(S,S,8,false);try{run(P_MATPREVIEW,t,U);const d=captureRegionNow(t,0,0,S,S).data;for(let i=0;i<d.length;i+=4)if(d[i+3]){const a=255/d[i+3];d[i]=Math.min(255,Math.round(d[i]*a));d[i+1]=Math.min(255,Math.round(d[i+1]*a));d[i+2]=Math.min(255,Math.round(d[i+2]*a));}return d;}finally{disposeTarget(t);}}
function matPreviewEl(getF,getImgs,size,scale){const S0=size||96,S=scale?Math.round(S0*scale):Math.min(1024,Math.max(256,Math.round(S0*Math.max(window.devicePixelRatio||1,4)))),cv2=el('canvas',{class:'matprev',width:S,height:S,style:'width:'+S0+'px;height:'+S0+'px','aria-hidden':'true'});
  const redrawGPU=()=>{const x=cv2.getContext('2d'),id=x.createImageData(S,S);id.data.set(matPreviewPixels(getF(),getImgs()||{},S));x.putImageData(id,0,0);};
  redrawGPU();return {el:cv2,redraw:redrawGPU};
}
/* (0.97.26, Georgian: UV tiles) in a set with several UV tiles a picture covers ONE tile and repeats in each, like Painter's
   UV tiling, unless it holds all the tiles (s.atlas: made from tile files; or, when unknown, shaped like the whole tile canvas) */
function fillUdimT(t,s,bk){const box=typeof udimImgBox==='function'?udimImgBox():null;if(!box)return [1,1];const {nx,ny}=box.B,whole=[1/nx,1/ny];
  /* the UV mapping (pxfUniforms) already repeats per tile; a picture that holds every tile, or a baked map, undoes that */
  if(bk)return whole;if(!t||!t.w)return [1,1];
  if(s&&s.atlasOf===s.name){if(s.atlas===true)return whole;if(s.atlas===false)return [1,1];}
  return nx!==ny&&Math.abs(t.w/t.h-nx/ny)<.03*(nx/ny)?whole:[1,1];}

/* the "Tiles" row of a picture channel in a UDIM set: All, or just the tiles you tick (the rest stay empty) */
function fillTilesRow(L,k,s,edit){const B=udimImgBox(),ids=B.B.tiles.map(T=>T.id),cur=s.tiles&&s.tiles.length?s.tiles:null;
  const chip=(id,t)=>{const on=id==null?!cur:!!(cur&&cur.includes(id));return el('button',{type:'button',class:'tsschip'+(on?' on':''),id:'fl_tile_'+k+'_'+(id==null?'all':id),'aria-pressed':String(on),text:t,
    title:id==null?'The picture covers every tile':'Tick the tiles this picture covers; the others stay empty (click again to remove)',
    onclick:()=>edit(()=>{if(id==null){delete s.tiles;return;}const set=new Set(s.tiles||[]);if(set.has(id))set.delete(id);else set.add(id);s.tiles=set.size&&set.size<ids.length?[...set]:undefined;if(!s.tiles)delete s.tiles;},k,true)},);};
  return el('div',{class:'frow'},el('label',{text:'Tiles'}),el('div',{class:'tsschips'},chip(null,'All'),...ids.map(id=>chip(id,String(id)))));}
