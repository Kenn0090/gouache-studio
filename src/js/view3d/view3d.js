/* ================= 3D view =================
   The model is drawn by the same GPU context as the canvas, so it uses the document's maps
   directly (no copying through the CPU). The canvas element spans the painting area and the
   3D pane; the 2D view draws first and the 3D picture is copied into the pane's part. */
const VS_3D=`#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT; layout(location=3) in vec4 aTan; layout(location=4) in vec3 aD;
uniform mat4 uVP; uniform float uUVs; uniform sampler2D uH; uniform float uDisp; uniform int uUseH; uniform int uUseUDIM; uniform vec2 uUDIMTile;
uniform float uMorph; uniform vec3 uMorphOff; uniform float uSnap; uniform int uBakeWave; uniform float uBakeWaveT; uniform float uBakeWaveAmp; uniform float uBakeWaveMinY; uniform float uBakeWaveMaxY;
out vec3 vP; out vec3 vN; out vec2 vT; out vec4 vTan; out float vBakeWaveY;
void main(){ vec2 t=aT*uUVs; vec3 p=aP; vec3 nn=aN; if(uUseH==1&&uDisp!=0.0){ float h=textureLod(uH,uUseUDIM==1?fract(t):t,0.0).r-0.5; p+=aD*h*uDisp; }
  vBakeWaveY=aP.y;
  if(uBakeWave==1){ float range=max(uBakeWaveMaxY-uBakeWaveMinY,0.001); float height=(aP.y-uBakeWaveMinY)/range; float head=1.08-fract(uBakeWaveT)*1.16; float d=height-head; float pulse=max(1.0-abs(d)/0.075,0.0); p+=aD*(pulse*uBakeWaveAmp); }
  /* (0.55) unfold: the model slides into its flat UV layout (Bake tab review) */
  if(uMorph>0.0){ float k=uMorph*uMorph*(3.0-2.0*uMorph); p=mix(p,vec3((aT.x-0.5)*2.2,(0.5-aT.y)*2.2,0.0)+uMorphOff,k); nn=normalize(mix(aN,vec3(0.0,0.0,1.0),k)); }
  vP=p; vN=nn; vT=t; vTan=aTan; gl_Position=uVP*vec4(p,1.0);
  /* (0.70) Retro shader: corners snap to a coarse screen grid, the wobble of old consoles */
  if(uSnap>0.0){ vec2 g=vec2(uSnap); gl_Position.xy=floor(gl_Position.xy/gl_Position.w*g+0.5)/g*gl_Position.w; } }`;
/* tone mapping: 0 soft, 1 filmic (quick ACES fit), 2 ACES (full), 3 AgX, 4 PBR Neutral (Khronos), 5 none */
const TONE_GLSL=`vec3 acesHill(vec3 c){ const mat3 I=mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777); const mat3 O=mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
  c=I*(c/0.6); vec3 a=c*(c+0.0245786)-0.000090537; vec3 b=c*(0.983729*c+0.4329510)+0.238081; return clamp(O*(a/b),0.0,1.0); }
vec3 agxCurve(vec3 x){ vec3 x2=x*x, x4=x2*x2; return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+0.4298*x2+0.1191*x-0.00232; }
vec3 agxMap(vec3 c){ const mat3 S2R=mat3(0.6274,0.0691,0.0164, 0.3293,0.9195,0.0880, 0.0433,0.0113,0.8956); const mat3 R2S=mat3(1.6605,-0.1246,-0.0182, -0.5876,1.1329,-0.1006, -0.0728,-0.0083,1.1187);
  const mat3 IN=mat3(0.856627153315983,0.137318972929847,0.11189821299995, 0.0951212405381588,0.761241990602591,0.0767994186031903, 0.0482516061458583,0.101439036467306,0.811302368396859);
  c=IN*(S2R*c); c=max(c,vec3(1e-10)); c=clamp((log2(c)+12.47393)/16.500,0.0,1.0); c=agxCurve(c); c=inverse(IN)*c; c=pow(max(c,vec3(0.0)),vec3(2.2)); return clamp(R2S*c,0.0,1.0); }
vec3 pbrNeutral(vec3 c){ const float sc=0.76; const float ds=0.15; float x=min(c.r,min(c.g,c.b)); float off=x<0.08?x-6.25*x*x:0.04; c-=off; float pk=max(c.r,max(c.g,c.b)); if(pk<sc) return c;
  float d=1.0-sc; float np=1.0-d*d/(pk+d-sc); c*=np/pk; float g=1.0-1.0/(ds*(pk-np)+1.0); return mix(c,vec3(np),g); }
vec3 tone(vec3 c){ if(uTone==1){ c*=0.6; return clamp((c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14),0.0,1.0); } if(uTone==2) return acesHill(c); if(uTone==3) return agxMap(c); if(uTone==4) return clamp(pbrNeutral(c),0.0,1.0); if(uTone==5) return clamp(c,0.0,1.0); return c/(1.0+c*0.12); }`;
const TONE_LIST=[['filmic','Filmic',1],['aces','ACES',2],['agx','AgX',3],['khr','PBR Neutral',4],['neutral','Soft',0],['none','None (linear)',5]];
const toneInt=s=>{const t=TONE_LIST.find(x=>x[0]===(s&&s.tone));return t?t[2]:1;};
const FS_3D=`in vec3 vP; in vec3 vN; in vec2 vT; in vec4 vTan;
uniform int uUseUDIM; uniform vec2 uUDIMTile;
uniform sampler2D uBase; uniform sampler2D uRough; uniform sampler2D uMetal; uniform sampler2D uNrm; uniform sampler2D uAO; uniform sampler2D uEmis; uniform sampler2D uOpac; uniform sampler2D uThick;
uniform int uUseSafeMip;
uniform vec4 uVLA[4]; uniform vec4 uVLB[4]; uniform vec4 uVLC[4]; uniform int uVLN;
uniform int uBackdrop; uniform int uFlipY; uniform int uHas; uniform vec2 uDef; uniform vec3 uCam; uniform vec3 uSun; uniform float uSunI; uniform float uSkyI; uniform float uExpo; uniform int uUnlit; uniform int uClip;
/* the HDRI (0.26): 6 levels from sharp to fully rough, and the diffuse light */
uniform int uEnvOn; uniform float uEnvRot; uniform float uEnvI; uniform sampler2D uEnv0; uniform sampler2D uEnv1; uniform sampler2D uEnv2; uniform sampler2D uEnv3; uniform sampler2D uEnv4; uniform sampler2D uEnv5; uniform sampler2D uIrr; uniform int uTone;
/* the texture set's shader: 0 standard, 1 skin, 2 anisotropic metal, 3 velvet, 4 toon, 5 cel, 6 spec/gloss view, 7 panner, 8 retro (N64 / PSX); its settings */
uniform int uMetalView; uniform float uMetalRough; uniform bool uWorldNormalView;
uniform int uBevelMaterial; uniform float uBevelMetal; uniform float uBevelRough;
uniform int uSkinPass; uniform int uCxN; uniform vec4 uCxA[8]; uniform vec4 uCxB[8]; uniform vec4 uCxC[8]; uniform vec4 uCxR; uniform float uTime; uniform float uFurK; uniform vec4 uSkin; uniform vec4 uShE; uniform int uSh; uniform vec4 uShP; uniform vec4 uShQ; uniform vec3 uShC; uniform vec3 uShD;
/* the Panner shader (0.40): each map slid by its own offset */
uniform vec2 uPB; uniform vec2 uPR; uniform vec2 uPM; uniform vec2 uPN; uniform vec2 uPA; uniform vec2 uPE; uniform vec2 uPO;
const float PI=3.14159265;
vec3 lin(vec3 c){ return pow(max(c,0.0),vec3(2.2)); }
vec3 sky(vec3 d){ float y=d.y; vec3 zen=vec3(0.32,0.45,0.72),hor=vec3(0.78,0.80,0.84),gnd=vec3(0.24,0.22,0.20);
  return y>0.0?mix(hor,zen,pow(y,0.6)):mix(hor,gnd,pow(-y,0.4)); }
vec2 envUV(vec3 d){ return vec2(atan(d.x,-d.z)/(2.0*PI)+0.5+uEnvRot, acos(clamp(d.y,-1.0,1.0))/PI); }
vec3 envLv(int i,vec2 uv){ if(i<=0) return texture(uEnv0,uv).rgb; if(i==1) return texture(uEnv1,uv).rgb; if(i==2) return texture(uEnv2,uv).rgb; if(i==3) return texture(uEnv3,uv).rgb; if(i==4) return texture(uEnv4,uv).rgb; return texture(uEnv5,uv).rgb; }
vec3 envSpec(vec3 R,float r){ if(uEnvOn==0) return mix(sky(R),mix(sky(R),vec3(0.55),0.5),r*r); vec2 uv=envUV(R); float f=clamp(r,0.0,1.0)*5.0; int i=int(floor(f)); return mix(envLv(i,uv),envLv(min(i+1,5),uv),f-float(i))*uEnvI; }
vec3 envDif(vec3 N){ if(uEnvOn==0) return mix(sky(N),vec3(0.5),0.35); return texture(uIrr,envUV(N)).rgb*uEnvI; }
/* split-sum reflection factor (Karis' fit) */
vec2 envBRDF(float NdV,float r){ vec4 rr=r*vec4(-1.0,-0.0275,-0.572,0.022)+vec4(1.0,0.0425,1.04,-0.04); float a004=min(rr.x*rr.x,exp2(-9.28*NdV))*rr.x+rr.y; return vec2(-1.04,1.04)*a004+rr.zw; }
${STUDIO_SHADOW_GLSL}
${STUDIO_LIGHT_GLSL}
${TONE_GLSL}
/* Clamp minification near packed UV borders so lower mip levels cannot sample a neighbouring island. */
void mapGrad(vec2 uv,out vec2 dx,out vec2 dy){dx=dFdx(uv);dy=dFdy(uv);if(uUseSafeMip==0)return;
 ivec2 sz=textureSize(uThick,0),p=clamp(ivec2(floor(uv*vec2(sz))),ivec2(0),sz-1);float maxLod=texelFetch(uThick,p,0).r*16.0;
 vec2 x=dx*vec2(sz),y=dy*vec2(sz);float lod=max(0.0,0.5*log2(max(dot(x,x),dot(y,y))));
 if(lod>maxLod){float k=exp2(maxLod-lod);dx*=k;dy*=k;}}
/* (0.70) Retro shader: every map is read as a small grid of texels (uShP.x across), unfiltered, 3-point (N64) or bilinear (uShP.y) */
vec4 retroSample(sampler2D tex,vec2 uv,vec2 dx,vec2 dy){ vec2 sz=vec2(textureSize(tex,0)); vec2 R=vec2(max(uShP.x,1.0)); R.y*=sz.y/sz.x;
  vec2 gx=dx*sz,gy=dy*sz; float lod=max(log2(max(sz.x/R.x,1.0)),0.5*log2(max(max(dot(gx,gx),dot(gy,gy)),1.0))); vec2 g=uv*R;
  if(uShP.y<0.5) return textureLod(tex,(floor(g)+0.5)/R,lod);
  vec2 q=g-0.5,i=floor(q),f=fract(q);
  vec4 a=textureLod(tex,(i+vec2(0.5,0.5))/R,lod),b=textureLod(tex,(i+vec2(1.5,0.5))/R,lod),c=textureLod(tex,(i+vec2(0.5,1.5))/R,lod),d=textureLod(tex,(i+vec2(1.5,1.5))/R,lod);
  if(uShP.y>1.5) return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
  return (f.x+f.y<1.0)?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.0-f.x)+(b-d)*(1.0-f.y); }
float retroBayer(vec2 p){ ivec2 i=ivec2(mod(p,4.0)); int v=0; for(int k=0;k<2;k++){ int x=(i.x>>k)&1,y=(i.y>>k)&1; v|=(((x^y)<<1)|y)<<(2*(1-k)); } return (float(v)+0.5)/16.0; }
float hsh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float hsh3(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
// Each plane has two families of short, irregular strokes. Cross-fade between octave
// scales so the ink stays legible as the model or camera changes size.
float hatchStroke(vec2 p,float width,float breakup,float phase){
  vec2 cell=floor(p+vec2(0.0,0.5)), f=fract(p+vec2(0.0,0.5));
  float rn=hsh(vec2(cell.y,11.7));
  float wave=sin(p.x*2.7+rn*6.28)*0.10+sin(p.x*5.0+p.y)*0.032+sin(p.x*1.9+rn*6.28+phase)*0.065*uShQ.z;
  float dist=abs(f.y-0.5-wave*breakup);
  float aa=clamp(fwidth(p.y)*0.54,0.02,0.25);
  float line=1.0-smoothstep(max(0.0,width-aa),width+aa,dist);
  float dry=smoothstep(0.06,0.42,hsh(cell*vec2(1.0,7.0)+floor(f.x*4.0)*0.23));
  float ends=smoothstep(0.03,0.22,f.x)*(1.0-smoothstep(0.77,0.98,f.x));
  return line*mix(1.0,0.34+0.66*ends*dry,breakup);
}
float hatchScale(vec2 p,float width,float breakup,float phase){
  float fw=max(length(vec2(dFdx(p.y),dFdy(p.y))),0.00001);
  float oct=log2(max(0.00001,1.0/(uShP.x*fw))),level=floor(oct);
  vec2 q=p*exp2(level);
  float blend=smoothstep(0.32,0.98,fract(oct));
  return mix(hatchStroke(q,width,breakup,phase),hatchStroke(q*2.0,width,breakup,phase),blend);
}
float hatchImage(vec2 p,float dark,float phase){
  float fw=max(max(length(dFdx(p)),length(dFdy(p))),0.00001);
  float oct=log2(max(0.00001,1.0/(uShP.x*fw))),level=floor(oct);
  vec2 q=p*exp2(level)*0.25;
  q+=vec2(sin(q.y*6.1+phase),cos(q.x*4.3+phase))*uShP.w*uShQ.z*0.022;
  vec4 stampA=texture(uThick,q),stampB=texture(uThick,q*2.0);
  vec4 stamp=mix(stampA,stampB,smoothstep(0.32,0.98,fract(oct)));
  float grey=dot(stamp.rgb,vec3(0.2126,0.7152,0.0722));
  float value=uShE.z>0.5?grey:max(0.0,stamp.a-grey);
  return value*smoothstep(0.015,0.82,dark);
}
float hatchPlane(vec2 p,float dark,float breakup,float phase){
  float cs=cos(uSkin.x),sn=sin(uSkin.x);
  p=mat2(cs,sn,-sn,cs)*p;
  if(uShE.y>0.5)return hatchImage(p,dark,phase);
  float first=smoothstep(0.02,0.55,dark),second=smoothstep(0.42,0.99,dark);
  float a=hatchScale(vec2(p.x+p.y,p.x-p.y)*0.7071,0.055+first*0.115,breakup,phase);
  if(uShE.w>0.5&&uShE.w<1.5)return a*first;
  float b=hatchScale(vec2(p.x-p.y,p.x+p.y)*0.7071+vec2(1.8,0.43),0.04+second*0.102,breakup,phase+1.4);
  if(uShE.w>1.5){
    float fine=hatchScale(vec2(p.x+p.y,p.x-p.y)*1.4142+vec2(0.4,0.32),0.054,0.78,phase);
    a=max(a*0.76,fine*0.56);b*=0.50;
  }
  return 1.0-(1.0-a*first)*(1.0-b*second*0.86);
}
uniform int uBaseMono;
vec4 mapSample(sampler2D tex,vec2 uv){vec2 dx,dy;mapGrad(uv,dx,dy);if(uSh==8)return retroSample(tex,uv,dx,dy);return textureGrad(tex,uv,dx,dy);}
/* (0.98.11, Kenn: an eye shader) the iris sits below a clear cornea: the view bends going in (refraction), the iris is read at its own depth (parallax),
   and the pupil opens and closes by re-mapping the painted iris. uShP = centre x, y, iris radius, pupil; uShQ = depth, refraction, limbal ring, cornea roughness */
float gEyeC=0.0,gEyeR=1.0,gEyeP=0.0,gEyeCa=0.0;
vec2 eyeUV(vec2 uv){ vec2 c=uShP.xy; float R=max(uShP.z,1e-3); vec2 d=uv-c; float r=length(d);
  vec3 Ng=normalize(vN); vec3 T=normalize(vTan.xyz-Ng*dot(Ng,vTan.xyz)), B=cross(Ng,T)*vTan.w; vec3 V=normalize(uCam-vP);
  vec3 Vt=vec3(dot(V,T),dot(V,B),dot(V,Ng)); vec3 Vr=normalize(vec3(Vt.xy*(1.0-uShQ.y*0.45),max(Vt.z,0.15)));
  float cm=1.0-smoothstep(R*0.92,R*1.12,r); gEyeC=cm;
  vec2 d2=d-Vr.xy/max(Vr.z,0.2)*uShQ.x*R*cm; float r2=length(d2);
  float pt=uShD.x*R, pn=clamp(pt*uShP.w*2.0,R*0.04,R*0.92), rs;
  if(r2>=R) rs=r2; else if(r2>pn) rs=pt+(r2-pn)*(R-pt)/max(R-pn,1e-4); else rs=r2*pt/max(pn,1e-4);
  gEyeR=r2; gEyeP=pn; vec3 L=normalize(uSun); vec2 Lt=vec2(dot(L,T),dot(L,B)); vec2 dn=d2/max(r2,1e-5);
  gEyeCa=pow(max(dot(dn,-Lt/(length(Lt)+1e-4)),0.0),3.0)*smoothstep(pn,R*0.75,r2)*(1.0-smoothstep(R*0.8,R,r2))*length(Lt);
  return c+d2*(rs/max(r2,1e-5)); }
void main(){ if(uUseUDIM==1&&any(notEqual(floor(vT),uUDIMTile)))discard; vec2 uv=uUseUDIM==1?fract(vT):vT; if(uSh==19&&uCxR.x>0.5) uv=(floor(uv*uCxR.x)+0.5)/uCxR.x; if(uSh==20) uv=eyeUV(uv); vec2 dUx=dFdx(uv),dUy=dFdy(uv); vec4 b=mapSample(uBase,uv+uPB); if(uBaseMono==1) b=vec4(b.rrr,1.0); /* (0.98.25, Georgian: one-channel maps showed red) a one-channel picture shown on its own */ float aOp=1.0; if((uHas&64)!=0) aOp=(uHas&512)!=0?mapSample(uOpac,uv+uPO).a:mapSample(uOpac,uv+uPO).r; float a=b.a*aOp;
  /* (0.97.15, Kenn) in 3D Paint the model always has a plain grey base material: where the layers (or a black mask) leave it see-through, that grey shows instead of the mesh vanishing; only an Opacity map cuts holes */
  if(uBackdrop==1){ if(uClip==1&&aOp<0.5) discard; a=aOp; } else if(uClip==1&&a<0.5) discard;
  vec3 alb=b.a>1e-5?b.rgb/b.a:vec3(0.0); if(uBackdrop==1) alb=mix(vec3(0.5),alb,b.a);
  if(uUnlit==1){ vec3 c=alb; if((uHas&8)!=0) c*=mapSample(uAO,uv+uPA).r; o=vec4(c,1.0); return; }
  alb=lin(alb);
  vec3 Ng=normalize(vN),N=Ng; vec3 T=normalize(vTan.xyz-Ng*dot(Ng,vTan.xyz)), B=cross(Ng,T)*vTan.w;
  if((uHas&4)!=0){ vec3 n=mapSample(uNrm,uv+uPN).rgb*2.0-1.0; N=normalize(T*n.x+B*n.y+Ng*n.z); }
  if(uWorldNormalView){ o=vec4(N*0.5+0.5,1.0); return; }
  /* which side faces the camera, from the surface itself (not the triangles' winding, which differs between models) */
  { vec3 Nf=normalize(cross(dFdx(vP),dFdy(vP))); if(dot(Nf,uCam-vP)<0.0) Nf=-Nf; if(dot(Ng,Nf)<0.0){ N=-N; Ng=-Ng; } }
  /* ---- Retro (N64 / PSX): the texture as a small grid, a plain light, banded if asked, fog, 15/16-bit colour with a dither ---- */
  if(uSh==8){ vec3 Lr=normalize(uSun); float l=max(dot(Ng,Lr),0.0); if(uShQ.x>0.5) l=floor(l*uShQ.x+0.5)/uShQ.x; float amb=uShQ.z;
    vec3 c=pow(alb,vec3(1.0/2.2))*(amb+(1.0-amb)*l)*uShQ.w*uExpo; if((uHas&16)!=0) c+=mapSample(uEmis,uv+uPE).rgb;
    float fg=1.0-exp(-length(uCam-vP)*uShQ.y*0.35); c=mix(c,uShD,clamp(fg,0.0,1.0));
    c=clamp(c,0.0,1.0); c=floor(c*uShC+0.5+(retroBayer(gl_FragCoord.xy)-0.5)*uShP.z)/uShC; o=vec4(clamp(c,0.0,1.0),1.0); return; }
  /* ---- (0.95) Hologram, Glass and Fur ---- */
  float outA=1.0;
  if(uSh==9){ vec3 Vh=normalize(uCam-vP); float nv=clamp(abs(dot(N,Vh)),0.0,1.0); float t=uTime;
    float ln=smoothstep(0.35,0.65,sin((vP.y*uShP.x-t*uShQ.x*3.0)*1.5708)*0.5+0.5);
    float fl=max(1.0-uShP.y*(0.35*hsh(vec2(floor(t*24.0),1.0))+0.15*sin(t*60.0)),0.0);
    float edge=pow(1.0-nv,2.5)*uShP.z*(1.0+uShQ.w*0.6*sin(t*3.0)), body=uShQ.y*(0.35+0.65*dot(alb,vec3(0.3333)));
    float sw=exp(-pow((fract(vP.y*0.35-t*0.25)-0.5)*7.0,2.0))*uShD.x, gl=step(0.965-uShQ.z*0.06,hsh(vec2(floor(vP.y*18.0),floor(t*7.0))))*uShQ.z; ln=clamp(ln+gl*0.8,0.0,1.0);
    vec3 c=lin(uShC)*(edge+ln*0.55+body*(0.4+0.6*ln)+sw*0.9+gl*1.2)*fl*2.0; if((uHas&16)!=0) c+=lin(mapSample(uEmis,uv+uPE).rgb)*2.0;
    float al=clamp(uShP.w*(0.15+0.5*ln+0.9*edge+body*0.6+sw*0.5+gl*0.6),0.0,1.0)*fl;
    c*=uExpo; c=tone(c); o=vec4(pow(clamp(c,0.0,1.0),vec3(1.0/2.2)),al); return; }
  if(uSh==10){ vec3 Vg=normalize(uCam-vP); float nv=max(dot(N,Vg),1e-3); float rf=clamp(uShP.y,0.0,1.0);
    float F=clamp((0.04+0.96*pow(1.0-nv,5.0))*uShP.w,0.0,1.0); float eta=1.0/(1.0+0.6*uShP.x), d2=uShQ.y*0.05;
    vec3 dr=refract(-Vg,N,eta+d2), dg=refract(-Vg,N,eta), db=refract(-Vg,N,eta-d2);
    if(dot(dr,dr)<0.5) dr=reflect(-Vg,N); if(dot(dg,dg)<0.5) dg=reflect(-Vg,N); if(dot(db,db)<0.5) db=reflect(-Vg,N);
    vec3 T=vec3(envSpec(dr,rf).r,envSpec(dg,rf).g,envSpec(db,rf).b)*uSkyI;
    vec3 ab=exp(-(vec3(1.0)-lin(uShC))*uShP.z*1.6/nv)*mix(vec3(1.0),alb,0.85); T*=ab;
    vec3 Rr=envSpec(reflect(-Vg,N),rf*0.6)*uSkyI*F; vec3 Hg=normalize(normalize(uSun)+Vg);
    float sp=pow(max(dot(N,Hg),0.0),mix(500.0,40.0,rf))*uSunI*(1.0-rf*0.7)*2.0;
    vec3 c=T*(1.0-F)+Rr+vec3(sp)*uLightColor; if((uHas&16)!=0) c+=lin(mapSample(uEmis,uv+uPE).rgb)*2.0;
    float al=clamp(uShQ.x+F+sp+rf*0.5,0.0,1.0);
    c*=uExpo; c=tone(c); o=vec4(pow(clamp(c,0.0,1.0),vec3(1.0/2.2)),al); return; }
  if(uSh==11){ float k=uFurK; float dens=uShP.y; vec2 gp=uv*dens; vec2 cell=floor(gp); vec2 fq=fract(gp)-0.5;
    /* (0.94.5) uneven fur: each strand sits anywhere in its cell (uSkin.y), has its own length (uSkin.z) and leans its own way (uSkin.w);
       patches (uShD.x amount, uShD.y size) thin it out and shorten it in places; the Fur mask (uThick, uShE.x) and the fur pattern picture (uOpac, uShE.y, tiling uShE.z, strength uShE.w) shape it */
    fq-=(vec2(hsh(cell+1.7),hsh(cell+5.3))-0.5)*uSkin.y*0.8;
    vec2 cc=floor(gp/(1.0+uShP.z*3.0)); fq+=(vec2(hsh(cc),hsh(cc+7.3))-0.5)*uShP.z*k*0.9;
    fq+=(vec2(hsh(cell+11.1),hsh(cell+13.7))-0.5)*uSkin.w*k*1.2;
    float len=mix(0.8+0.2*hsh(cell+3.1),0.2+0.8*hsh(cell+3.1),uSkin.z);
    if(uShD.x>0.0){ vec2 np=uv*mix(28.0,3.0,uShD.y); vec2 ni=floor(np),nf=fract(np); nf=nf*nf*(3.0-2.0*nf);
      float pn=mix(mix(hsh(ni),hsh(ni+vec2(1.0,0.0)),nf.x),mix(hsh(ni+vec2(0.0,1.0)),hsh(ni+vec2(1.0,1.0)),nf.x),nf.y);
      float pm=smoothstep(0.25,0.75,pn); len*=mix(1.0,0.25+pm*1.05,uShD.x); if(hsh(cell+9.9)>mix(1.0,pm+0.2,uShD.x)) len=0.0; }
    if(uShE.y>0.5){ float d=textureGrad(uOpac,uv*uShE.z,dUx*uShE.z,dUy*uShE.z).r; float ps=clamp(uShE.w,0.0,2.0); len*=mix(1.0,d*1.7,min(ps,1.0)); len=mix(len,len*d*d*2.0,max(ps-1.0,0.0)); if(hsh(cell+21.3)>mix(1.0,d*1.4,min(uShE.w,1.0))) len=0.0; }
    if(uShE.x>0.5){ len*=textureGrad(uThick,uv,dUx,dUy).r; }
    if(k>0.0){ if(k>len) discard; if(length(fq)*2.0>uShQ.z*(1.0-k*0.85)) discard; }
    vec3 root=alb*(1.0-uShQ.y*0.85), tip=mix(alb,lin(uShC),uShQ.w), c0=mix(root,tip,k);
    float occ=mix(1.0-uShQ.y*0.6,1.0,k); vec3 Nf=normalize(Ng); vec3 Lf=normalize(uSun); float wl=max((dot(Nf,Lf)+0.5)/1.5,0.0);
    vec3 col=c0/PI*wl*uSunI*3.0*uLightColor+c0*envDif(Nf)*uSkyI*occ;
    vec3 Vf=normalize(uCam-vP); col+=lin(uShC)*0.12*pow(1.0-max(dot(Nf,Vf),0.0),3.0)*k*uSkyI;
    col*=uExpo; col=tone(col); o=vec4(pow(clamp(col,0.0,1.0),vec3(1.0/2.2)),1.0); return; }
  float rough=clamp((uHas&1)!=0?mapSample(uRough,uv+uPR).r:uDef.x,0.04,1.0), metal=(uHas&2)!=0?mapSample(uMetal,uv+uPM).r:uDef.y, ao=(uHas&8)!=0?mapSample(uAO,uv+uPA).r:1.0;
  /* (0.70) Metal view: the model as polished steel, whatever its own material, so the shape and the bevel read clearly */
  if(uMetalView==1){ alb=lin(vec3(0.78,0.8,0.84)); metal=1.0; rough=uMetalRough; ao=1.0; }
  if(uBevelMaterial==1){ alb=lin(vec3(0.62,0.64,0.68));metal=uBevelMetal;rough=uBevelRough;ao=1.0; }
  if(uSh==15) rough=mix(rough,max(rough,0.5),uShP.z);
  if(uSh==20){ float R=max(uShP.z,1e-3), pn=gEyeP, r=gEyeR;
    float iris=smoothstep(pn*0.95,pn*1.15+1e-4,r)*(1.0-smoothstep(R*0.86,R,r)), scl=smoothstep(R*0.96,R*1.12,r);
    alb*=mix(vec3(1.0),lin(uShC),iris); alb*=1.0-uShQ.z*smoothstep(R*0.7,R*0.97,r)*(1.0-smoothstep(R*0.97,R*1.08,r));
    alb=mix(alb,alb*lin(uSkin.rgb),scl); rough=mix(rough,uShQ.w,gEyeC); metal=0.0; }
  vec3 V=normalize(uCam-vP), L=normalize(uSun), H=normalize(L+V);
  float NdL=max(dot(N,L),0.0), NdV=max(dot(N,V),1e-3), NdH=max(dot(N,H),0.0), VdH=max(dot(V,H),0.0);
  /* a Specular colour map (Spec/Gloss) sets the reflection colour directly (flag 256); otherwise it follows the metal amount */
  vec3 F0=mix(vec3((uHas&1024)!=0?0.08*mapSample(uMetal,uv+uPM).g:0.04),alb,metal);
  /* the Specular map comes in on the Metallic slot: a Spec/Gloss set has no Metallic map, and graphics cards that allow only 16 textures in a shader (common on Windows) cannot take a 17th */
  if((uHas&256)!=0){ vec4 sp=mapSample(uMetal,uv); vec3 sc=sp.a>1e-5?sp.rgb/sp.a:vec3(0.04); F0=lin(sc); }
  if(uSh==12){ float t=uShP.y+uShP.z*(0.3+uShP.w*(1.0-NdV)); vec3 film=0.5+0.5*cos(6.2832*(t*vec3(1.0)+vec3(0.0,0.33,0.67)));
    F0=mix(F0,mix(film,vec3(1.0),0.15),uShP.x); metal=mix(metal,1.0,0.6*uShP.x); }
  vec3 col=vec3(0.0);
  /* ---- toon and cel: flat bands of light from the key light (the sun's direction) ---- */
  if(uSh==4||uSh==5){ float l=dot(N,L)*0.5+0.5, band;
    if(uSh==4){ float st=max(uShP.x,1.0); band=floor(l*st+0.5*uShQ.y)/st; } else band=smoothstep(uShP.x-uShP.y*0.5,uShP.x+uShP.y*0.5+1e-4,l);
    vec3 base=mix(alb*lin(uShC),alb,clamp(band,0.0,1.0));
    float sp=step(1.0-uShP.z*0.05,NdH)*(1.0-rough*0.5)*step(0.01,uShP.z); float rim=smoothstep(1.0-uShP.w,1.0,1.0-NdV)*uShP.w;
    vec3 amb=envDif(N)*0.25; col=base*(0.75+0.25*uEnvI)+base*amb*ao+vec3(sp)+alb*rim;
    if((uHas&16)!=0) col+=lin(mapSample(uEmis,uv+uPE).rgb)*2.0; o=vec4(pow(clamp(col*uExpo,0.0,1.0),vec3(1.0/2.2)),1.0); return; }
  /* ---- (0.95) Halftone cel and Ink toon ---- */
  if(uSh==16){ float l=dot(N,L)*0.5+0.5; float st=max(uShP.x,1.0), x=l*st, i0=floor(x), f=x-i0, lvl;
    if(uShP.z>0.01){ float w=uShP.z*0.5, t=clamp((f-0.5)/(w*2.0+1e-3)+0.5,0.0,1.0);
      vec2 c2=vec2(uv.x+uv.y,uv.x-uv.y)*uShP.w; vec2 cc=fract(c2)-0.5; float pp=length(cc)*1.4142, aa=fwidth(pp)+1e-3;
      float lu=pow(dot(alb,vec3(0.2126,0.7152,0.0722)),1.0/2.2), tt=t*1.15+uShE.x*(0.5-lu)*1.2*4.0*t*(1.0-t);
      lvl=i0+(1.0-smoothstep(tt-aa,tt+aa,pp))*step(0.001,t); }
    else lvl=i0+smoothstep(0.5-uShP.y,0.5+uShP.y+1e-4,f);
    float ramp=clamp(lvl/st,0.0,1.0);
    vec3 sh=alb*(1.0-uShQ.y); sh=mix(vec3(dot(sh,vec3(0.2126,0.7152,0.0722))),sh,1.0+uShQ.z*1.5); sh*=mix(vec3(1.0),lin(uShC)*2.0,uShQ.w);
    vec3 c=mix(sh,alb,ramp);
    float sp=step(1.0-uSkin.z*0.02,NdH)*(1.0-rough*0.5)*step(0.01,uSkin.z); c=mix(c,vec3(1.0),sp*0.8);
    float rim=smoothstep(1.0-uSkin.y,1.0,1.0-NdV)*uSkin.x*smoothstep(-0.1,0.5,dot(N,L)); c+=lin(uShD)*rim;
    vec3 col=c*(0.75+0.25*uEnvI)+c*envDif(N)*0.25*ao; if((uHas&16)!=0) col+=lin(mapSample(uEmis,uv+uPE).rgb)*2.0;
    o=vec4(pow(clamp(col*uExpo,0.0,1.0),vec3(1.0/2.2)),1.0); return; }
  if(uSh==17){ float l=dot(N,L)*0.5+0.5; float st=max(uShP.x,1.0), lv=0.0;
    for(int k=1;k<=3;k++){ if(float(k)>st) break; float th=float(k)/(st+1.0)*1.1; lv+=smoothstep(th-uShP.y,th+uShP.y+1e-4,l); }
    float ramp=lv/st; vec3 sc=lin(uShC)*2.0; vec3 dark=alb*mix(vec3(1.0),sc,uShE.x)*mix(1.0,0.55,uShE.x);
    vec3 c=mix(dark,alb,ramp);
    float rim=smoothstep(1.0-uShP.z,1.0,1.0-NdV)*uShE.y*mix(1.0,smoothstep(-0.3,0.3,dot(N,L)),uShP.w); c+=lin(uShD)*rim;
    vec3 col=c*(0.75+0.25*uEnvI)+c*envDif(N)*0.25*ao; if((uHas&16)!=0) col+=lin(mapSample(uEmis,uv+uPE).rgb)*2.0;
    o=vec4(pow(clamp(col*uExpo,0.0,1.0),vec3(1.0/2.2)),1.0); return; }
  /* ---- the lit shaders ---- */
  float a2=pow(rough,4.0), dd=NdH*NdH*(a2-1.0)+1.0, D=a2/(PI*dd*dd);
  vec3 Ts=T,Bs=B;
  if(uSh==2){ float ang=uShP.y*2.0*PI; Ts=normalize(T*cos(ang)+B*sin(ang)); Ts=normalize(Ts-N*dot(N,Ts)); Bs=cross(N,Ts);
    float an=clamp(uShP.x,-0.95,0.95), ar=rough*rough, ax=max(ar*(1.0+an),0.002), ay=max(ar*(1.0-an),0.002), th=dot(Ts,H)/ax, bh=dot(Bs,H)/ay, q=th*th+bh*bh+NdH*NdH; D=1.0/(PI*ax*ay*q*q); }
  /* Correlated Smith visibility retains grazing highlights without excess energy. */
  float vis=0.5/max(NdL*sqrt(NdV*NdV*(1.0-a2)+a2)+NdV*sqrt(NdL*NdL*(1.0-a2)+a2),0.0001);
  float visibility=uSunI>0.0&&(NdL>0.0||uSh==1)?studioVisibility(vP,Ng,L):1.0;
  vec3 F=F0+(1.0-F0)*pow(1.0-VdH,5.0);
  vec3 spec=D*vis*F, dif=(1.0-F)*(1.0-metal)*alb/PI;
  /* (0.97.26) Skin with painted channels: uThick holds R thickness, G translucency, B scattering; uOpac holds the scatter colour (RGB) and opacity (A) */
  vec4 skP=(uHas&512)!=0?mapSample(uThick,uv):vec4(uShP.w,1.0,1.0,1.0); vec3 skC=(uHas&512)!=0?mapSample(uOpac,uv).rgb:uShC;
  float thick=(uHas&512)!=0?skP.r:(uHas&128)!=0?mapSample(uThick,uv).r:uShP.w, skS=uShP.y*skP.b, skT=uSkin.z*skP.g;
  /* (0.97.26, like Marmoset's Subsurface Scatter) translucency colour uShD, translucency scatter uSkin.w, fuzz amount/scale/occlusion uShE.xyz with its map in skP.a and colour uShQ.xyw;
     with Specular reflectivity (uHas 256 outside Spec/Gloss) the skin's shine comes from the Specular colour map */
  vec3 skDiffL=vec3(0.0),skEnvL=vec3(0.0); vec3 skF0=(uHas&256)!=0?F0:vec3(0.028), skTC=clamp(uShD,0.02,1.0), skFC=lin(vec3(uShQ.x,uShQ.y,uShQ.w)); float skFz=uShE.x*skP.a, skFR=pow(1.0-NdV,max(uShE.y,0.2)*3.0);
  if(uSh==1){ /* RGB diffuse wrap and thickness attenuation; two surface specular lobes. */
    vec3 Ns=normalize(mix(N,Ng,uShP.z)),sss=clamp(skC,0.02,1.0),wrap=uShP.x*skP.b*mix(vec3(0.8,0.38,0.18),sss,0.6);
    vec3 dl=max((vec3(dot(Ns,L))+wrap)/(1.0+wrap),0.0)/(1.0+wrap);
    dl=mix(vec3(max(dot(Ns,L),0.0)),dl,clamp(skS,0.0,1.0));
    vec3 attenuation=exp(-max(thick,0.0)*uSkin.y/skTC);
    float back=max((dot(-Ns,L)+uSkin.w)/(1.0+uSkin.w),0.0);vec3 transmitted=attenuation*skTC*back*skT;
    float sr=clamp(mix(rough,uSkin.x,0.75),0.08,1.0);
    vec3 surface=studioDirect(N,V,L,vec3(0.0),skF0,sr,0.0);
    surface+=studioDirect(N,V,L,vec3(0.0),skF0*1.43,max(sr*0.38,0.08),0.0)*uShQ.z*0.35;
    skDiffL=((1.0-F)*(1.0-metal)/PI*dl)*visibility*uSunI*3.0+transmitted*uSunI*1.5;
    col=((1.0-F)*(1.0-metal)*alb/PI*dl+surface)*visibility*uSunI*3.0+transmitted*alb*uSunI*1.5;
    col+=skFC*skFz*skFR*(0.35+0.65*max(dot(N,L),0.0))*mix(1.0,ao,uShE.z)*visibility*uSunI*1.5;
  }else col=(dif+spec)*NdL*uSunI*3.0*visibility;
  col*=uLightColor;
  vec3 fillL=normalize(vec3(-0.75,0.45,-0.25)),rimL=normalize(vec3(0.3,0.35,-0.9));
  col+=studioDirect(N,V,fillL,alb,F0,rough,metal)*uStudioFill*2.0+studioDirect(N,V,rimL,alb,F0,rough,metal)*uStudioRim*2.0;
  /* (0.80) your own lights in the view (the light rig): A = type, position; B = direction, cos of the cone's outer edge; C = colour × strength, reach */
  for(int li=0;li<4;li++){ if(li>=uVLN) break; vec4 A=uVLA[li],B=uVLB[li],C=uVLC[li]; int ty=int(A.x+0.5); vec3 Ld; vec3 rad=C.rgb;
    if(ty==0) Ld=-normalize(B.xyz); else { vec3 v=A.yzw-vP; float dd2=max(length(v),1e-5); Ld=v/dd2; rad/=1.0+dd2*dd2/max(C.w*C.w,1e-8); if(ty==2) rad*=smoothstep(B.w,mix(B.w,1.0,0.35),dot(-Ld,normalize(B.xyz))); }
    col+=studioDirect(N,V,Ld,alb,F0,rough,metal)*rad*3.0; }
  if(uSh==3){ /* velvet: a soft sheen at grazing angles */ float sr=max(uShP.y,0.05), sn=sqrt(max(1.0-NdH*NdH,0.0)), Dc=(2.0+1.0/sr)*pow(sn,1.0/sr)/(2.0*PI);
    col+=lin(uShC)*uShP.x*Dc*NdL*uSunI*3.0/max(4.0*(NdL+NdV-NdL*NdV),1e-3); }
  if(uSh==13){ /* car paint: a clear coat over the paint, and flakes */
    float cr=max(uShQ.x,0.02); vec3 Nc=normalize(Ng+uShQ.y*0.04*vec3(sin(vP.x*90.0+vP.y*37.0),sin(vP.y*83.0+vP.z*51.0),sin(vP.z*77.0+vP.x*29.0)));
    col+=studioDirect(Nc,V,L,vec3(0.0),vec3(0.04),cr,0.0)*uSunI*3.0*uShP.z*visibility;
    /* flakes: tiny mirrors in the paint, each at its own angle, in 3D cells of the model (so they don't stretch with the UVs). They only flash when the light and your eye line up with one; far away they melt into a glitter. */
    vec3 fq3=mat3(0.36,0.48,-0.8,-0.8,0.6,0.0,0.48,0.64,0.6)*vP*uShP.y*0.85, ci=floor(fq3), fr=fract(fq3)-0.5; float fw=length(fwidth(fq3));
    float h1=hsh3(ci), h2=hsh3(ci+17.1), h3=hsh3(ci+43.7), h4=hsh3(ci+91.3);
    float rad=0.22+0.28*h4, fm=step(h1,uShP.x*0.8)*smoothstep(rad,rad*0.55,length(fr));
    vec3 nf=normalize(N+(vec3(h2,h3,hsh3(ci+5.5))-0.5)*1.6); vec3 fcol=mix(lin(uShC),alb,0.2)*(0.6+0.8*h4);
    vec3 fsp=fcol*((pow(max(dot(nf,H),0.0),70.0)*12.0+pow(max(dot(nf,H),0.0),10.0)*1.4)*uSunI*visibility+envSpec(reflect(-V,nf),0.15)*0.5*uSkyI);
    float fade=smoothstep(0.5,1.0,fw);
    col+=uShP.w*mix(fm*fsp,fcol*uShP.x*0.1,fade);
    col*=1.0+fm*(h3-0.5)*0.15*(1.0-fade); }
  if(uSh==14){ /* cloth: a soft sheen, or fibres that streak it (satin, silk) */
    float sr=max(uShP.y,0.05), sn=sqrt(max(1.0-NdH*NdH,0.0)), Dc=(2.0+1.0/sr)*pow(sn,1.0/sr)/(2.0*PI);
    float an=uShP.z*2.0*PI; vec3 Tf=normalize(T*cos(an)+B*sin(an)); Tf=normalize(Tf-N*dot(N,Tf)); float th=dot(Tf,H);
    float Da=pow(sqrt(max(1.0-th*th,0.0)),mix(10.0,160.0,1.0-uShP.y))*0.6;
    float wv=mix(1.0,0.55+0.45*sin(uv.x*200.0)*sin(uv.y*200.0),uShQ.x);
    col+=lin(uShC)*uShP.x*mix(Dc,Da,uShP.w)*wv*NdL*uSunI*3.0/max(4.0*(NdL+NdV-NdL*NdV),1e-3); }
  if(uSh==15){ /* wax / marble: light wrapping round and shining through */
    float w=0.3+0.7*uShP.y; float wr=max((dot(Ng,L)+w)/(1.0+w),0.0), bk=max(dot(-Ng,L),0.0)*exp(-thick*(3.0-2.0*uShP.y));
    col+=lin(uShC)*alb*uShP.x*(wr*0.5+bk)*uSunI*3.0*visibility; }
  /* ---- light from the environment ---- */
  vec3 Nr=N;
  if(uSh==2){ vec3 at=cross(Bs,V), an2=normalize(cross(at,Bs)); Nr=normalize(mix(N,an2,abs(uShP.x)*clamp(1.0-rough*0.5,0.0,1.0))); }
  vec3 R=reflect(-V,Nr); vec2 ab=envBRDF(NdV,rough); vec3 Fr=F0+(max(vec3(1.0-rough),F0)-F0)*pow(1.0-NdV,5.0);
  vec3 single=F0*ab.x+ab.y;
  vec3 compensation=vec3(1.0)+F0*(1.0/max(ab.x+ab.y,0.1)-1.0);
  vec3 envS=envSpec(R,rough)*(uEnvOn==1?single*compensation:Fr),envD=envDif(N)*alb*(1.0-metal)*(1.0-Fr);
  float specAO=clamp(pow(NdV+ao,exp2(-16.0*rough-1.0))-1.0+ao,0.0,1.0);
  if(uSh==1){vec3 Ns=normalize(mix(N,Ng,uShP.z)),attenuation=exp(-max(thick,0.0)*uSkin.y/skTC);
    envD=envDif(Ns)*alb*(1.0-metal)*(1.0-Fr)+envDif(-Ns)*attenuation*skTC*alb*skT*0.25+skFC*skFz*skFR*envDif(N)*0.6;
    skEnvL=envDif(Ns)*(1.0-metal)*(1.0-Fr)+envDif(-Ns)*attenuation*skTC*skT*0.25;
    float sr=clamp(mix(rough,uSkin.x,0.75),0.08,1.0);vec2 sab=envBRDF(NdV,sr);
    envS=envSpec(R,sr)*(skF0*sab.x+sab.y)+envSpec(R,max(sr*0.38,0.08))*(skF0*1.43*sab.x+sab.y)*uShQ.z*0.35;}
  if(uSh==3){ envS+=lin(uShC)*uShP.x*envDif(N)*pow(1.0-NdV,max(uShP.z,0.5)*3.0+1.0); }
  if(uSh==14){ envS+=lin(uShC)*uShP.x*envDif(N)*pow(1.0-NdV,2.5)*0.8; }
  if(uSh==13){ vec2 abc=envBRDF(NdV,max(uShQ.x,0.02)); envS+=envSpec(reflect(-V,Ng),max(uShQ.x,0.02))*(vec3(0.04)*abc.x+abc.y)*uShP.z; }
  if(uSh==15){ envD+=(envDif(-Ng)*exp(-thick*(3.0-2.0*uShP.y))*0.25+envDif(Ng)*0.1)*lin(uShC)*alb*uShP.x; }
  if(uSh==6){ int m=int(uShP.x+0.5); vec3 dcol=alb*(1.0-metal), scol=F0;
    if(m==1){ o=vec4(pow(dcol,vec3(1.0/2.2)),1.0); return; } if(m==2){ o=vec4(pow(scol,vec3(1.0/2.2)),1.0); return; } if(m==3){ o=vec4(vec3(1.0-rough),1.0); return; }
    if(m==4){ col=envS*uSkyI*ao; col*=uExpo; col=tone(col); o=vec4(pow(clamp(col,0.0,1.0),vec3(1.0/2.2)),1.0); return; } }
  col+=(envD*ao+envS*specAO)*uSkyI;
  /* (0.97.27) skin blur, first pass: only the light under the skin (diffuse), for the screen-space blur (skin-blur.js) */
  if(uSkinPass==1){ vec3 Ls=skDiffL*uLightColor+skEnvL*ao*uSkyI; o=vec4(Ls/(1.0+Ls),1.0); return; }/* the light alone, encoded */
  if(uSkinPass==2){ o=vec4(sqrt(clamp(alb,0.0,1.0)),1.0); return; }/* the skin colour, so it stays sharp */
  if(uSh==18){
    float grit=sin(dot(vP,vec3(97.1,83.7,53.3)))*sin(dot(vP,vec3(149.4,-63.1,79.8)));
    float light=clamp((dot(N,L)*0.58+0.42)*mix(0.18,1.0,visibility),0.0,1.0);
    float shadow=1.0-smoothstep(uShP.z-0.24,uShP.z+0.18,light+grit*uShP.w*0.13);
    shadow=clamp(shadow+(1.0-ao)*0.28,0.0,1.0);
    vec3 refl=envS*uSkyI*specAO+spec*NdL*uSunI*visibility;
    float gleam=dot(refl,vec3(0.2126,0.7152,0.0722));
    float gloss=smoothstep(mix(0.29,0.028,uShQ.y),mix(0.57,0.19,uShQ.y),gleam);
    float highlight=smoothstep(1.0-uShQ.y*0.38,1.0,NdL+grit*uShP.w*0.028)*visibility*clamp(uSunI,0.0,1.0);
    float lift=clamp(max(gloss,highlight*0.8)*uShQ.x,0.0,1.0);
    vec3 w=pow(abs(Ng),vec3(8.0)); w/=max(dot(w,vec3(1.0)),0.0001);
    float phase=uTime*uShQ.w*5.0;
    float ink=hatchPlane(vP.zy,shadow,uShP.w,phase)*w.x+hatchPlane(vP.xz,shadow,uShP.w,phase)*w.y+hatchPlane(vP.xy,shadow,uShP.w,phase)*w.z;
    // The lit shape and the actual specular reflection erode the ink independently of the outline.
    float drift=uShQ.z*uShP.w;
    float restless=sin(phase+dot(vP,vec3(14.2,11.3,17.6)));
    ink*=mix(1.0,0.88+0.12*restless,drift);
    vec3 paper=mix(col,alb*(0.72+light*0.54),0.5*(1.0-metal))*mix(vec3(1.0),mix(vec3(1.0),lin(uShC),0.64),shadow);
    paper=mix(paper,max(paper,alb*1.3)+vec3(0.08),lift*0.74);
    vec3 inkColour=lin(uShD);
    if(uShE.x>0.5){paper=vec3(mix(0.31,0.91,1.0-shadow)+lift*0.1);inkColour=vec3(0.004);}
    col=mix(paper,inkColour,clamp(ink*uShP.y*(1.0-lift),0.0,1.0));
  }
  /* (0.97.27) Custom shader: rows of ingredients from the other looks, applied in order on top of Standard.
     A = kind, amount, mask slot (-1 none, 0..3 = R..A of the packed masks in uThick, uHas 2048), invert; B = settings; C = colour + one more setting */
  float cxRet=0.0; vec4 cxRP=vec4(0.0);
  if(uSh==19){ vec4 cxM=(uHas&2048)!=0?mapSample(uThick,uv):vec4(1.0); vec3 envT=(envD*ao+envS*specAO)*uSkyI;
    for(int i=0;i<8;i++){ if(i>=uCxN) break; vec4 A=uCxA[i],P=uCxB[i],C=uCxC[i]; int kd=int(A.x+0.5);
      float m=A.z<-0.5?1.0:(A.z<0.5?cxM.r:A.z<1.5?cxM.g:A.z<2.5?cxM.b:cxM.a); if(A.w>0.5) m=1.0-m; float w=max(A.y,0.0)*m; if(w<=0.0) continue; float wm=min(w,1.0);
      vec3 sc=lin(C.rgb);
      if(kd==1){ vec3 sss=clamp(C.rgb,0.02,1.0), wrap=P.x*vec3(0.8,0.38,0.18); vec3 dl=max((vec3(dot(N,L))+wrap)/(1.0+wrap),0.0)/(1.0+wrap); dl=mix(vec3(NdL),dl,clamp(P.y,0.0,1.0));
        vec3 att=exp(-max(P.w,0.0)*max(C.w,0.05)/sss); vec3 tr=att*sss*max(dot(-N,L),0.0)*P.z*P.y;
        vec3 sf=studioDirect(N,V,L,vec3(0.0),vec3(0.028),clamp(rough,0.08,1.0),0.0);
        vec3 c=((1.0-metal)*alb/PI*dl+sf)*visibility*uSunI*3.0*uLightColor+tr*alb*uSunI*1.5+envT+envDif(-N)*att*sss*alb*P.y*P.z*0.25*uSkyI; col=mix(col,c,wm); }
      else if(kd==2||kd==3){ float l=dot(N,L)*0.5+0.5, band; if(kd==2){ float st=max(P.x,1.0); band=mix(floor(l*st+0.5)/st,l,P.y); } else band=smoothstep(P.x-P.y*0.5,P.x+P.y*0.5+1e-4,l);
        vec3 bs=mix(alb*sc,alb,clamp(band,0.0,1.0)); float sp=step(1.0-P.z*0.05,NdH)*(1.0-rough*0.5)*step(0.01,P.z); float rim=smoothstep(1.0-P.w,1.0,1.0-NdV)*P.w;
        vec3 c=bs*(0.75+0.25*uEnvI)+bs*envDif(N)*0.25*ao+vec3(sp)+alb*rim; col=mix(col,c,wm); }
      else if(kd==4){ float l=dot(N,L)*0.5+0.5; float st=max(P.x,1.0), x=l*st, i0=floor(x), f=x-i0, lvl;
        if(P.z>0.01){ float hw=P.z*0.5, t=clamp((f-0.5)/(hw*2.0+1e-3)+0.5,0.0,1.0); vec2 c2=vec2(uv.x+uv.y,uv.x-uv.y)*max(P.w,1.0); float pp=length(fract(c2)-0.5)*1.4142, aa=fwidth(pp)+1e-3; lvl=i0+(1.0-smoothstep(t*1.15-aa,t*1.15+aa,pp))*step(0.001,t); }
        else lvl=i0+smoothstep(0.5-P.y,0.5+P.y+1e-4,f);
        vec3 shc=alb*0.45*mix(vec3(1.0),sc*2.0,0.55); vec3 c=mix(shc,alb,clamp(lvl/st,0.0,1.0)); c=c*(0.75+0.25*uEnvI)+c*envDif(N)*0.25*ao; col=mix(col,c,wm); }
      else if(kd==5){ float l=dot(N,L)*0.5+0.5; float st=max(P.x,1.0), lv=0.0; for(int k=1;k<=3;k++){ if(float(k)>st) break; float th=float(k)/(st+1.0)*1.1; lv+=smoothstep(th-P.y,th+P.y+1e-4,l); }
        vec3 c=mix(alb*sc*1.1,alb,lv/st); c+=vec3(1.0)*smoothstep(1.0-P.z,1.0,1.0-NdV)*P.w*smoothstep(-0.3,0.3,dot(N,L)); c=c*(0.75+0.25*uEnvI)+c*envDif(N)*0.25*ao; col=mix(col,c,wm); }
      else if(kd==6){ float ang=P.y*2.0*PI; vec3 Ta=normalize(T*cos(ang)+B*sin(ang)); Ta=normalize(Ta-N*dot(N,Ta)); vec3 Ba=cross(N,Ta);
        float an=clamp(P.x,-0.95,0.95), ar=rough*rough, ax=max(ar*(1.0+an),0.002), ay=max(ar*(1.0-an),0.002), th=dot(Ta,H)/ax, bh=dot(Ba,H)/ay, q=th*th+bh*bh+NdH*NdH; float Da=1.0/(PI*ax*ay*q*q);
        vec3 at=cross(Ba,V), an2=normalize(cross(at,Ba)); vec3 Na=normalize(mix(N,an2,abs(P.x)*clamp(1.0-rough*0.5,0.0,1.0)));
        col+=((Da-D)*vis*F*NdL*uSunI*3.0*visibility*uLightColor+(envSpec(reflect(-V,Na),rough)-envSpec(R,rough))*single*uSkyI*specAO)*wm; col=max(col,vec3(0.0)); }
      else if(kd==7){ float cr=max(P.y,0.02); vec3 Nc=normalize(Ng+0.012*vec3(sin(vP.x*90.0+vP.y*37.0),sin(vP.y*83.0+vP.z*51.0),sin(vP.z*77.0+vP.x*29.0)));
        vec3 add=studioDirect(Nc,V,L,vec3(0.0),vec3(0.04),cr,0.0)*uSunI*3.0*P.x*visibility;
        vec2 abc=envBRDF(NdV,cr); add+=envSpec(reflect(-V,Ng),cr)*(vec3(0.04)*abc.x+abc.y)*P.x*uSkyI;
        vec3 fq3=mat3(0.36,0.48,-0.8,-0.8,0.6,0.0,0.48,0.64,0.6)*vP*max(P.w,1.0)*0.85, ci=floor(fq3), fr=fract(fq3)-0.5; float fw=length(fwidth(fq3));
        float h1=hsh3(ci), h2=hsh3(ci+17.1), h3=hsh3(ci+43.7), h4=hsh3(ci+91.3); float rad=0.22+0.28*h4, fm=step(h1,P.z*0.8)*smoothstep(rad,rad*0.55,length(fr));
        vec3 nf=normalize(N+(vec3(h2,h3,hsh3(ci+5.5))-0.5)*1.6); vec3 fcol=mix(sc,alb,0.2)*(0.6+0.8*h4);
        vec3 fsp=fcol*((pow(max(dot(nf,H),0.0),70.0)*12.0+pow(max(dot(nf,H),0.0),10.0)*1.4)*uSunI*visibility+envSpec(reflect(-V,nf),0.15)*0.5*uSkyI);
        add+=C.w*mix(fm*fsp,fcol*P.z*0.1,smoothstep(0.5,1.0,fw)); col+=add*wm; }
      else if(kd==8){ float sr=max(P.y,0.05), sn=sqrt(max(1.0-NdH*NdH,0.0)), Dc=(2.0+1.0/sr)*pow(sn,1.0/sr)/(2.0*PI);
        float an=P.z*2.0*PI; vec3 Tf=normalize(T*cos(an)+B*sin(an)); Tf=normalize(Tf-N*dot(N,Tf)); float th=dot(Tf,H); float Da=pow(sqrt(max(1.0-th*th,0.0)),mix(10.0,160.0,1.0-P.y))*0.6;
        vec3 add=sc*P.x*mix(Dc,Da,P.w)*NdL*uSunI*3.0/max(4.0*(NdL+NdV-NdL*NdV),1e-3)+sc*P.x*envDif(N)*pow(1.0-NdV,2.5)*0.8*uSkyI; col+=add*wm; }
      else if(kd==9){ float t=P.y+P.z*(0.3+P.w*(1.0-NdV)); vec3 film=0.5+0.5*cos(6.2832*(t*vec3(1.0)+vec3(0.0,0.33,0.67)));
        col=mix(col,col*mix(vec3(1.0),film*1.6,0.75)+film*envSpec(R,rough)*uSkyI*0.25,clamp(P.x*wm,0.0,1.0)); }
      else if(kd==10){ col+=sc*smoothstep(1.0-P.x,1.0,1.0-NdV)*P.y*mix(1.0,smoothstep(-0.2,0.4,dot(N,L)),P.z)*w; }
      else if(kd==11){ float t=uTime; float ln=smoothstep(0.35,0.65,sin((vP.y*P.x-t*P.w*3.0)*1.5708)*0.5+0.5);
        float fl=max(1.0-P.y*(0.35*hsh(vec2(floor(t*24.0),1.0))+0.15*sin(t*60.0)),0.0); float edge=pow(1.0-NdV,2.5)*P.z;
        col+=sc*(edge+ln*0.45)*fl*2.0*wm; }
      else if(kd==12){ float rf=clamp(P.y,0.0,1.0), Fg=clamp((0.04+0.96*pow(1.0-NdV,5.0))*max(P.w,0.0),0.0,1.0), eta=1.0/(1.0+0.6*P.x);
        vec3 dg=refract(-V,N,eta); if(dot(dg,dg)<0.5) dg=reflect(-V,N); vec3 Tg=envSpec(dg,rf)*uSkyI*exp(-(vec3(1.0)-sc)*P.z*1.6/NdV)*mix(vec3(1.0),alb,0.85);
        vec3 c=Tg*(1.0-Fg)+envSpec(reflect(-V,N),rf*0.6)*uSkyI*Fg; col=mix(col,c,wm); }
      else if(kd==13){ cxRet=wm; cxRP=P; } } }
  if(uSh==20) col+=alb*gEyeCa*uShD.y*(0.2+uSunI)*1.5;
  if((uHas&16)!=0) col+=lin(mapSample(uEmis,uv+uPE).rgb)*2.0;
  col*=uExpo; col=tone(col); vec3 outC=pow(clamp(col,0.0,1.0),vec3(1.0/2.2));
  if(cxRet>0.0){ float bt=max(cxRP.y,2.0); vec3 q=floor(outC*bt+0.5+(retroBayer(gl_FragCoord.xy)-0.5)*cxRP.z)/bt; outC=mix(outC,clamp(q,0.0,1.0),cxRet); }
  o=vec4(outC,1.0); }`;
const FS_3DLINE=`uniform vec4 uCol; void main(){ o=uCol; }`;
const FS_3DWAVE=`in vec3 vP; in vec3 vN; in float vBakeWaveY; uniform vec3 uCam; uniform vec3 uBakeWaveColor; uniform float uBakeWaveT; uniform float uBakeWaveMinY; uniform float uBakeWaveMaxY;
void main(){ vec3 V=normalize(uCam-vP); vec3 N=normalize(cross(dFdx(vP),dFdy(vP))); if(dot(N,V)<0.0)N=-N; float ndv=clamp(dot(N,V),0.0,1.0); float fresnel=pow(1.0-smoothstep(0.0,0.09,ndv),3.0);
  float range=max(uBakeWaveMaxY-uBakeWaveMinY,0.001); float height=clamp((vBakeWaveY-uBakeWaveMinY)/range,0.0,1.0); float head=1.08-fract(uBakeWaveT)*1.16; float band=1.0-smoothstep(0.0,0.018,abs(height-head)); float intensity=band*fresnel*0.48; if(intensity<0.006)discard; o=vec4(uBakeWaveColor,intensity); }`;
const VS_UV=`#version 300 es
layout(location=2) in vec2 aT; uniform vec2 uOrigin; uniform vec2 uExtent; uniform vec2 uViewport; uniform vec2 uShift;
void main(){ vec2 p=uOrigin+(aT+uShift)*uExtent; gl_Position=vec4(p.x/uViewport.x*2.0-1.0,1.0-p.y/uViewport.y*2.0,0.0,1.0); }`;
function prog3(vs,fs,header=FS_HEAD){const p=gl.createProgram(),v=compile(gl.VERTEX_SHADER,vs),f=compile(gl.FRAGMENT_SHADER,header+fs);gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);return {p,locs:{},fs,vs,head:header===FS_HEAD?undefined:header,_sh:[v,f]};}
const FS_3DSEL=`in vec3 vP; in vec3 vN; in vec2 vT; in vec4 vTan; uniform sampler2D uSel; void main(){ float m=texture(uSel,fract(vT)).r; if(m<0.02) discard; o=vec4(1.0,0.62,0.22,0.32*m); }`;
/* (0.98.20, Kenn: "I didn't see the brush following the surface of the asset like in Painter") the brush outline drawn ON the model: the
   ring is where the paint ends, measured the same way the dab is (distance in space, the same surfaces left out) */
const FS_3DRING=`in vec3 vP; in vec3 vN; in vec2 vT; in vec4 vTan; uniform vec4 uRing; uniform vec3 uRingN;
void main(){ vec3 d=vP-uRing.xyz; float L=length(d),r=uRing.w; if(dot(normalize(vN),uRingN)<-0.15||abs(dot(d,uRingN))>0.85*r) discard;
  float w=max(fwidth(L),1e-7),e=abs(L-r),a=1.0-smoothstep(w*0.6,w*1.6,e),b=1.0-smoothstep(w*1.6,w*3.0,e); if(b<0.01) discard;
  o=vec4(vec3(a),max(a,b*0.55)); }`;
/* the lit model, one program per look (uSh): all twenty-one looks in one program took the driver 12 to 45 s, one look takes about 0.3 */
const litProgram=(vs,fs,extra)=>splitProgram(fs,vs,u=>uNum(u.uSh),k=>prog3(vs,shaderFix(fs,'int','uSh',k)),extra);
const P3={mesh:litProgram(VS_3D,FS_3D,{decodeOnly:true}),line:prog3(VS_3D,FS_3DLINE),uv:prog3(VS_UV,FS_3DLINE),sel:prog3(VS_3D,FS_3DSEL),ring:prog3(VS_3D,FS_3DRING),wave:prog3(VS_3D,FS_3DWAVE)};

/* ---- settings (kept in the document) ---- */
const V3D_DEFAULTS={model:'plane',detail:0,unlit:null,uvs:1,disp:0,paintAlign:'wrap',alignV:2,noBack:true,sunAz:40,sunEl:45,sunI:1,skyI:1,expo:1,bg:'dark',clip:true,wire:false,wireOnly:false,showUV:false,litUV:false,spin:false,fov:40,ortho:false,
  env:'studio',envRot:0,envI:1,envBg:false,envBlur:.35,envSun:0,tone:'filmic',studioFill:.12,studioRim:.08,lightColor:[1,1,1],shadows:true,shadowSoft:1.5,floor:false,floorHeight:0,floorOpacity:.5,floorSoft:2,floorColor:[0,0,0],metalView:false,metalRough:.25};
const v3={on:false,mesh:null,gpu:null,tex:{},cam:{yaw:.5,pitch:.25,dist:3.2,tx:0,ty:0,tz:0},dirty:true,postDirty:false,mapsDirty:true,editDirty:true,lastFull:0,fbo:null,imported:null};
function v3s(){if(!doc.v3d)doc.v3d=Object.assign({},V3D_DEFAULTS);else{const old=!('alignV' in doc.v3d);for(const k in V3D_DEFAULTS)if(!(k in doc.v3d))doc.v3d[k]=V3D_DEFAULTS[k];
  /* (0.98.20, Kenn: the surface brush is the default) projects from before: the old default UV alignment becomes Tangent | Wrap with the surface brush */
  if(old&&doc.v3d.paintAlign==='uv'){doc.v3d.paintAlign='wrap';delete doc.v3d.surfWrap;}}return doc.v3d;}
const v3Unlit=()=>{const s=v3s();return s.unlit==null?doc.maps.length<2:s.unlit;};

/* ---- mesh on the GPU ---- */
/* Height depth pushes each point out along one shared direction per position: copies of a point (hard edges, UV
   seams, the six sides of a cube) used to go different ways and tear the model open */
function meshWeldN(m){const n=m.verts,P=new Uint32Array(m.pos.buffer,m.pos.byteOffset,n*3),N=m.nrm,out=new Float32Array(n*3);
  let sz=1;while(sz<n*2)sz<<=1;const tab=new Int32Array(sz).fill(-1),grp=new Int32Array(n),mask=sz-1;
  for(let i=0;i<n;i++){const a=P[i*3],b=P[i*3+1],c=P[i*3+2];let h=(Math.imul(a,73856093)^Math.imul(b,19349663)^Math.imul(c,83492791))&mask;
    for(;;){const j=tab[h];if(j<0){tab[h]=i;grp[i]=i;break;}if(P[j*3]===a&&P[j*3+1]===b&&P[j*3+2]===c){grp[i]=j;break;}h=(h+1)&mask;}
    const g=grp[i];out[g*3]+=N[i*3];out[g*3+1]+=N[i*3+1];out[g*3+2]+=N[i*3+2];}
  for(let i=0;i<n;i++){const g=grp[i];if(g===i){const l=Math.hypot(out[i*3],out[i*3+1],out[i*3+2]);if(l>1e-6){out[i*3]/=l;out[i*3+1]/=l;out[i*3+2]/=l;}else{out[i*3]=N[i*3];out[i*3+1]=N[i*3+1];out[i*3+2]=N[i*3+2];}}}
  for(let i=0;i<n;i++){const g=grp[i];if(g!==i){out[i*3]=out[g*3];out[i*3+1]=out[g*3+1];out[i*3+2]=out[g*3+2];}}
  return out;}
function v3Upload(m){const g=v3.gpu;if(g){if(g.wireRanges)for(const r of g.wireRanges.values())gl.deleteBuffer(r.b);gl.deleteVertexArray(g.vao);gl.deleteBuffer(g.vb);gl.deleteBuffer(g.ib);gl.deleteBuffer(g.eb);gl.deleteVertexArray(g.evao);}
  const n=m.verts,d=new Float32Array(n*15),wn=meshWeldN(m);for(let i=0;i<n;i++){d.set(m.pos.subarray(i*3,i*3+3),i*15);d.set(m.nrm.subarray(i*3,i*3+3),i*15+3);d.set(m.uv.subarray(i*2,i*2+2),i*15+6);d.set(m.tan.subarray(i*4,i*4+4),i*15+8);d.set(wn.subarray(i*3,i*3+3),i*15+12);}
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);
  const at=(i,sz,o)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,sz,gl.FLOAT,false,60,o*4);};at(0,3,0);at(1,3,3);at(2,2,6);at(3,4,8);at(4,3,12);
  const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.idx,gl.STATIC_DRAW);
  const edges=meshEdges(m),evao=gl.createVertexArray();gl.bindVertexArray(evao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);at(0,3,0);at(1,3,3);at(2,2,6);at(3,4,8);at(4,3,12);
  const eb=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,edges,gl.STATIC_DRAW);
  gl.bindVertexArray(vao);v3.gpu={vao,vb,ib,eb,evao,count:m.idx.length,ecount:edges.length};}
function v3SetMesh(m,keepCam){v3.mesh=m;meshGroupByMat(m);v3Upload(m);gl.bindVertexArray(vao);if(!keepCam)v3Frame();v3.dirty=true;requestRender();refresh3dUI();if(ui.mode==='p3d'&&typeof p3SyncSets==='function'){p3SyncSets();buildP3Panel();}if(v3s().showUV)requestRender();}
function v3LoadModel(keepCam){const s=v3s();if(s.model==='dplane'){s.model='plane';s.detail=Math.max(s.detail||0,5);}
  if(s.model==='imported'&&v3.imported)meshGroupByMat(v3.imported);/* grouped before subdividing, so triangles keep their order */
  let m=s.model==='imported'&&v3.imported?subdivideMesh(v3.imported,s.detail||0):primMesh(PRIMS[s.model]?s.model:'plane',s.detail||0);if(s.model==='imported'&&typeof udimOn==='function'&&udimOn())m=udimAtlasMesh(m);v3SetMesh(m,keepCam);}

/* ---- maps as textures for the model: the map being painted updates every frame, the rest a few times a second ---- */
const v3Work={copies:0,partialCopies:0,copyPixels:0,mipPixels:0,scenes:0,postPasses:0,postReuses:0};
let P_V3MIP=null;
/* Draw into a separate patch before copying to a mip level: sampling an attached texture would be feedback.
   Power-of-two levels use the same 2x2 average as generateMipmap; odd dimensions keep the driver's path. */
function v3MipProg(){return P_V3MIP||(P_V3MIP=program(`uniform sampler2D uSrc; uniform int uLevel; uniform vec2 uOrigin;
void main(){ ivec2 p=(ivec2(gl_FragCoord.xy)+ivec2(uOrigin))*2, sz=textureSize(uSrc,uLevel)-1;
o=(texelFetch(uSrc,min(p,sz),uLevel)+texelFetch(uSrc,min(p+ivec2(1,0),sz),uLevel)+texelFetch(uSrc,min(p+ivec2(0,1),sz),uLevel)+texelFetch(uSrc,min(p+ivec2(1),sz),uLevel))*0.25; }`));}
function v3PatchMips(t,r){v3MipProg();
  /* texelFetch at levels above zero is only valid while the sampler exposes mip levels.
     The canvas returns pooled images to LINEAR after drawing; the 3D textures already use mips. */
  gl.bindTexture(gl.TEXTURE_2D,t.tex);const minFilter=texParam(gl.TEXTURE_MIN_FILTER);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  let [x,y,w,h]=r,x1=x+w,y1=y+h,W=t.w,H=t.h,level=0,patch=null;
  try{while(W>1||H>1){const nx=Math.floor(x/2),ny=Math.floor(y/2);x1=Math.ceil(x1/2);y1=Math.ceil(y1/2);W=Math.max(1,W>>1);H=Math.max(1,H>>1);w=x1-nx;h=y1-ny;
      if(!patch)patch=v3MipPatch(w,h,t);
      run(P_V3MIP,{fbo:patch.fbo,w,h,packed:t.packed,mono:t.mono},{uSrc:t.tex,uLevel:{int:level},uOrigin:[nx,ny]});
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,t.fbo);gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t.tex,++level);
      blit(patch,t,0,0,w,h,nx,ny);v3Work.mipPixels+=w*h;x=nx;y=ny;}}
  finally{gl.bindFramebuffer(gl.FRAMEBUFFER,t.fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t.tex,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);v3MipPatchFree(patch);
    gl.bindTexture(gl.TEXTURE_2D,t.tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,minFilter);}}
/* the patch picture is kept for the next frame (made at the first size, reused while it is big enough) instead of being created and deleted every frame */
let v3MipPatchKept=null;
function v3MipPatch(w,h,t){const k=v3MipPatchKept;if(k&&k.depth===t.depth&&!!k.packed===!!t.packed&&!!k.mono===!!t.mono&&k.w>=w&&k.h>=h){v3MipPatchKept=null;return k;}if(k){disposeTarget(k);v3MipPatchKept=null;}return makeTarget(Math.max(w,64),Math.max(h,64),t.depth,false,t.packed,t.mono);}
function v3MipPatchFree(p){if(!p)return;if(v3MipPatchKept&&v3MipPatchKept!==p)disposeTarget(v3MipPatchKept);v3MipPatchKept=p;}
/* Material shading reads one value from roughness, metal, AO, opacity and height. Keep full resolution. */
/* (0.98.16, Georgian's 8192×4096 crashes) the 3D view's copies of grey maps (roughness, metal, height…) are one channel from 4096×4096 up, a quarter of the memory (was 8192×8192 up) */
const V3_MONO_PX=16777216;
/* Preferences › "while painting, the model shows": only the painted channels (auto: from 4096 × 4096) or every channel */
function v3StrokeMapsOnly(){const m=prefs.strokeMaps||'auto';return m==='on'||(m==='auto'&&doc.w*doc.h>=16777216);}
function v3MapTex(k,src,region){const mono=doc.w*doc.h>=(window.__v3MonoPx||V3_MONO_PX)&&MAP_DEFS[k]?.grey,packed=!!src.packed&&!mono;let t=v3.tex[k];if(!t||t.w!==doc.w||t.h!==doc.h||t.depth!==src.depth||!!t.packed!==packed||!!t.mono!==!!mono){if(t)disposeTarget(t);t=v3.tex[k]=makeTarget(doc.w,doc.h,src.depth,true,packed,mono);region=null;}
  const edges=ui.mode==='p3d'&&v3s().uvs===1&&!v3.mesh?.noUV&&src.w===doc.w&&src.h===doc.h?seamBlurMesh():null;
  const partial=region&&t.hasMips&&!(t.w&(t.w-1))&&!(t.h&(t.h-1))&&region[2]*region[3]<t.w*t.h*.25;
  const r=partial?region:[0,0,doc.w,doc.h];if(r[2]<=0||r[3]<=0)return t;
  blit(src,t,r[0],r[1],r[2],r[3],r[0],r[1]);let border=r;
  if(edges){if(partial){const x=Math.max(0,r[0]-8),y=Math.max(0,r[1]-8);border=[x,y,Math.min(doc.w,r[0]+r[2]+8)-x,Math.min(doc.h,r[1]+r[3]+8)-y];}seamBlurPadding(edges,t,partial?border:null);}if(k==='base')t._studioOpaque=studioOpaqueBase();t._studioVer=(t._studioVer||0)+1;v3Work.copies++;v3Work.copyPixels+=r[2]*r[3];
  if(partial){v3Work.partialCopies++;v3PatchMips(t,border);}else{gl.bindTexture(gl.TEXTURE_2D,t.tex);gl.generateMipmap(gl.TEXTURE_2D);t.hasMips=true;let w=t.w,h=t.h;while(w>1||h>1){w=Math.max(1,w>>1);h=Math.max(1,h>>1);v3Work.mipPixels+=w*h;}}
  gl.bindTexture(gl.TEXTURE_2D,t.tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  if(anisoExt)gl.texParameterf(gl.TEXTURE_2D,anisoExt.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(qual('aniso'),anisoMax));return t;}
const anisoExt=gl.getExtension('EXT_texture_filter_anisotropic'),anisoMax=anisoExt?gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT):1;
function v3Needed(){const K=v3Unlit()?doc.maps.filter(k=>k==='base'||k==='ao'):doc.maps.filter(k=>k!=='normal'&&k!=='height'&&k!=='curv').concat(doc.maps.includes('height')||doc.maps.includes('normal')||meshNormalBase()?['nfinal']:[]),shown=typeof p3ChannelView==='function'?p3ChannelView():null;if(shown&&!K.includes(shown))K.push(shown);return K;}
function v3Refresh(){if(!v3.on)return;/* a stroke made in the new viewer window: the window shows it, so the page's own 3D view waits until the stroke ends */try{if(stroke&&nv.isOpen&&nvPaintOn())return;}catch(e){}if(ui.mode==='bake'){bakeV3Refresh();return;}if(ui.mode==='convert'){cvV3Refresh();return;}const now=performance.now(),gap=stroke?({fast:1e9,balanced:Math.max(qual('refresh'),900)}[prefs.paintSpeed]||Math.max(qual('refresh'),doc.w*doc.h>=16777216?150:0)):0,smo=!!stroke&&v3StrokeMapsOnly(),full=v3.mapsDirty&&(!stroke||(!smo&&now-v3.lastFull>gap));/* (0.30) Painting speed Fast: the other maps update on the model when the stroke ends */
  const plain=doc.view===doc.map&&compOut&&ui.mode!=='anim';
  const one0=k=>{if(k==='nfinal'){const t=normalComposite(false,null);v3MapTex(k,t);release(t);return;}
    if(k===doc.map&&plain&&!panState){const q=v3.mapRegion;v3MapTex(k,compOut,!full&&q&&q.root===doc.root&&q.tex===v3.tex&&q.map===k?q.r:null);return;}
    if(ui.mode==='anim'&&k==='base'){v3MapTex(k,compOut);return;}
    const t=compositeMap(k);v3MapTex(k,t);release(t);};
  const one=k=>{if(window.__v3rc)window.__v3rc[k]=(window.__v3rc[k]||0)+1;if(typeof pnBegin==='function')pnBegin(k);try{one0(k);}finally{panState=null;}};
  if(full){withWeldMask(null,()=>{for(const k of v3Needed())one(k);if(v3s().disp&&doc.maps.includes('height')){const t=compositeMap('height');v3MapTex('height',t);release(t);}});
    v3.mapsDirty=false;v3.editDirty=false;v3.lastFull=now;v3.dirty=true;v3SgDerive();
    /* (0.97.27, Georgian's 8K head kept showing a deleted layer) when the graphics card runs out of memory the model keeps its old
       textures: say so instead of silently showing an old picture */
    /* (0.97.32, Kenn: "lags in between strokes" at 8K) asking the card for errors waits until it has finished ALL its work, so it
       is asked only once after the texture size changes or a project opens (v3.oomCheck), never after ordinary strokes */
    if(v3.oomCheck&&!stroke&&(v3.oomCheck=false,gl.getError()===gl.OUT_OF_MEMORY)&&!v3.oomSaid){v3.oomSaid=true;toast('The graphics card ran out of memory, so the model may show an old picture of the textures. Try a smaller texture size, 8-bit channels, or fewer channels (Texture Set Settings), then save and reopen.',12000);}}
  /* (0.98.17, Georgian: 500 ms stutters about once a second at 8192 × 4096) while a stroke goes the model refreshes only the channels the brush
     paints (the main one every frame, the extras and the final normal at most every 150 ms); the full rebuild waits for the stroke's end */
  else if(smo&&v3.mapsDirty){if(v3.editDirty){const maskLayer=stroke.L&&stroke.L.maskOf,needed=v3Needed(),slow=now-(v3.lastSmo||0)>Math.max(qual('refresh'),150);
      if(maskLayer){if(now-v3.lastFull>gap){withWeldMask(null,()=>{for(const k of needed)one(k);});v3.lastFull=now;}}
      else{withWeldMask(null,()=>{if(needed.includes(doc.map))one(doc.map);if(slow){for(const e of (stroke.o&&stroke.o.extras)||[])if(e.key!==doc.map&&needed.includes(e.key))one(e.key);
        const ks=[doc.map,...((stroke.o&&stroke.o.extras)||[]).map(e=>e.key)];if((ks.includes('height')||ks.includes('normal'))&&needed.includes('nfinal'))one('nfinal');v3.lastSmo=now;}});}
      v3.editDirty=false;v3.dirty=true;}}
  else if(v3.editDirty&&(stroke||v3.mapRegion?.finished)&&v3.mapRegion?.weld){const q=v3.mapRegion,r=q.r;
    if(r&&q.root===doc.root&&q.tex===v3.tex&&q.map===doc.map&&r[2]*r[3]<doc.w*doc.h*.25&&!(doc.w&(doc.w-1))&&!(doc.h&(doc.h-1))&&v3Needed().every(k=>v3.tex[k]?.hasMips)){
      withWeldMask(r,()=>{const maskLayer=stroke?.L.maskOf;const keys=new Set(q.keys|| (maskLayer?doc.maps:[doc.map,...stroke.o.extras.map(e=>e.key)])),needed=v3Needed();
      for(const k of keys){if(!needed.includes(k)&&!(k==='height'&&v3s().disp))continue;
        const t=k===doc.map&&plain?compOut:scissorDo(r,()=>compositeMap(k));v3MapTex(k,t,r);if(t!==compOut)release(t);}
      if(keys.has('height')||keys.has('normal')){const t=normalComposite(false,null,r);v3MapTex('nfinal',t,r);release(t);}});
      v3.editDirty=false;v3.dirty=true;
    }else{v3.mapRegion=null;v3.mapsDirty=true;v3.lastFull=-Infinity;v3Refresh();}}
  else if(v3.editDirty){const k=ui.mode==='anim'?'base':doc.map;if(v3Needed().includes(k))one(k);if((k==='height'||k==='normal')&&stroke&&((typeof p3ChannelView==='function'&&p3ChannelView()==='nfinal')||stroke.o.worldNormal||now-v3.lastFull>gap)){one('nfinal');}v3.editDirty=false;v3.dirty=true;if(['base','spec','gloss'].includes(k))v3SgDerive();}
  v3.mapRegion=null;if(typeof pnTick==='function')pnTick(one,full);}
/* Specular/Gloss documents shade the model with the equivalent base/metal/rough */
function v3SgDerive(){if(doc.workflow!=='spec'||!v3.tex.base||ui.mode==='anim')return;const T=v3.tex,r=sgAsMR(T.base,doc.maps.includes('spec')?T.spec:null,doc.maps.includes('gloss')?T.gloss:null);
  v3MapTex('sgBase',r.base);v3MapTex('sgMetal',r.metal);v3MapTex('sgRough',r.rough);for(const k in r)release(r[k]);}
/* called by composite(): the document changed */
function v3WeldEnd(s,r){const mask=!!s.L.maskOf&&!s.L.mrow&&s.L.maskOf.mask?.enabled;
  if(!v3.on||!mask||!s.viewportIndependent||!s.cacheSafe||!maskPartOK(s)||prefs.paintSpeed==='fast'||doc.wrap||doc.map!=='base'||doc.workflow==='spec'||doc.view!==doc.map||v3.mapsDirty||v3.editDirty||preview||['anim','bake','convert'].includes(ui.mode)||doc.maps.some(k=>compNeedsAll(doc.root.children,k)))return;
  const x=Math.max(0,r[0]-1),y=Math.max(0,r[1]-1),box=[x,y,Math.min(doc.w,r[0]+r[2]+1)-x,Math.min(doc.h,r[1]+r[3]+1)-y];
  if(box[2]*box[3]>=doc.w*doc.h*.25)return;weldEndPreview={root:doc.root,tex:v3.tex,map:doc.map,r:box,weld:true,mask:!s.o.weldMask,finished:true,keys:doc.maps.slice()};}
function v3Changed(rects){if(!v3.on)return;if(!stroke&&weldEndPreview){const q=weldEndPreview;weldEndPreview=null;if(!v3.mapsDirty&&q.root===doc.root&&q.tex===v3.tex&&q.map===doc.map){v3.mapRegion=q;v3.editDirty=true;return;}}const s=stroke;
  /* Only independent, single-channel strokes can leave the other maps untouched. End-of-stroke, undo,
     masks, normal/height, converters and external edits still invalidate the complete material. */
  if(s&&s.viewportIndependent===undefined)s.viewportIndependent=doc.map!=='base'||!allNodes().some(n=>n.visible&&n.clip);
  const weldMask=s?.L.maskOf?.mask?.enabled&&!s.L.mrow&&maskPartOK(s);
  const weld=(s?.o.material?.weldPaint||materialDab(s?.o.material)||weldMask)&&prefs.paintSpeed!=='fast'&&doc.map==='base'&&!doc.wrap&&
    doc.maps.every(k=>!compNeedsAll(doc.root.children,k));
  const safe=s&&s.viewportIndependent&&['brush','erase','dodge','burn'].includes(s.o.tool)&&(!s.L.maskOf||(weldMask&&weld))&&!s.L.quick&&!preview&&(!s.o.extras?.length||weld)&&doc.workflow!=='spec'&&doc.view===doc.map&&
    !['height','normal','curv'].includes(doc.map)&&!['anim','bake','convert'].includes(ui.mode)&&strokeCacheSafe()&&!compNeedsAll(doc.root.children,doc.map);
  if(!safe){v3.mapRegion=null;v3.editDirty=true;v3.mapsDirty=true;return;}
  let r=null;
  if(!doc.wrap){if(!rects&&s.space&&s.space.viewportBounds){const b=s.space.viewportBounds(s);rects=b&&[[b[0],b[1],b[2]-b[0],b[3]-b[1]]];}
    if(rects?.length){let x=doc.w,y=doc.h,x1=0,y1=0;for(const b of rects){x=Math.min(x,b[0]);y=Math.min(y,b[1]);x1=Math.max(x1,b[0]+b[2]);y1=Math.max(y1,b[1]+b[3]);}
      x=clamp(Math.floor(x),0,doc.w);y=clamp(Math.floor(y),0,doc.h);x1=clamp(Math.ceil(x1),x,doc.w);y1=clamp(Math.ceil(y1),y,doc.h);r=[x,y,x1-x,y1-y];}}
  const q=v3.mapRegion,same=q&&q.root===doc.root&&q.tex===v3.tex&&q.map===doc.map;
  if(v3.editDirty&&(!same||!q.r))r=null;else if(same&&q.r&&r){const a=q.r,x=Math.min(a[0],r[0]),y=Math.min(a[1],r[1]);r=[x,y,Math.max(a[0]+a[2],r[0]+r[2])-x,Math.max(a[1]+a[3],r[1]+r[3])-y];}
  v3.mapRegion={root:doc.root,tex:v3.tex,map:doc.map,r,weld:!!weld};v3.editDirty=true;}

/* ---- camera ---- */
const m4=()=>new Float32Array(16);
/* (0.32.1) perspective or orthographic: the orthographic view frames the same size at the model's centre */
/* (0.32.1) view snaps: the camera looks at the model from one side (yaw turns around, pitch goes up and down) */
const V3_VIEWS=[['front','Front'],['back','Back'],['left','Left'],['right','Right'],['top','Top'],['bottom','Bottom']];
function v3SnapView(k){const c=v3.cam,Q=Math.PI/2,P={front:[0,0],back:[Math.PI,0],left:[-Q,0],right:[Q,0],top:[c.yaw,1.5699],bottom:[c.yaw,-1.5699]}[k];if(!P)return;
  c.yaw=P[0];c.pitch=P[1];v3.dirty=true;requestRender();toast(V3_VIEWS.find(v=>v[0]===k)[1]+' view');}
function v3SetOrtho(on){const s=v3s();s.ortho=!!on;const b=document.getElementById('v3Proj');if(b){b.textContent=on?'Orthographic':'Perspective';b.setAttribute('aria-pressed',String(!!on));}v3.dirty=true;requestRender();
  if(on&&v3.rt)toast('Ray traced mode still looks through a perspective camera.');}
window.addEventListener('keydown',e=>{if(!v3.on&&ui.mode!=='p3d')return;if(!v3.hover||isTypingTarget(e.target)||e.altKey||e.metaKey)return;
  const m={Numpad1:['front','back'],Numpad3:['right','left'],Numpad7:['top','bottom']}[e.code];
  if(m){e.preventDefault();v3SnapView(e.ctrlKey?m[1]:m[0]);}else if(e.code==='Numpad5'){e.preventDefault();v3SetOrtho(!v3s().ortho);}});
function m4ortho(hw,hh,n,fa){const o=m4();o[0]=1/hw;o[5]=1/hh;o[10]=-2/(fa-n);o[14]=-(fa+n)/(fa-n);o[15]=1;return o;}
/* (0.97.27, Kenn: "the camera has a zoom limit") the zoom range and the near/far cut-off follow the model's size and the zoom, so
   you can go right up to a pore or far out to see a whole scene without the model being sliced */
function v3ZoomLim(){const r=(v3.mesh&&v3.mesh.radius)||1.5;return [Math.max(1e-4,r*.002),Math.max(50,r*2000)];}
/* (0.98.25, Georgian: F6 "broke my 3D view render", parts of the model cut away) orthographic has no depth shrinking, so zooming in only moves
   the camera closer: once it was inside the model the near cut-off sliced it. The orthographic cut-offs reach behind the camera instead. */
function v3Clip(persp){const r=(v3.mesh&&v3.mesh.radius)||1.5,d=v3.cam.dist;if(!persp&&v3s().ortho){const c=v3.cam,off=Math.hypot(c.tx,c.ty,c.tz);return [-(r*4+off),d+r*4+off];}return [Math.max(1e-5,Math.min(.02,d*.05)),Math.max(100,(d+r*4)*1.5)];}
function v3Zoom(d){const L=v3ZoomLim();return clamp(d,L[0],L[1]);}
function v3Proj(a,n,fa){if(n===.02&&fa===100){const C=v3Clip();n=C[0];fa=C[1];}const s=v3s();if(s.ortho){const hh=v3.cam.dist*Math.tan(s.fov*Math.PI/360);return m4ortho(hh*a,hh,n,fa);}return m4persp(s.fov*Math.PI/180,a,n,fa);}
function m4persp(f,a,n,fa){const o=m4(),t=1/Math.tan(f/2);o[0]=t/a;o[5]=t;o[10]=(fa+n)/(n-fa);o[11]=-1;o[14]=2*fa*n/(n-fa);return o;}
function m4look(e,c,u){const z=norm3(sub3(e,c)),x=norm3(cross3(u,z)),y=cross3(z,x),o=m4();o[0]=x[0];o[4]=x[1];o[8]=x[2];o[1]=y[0];o[5]=y[1];o[9]=y[2];o[2]=z[0];o[6]=z[1];o[10]=z[2];
  o[12]=-dot3(x,e);o[13]=-dot3(y,e);o[14]=-dot3(z,e);o[15]=1;return o;}
function m4mul(a,b){const o=m4();for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+i]*b[j*4+k];o[j*4+i]=s;}return o;}
const sub3=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm3=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l);};
function v3Eye(){const c=v3.cam,cp=Math.cos(c.pitch);return [c.tx+Math.sin(c.yaw)*cp*c.dist,c.ty+Math.sin(c.pitch)*c.dist,c.tz+Math.cos(c.yaw)*cp*c.dist];}
function v3Frame(){const r=v3.mesh?v3.mesh.radius:1.5,pane=v3.pop?null:$('#pane3d'),asp=pane&&pane.clientHeight?Math.min(1,pane.clientWidth/pane.clientHeight):1,f=2*Math.atan(Math.tan(v3s().fov*Math.PI/360)*asp);Object.assign(v3.cam,{tx:0,ty:0,tz:0,dist:r/Math.sin(f/2)*1.08});
  if(v3s().model==='plane'||v3s().model==='dplane'){v3.cam.yaw=0;v3.cam.pitch=0;}v3.dirty=true;}

/* ---- drawing ---- */
/* (0.97.23, Kenn: a button that refreshes things) throw away everything the 3D view keeps for itself (its copies of the maps, the sky,
   the render targets, the model's buffers) and build it all again from the painting. The painting itself is never touched. */
function v3ResetView(){if(!v3.on){toast('Turn the 3D view on first.');return;}
  if(stroke||ptr){toast('Finish the current stroke first.');return;}
  try{for(const k of Object.keys(v3.tex||{})){const t=v3.tex[k];if(t&&t.fbo)disposeTarget(t);}v3.tex={};}catch(e){console.warn('reset 3D view: maps',e);}
  try{if(typeof envFree==='function'){envFree();env.key=null;env.loading=null;}}catch(e){console.warn('reset 3D view: sky',e);}
  try{const F=v3.fbo;if(F){if(typeof v3PostFree==='function')v3PostFree(F);gl.deleteFramebuffer(F.ms);gl.deleteRenderbuffer(F.c);gl.deleteRenderbuffer(F.d);gl.deleteFramebuffer(F.rf);gl.deleteRenderbuffer(F.rc);v3.fbo=null;}}catch(e){console.warn('reset 3D view: targets',e);}
  try{if(typeof v3PB!=='undefined'&&v3PB.fb){gl.deleteFramebuffer(v3PB.fb);gl.deleteTexture(v3PB.t);gl.deleteRenderbuffer(v3PB.rb);v3PB.fb=v3PB.t=v3PB.rb=null;v3PB.key='';}}catch(e){console.warn('reset 3D view: pick',e);}
  try{if(typeof studioShadow!=='undefined')studioShadow.key=null;}catch(e){console.warn('reset 3D view: shadow',e);}/* rebuilt on the next frame */
  try{if(typeof txCacheTrim==='function')txCacheTrim();}catch(e){}
  try{const m=v3.mesh;if(m)v3Upload(m);gl.bindVertexArray(vao);}catch(e){console.warn('reset 3D view: model',e);}
  v3.mapsDirty=true;v3.editDirty=true;v3.dirty=true;v3.mapRegion=null;
  for(const ms of [0,300,1200,4000])setTimeout(()=>{if(!v3.on)return;v3.mapsDirty=true;v3.editDirty=true;v3.dirty=true;requestRender(true);},ms);
  toast('The 3D view was refreshed from your painting.');}
function v3Targets(w,h,lite){let F=v3.fbo;const S=lite?0:Math.min(qual('msaa'),gl.getParameter(gl.MAX_SAMPLES)||0);if(F&&F.w===w&&F.h===h&&F.S===S)return F;
  if(F){if(typeof v3PostFree==='function')v3PostFree(F);gl.deleteFramebuffer(F.ms);gl.deleteRenderbuffer(F.c);gl.deleteRenderbuffer(F.d);gl.deleteFramebuffer(F.rf);gl.deleteRenderbuffer(F.rc);}
  F={w,h,S};
  F.ms=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,F.ms);
  F.c=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,F.c);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,S,gl.RGBA8,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,F.c);
  F.d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,F.d);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,S,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,F.d);
  F.rf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,F.rf);F.rc=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,F.rc);gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA8,w,h);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,F.rc);gl.bindFramebuffer(gl.FRAMEBUFFER,null);v3.fbo=F;v3.dirty=true;return F;}
const BG3={dark:[.09,.1,.115],grey:[.32,.33,.35],light:[.78,.79,.81]};
/* what both the 3D view and the lit UV view need to draw the model (0.40) */
function v3Ctx(time=pnNow()){const g=v3.gpu,s=v3s();
  /* 3D Paint's per-set list is made before drawing starts (it may create textures, which binds other framebuffers) */
  const pre=ui.mode==='p3d'&&typeof p3DrawList==='function'?p3DrawList():null;
  /* mask view (Alt+click a mask): the active layer's mask on the model, black and white, unlit */
  let mv=ui.mode!=='bake'&&ui.mode!=='convert'&&typeof maskViewTex==='function'?((typeof idViewTex==='function'&&idViewTex())||maskViewTex()||(typeof p3MeshShowTex==='function'?p3MeshShowTex():null)):null;
  const channel=!mv&&typeof p3ChannelView==='function'?p3ChannelView():null;if(channel)mv=v3.tex[channel]||null;
  const EU=typeof envUniforms==='function'?envUniforms():{uEnvOn:false};/* before binding: may build the HDRI's levels */
  /* (0.51.32) Spec/Gloss: the diffuse colour stays the base, the Specular colour is the reflection colour (uSpec), and the roughness comes from the Glossiness */
  const bake=(ui.mode==='bake'||ui.mode==='convert')&&v3.btex,sg=!bake&&doc.workflow==='spec'&&v3.tex.sgRough&&ui.mode!=='anim'&&!v3Unlit();
  const T0=bake?v3.btex:sg?Object.assign({},v3.tex,{metal:null,rough:v3.tex.sgRough}):v3.tex;
  const active=v3ShadeOf(doc);
  // The key light belongs to the whole model, even when the selected set uses another shader.
  const hatchSet=pre?.find(it=>it.sh?.kind==='hatch');
  const sh=active.kind==='hatch'?active:(pre?.find(it=>it.sh?.kind==='hatch'&&shParams(it.sh).sweep>0)||hatchSet)?.sh;
  const P=sh&&!bake&&!mv&&!s.worldNormalView&&!v3Unlit()?shParams(sh):null;
  // A lit comic set needs a key light even under an HDRI preset with its extra sun off.
  const keyLight=EU.uEnvOn?(s.envSun||(P?0.65:0)):s.sunI;
  // Step the animated shadow map at 12 Hz and use the same light angle for every draw in the frame.
  const sweep=P&&P.sweep>0&&P.speed>0?P.sweep*Math.sin(Math.floor(time*12)/12*P.speed*0.8):0;
  const a=(s.sunAz+sweep)*Math.PI/180,e=s.sunEl*Math.PI/180;
  const eye=v3Eye();
  return {g,s,pre,mv,channel,EU,bake,sg,T0,a,e,eye,time,keyLight};}
function v3List(C){const {g,pre,mv,bake,T0}=C;
  /* one draw per texture set in 3D Paint (each with its own maps), else the whole model with the document's maps */
  let list=!bake&&pre?pre:[{T:T0,start:0,count:g.count/3,sh:bake?null:v3ShadeOf(doc),projectAssets:doc.projectAssets}];
  if(mv){const R=ui.mode==='p3d'&&typeof p3Range==='function'?p3Range():null;list=list.map(it=>C.channel?{...it,T:{base:it.T[C.channel]||p3ChannelDefault(C.channel)},sg:false,sh:null,thick:null,unlit:true}:!R||it.start===R.start?{...it,T:{base:mv},sg:false,sh:null,thick:null,unlit:true}:it);}
  if(bake&&typeof bakeHighHidesLow==='function'&&bakeHighHidesLow())list=[];
  if(!bake&&!mv)for(const it of list){
    const sh=it.sh||v3ShadeOf(doc);
    if(sh.kind==='hatch')it.hatchTex=shHatchTexture(sh,it.projectAssets);
  }
  /* unfolded: one draw per material, side by side (each has its own UV square) */
  if(bake&&bk.fold>0&&list.length===1&&v3.mesh&&v3.mesh.setRanges&&v3.mesh.setRanges.length>1){const it=list[0],n=v3.mesh.setRanges.length;list=v3.mesh.setRanges.map((r,k)=>Object.assign({},it,{start:r.start,count:r.count,off:(k-(n-1)/2)*2.6}));}
  return list;}
/* the uniforms for one texture set's draw */
function v3MeshU(C,common,it,flip,safeMip=null){const {s,bake,EU,eye,a,e}=C,sg=it.sg!==undefined?it.sg:C.sg,T=it.T||{},base=T.base,shk=bake?null:(it.sh||v3ShadeOf(doc)),isFur=!!shk&&shk.kind==='fur',useSafeMip=!!(safeMip&&!it.thick&&!it.hatchTex)&&!isFur;
    const ok=k=>T[k]&&(bake||(sg&&(k==='rough'||k==='metal'))||(k==='nfinal'?doc.maps.includes('height')||doc.maps.includes('normal')||!!meshNormalBase():doc.maps.includes(k)));
    if(!bake&&!it.thick&&!it.sh&&doc.meshMaps&&doc.meshMaps.thick)it.thick=doc.meshMaps.thick;
    const mOK=ok('metal')&&!(sg&&ok('spec')),hm=(ok('rough')?1:0)|(mOK?2:0)|(ok('nfinal')?4:0)|(ok('ao')?8:0)|(ok('emis')?16:0)|(ok('opac')?64:0)|(it.thick?128:0)|(ok('spec')&&!mOK?256:0);
    const U=Object.assign({},common,{uH:T.height&&s.disp?T.height.tex:dummy,uUseUDIM:!!it.udim,uUDIMTile:it.udim?[it.udim.u,it.udim.v]:[0,0],uUseSafeMip:useSafeMip,uBase:base.tex,uBaseMono:{int:base.mono?1:0},uRough:ok('rough')?T.rough.tex:dummy,uMetal:mOK?T.metal.tex:ok('spec')?T.spec.tex:dummy,uNrm:ok('nfinal')?T.nfinal.tex:dummy,uAO:ok('ao')?T.ao.tex:dummy,uEmis:ok('emis')?T.emis.tex:dummy,uOpac:ok('opac')?T.opac.tex:dummy,uThick:useSafeMip?safeMip.tex:it.thick?it.thick.tex:dummy,...EU,...shadeUniforms(bake?null:it.sh||v3ShadeOf(doc),C.time),
      uBackdrop:{int:ui.mode==='p3d'?1:0},uWorldNormalView:ui.mode==='p3d'&&!C.mv&&!!s.worldNormalView,uMorph:bake&&bk.fold>0?bk.fold:0,uMorphOff:[it.off||0,0,0],uStudioFill:s.studioFill||0,...lightViewUniforms(),uStudioRim:s.studioRim||0,uLightColor:s.lightColor||[1,1,1],uShadow:dummy,uShadowVP:{m4:m4()},uShadowOn:0,uShadowSoft:1,...common,uHas:{int:hm},uDef:[mapDefault('rough')[0],mapDefault('metal')[0]],uCam:eye,uSun:[Math.cos(e)*Math.sin(a),Math.sin(e),Math.cos(e)*Math.cos(a)],uSunI:C.keyLight,uSkyI:s.skyI,uExpo:s.expo,uTone:{int:toneInt(s)},uMetalView:{int:s.metalView?1:0},uMetalRough:s.metalRough||.25,uBevelMaterial:{int:bevelPreviewOn()&&bvSettings().previewMaterial?1:0},uBevelMetal:bvSettings().previewMetal||0,uBevelRough:bvSettings().previewRough??.25,uUnlit:it.unlit?true:bake?!!v3.bunlit:v3Unlit(),uFlipY:!!flip,uClip:!it.unlit&&!!s.clip});
    /* (0.96.2) per-set pictures win over the shared ones: before, every set was displaced by the active set's height and lost its UDIM tile */
    if(!bake){U.uH=T.height&&s.disp?T.height.tex:dummy;U.uUseH=!!(T.height&&s.disp&&(T===v3.tex?doc.maps.includes('height'):true));U.uUseUDIM=!!it.udim;U.uUDIMTile=it.udim?[it.udim.u,it.udim.v]:[0,0];}
    if(isFur)furUniforms(U,T,shk);
    if(!bake&&!isFur)chPackUniforms(U,T,shk,it);
    if(it.hatchTex){U.uThick=it.hatchTex;U.uShE[1]=1;U.uHas.int&=~128;}
    U.uSkinPass={int:0};/* (0.98.21, Georgian: shaders went unlit after moving Scatter depth) every normal draw is a normal pass, whichever copy of the program draws it */return U;}
/* (0.95.5, Kenn) wireframe colour with its own opacity (Preferences › Look and the viewport display settings) */
const wireOpacity=()=>{const o=prefs.wireOp;return o==null?1:Math.max(0,Math.min(1,+o));};
const wireColA=()=>[...(prefs.wireCol||[.95,.7,.35]),wireOpacity()];
function v3DrawWire(g,list,common){gl.bindVertexArray(g.evao);const op=wireOpacity()<1;if(op){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);}try{if(ui.mode!=='p3d'){useProg(P3.line,{...common,uCol:wireColA()});gl.drawElements(gl.LINES,g.ecount,gl.UNSIGNED_INT,0);return;}
    for(const it of list){if(!it.count)continue;let r;if(it.start===0&&it.count*3===g.count)r={b:g.eb,count:g.ecount};else{const key=it.start+':'+it.count,cache=g.wireRanges||(g.wireRanges=new Map());r=cache.get(key);if(!r){const edges=meshEdges({idx:v3.mesh.idx.subarray(it.start*3,(it.start+it.count)*3)}),b=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,edges,gl.STATIC_DRAW);r={b,count:edges.length};cache.set(key,r);}}
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,r.b);useProg(P3.line,{...common,uCol:wireColA()});gl.drawElements(gl.LINES,r.count,gl.UNSIGNED_INT,0);}}
  finally{gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.eb);if(op){gl.disable(gl.BLEND);gl.depthMask(true);}}}
/* the other programs the picture is finished with, by what is switched on: outlines, skin blur, floor, background, lens effects */
function v3SidePrograms(C,list){const {s,bake,mv}=C,L=[];if(s.envBg)L.push(envBgProg());if(bake||mv||v3Unlit())return L;
  if(list.some(it=>shOutline(it.sh)))L.push(outlineProg());if(list.some(it=>v3KindOf(C,it)==='skin'))L.push(...skinBlurProgs());if(s.floor)L.push(studioFloorProg());if(postActive(s))L.push(...postProgs());return L;}
/* ask = true (the views on screen): when a program for this picture is still being prepared, nothing is drawn and it returns false, so the view
   keeps its last picture instead of stopping the page until the driver is done (0.98.28). Renders and exports always wait. */
function v3Render(F,flip,ask){const g=v3.gpu;if(!g)return;gl.blendEquation(gl.FUNC_ADD);const C=v3Ctx(F.time),{s,bake}=C,list=v3List(C),wireOnly=ui.mode==='p3d'&&s.wire&&s.wireOnly,waiting=ask&&!progDone(studioShadowProg()),SU=wireOnly||waiting?{}:studioShadowPrepare(C,list),BV=!wireOnly&&typeof bevelPreviewOn==='function'&&bevelPreviewOn()&&!(bk.fold>0)?bevelPreviewGPU(v3.mesh):null;
  const activeRange=!bake&&ui.mode==='p3d'&&typeof p3Range==='function'?p3Range():null,safeMip=activeRange&&typeof seamMipLimit==='function'?seamMipLimit(activeRange):null;
  const {mv,T0,eye}=C,V=m4look(eye,[v3.cam.tx,v3.cam.ty,v3.cam.tz],[0,1,0]),Pm=v3Proj(F.w/F.h,.02,100);if(flip)Pm[5]=-Pm[5];const VP=m4mul(Pm,V);
  const common={...SU,uVP:{m4:VP},uUVs:bake?1:(p3.udim||p3.ua?1:s.uvs),uUseUDIM:false,uUDIMTile:[0,0],uH:T0.height&&s.disp?T0.height.tex:dummy,uDisp:s.disp*.3,uUseH:!!(!bake&&T0.height&&s.disp&&doc.maps.includes('height')),...(typeof bakePreviewUniforms==='function'?bakePreviewUniforms():{uBakeWave:false,uBakeWaveT:0,uBakeWaveAmp:0,uBakeWaveMinY:-1,uBakeWaveMaxY:1,uBakeWaveColor:[226/255,164/255,83/255]})};
  const itemU=new Map();if(!wireOnly)for(const it of list)if(it.T&&it.T.base&&it.count){const kd=v3KindOf(C,it);
    itemU.set(it,v3MeshU(C,common,it,flip,kd!=='hologram'&&kd!=='glass'&&safeMip&&it.start===activeRange.start&&it.count===activeRange.count?safeMip:null));}
  if(ask){let n=waiting?1:0;if(!wireOnly)for(const pr of v3SidePrograms(C,list))if(!progDone(pr))n++;for(const U of itemU.values())for(const pr of [P3.mesh,...(BV?[bevelPreviewProgram()]:[]),...(uNum(U.uSh)===11?[furProg()]:[])])if(!progDone(progFor(pr,U)))n++;
    if(n){if(!F.shown){const b=BG3[s.bg]||BG3.dark;gl.bindFramebuffer(gl.FRAMEBUFFER,F.rf);gl.clearColor(b[0],b[1],b[2],1);gl.clear(gl.COLOR_BUFFER_BIT);}v3.progWait=true;setTimeout(()=>{v3.dirty=true;requestRender();},40);return false;}}
  v3.progWait=false;F.shown=true;v3Work.scenes++;F.sceneFlip=!!flip;
  gl.bindFramebuffer(gl.FRAMEBUFFER,F.ms);gl.viewport(0,0,F.w,F.h);const bg=BG3[s.bg]||BG3.dark,tr=!!(v3.transparent);gl.clearColor(bg[0],bg[1],bg[2],tr?0:1);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  if(!tr&&!v3.bunlitBg&&typeof envDrawBg==='function')envDrawBg(F,VP,flip);
  if(s.wire){gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,1);}gl.bindVertexArray(g.vao);
  const alphaItems=[],furItems=[];
  for(const it of list){const T=it.T||{},base=T.base||null;if(!base||!it.count)continue;
    if(wireOnly){/* Hidden-line wireframe: surfaces write depth, while the background stays visible. */
      useProg(P3.line,Object.assign({},common,{uCol:[0,0,0,0],uUseUDIM:!!it.udim,uUDIMTile:it.udim?[it.udim.u,it.udim.v]:[0,0]}));gl.colorMask(false,false,false,false);
      try{gl.drawElements(gl.TRIANGLES,it.count*3,gl.UNSIGNED_INT,it.start*12);}finally{gl.colorMask(true,true,true,true);}continue;}
    const kd=v3KindOf(C,it);if(kd==='hologram'||kd==='glass'){alphaItems.push(it);continue;}
    const U=itemU.get(it),previewU=BV&&bk.opts?.bevel?.on&&bk.res.normal?.tex===U.uNrm?{...U,uHas:{int:U.uHas.int&~4}}:U,rounded=BV?bevelScreen(BV,g,common,previewU,F):null;
    gl.bindVertexArray(g.vao);useProg(rounded?bevelPreviewProgram():P3.mesh,rounded?{...U,uNrm:rounded.tex}:U);gl.drawElements(gl.TRIANGLES,it.count*3,gl.UNSIGNED_INT,it.start*12);
    if(kd==='fur')furItems.push([it,U]);}
  if(typeof bakePreviewWaveActive==='function'&&bakePreviewWaveActive()){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
    for(const it of list){if(!it.count)continue;useProg(P3.wave,{...common,uCam:eye});gl.drawElements(gl.TRIANGLES,it.count*3,gl.UNSIGNED_INT,it.start*12);}
    gl.depthMask(true);gl.disable(gl.BLEND);}
  gl.disable(gl.POLYGON_OFFSET_FILL);
  v3DrawFur(furItems,g);
  if(!wireOnly)studioFloorDraw(C,VP,F,SU);
  v3DrawAlpha(alphaItems,C,common,flip,g);
  if(!wireOnly&&!bake&&!mv&&!s.worldNormalView&&!v3Unlit())v3DrawOutlines(list,common,F,flip);gl.bindVertexArray(g.vao);
  /* the selection, tinted on the model (3D Paint, or while painting on the model) */
  if(F.overlays!==false&&!wireOnly&&!bake&&sel.active&&!sel.quick&&sel.t&&(ui.mode==='p3d'||v3.paintOn)){const R=ui.mode==='p3d'&&typeof p3Range==='function'?p3Range():{start:0,count:g.count/3};
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);useProg(P3.sel,Object.assign({},common,{uSel:sel.t.tex}));gl.bindVertexArray(g.vao);
    gl.drawElements(gl.TRIANGLES,R.count*3,gl.UNSIGNED_INT,R.start*12);gl.depthMask(true);gl.disable(gl.BLEND);}
  if(F.overlays!==false&&!wireOnly&&!bake&&v3.ring&&v3.paintOn){const q=v3.ring;/* [ and ] resize the ring at once */if(q.size!==brush.size&&q.q){q.r=swBaseR({size:brush.size},q.c,q.q[0],q.q[1]);q.size=brush.size;}gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
    useProg(P3.ring,Object.assign({},common,{uRing:[q.c[0],q.c[1],q.c[2],q.r],uRingN:q.n}));gl.bindVertexArray(g.vao);gl.drawElements(gl.TRIANGLES,g.count,gl.UNSIGNED_INT,0);gl.depthMask(true);gl.disable(gl.BLEND);}
  if(F.overlays!==false&&typeof udimFlashDraw==='function')udimFlashDraw(g,common);
  if(F.overlays!==false&&!bake)sel3HoverDraw(g,common,F);
  if(s.wire)v3DrawWire(g,list,common);
  if(bake&&!(bk.fold>0)){bakeDrawHigh(common,F);bakeDrawCage(common);}
  if(F.overlays!==false&&!bake&&(v3.paintOn||ui.mode==='p3d')){drawMir3(VP);drawMir3Cursors(F,common);}
  gl.bindVertexArray(vao);gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,F.ms);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,F.rf);gl.blitFramebuffer(0,0,F.w,F.h,0,0,F.w,F.h,gl.COLOR_BUFFER_BIT,gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  if(!wireOnly&&!bake&&!mv&&typeof skinBlurPass==='function')skinBlurPass(F,C,list,common,flip,g);
  if(F.px)F.px.valid=false;if(!wireOnly&&!bake&&!mv&&typeof v3Post==='function')v3Post(F);v3.postDirty=false;}
/* after the 2D view: refresh maps if needed, redraw the model if anything changed, copy it into the pane */
/* (0.31.1) how big the model is drawn while painting: 1 full, .75, .5 (older setting paintHalf = .5) */
function paintScale(){return prefs.paintScale||(prefs.paintHalf?.5:1);}
function draw3D(){if(!v3.on)return;if(v3.pop){drawPop();return;}const pane=$('#pane3d'),d=dprNow(),w=Math.max(1,Math.round(pane.clientWidth*d)),h=cv.height,x0=$('#work').classList.contains('p3left')?0:cv.width-w;
  if(!v3.mesh)v3LoadModel();v3Refresh();
  /* (0.30.2) Low power painting: while a stroke is going the model is drawn at half size without smoothing, then stretched */
  /* (0.94.10) turning a big model: drawn at 60% without smoothing while the camera moves, then sharp ~0.2 s after it stops (Preferences › Speed) */
  const camSig=JSON.stringify(v3.cam)+'|'+v3s().fov+'|'+w+'x'+h,now=performance.now();if(camSig!==v3.camSig){if(v3.camSig)v3.navT=now;v3.camSig=camSig;}
  const nav=!stroke&&!v3.rt&&prefs.navLite!==false&&v3.mesh&&v3.mesh.idx.length/3>=3e5&&now-(v3.navT||-1e9)<180;
  if(nav){clearTimeout(v3.navTimer);v3.navTimer=setTimeout(()=>{v3.dirty=true;requestRender();},220);}
  const ps=nav?.6:paintScale(),lite=!!((stroke||nav)&&ps<1&&!v3.rt),W=lite?Math.max(1,Math.round(w*ps)):w,H=lite?Math.max(1,Math.round(h*ps)):h,F=v3Targets(W,H,lite);
  /* Ray traced mode: a sample more each frame until it is clean (the normal view meanwhile while it prepares) */
  const rtr=v3.rt&&!v3s().wire&&!v3Unlit()&&ui.mode!=='bake'&&ui.mode!=='convert'&&typeof rtViewDraw==='function'?rtViewDraw(F):null;
  if(rtr===true)requestRender();else if(rtr===null){if(v3.dirty){if(v3Render(F,false,true)!==false)v3.dirty=false;}else if(v3.postDirty){if(!v3Post(F,true))v3Render(F);v3.postDirty=false;}}
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,F.rf);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);gl.blitFramebuffer(0,0,W,H,x0,0,x0+w,h,gl.COLOR_BUFFER_BIT,lite?gl.LINEAR:gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  if(v3s().spin&&!v3.drag){v3.cam.yaw+=.006;v3.dirty=true;requestRender();}}
/* the model's UV layout over the 2D canvas */
/* (0.40, Kenn) the flat view can show the model lit, as if the mesh were laid out flat: the same shading as the 3D view,
   drawn where each triangle sits in the UV layout */
const VS_FLAT=VS_3D.replace('uniform mat4 uVP;','uniform mat4 uVP; uniform vec2 uOrigin; uniform vec2 uExtent; uniform vec2 uViewport;').replace('gl_Position=uVP*vec4(p,1.0);','vec2 q=uOrigin+aT*uExtent; gl_Position=vec4(q.x/uViewport.x*2.0-1.0,1.0-q.y/uViewport.y*2.0,0.0,1.0);');
let P3FLAT=null;const flatProg=()=>P3FLAT||(P3FLAT=litProgram(VS_FLAT,FS_3D,{decodeOnly:true}));
function v3DrawLitUV(){const C=v3Ctx();if(C.bake||!v3.gpu)return;const list=v3List(C),d=dprNow(),z=view.zoom;flatProg();
  const common={uVP:{m4:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]},uUVs:1,uH:dummy,uDisp:0,uUseH:false,uOrigin:[view.x*d+stageOx(d),view.y*d],uExtent:[doc.w*z*d,doc.h*z*d],uViewport:[cv.width,cv.height]};
  const items=list.filter(it=>it.T&&it.T.base&&it.count).map(it=>[it,Object.assign(v3MeshU(C,common,it,false),{uClip:false})]);
  if(items.map(([,U])=>progDone(progFor(P3FLAT,U))).includes(false)){setTimeout(()=>requestRender(),40);return;}/* the flat view stays unlit until the driver has the program */
  bindTarget(null);gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.bindVertexArray(v3.gpu.vao);
  for(const [it,U] of items){useProg(P3FLAT,U);gl.drawElements(gl.TRIANGLES,it.count*3,gl.UNSIGNED_INT,it.start*12);}
  gl.bindVertexArray(vao);gl.disable(gl.BLEND);}
function drawUVOverlay(){if(!v3.on||!v3.gpu)return;if(v3s().litUV&&ui.mode!=='bake'&&ui.mode!=='convert')v3DrawLitUV();if(!v3s().showUV)return;const d=dprNow(),z=view.zoom;
  bindTarget(null);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.bindVertexArray(v3.gpu.evao);
  const reps=doc.wrap?[-1,0,1]:[0];for(const sx of reps)for(const sy of reps){useProg(P3.uv,{uOrigin:[view.x*d+stageOx(d),view.y*d],uExtent:[doc.w*z*d,doc.h*z*d],uViewport:[cv.width,cv.height],uShift:[sx,sy],uCol:(()=>{const c=wireColA();return [c[0],c[1],c[2],(sx||sy?.3:1)*Math.max(.15,c[3])*.85];})()});
    gl.drawElements(gl.LINES,v3.gpu.ecount,gl.UNSIGNED_INT,0);}
  gl.bindVertexArray(vao);gl.disable(gl.BLEND);}

/* ---- the pane: toolbar, settings, camera controls ---- */
function toggle3D(on){v3.on=on===undefined?!v3.on:!!on;$('#work').classList.toggle('p3left',ui.mode==='p3d'&&!(typeof pcSwapped==='function'&&pcSwapped()));document.body.classList.toggle('m-p3d',ui.mode==='p3d');if(typeof p3ToolFix==='function')p3ToolFix();const pane=$('#pane3d'),sp=$('#split3d'),work=$('#work');
  if(v3.on&&ui.mode==='anim'&&false)return;
  if(!v3.on&&v3.pop)pop3D(false,true);
  pane.hidden=!v3.on||!!v3.pop;sp.hidden=!v3.on||!!v3.pop;const p3k=ui.mode==='p3d'?'gs.pane3dp':'gs.pane3d';let w=320;try{w=+localStorage.getItem(p3k)||0;}catch(e){}if(!w)w=Math.round(work.clientWidth*(ui.mode==='p3d'?.5:.42));
  const full=v3.on&&!v3.pop&&work.classList.contains('v3full');if(full)sp.hidden=true;
  work.style.setProperty('--pane3d',full?'100%':v3.on&&!v3.pop?clamp(w,200,work.clientWidth-200)+'px':'0px');if(work.classList.contains('p3left')){sp.style.right='auto';sp.style.left=v3.on?'calc(var(--pane3d) - 3px)':'';}else{sp.style.left='';sp.style.right=v3.on?'calc(var(--pane3d) - 3px)':'';}
  if(v3.on){if(!v3.pop)build3dPane();v3.mapsDirty=true;v3.editDirty=true;v3.dirty=true;if(!v3.mesh)v3LoadModel();}
  resizeGL();fit();requestRender(true);}
function v3WireMode(){const s=v3s();return s.wire?(s.wireOnly?'wire':'overlay'):'shaded';}
function v3SetWireMode(mode){const s=v3s();s.wire=mode!=='shaded';s.wireOnly=mode==='wire';if(s.wire)v3.rt=false;
  const roots=[document,...(v3.pop?[v3.pop.win.document]:[])];for(const root of roots){for(const b of root.querySelectorAll('[data-wire-mode]')){const on=b.dataset.wireMode===mode;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));}const b=root.getElementById('v3Wire');if(b){b.classList.toggle('on',s.wire);b.setAttribute('aria-pressed',String(s.wire));}if(s.wire){const buttons=root.querySelectorAll('#v3Shade .segb');buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===(v3Unlit()?1:0))));}}
  v3.dirty=true;requestRender();if(typeof maskBarSync==='function')maskBarSync();}
function v3ShowMaterial(){if(ui.mode==='p3d'){p3ShowLit();return;}if(ui.mode==='bake'){uvw.view='off';bk.uvCheck=false;bk.show='material';bk.dirty=true;buildBakePanel();}ui.viewMask=false;v3s().unlit=false;v3.rt=false;setView('material');v3.mapsDirty=true;v3.dirty=true;requestRender(true);}
function build3dPane(){const pane=v3.pop?v3.pop.box:$('#pane3d'),s=v3s();pane.replaceChildren();
  const models=el('select',{id:'v3Model','aria-label':'Model',title:s.model==='imported'?'Imported mesh active. Primitive startup models are disabled; use Import to replace the mesh.':'Choose a startup primitive or import a mesh.'},...Object.entries(PRIMS).map(([k,[l]])=>el('option',{value:k,text:l,disabled:s.model==='imported'})),
    ...(v3.imported?[el('option',{value:'imported',text:v3.imported.name})]:[]),el('option',{value:'__import',text:'Import a model (OBJ, glTF, GLB, FBX)…'}));
  models.value=s.model;models.onchange=()=>{if(models.value==='__import'){models.value=s.model;importModel();return;}s.model=models.value;v3LoadModel();};
  const modelControl=s.model==='imported'?el('button',{class:'btn sm',id:'v3ReplaceModel',text:'Replace mesh…',title:'Current mesh: '+(v3.imported?.name||'Imported model')+' · choose another model',onclick:()=>importModel()}):models;
  /* mesh density: in the toolbar, since height only shows on a dense mesh */
  const detSel=el('select',{id:'v3Det','aria-label':'Mesh detail',title:'Mesh detail: more triangles let Height depth push the surface out finely'},...['Low','×2','×4','×8','×16','×32','×64','×128'].map((l,i)=>el('option',{value:i,text:'Detail '+l})));
  detSel.value=String(s.detail||0);detSel.onchange=()=>{s.detail=+detSel.value;v3LoadModel(true);};v3.detSel=detSel;
  /* (0.32.1) snap the view to front / back / left / right / top / bottom, and perspective or orthographic */
  const viewSel=el('select',{id:'v3ViewSel','aria-label':'Snap the view',title:'Snap the view to a side (Numpad 1 front, 3 right, 7 top; Ctrl for the opposite side)'},el('option',{value:'',text:'View…'}),...V3_VIEWS.map(([k,l])=>el('option',{value:k,text:l})));
  viewSel.onchange=()=>{if(viewSel.value)v3SnapView(viewSel.value);viewSel.value='';};
  const projBtn=el('button',{class:'btn sm',id:'v3Proj',text:s.ortho?'Orthographic':'Perspective',title:'Perspective looks natural; orthographic has no depth shrinking, good for lining things up (Numpad 5)','aria-pressed':String(!!s.ortho),onclick:()=>v3SetOrtho(!v3s().ortho)});
  const tog=(id,label,key,title)=>{const b=el('button',{class:'btn sm'+(s[key]?' on':''),id,text:label,title,'aria-pressed':String(!!s[key])});b.onclick=()=>{s[key]=!s[key];b.classList.toggle('on',s[key]);b.setAttribute('aria-pressed',String(s[key]));v3.dirty=true;requestRender();if(key==='wire'&&typeof maskBarSync==='function')maskBarSync();};return b;};
  const shade=seg([['lit','Lit'],['unlit','Unlit'],['rt','Ray traced']],v3Unlit()?'unlit':v3.rt?'rt':s.worldNormalView?null:'lit',x=>{if(ui.mode==='p3d'){if(x==='unlit'){p3SetChannelView('base');return;}if(x==='lit'){p3ShowLit();return;}p3SetChannelView(null);}if(x==='rt'&&s.wire)v3SetWireMode('shaded');s.unlit=x==='unlit';v3.rt=x==='rt';v3.mapsDirty=true;v3.dirty=true;requestRender(true);refresh3dUI();},'Shading');shade.id='v3Shade';
  const gear=el('button',{class:'btn sm',text:'Settings',id:'v3Gear','aria-expanded':'false'});
  const materialB=el('button',{class:'btn sm',id:'v3Material',text:'Material',title:'Return to the lit material and turn off map and UV previews',onclick:v3ShowMaterial});
  const dock=el('button',{class:'btn sm',text:v3.pop?'Dock':'Pop out',id:'v3Pop',title:v3.pop?'Put the 3D view back beside the canvas':'Open the 3D view in its own window (for a second screen)'});dock.onclick=()=>pop3D(!v3.pop);
  const close=el('button',{class:'btn sm',text:'×',title:'Close the 3D view (F3)','aria-label':'Close the 3D view'});close.onclick=()=>{if(ui.mode==='p3d')p3SetLayout('2d');else toggle3D(false);};
  const pbtn=el('button',{class:'btn sm'+(v3.paintOn?' on':''),id:'v3Paint',text:'Paint',title:'Paint on the model with the brush (Alt+drag turns it, right-drag moves it)','aria-pressed':String(v3.paintOn)});
  pbtn.onclick=()=>{v3.paintOn=!v3.paintOn;pbtn.classList.toggle('on',v3.paintOn);pbtn.setAttribute('aria-pressed',String(v3.paintOn));if(v3.paintOn&&!MESH_TOOLS.includes(ui.tool))setTool('brush');refresh3dUI();};
  const inBake=ui.mode==='bake',lowLab=inBake?el('span',{class:'v3lab',text:'Low-poly: '+bkLow().name,title:'Choose the low-poly in the Bake panel'}):null;
  const mb=ui.mode==='p3d'?mir3Bar():null;
  const wireB=tog('v3Wire','Wireframe','wire','Show the mesh edges'),uvB=tog('v3UV','UVs','showUV','Draw the model’s UV layout over your canvas'),spinB=tog('v3Spin','Spin','spin','Spin the model slowly');
  const metalB=tog('v3Metal','Metal','metalView','See the model as polished metal, whatever its material: the shape and the bevel show clearly');
  wireB.onclick=()=>v3SetWireMode(s.wire?'shaded':'overlay');
  const capB=ui.mode==='bake'||ui.mode==='convert'?[]:[el('button',{class:'btn sm',id:'v3Shot',text:'📷',title:'Screenshot of the 3D view','aria-label':'Screenshot',onclick:()=>dlgScreenshot()}),el('button',{class:'btn sm',id:'v3RenderBtn',text:'Render…',title:'A ray-traced picture, in a window of its own',onclick:()=>dlgRender()}),el('button',{class:'btn sm',id:'v3TT',text:'Turntable…',title:'Record the model turning (video, GIF or PNG frames)',onclick:()=>dlgTurntable()}),el('button',{class:'btn sm',id:'v3Reset',text:'Reset view',title:'Refresh the 3D view: throw away its copies of the maps, the sky and its render targets and build them again from your painting (nothing in your painting changes)',onclick:()=>v3ResetView()})];
const nvB=el('button',{hidden:!platform.isDesktop||NV_BANKED,class:'btn sm'+(typeof nv!=='undefined'&&nv.isOpen?' on':''),id:'v3Nv',text:'New viewer',title:'Open the model in the new viewer window (paint in it, ray-traced shadows and reflections). Press again to close it.',onclick:()=>{if(nv.isOpen)nvClose();else nvOpen();}});
  let bar;
  if(ui.mode==='p3d'){/* 3D Paint (0.37): a slim bar, the rest behind ⋯ */
    const xt=el('div',{class:'v3xtra',id:'v3Xtra',hidden:true},modelControl,upTurnRow('v3Turn_'),detSel,wireB,uvB,spinB,...capB,dock,close),more=el('button',{class:'btn sm',id:'v3More',text:'⋯',title:'More: model, detail, wireframe, spin, screenshot, render, turntable','aria-expanded':'false','aria-label':'More 3D view options'});
    more.onclick=()=>{xt.hidden=!xt.hidden;more.setAttribute('aria-expanded',String(!xt.hidden));more.classList.toggle('on',!xt.hidden);};
    xt.addEventListener('wheel',e=>e.stopPropagation(),{passive:true});
    /* (0.97.11, Kenn) a short 3D bar: shading, Mirror, then View and Show as small buttons that open a pop-up */
    const popBtn=(id,label,title,kids)=>{const pop=el('div',{class:'v3set v3mirpop v3barpop',id:id+'Pop',hidden:true},...kids),b=el('button',{class:'btn sm v3popbtn',id,text:label+' ▾',title,'aria-expanded':'false','aria-haspopup':'true'});
      b.onclick=()=>{const open=pop.hidden;{const mp=document.getElementById('v3MirPop');if(mp&&open){mp.hidden=true;const mm=document.getElementById('mir3More');if(mm)mm.setAttribute('aria-expanded','false');}}for(const o of document.querySelectorAll('.v3barpop'))if(o!==pop){o.hidden=true;}document.querySelectorAll('.v3popbtn').forEach(x=>x.setAttribute('aria-expanded','false'));pop.hidden=!open;b.setAttribute('aria-expanded',String(open));
        if(open){const pr=pop.parentElement.getBoundingClientRect(),br=bar.getBoundingClientRect(),bb=b.getBoundingClientRect();pop.style.top=(br.bottom-pr.top+4)+'px';pop.style.left=Math.max(6,bb.left-pr.left)+'px';pop.style.right='auto';}};
      pop.addEventListener('wheel',e=>e.stopPropagation(),{passive:true});return {b,pop};};
    const viewP=popBtn('v3ViewBtn','View','Snap to a side, perspective or orthographic',[el('div',{class:'sub',text:'View'}),viewSel,projBtn]);
    const showP=popBtn('v3ShowBtn','Show','Metal view and which channel the model shows',[el('div',{class:'sub',text:'Show on the model'}),p3ChannelControl(),metalB]);
    v3.barPops=[viewP.pop,showP.pop];
    bar=el('div',{class:'v3bar slim'},shade,...(mb?[mb.wrap]:[]),showP.b,viewP.b,...(typeof vpButtons==='function'?vpButtons():[]),nvB,gear,more,xt);}
  else bar=el('div',{class:'v3bar'},...(inBake?[lowLab]:ui.mode==='convert'?[modelControl,detSel]:[modelControl,detSel,shade]),...(mb?[mb.wrap]:[]),...(ui.mode==='convert'||ui.mode==='p3d'?[]:[pbtn]),viewSel,projBtn,...(typeof vpButtons==='function'?vpButtons():[]),nvB,materialB,metalB,wireB,uvB,spinB,...capB,gear,dock,close);
  const box=el('div',{class:'v3set',id:'v3Settings',hidden:true,'aria-label':'3D viewport settings'});gear.setAttribute('aria-controls','v3Settings');
  box.addEventListener('wheel',e=>e.stopPropagation(),{passive:true});
  if(ui.mode==='p3d'){const display=el('div',{class:'v3display',role:'group','aria-label':'Viewport display'});
    for(const [mode,label] of [['shaded','Shaded'],['wire','Wireframe'],['overlay','Wireframe overlay']])display.append(el('button',{class:'btn sm'+(v3WireMode()===mode?' on':''),'data-wire-mode':mode,'aria-pressed':String(v3WireMode()===mode),text:label,onclick:()=>v3SetWireMode(v3WireMode()===mode&&mode!=='shaded'?'shaded':mode)}));/* (0.70) click the active one again to turn it off */
    box.append(el('div',{class:'sub',text:'Viewport display'}),display,el('div',{class:'frow'},el('span',{text:'Wireframe colour'}),colourBtn('v3WireCol',()=>prefs.wireCol||[.95,.7,.35],c=>{prefs.wireCol=c.slice(0,3);savePrefs();v3.dirty=true;requestRender(true);},'Wireframe colour')),makeSlider({id:'v3WireOp',label:'Wireframe opacity',min:0,max:1,step:.01,value:wireOpacity(),def:1,fmt:pct,onInput:v=>{prefs.wireOp=v;savePrefs();v3.dirty=true;requestRender();}}).el);}
  box.append(el('div',{class:'sub',text:'Painting'}),meshBackfaceControl('v3BackfacePaint'),el('p',{class:'note',text:'Allow painting on faces seen from behind. Camera alignment still protects surfaces hidden behind other parts.'}));
  const S=(id,label,key,min,max,step,fmt)=>makeSlider({id,label,min,max,step,value:s[key],fmt,...(['disp','sunI','skyI','envIntensity','studioFill','studioRim'].includes(key)?{numericMax:Math.max(max,1)*4}:{}),onInput:v=>{s[key]=v;if(key==='disp'){v3.mapsDirty=true;if(v>0&&(s.detail||0)<4&&!v3.detAuto){v3.detAuto=true;s.detail=4;if(v3.detSel)v3.detSel.value='4';v3LoadModel(true);toast('Mesh detail raised to ×16 so the height can show. Change it with the Detail menu at the top of the 3D view.');}}v3.dirty=true;requestRender(key==='disp');}}).el;
  box.append(el('div',{class:'sub',text:'Lighting'}),envSettingsBox(S),el('p',{class:'note',text:'Lights, Camera (focal length, depth of field) and Post FX have their own buttons on the 3D view’s top bar.'}),el('div',{class:'sub',text:'Model'}),S('v3Uvs','Tile repeat','uvs',1,8,1,v=>v+'×'),S('v3Disp','Height depth','disp',0,1,.01,pct),S('v3MetalRough','Metal view roughness','metalRough',.05,1,.01,pct),
    el('div',{class:'sub',text:'Background'}),seg([['dark','Dark'],['grey','Grey'],['light','Light']],s.bg,x=>{s.bg=x;v3.dirty=true;requestRender();},'Background'),
    chk('v3Clip','Cut out transparent areas',!!s.clip,x=>{s.clip=x;v3.dirty=true;requestRender();}),
    ...(ui.mode==='p3d'||ui.mode==='bake'||ui.mode==='convert'?[]:[el('div',{class:'sub',text:'Mirror painting on the model'}),mir3Box(),el('div',{class:'sub',text:'Select on the model'}),sel3Box()]),
    el('div',{class:'sub',text:'Speed on this computer'}),seg([['low','Low'],['medium','Medium'],['high','High'],['ultra','Ultra']],QUALITY[prefs.quality]?prefs.quality:'high',x=>{prefs.quality=x==='high'?undefined:x;qualityChanged();},'Engine quality'),
    el('p',{class:'note',text:'Engine quality: lower is lighter on slower computers.'}),
    seg([['best','Best'],['balanced','Balanced'],['fast','Fast']],PAINT_GAP[prefs.paintSpeed]?prefs.paintSpeed:'best',x=>{prefs.paintSpeed=x==='best'?undefined:x;savePrefs();},'Painting speed'),
    seg([['1','Full size'],['0.75','Three quarters'],['0.5','Half size']],String(paintScale()),x=>{prefs.paintScale=x==='1'?undefined:+x;delete prefs.paintHalf;savePrefs();v3.dirty=true;requestRender();},'Model while painting'),
    el('p',{class:'note',text:'Painting speed: Balanced and Fast redraw the picture less often while you paint. The paint is the same. Also in Preferences.'}),
    el('p',{class:'note',text:'Drag to turn, right-drag to move, wheel to zoom, double-click to reframe. Raise Detail (top of the 3D view) to see Height depth push the surface out finely; imported models are subdivided.'}));
  /* (0.70, Kenn) the settings stay in view: open or closed is remembered, so they no longer pop away */
  const gearSave=()=>{try{localStorage.setItem('gs.v3setOpen',box.hidden?'0':'1');}catch(e){}};
  gear.onclick=()=>{box.hidden=!box.hidden;gearSave();gear.setAttribute('aria-expanded',String(!box.hidden));if(typeof maskBarSync==='function')maskBarSync();if(!box.hidden){/* More must not consume all the space above the settings on a short viewport. */
      const xt=bar.querySelector('#v3Xtra'),more=bar.querySelector('#v3More');if(xt){xt.hidden=true;more.setAttribute('aria-expanded','false');more.classList.remove('on');}
      placeBox();}};
  /* the panel sits just under the toolbar, wherever the toolbar ends up (it can grow when More opens or the window narrows) */
  const placeBox=()=>{if(box.hidden||!box.isConnected)return;const pr=pane.getBoundingClientRect(),br=bar.getBoundingClientRect(),top=Math.min(br.bottom-pr.top+6,Math.max(8,pane.clientHeight-140));box.style.top=top+'px';box.style.maxHeight=Math.max(0,pane.clientHeight-top-8)+'px';};
  if(typeof ResizeObserver!=='undefined'){const ro=new ResizeObserver(placeBox);ro.observe(bar);ro.observe(pane);}
  const info=el('div',{class:'v3info',id:'v3Info'});v3.infoEl=info;
  const hit=el('div',{class:'v3hit',id:'v3Hit'});
  pane.append(hit,bar,box,...(mb?[mb.pop]:[]),...(v3.barPops||[]),info);v3.barPops=null;{let o;try{o=localStorage.getItem('gs.v3setOpen');}catch(e){}if(o==='1'&&(ui.mode==='p3d'||!v3.pop))requestAnimationFrame(()=>{if(box.isConnected&&box.hidden)gear.onclick();});}if(ui.mode==='p3d')p3ChannelSync();refresh3dUI();v3Controls(hit);st3.el=null;requestAnimationFrame(st3Overlay);}
function refresh3dUI(){const i=v3.infoEl;if(!i||!v3.mesh)return;const m=v3.mesh;i.textContent=m.name+' · '+m.tris.toLocaleString()+' triangles'+(m.noUV?' · this model has no UVs, so textures cannot map onto it':v3.paintOn?' · painting: '+v3NavHint()+(v3PickKey()?'; hold '+v3PickKey()+' over the model to pick its colour':''):'');}
/* ---- navigation: Substance Painter style (default) or 3D-Coat style (Preferences, or the 3D Paint panel) ----
   Substance: Alt+left turns, Alt+middle moves, Alt+right zooms; middle or right drag also moves; left paints.
   3D-Coat: right-drag turns (Shift+right moves, Ctrl+right zooms), middle moves, left paints on the model and turns off it.
   With painting off, left-drag turns in both. Holding Alt over the model (no button) picks its colour. */
const v3nav={mode:(()=>{try{return localStorage.getItem('gs.nav3d')||'substance';}catch(e){return 'substance';}})()};
function setNav3d(m){v3nav.mode=m;try{localStorage.setItem('gs.nav3d',m);}catch(e){}refresh3dUI();}
const v3CanPaint=()=>v3.paintOn&&MESH_TOOLS.includes(ui.tool)&&!!v3.gpu&&!!v3.mesh&&!v3.mesh.noUV;
const v3PickHold={on:false,code:null,hit:null,point:null};
const v3PickKey=()=>ui.mode==='p3d'&&typeof kbKeyOf==='function'?kbKeyOf('p3:pick'):'Alt';
function v3PickHeld(e){if(prefs.altPick===false||sel3.armed||['bake','convert'].includes(ui.mode)||['heal','clone'].includes(ui.tool))return false;
  const key=v3PickKey();if(!key)return false;
  const mods=e&&typeof kbModifiers==='function'?kbModifiers(e):null;
  if(/^(Ctrl|Shift|Alt)(\+(Ctrl|Shift|Alt))*$/.test(key))return e?mods===key:v3PickHold.on;
  const wanted=key.split('+').slice(0,-1).join('+');return v3PickHold.on&&(!e||mods===wanted);}
function v3PickRelease(){if(typeof v3PickPreviewOff==='function')v3PickPreviewOff();v3PickHold.on=false;v3PickHold.code=null;if(typeof v3PickQ!=='undefined'){clearTimeout(v3PickQ);v3PickQ=null;}
  if(v3PickHold.hit?.isConnected&&v3PickHold.point)meshCursor(v3PickHold.hit,{...v3PickHold.point,altKey:false,ctrlKey:false,metaKey:false,shiftKey:false});else{v3PickHold.hit=null;v3PickHold.point=null;}}
/* Registered before stencil/navigation key handlers, so a reassigned key owns its hold in the viewport. */
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&sel3.armed&&modal.hidden&&!isTypingTarget(e.target)){e.preventDefault();e.stopImmediatePropagation();sel3Arm(false);return;}
  if(!v3.on||!v3.hover||!modal.hidden||isTypingTarget(e.target)||stroke||sel3.armed||prefs.altPick===false||['bake','convert'].includes(ui.mode)||['heal','clone'].includes(ui.tool))return;
  const combo=typeof kbCombo==='function'&&(kbCombo(e)||kbModifiers(e));if(v3PickHold.on&&combo!==v3PickKey())v3PickRelease();if(!combo||combo!==v3PickKey())return;
  e.preventDefault();e.stopImmediatePropagation();v3PickHold.on=true;v3PickHold.code=e.code||e.key;
  const h=v3PickHold.hit,q=v3PickHold.point;if(h&&q){const p={...q,altKey:e.altKey,ctrlKey:e.ctrlKey,metaKey:e.metaKey,shiftKey:e.shiftKey};meshCursor(h,p);v3HoverPick(h,p);}},true);
window.addEventListener('keyup',e=>{if(v3PickHold.on&&((e.code||e.key)===v3PickHold.code||['Alt','Control','Meta','Shift'].includes(e.key))){e.preventDefault();v3PickRelease();}},true);
window.addEventListener('blur',v3PickRelease);
function v3NavHint(){return v3nav.mode==='coat'?'right-drag turns, middle moves, Ctrl+right zooms':'Alt+left turns, Alt+middle moves, Alt+right zooms';}
function v3NavOf(hit,e){const b=e.button,paint=v3CanPaint();
  if(st3.sKey&&st3.img)return b===0?'strot':b===2?'stscale':'stmove';
  if(typeof penPanBtn==='function'&&penPanBtn(e)&&e.altKey&&e.ctrlKey&&!e.shiftKey)return 'zoom';/* Ctrl + Alt + the pen's button zooms (0.68.2) */
  if(typeof penPanBtn==='function'&&penPanBtn(e)&&!e.shiftKey)return 'pan';/* the pen's side button moves the view (0.62.1), also with Alt held (0.68.1: Alt + the pen's button is Alt + middle, as in Substance Painter) */
  {const pb=pcNavOf(e,paint);if(pb)return pb;}
  /* (0.27, Kenn) turn the sky (HDRI) like Substance Painter: Shift+right-drag (3D-Coat navigation: Shift+Alt+right-drag) */
  if(b===2&&e.shiftKey&&(v3nav.mode!=='coat'||e.altKey))return 'sky';
  if(v3nav.mode==='coat'){if(b===2)return e.ctrlKey?'zoom':e.shiftKey?'pan':'turn';if(b===1)return 'pan';if(e.altKey)return 'turn';
    if(paint)return v3PickAt(hit,e)?'paint':'turn';return e.shiftKey?'pan':'turn';}
  if(e.altKey)return b===1?'pan':b===2?'zoom':'turn';
  if(b===1||b===2)return 'pan';if(paint)return 'paint';return e.shiftKey?'pan':'turn';}
function v3Controls(hit){hit.addEventListener('contextmenu',e=>e.preventDefault());if(typeof bpBind==='function')bpBind(hit);
  hit.addEventListener('pointerdown',e=>{if(v3.mstroke&&!stroke)v3.mstroke=null;/* a stroke that never started must not block turning */
    if(v3.mstroke&&v3.mstroke.id!==e.pointerId)meshUp();/* one whose release was missed is finished now */v3.drag=null;
    e.preventDefault();hit.tabIndex=0;hit.focus({preventScroll:true});/* release toolbar/dropdown keyboard focus when returning to the viewport */
    try{hit.setPointerCapture(e.pointerId);}catch(er){}
    v3.altClick=e.button===0&&((v3PickHeld(e)&&prefs.altPickMode!=='hover')||(prefs.altClickPick===true&&e.altKey&&!e.ctrlKey&&!e.shiftKey&&!sel3.armed))?{x:e.clientX,y:e.clientY,id:e.pointerId}:null;/* (0.98.10) Preferences: Alt + click picks (off unless asked for); Alt + drag still turns */
    if(e.button===0&&v3PickHeld(e)&&v3PickKey()!=='Alt'){v3HoverPick(hit,{clientX:e.clientX,clientY:e.clientY,pointerId:e.pointerId,altKey:e.altKey,ctrlKey:e.ctrlKey,metaKey:e.metaKey,shiftKey:e.shiftKey,force:true});return;}
    if(e.button===0&&!e.altKey&&sel3.armed){sel3HoverClear();if(sel3DragDown(hit,e))return;p3SelectAt(hit,e);return;}
    /* mask mode: Paint must be on to paint; Box, Lasso and Polygon draw shapes */
    /* the projection gizmo (a material or mask row projected from 3D) */
    if(e.button===0&&!e.altKey&&!st3.sKey&&pgzDown(hit,e))return;
    if(e.button===0&&!e.altKey&&(lgzDown(hit,e)||(typeof g3Down==='function'&&g3Down(hit,e))))return;/* a light of the bake rig */
    if(e.button===0&&!e.altKey&&!st3.sKey&&(maskToolsOn()||liveOn())&&mk3Down(hit,e))return;
    if(e.button===0&&typeof pfDown==='function'&&pfDown(hit,e))return;
    /* (0.96.5, Kenn) the Eyedropper picks from the model; Hand moves and Zoom zooms the view on a plain drag */
    if(e.button===0&&!e.altKey&&ui.tool==='picker'){v3ToolPick(hit,e);v3.drag={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,how:'pick',id:e.pointerId,alt:false};return;}
    let how=v3NavOf(hit,e);
    if(e.button===0&&!e.altKey&&how!=='paint'){if(ui.tool==='hand')how='pan';else if(ui.tool==='zoom')how='zoom';}
    if(how==='paint'){if(e.button===0&&meshDown(hit,e)&&(v3.mstroke||v3.shiftPend))return;how='turn';if(stroke)return;}
    v3.drag={x:e.clientX,y:e.clientY,how,id:e.pointerId,x0:e.clientX,y0:e.clientY,alt:e.altKey&&e.button===0,penAlt:how==='pan'&&e.altKey&&typeof penPanBtn==='function'&&penPanBtn(e)};});
  hit.addEventListener('pointermove',e=>{v3PickHold.hit=hit;v3PickHold.point={clientX:e.clientX,clientY:e.clientY};if(typeof g3Move==='function'&&g3.drag){g3Move(hit,e);return;}if(!e.buttons&&typeof lgzHover==='function'&&!lgz.drag&&(lgzHover(hit,e)||(typeof g3Hover==='function'&&g3Hover(hit,e))))return;if(sel3DragBusy()){sel3DragMove(hit,e);return;}if(typeof pfBusy==='function'&&pfBusy()){pfMove(hit,e);return;}if(typeof pfHover==='function'&&!e.buttons&&!v3PickHeld(e)&&pfHover(hit,e)){meshCursor(hit,null);return;}sel3HoverMove(hit,e);if(pgz.drag){if(!e.buttons){pgzUp();return;}pgzMove(hit,e);return;}if(lgz.drag){if(!e.buttons){lgzUp();return;}lgzMove(hit,e);return;}if(!e.buttons&&!v3PickHeld(e)&&pgzHover(hit,e)){meshCursor(hit,null);return;}if(mk3Busy()){mk3Move(hit,e);return;}meshCursor(hit,e);
    /* no button held any more: the release went missing (another window, a pen gesture, Alt menu mode); finish instead of sticking */
    if(!e.buttons){if(v3.mstroke||v3.shiftPend)meshUp();if(v3.drag)v3.drag=null;}
    /* a pen hovering with its side button held moves the view (no tip contact, so no pointerdown arrives) */
    if(e.pointerType==='pen'&&prefs.penPan!==false&&(e.buttons&6)&&!(e.buttons&1)&&!v3.drag&&!v3.mstroke)v3.drag={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,how:'pan',id:e.pointerId,alt:false};
    if(v3.mstroke||v3.shiftPend){meshMove(hit,e);return;}const d=v3.drag;
    /* (0.68.3) Alt + the pen's button pans; let go of Alt with the button still down and the same drag zooms (press Alt again to pan), like Painter */
    if(d&&d.penAlt&&(d.how==='pan'||d.how==='zoom'))d.how=e.altKey?'pan':'zoom';
    if(!d){if(v3PickHeld(e)&&!e.buttons)v3HoverPick(hit,e);return;}
    if(d.how==='bsize'||d.how==='bflow'||d.how==='bfo'){pcAdjust(d,e,hit);d.x=e.clientX;d.y=e.clientY;return;}
    if(d.how==='pick'){v3ToolPick(hit,e);return;}
    if(d.how.startsWith('st')){st3Drag(d,e,hit);d.x=e.clientX;d.y=e.clientY;return;}
    const dx=e.clientX-d.x,dy=e.clientY-d.y;d.x=e.clientX;d.y=e.clientY;const c=v3.cam;
    if(d.how==='sky'){envTurnBy(dx*.5);return;}
    if(d.how==='pan'){const k=c.dist*.0018,eye=v3Eye(),f=norm3(sub3([c.tx,c.ty,c.tz],eye)),r=norm3(cross3(f,[0,1,0])),u=cross3(r,f);c.tx+=(-r[0]*dx+u[0]*dy)*k;c.ty+=(-r[1]*dx+u[1]*dy)*k;c.tz+=(-r[2]*dx+u[2]*dy)*k;}
    else if(d.how==='zoom')c.dist=v3Zoom(c.dist*Math.exp((dy-dx)*.006));
    else{/* Shift while turning snaps to the nearest side view (front/back/left/right/top/bottom); the free angle keeps going underneath */
      if(d.fy==null){d.fy=c.yaw;d.fp=c.pitch;}d.fy-=dx*.008;d.fp=clamp(d.fp+dy*.008,-1.55,1.55);
      if(e.shiftKey){const Q=Math.PI/2;if(Math.abs(d.fp)>Math.PI/4){c.pitch=d.fp>0?1.5699:-1.5699;c.yaw=Math.round(d.fy/Q)*Q;}else{c.pitch=0;c.yaw=Math.round(d.fy/Q)*Q;}}
      else{c.yaw=d.fy;c.pitch=d.fp;}}v3.dirty=true;requestRender();});
  const up=e=>{if(typeof pfBusy==='function'&&pfBusy()){pfUp(e);return;}if(pgz.drag){pgzUp();return;}if(typeof g3Up==='function'&&g3.drag){g3Up();return;}if(lgz.drag){lgzUp();return;}if(sel3DragBusy()){sel3DragUp(e,e.type!=='pointerup',hit);return;}if(mk3Busy()&&e.type!=='lostpointercapture'){mk3Up(e);return;}if(v3.drag&&e.pointerId!==undefined&&v3.drag.id!==e.pointerId)return;{const ac=v3.altClick;v3.altClick=null;if(ac&&e.type==='pointerup'&&ac.id===e.pointerId&&Math.hypot(e.clientX-ac.x,e.clientY-ac.y)<4)v3PickOnce(hit,e);}v3.drag=null;meshUp(e);};
  hit.addEventListener('pointerup',up);hit.addEventListener('pointercancel',up);hit.addEventListener('lostpointercapture',up);hit.addEventListener('pointerleave',()=>{sel3HoverClear();v3.hover=false;v3PickRelease();v3PickHold.hit=null;v3PickHold.point=null;meshCursor(hit,null);});hit.addEventListener('pointerenter',()=>{v3.hover=true;});
  hit.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();v3.cam.dist=v3Zoom(v3.cam.dist*Math.exp(e.deltaY*.0012));v3.dirty=true;requestRender();},{passive:false});
  for(const t of ['selectstart','dragstart'])hit.parentNode.addEventListener(t,e=>e.preventDefault());
  hit.addEventListener('dblclick',e=>{const s=window.getSelection&&window.getSelection();if(s&&s.rangeCount)s.removeAllRanges();if(maskToolsOn()&&mk3.tool&&mk3.tool!=='paint')return;if(ui.mode==='p3d'){if(v3PickAt(hit,e))return;}else{if(typeof p3SelectAt==='function'&&p3SelectAt(hit,e))return;}v3Frame();requestRender();});}
/* a release anywhere (or the window losing focus) ends turning and painting on the model */
window.addEventListener('pointerup',e=>{if(v3.drag&&v3.drag.id===e.pointerId){const d=v3.drag;v3.drag=null;
    /* a mask tool is on: Alt+click on the model (without turning it) clears the mask */
    if(d.alt&&e.button===0&&Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<4&&typeof maskClearAll==='function'&&maskClearAll())return;
    /* the heal brush: Alt+click on the model (without turning it) sets where to copy from */
    if(d.alt&&(ui.tool==='heal'||ui.tool==='clone')&&Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<4){const hit=document.getElementById('v3Hit'),pk=hit&&v3PickAt(hit,e);
      if(pk){if(ui.tool==='heal'&&heal.mode==='spot'){heal.mode='source';healSave();buildBrushPanel();buildOptBar();}healSetSource(pk.uv[0]*doc.w,pk.uv[1]*doc.h,ui.mode==='p3d'?pk.set:null);heal.srcPos=pk.pos?pk.pos.slice():null;}}}if(v3.mstroke&&v3.mstroke.id===e.pointerId)meshUp(e);},true);
window.addEventListener('blur',()=>{v3.drag=null;if(sel3DragBusy())sel3DragUp(null,true);if(v3.mstroke)meshUp();});
/* Alt on its own must not hand the keyboard to the window menu (Windows), which made the model seem locked */
for(const t of ['keydown','keyup'])window.addEventListener(t,e=>{if(e.key==='Alt')e.preventDefault();},true);
/* dragging the divider */
(()=>{const sp=$('#split3d'),work=$('#work');let d=null;
  sp.addEventListener('pointerdown',e=>{sp.setPointerCapture(e.pointerId);d={x:e.clientX,w:$('#pane3d').clientWidth};});
  sp.addEventListener('pointermove',e=>{if(!d)return;const w=clamp(work.classList.contains('p3left')?d.w+(e.clientX-d.x):d.w-(e.clientX-d.x),200,work.clientWidth-200);work.style.setProperty('--pane3d',w+'px');resizeGL();requestRender();});
  sp.addEventListener('pointerup',()=>{if(!d)return;d=null;try{localStorage.setItem(ui.mode==='p3d'?'gs.pane3dp':'gs.pane3d',String($('#pane3d').clientWidth));}catch(e){}});})();

/* ---- importing a model ---- */
async function v3DropModel(files){const f=files.find(x=>isModelName(x.name));if(!f)return;loadModelStart(f.name);
  try{let m=await parseModelFile(f,files,{udim:ui.mode==='p3d'&&(p3.udim||!!p3.ua)});if(typeof uvImportCheck==='function'&&ui.mode!=='bake'){loadEnd();try{m=await uvImportCheck(m);}finally{loadStart(f.name);}}v3.imported=m;v3s().model='imported';if(!v3.on)toggle3D(true);v3SetMesh(m);build3dPane();toast('Loaded “'+m.name+'”: '+m.tris.toLocaleString()+' triangles.'+(m.uvSetName?' · UV '+m.uvSetName:'')+(m.noUV?' It has no UVs, so the textures cannot map onto it.':''));}
  catch(e){if(e.message==='Import cancelled.')toast('Import cancelled.');else{console.warn(e);toast('This model could not be loaded: '+(e.message||e));}}finally{loadEnd();}}
async function importModel(){const done=m=>{if(ui.mode==='p3d'&&m.fromZBrush&&meshHasGroups(m)&&prefs.zbIgnore!==false){m=meshOneSet(m);toast('ZBrush polygroups ignored: the model is one texture set (Preferences or the New project window can change this).');}v3.imported=m;v3s().model='imported';v3SetMesh(m);build3dPane();toast('Loaded “'+m.name+'”: '+m.tris.toLocaleString()+' triangles.'+(m.noUV?' It has no UVs, so the textures cannot map onto it.':''));};
  if(platform.isDesktop){try{const p=await platform.openDialog([{name:'3D models',extensions:['obj','glb','gltf','fbx','OBJ','GLB','GLTF','FBX']}]);if(!p)return;loadModelStart(fileNameOf(p));
      try{const bytes=await platform.readFile(p);const dir=p.replace(/[\\/][^\\/]*$/,''),sep=p.includes('\\')?'\\':'/';
        done(await uvImportCheck(await mwTag(await parseModelBytes(fileNameOf(p),bytes,async u=>{const b=await platform.readFile(dir+sep+u);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);},{udim:ui.mode==='p3d'&&(p3.udim||!!p3.ua)}),p)));}finally{loadEnd();}}
    catch(e){if(e.message==='Import cancelled.')toast('Import cancelled.');else{console.warn(e);toast('This model could not be loaded: '+(e.message||e));}}return;}
  const f=el('input',{type:'file',accept:'.obj,.glb,.gltf,.fbx',multiple:true});f.onchange=async()=>{const fs=[...f.files],file=fs.find(x=>isModelName(x.name));if(!file)return;loadModelStart(file.name);
    try{done(await uvImportCheck(await parseModelFile(file,fs,{udim:ui.mode==='p3d'&&(p3.udim||!!p3.ua)})));}catch(e){if(e.message==='Import cancelled.')toast('Import cancelled.');else{console.warn(e);toast('This model could not be loaded: '+(e.message||e));}}finally{loadEnd();}};f.click();}
/* ---- its own window (second screen): the GPU draws it here and the picture is copied into that window ---- */
function pop3D(out,quiet){if(out){if(v3.pop)return;const w=window.open('about:blank','gouache3d','width=960,height=720');
    if(!w){toast('The window could not be opened.');return;}
    toolKeyWindow(w);const d=w.document;d.title='Gouache Studio — 3D view';for(const s of document.querySelectorAll('style,link[rel=stylesheet]'))d.head.append(d.importNode(s,true));
    d.body.style.cssText='margin:0;background:#16181c;overflow:hidden;height:100vh';
    const c=d.createElement('canvas');c.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block';const box=d.createElement('div');box.style.cssText='position:absolute;inset:0';
    d.body.append(c,box);v3.pop={win:w,cv:c,ctx:c.getContext('2d'),box,busy:false};
    w.addEventListener('resize',()=>{v3.dirty=true;requestRender();});
    w.addEventListener('pagehide',()=>{if(v3.pop&&v3.pop.win===w&&!v3.pop.closing)pop3D(false);});
    build3dPane();toggle3D(true);v3.dirty=true;requestRender(true);if(!quiet)toast('3D view is in its own window. Press Dock there (or close it) to bring it back.');}
  else{const p=v3.pop;if(!p)return;p.closing=true;v3.pop=null;try{p.win.close();}catch(e){}if(v3.on){toggle3D(true);}}}
function drawPop(){const p=v3.pop;if(p.win.closed){pop3D(false);return;}const dpr=p.win.devicePixelRatio||1,w=Math.max(1,Math.round(p.win.innerWidth*dpr)),h=Math.max(1,Math.round(p.win.innerHeight*dpr));
  if(p.cv.width!==w||p.cv.height!==h){p.cv.width=w;p.cv.height=h;v3.dirty=true;}
  if(!v3.mesh)v3LoadModel();v3Refresh();const F=v3Targets(w,h);
  if((v3.dirty||v3.postDirty)&&!p.busy){if((v3.dirty||F.sceneFlip!==true||!v3Post(F,true))&&v3Render(F,true,true)===false)return;v3.dirty=false;v3.postDirty=false;p.busy=true;
    asyncRead(F.rf,0,0,w,h,gl.UNSIGNED_BYTE,Uint8Array,w*h*4,buf=>{p.busy=false;if(v3.pop!==p||p.cv.width!==w||p.cv.height!==h){requestRender();return;}
      p.ctx.putImageData(new ImageData(new Uint8ClampedArray(buf.buffer),w,h),0,0);if(v3.dirty||v3.postDirty)requestRender();});}
  if(v3s().spin&&!v3.drag){v3.cam.yaw+=.006;v3.dirty=true;requestRender();}}

/* (0.97.11) the 3D bar's View and Show pop-ups close when you click anywhere else */
document.addEventListener('pointerdown',e=>{if(e.target.closest&&(e.target.closest('.v3barpop')||e.target.closest('.v3popbtn')))return;for(const o of document.querySelectorAll('.v3barpop'))o.hidden=true;document.querySelectorAll('.v3popbtn').forEach(x=>x.setAttribute('aria-expanded','false'));},true);

/* (0.97.26, Georgian via Kenn) focal length in millimetres next to the view angle, linked both ways (full-frame camera: 24 mm
   high, so 50 mm is a normal lens), plus the common lenses */
const LENS_MM=[18,24,35,50,85,135];
const fovToMm=f=>12/Math.tan(f*Math.PI/360),mmToFov=m=>360/Math.PI*Math.atan(12/m);
function lensBox(s,S){let fs,ms;const draw=()=>{v3.dirty=true;if(typeof requestRender==='function')requestRender();chips.querySelectorAll('button').forEach(b=>b.classList.toggle('on',Math.abs(fovToMm(s.fov)-+b.dataset.mm)<.5));};
  fs=makeSlider({id:'v3Fov',label:'View angle',min:5,max:90,step:.5,value:s.fov,fmt:v=>(Math.round(v*10)/10)+'°',onInput:v=>{s.fov=v;ms.set(Math.round(fovToMm(v)));draw();}});
  ms=makeSlider({id:'v3Mm',label:'Focal length',min:10,max:275,step:1,value:Math.round(fovToMm(s.fov)),fmt:v=>v+' mm',onInput:v=>{s.fov=Math.round(mmToFov(v)*100)/100;fs.set(s.fov);draw();}});
  const chips=el('div',{class:'chips lenschips',id:'v3Lens'},...LENS_MM.map(m=>el('button',{type:'button',class:'chip',text:m+' mm','data-mm':String(m),title:m<35?'Wide':m>70?'Long (flatter, like a portrait lens)':'Normal',onclick:()=>{s.fov=Math.round(mmToFov(m)*100)/100;fs.set(s.fov);ms.set(m);draw();}})));
  setTimeout(draw,0);return [fs.el,ms.el,chips];}
