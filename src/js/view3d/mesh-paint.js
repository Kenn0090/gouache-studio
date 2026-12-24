/* ================= Painting on the model =================
   With Paint on (3D view toolbar), dragging on the model paints. The brush stamps into a
   screen-sized buffer, exactly as it would on the canvas; then the model is drawn flat in its
   UV layout and every texel looks up where it sits on screen: if it is visible there (not
   hidden behind other parts, not facing away) it takes the brush's value. So the brush is round
   on screen, crosses UV seams cleanly, and lands on whatever the layer or map being painted is
   (in the Bake tab: the skew or offset map). Alt+drag turns the model, right-drag moves it. */
v3.paintOn=false;
/* red: how far away; green, blue: the model's UV there (Smudge and Liquify look up where paint comes from on screen) */
const FS_3DDEPTH=`uniform vec3 uCamP; void main(){ o=vec4(length(vP-uCamP),vT,1.0); }`;
const VS_3DPROJ=`#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT; layout(location=3) in vec4 aTan; layout(location=4) in vec3 aD;
uniform float uUVs; uniform vec2 uShift; uniform sampler2D uH; uniform float uDisp; uniform int uUseH; uniform int uUseUDIM;
out vec3 vP; out vec3 vN; out vec2 vT; out vec4 vTan;
void main(){ vec2 t=aT*uUVs; vec3 p=aP; if(uUseH==1&&uDisp!=0.0){ float h=textureLod(uH,uUseUDIM==1?fract(t):t,0.0).r-0.5; p+=aD*h*uDisp; }
  vP=p; vN=aN; vT=t; vTan=aTan; vec2 q=(uUseUDIM==1?fract(t):t)-uShift; gl_Position=vec4(q*2.0-1.0,0.0,1.0); }`;
/* uMir: for mirror and radial painting, the texel looks up the brush where its mirror image is (identity otherwise) */
const FS_3DPROJ=`in vec3 vP; in vec3 vN; in vec2 vT; in vec4 vTan; uniform mat4 uVPm; uniform sampler2D uStroke; uniform highp sampler2D uDepth; uniform vec3 uCamP; uniform mat4 uMir; uniform int uAlign; uniform float uWrapTol; uniform int uNoBack; uniform float uCullSoft; uniform float uCullCos; uniform int uUseUDIM; uniform vec2 uUDIMTile;
uniform int uSt; uniform sampler2D uStT; uniform vec2 uStC; uniform vec2 uStHalf; uniform float uStRot; uniform vec2 uScr; uniform int uStTile; uniform int uStInv; uniform bool uMaterialData;
uniform vec2 uShift; uniform bool uWorldNormal; uniform vec3 uWorldDirection; uniform bool uHasNormalBase; uniform sampler2D uNormalBase;
void main(){ if(uUseUDIM==1&&any(notEqual(floor(vT),uUDIMTile)))discard; vec3 q=(uMir*vec4(vP,1.0)).xyz; vec4 c=uVPm*vec4(q,1.0); if(c.w<=1e-6)discard; vec2 s=c.xy/c.w*0.5+0.5;
  if(s.x<0.0||s.y<0.0||s.x>1.0||s.y>1.0)discard;
  ivec2 ds=textureSize(uDepth,0); float z=texelFetch(uDepth,clamp(ivec2(s*vec2(ds)),ivec2(0),ds-1),0).r; float d=length(q-uCamP);
  /* Surface wrap projects onto front-facing mesh surfaces even when a raised lip occludes
     them in camera depth. Back faces stay protected; Camera keeps strict depth visibility. */
  vec3 n=normalize(mat3(uMir)*vN),viewDir=normalize(uCamP-q);
  /* Keep the wrap active at grazing angles; only reject surfaces clearly facing away. */
  /* Skip back faces: the real face (from how the position changes across the pixels, turned to the side the vertex normals point to)
     must look at the camera. Paint then never goes through a thin part to the far side, and never lands on a face seen from behind. */
  float fadeG=1.0;/* (0.98.4) paint thins out toward the grazing limit instead of stopping at a hard edge */
  if(uNoBack==1){ vec3 gn=cross(dFdx(vP),dFdy(vP)); if(dot(gn,gn)>1e-24){ gn=normalize(gn); if(dot(gn,vN)<0.0) gn=-gn; float fc=dot(normalize(mat3(uMir)*gn),viewDir); if(fc<=uCullCos)discard; fadeG=smoothstep(uCullCos,uCullCos+max(uCullSoft,0.02),fc);/* (0.98.17, Georgian: "a gradient rather than a hard edge") Edge falloff */ } }
  /* (0.95.4, Kenn: paint at the lip corner landed on the neck) Surface wrap still needs SOME depth check: a surface facing
     the camera but hidden far behind another part (the neck under the chin) must not take paint. uWrapTol (world units,
     from the brush size) lets paint reach just behind a raised edge, nothing further. */
  /* (0.98.13, Kenn: stair-steps where wrapped paint stops) the depth test is made at four spots inside each texel, so the edge where the
     paint is hidden by another part is smoothed instead of cut square at the texel size */
  float vis=1.0; { vec3 ex=dFdx(vP),ey=dFdy(vP); float acc=0.0; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-0.25:0.25,(i&1)==0?-0.25:0.25); vec3 qq=(uMir*vec4(vP+ex*o.x+ey*o.y,1.0)).xyz; vec4 cc=uVPm*vec4(qq,1.0); vec2 ss=cc.xy/max(cc.w,1e-6)*0.5+0.5;
      float ok=1.0; if(cc.w<=1e-6||ss.x<0.0||ss.y<0.0||ss.x>1.0||ss.y>1.0) ok=0.0; else { float z2=texelFetch(uDepth,clamp(ivec2(ss*vec2(ds)),ivec2(0),ds-1),0).r; float d2=length(qq-uCamP); ok=uAlign==1?((z2>0.0&&d2>z2*1.006+uWrapTol)?0.0:1.0):((z2<=0.0||d2>z2*1.006+0.004)?0.0:1.0); }
      acc+=ok; } vis=acc*0.25; }
  if(uAlign==1){if(dot(n,viewDir)<-0.035||vis<=0.0)discard;fadeG*=vis;fadeG*=smoothstep(-0.03,0.06,dot(n,viewDir));/* (0.98.10, Georgian: it stopped dead at the edge) the paint thins out smoothly as the surface turns away, using the smooth normal, so it dies away instead of ending in a line */}
  else{if(vis<=0.0)discard;fadeG*=vis;}
  vec4 t=texture(uStroke,s)*fadeG;
  /* stencil: 1 = mask (light parts let paint through), 2 = colour (paints the picture itself) */
  if(uSt>0){ vec2 pp=s*uScr-uStC; float cr=cos(uStRot),sr=sin(uStRot); vec2 l=vec2(cr*pp.x-sr*pp.y,sr*pp.x+cr*pp.y)/(2.0*uStHalf)+0.5;
    if(uStTile==1) l=fract(l); else if(l.x<0.0||l.y<0.0||l.x>1.0||l.y>1.0)discard;
    vec4 m=texture(uStT,vec2(l.x,1.0-l.y));/* pictures are stored top row first */
    float k=dot(m.rgb,vec3(0.299,0.587,0.114));
    float a=uSt==1?(uStInv==1?1.0-k:k):m.a;
    if(uMaterialData)t*=a;
    else{if(uSt==2){vec3 col=m.a>1e-5?m.rgb/m.a:vec3(0.0);t.rgb=uStInv==1?1.0-col:col;}t.a*=a;} }
  /* Depth determines visibility. Shading normals must not fade a visible bevel out of the stroke. */
  if(uWorldNormal){
    if(t.a<=1e-5)discard;
    vec3 N=normalize(vN), T=normalize(vTan.xyz-N*dot(vTan.xyz,N)), B=cross(N,T)*vTan.w;
    // The projected symmetry copy also mirrors or rotates the chosen direction.
    vec3 W=transpose(mat3(uMir))*uWorldDirection;
    vec3 d=normalize(vec3(dot(T,W),dot(B,W),max(dot(N,W),0.01)));
    if(uHasNormalBase){
      vec3 b=normalize(texture(uNormalBase,uUseUDIM==1?fract(vT):vT-uShift).rgb*2.0-1.0);
      vec3 t0=b+vec3(0.0,0.0,1.0);
      // Undo the reorientation that the baked tangent normal will apply at compositing time.
      if(t0.z>0.0001) d=(t0*dot(t0,d)/t0.z-d)*vec3(-1.0,-1.0,1.0);
    }
    t.rgb=d*0.5+0.5;
  }
  o=t; }`;
const VS_3DD=VS_3D.replace('out vec3 vP; out vec3 vN; out vec2 vT; out vec4 vTan;','out vec3 vP; out vec3 vN; out vec2 vT; out vec4 vTan;');
let P3P=null;
/* how far behind the visible surface Surface wrap may still paint: half the brush on the model, kept between 0.4% and 4% of the model's size */
function meshWrapTol(){const R=v3.mesh?.radius||1,bw=(brush.size||20)*R/512;return Math.min(R*.04,Math.max(R*.004,bw*.5));}
/* p3Bounds.off: tests turn the stroke-box shortcuts off to compare against the full texture update */
const p3Bounds={off:false};
function p3p(){if(!P3P)P3P={depth:prog3(VS_3DD,FS_3DDEPTH.replace('void main','in vec3 vP; in vec3 vN; in vec2 vT; in vec4 vTan;\nvoid main')),proj:prog3(VS_3DPROJ,FS_3DPROJ)};return P3P;}
function v3ViewProj(w,h){const s=v3s(),eye=v3Eye(),V=m4look(eye,[v3.cam.tx,v3.cam.ty,v3.cam.tz],[0,1,0]),Pm=v3Proj(w/h,.02,100);return {VP:m4mul(Pm,V),eye};}
/* the screen buffer the brush stamps into, and how far away the model is at each pixel */
function meshSpaceFree(M){if(!M)return;for(const t of M.mvFree||[])gl.deleteTexture(t);disposeTarget(M.buf);gl.deleteFramebuffer(M.fb);gl.deleteTexture(M.dt);gl.deleteRenderbuffer(M.rb);}
function meshSpace(w,h,replay=null,depth=doc.depth,replayCache=null){const P=p3p(),g=v3.gpu;if(!g)return null;let M=replayCache?replayCache.mesh:v3.mp;if(M&&M.mvFree){for(const t of M.mvFree)gl.deleteTexture(t);M.mvFree=null;}
  /* (0.98.15, Kenn: banding in soft brushes) the stroke is built in a 16-bit picture even in an 8-bit document, so a soft falloff keeps all its steps until it is committed */
  const bd=typeof canFloat!=='undefined'&&canFloat?Math.max(16,depth):depth;
  if(!M||M.w!==w||M.h!==h||M.buf.depth!==bd){meshSpaceFree(M);
    M={w,h,buf:makeTarget(w,h,bd,false)};M.fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,M.fb);
    M.dt=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,M.dt);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,M.dt,0);M.rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,M.rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,M.rb);gl.bindFramebuffer(gl.FRAMEBUFFER,null);if(replayCache)replayCache.mesh=M;else v3.mp=M;}
  const s=v3s(),bake=ui.mode==='bake',T=v3.tex,{VP,eye}=replay||v3ViewProj(w,h),useH=!replay&&!bake&&!!(T.height&&s.disp&&doc.maps.includes('height'));
  const udim=replay?replay.udim:ui.mode==='p3d'&&!!p3.udim&&!!p3.sets[p3.cur]?.tile,udimTile=replay?.tile||(udim?p3.sets[p3.cur].tile:{u:0,v:0}),uvs=replay?.uvs??(bake?1:(p3.udim||p3.ua?1:s.uvs));
  gl.bindFramebuffer(gl.FRAMEBUFFER,M.fb);gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);
  useProg(P.depth,{uVP:{m4:VP},uUVs:uvs,uH:useH?T.height.tex:dummy,uDisp:s.disp*.3,uUseH:useH,uUseUDIM:udim,uCamP:eye});gl.bindVertexArray(g.vao);gl.drawElements(gl.TRIANGLES,g.count,gl.UNSIGNED_INT,0);gl.bindVertexArray(vao);
  gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  const mirs=replay?.mirs||mir3Mats(),mesh=v3.mesh,R=replay?.range||(ui.mode==='p3d'&&typeof p3Range==='function'?p3Range():{start:0,count:g.count/3});/* only the active texture set takes paint */
  const projectSettings=()=>({align:v3s().paintAlign==='camera'?0:1,back:v3s().noBack===false?0:1,cull:meshCullCos(),soft:meshCullSoft(),wrap:meshWrapTol()});
  /* A small screen-space index, built once per stroke, bounds the UV triangles touched by the brush.
     Per-frame queries visit at most 256 cells, rather than transforming a high-poly mesh again.
     Displacement, mirrored painting, tiled UVs and near-plane intersections keep full texture updates. */
  let SPo;/* the object returned below (sync may be called without it, so it is not found through `this`) */
  let bins;/* one grid per mirror image of the model (a texel is painted where its mirror image meets the brush) */
  const viewportBounds=st=>{if(p3Bounds.off||useH||uvs!==1||mirs.length>4)return null;
    if(bins===undefined){bins=[];const p=mesh.pos,uv=mesh.uv,ix=mesh.idx,n=p.length/3;
      for(const Mi of mirs){const B=new Float32Array(16*16*4);for(let i=0;i<B.length;i+=4){B[i]=B[i+1]=1;}
        const sx=new Float32Array(n),sy=new Float32Array(n),ok=new Uint8Array(n);
        for(let i=0;i<n;i++){const X0=p[i*3],Y0=p[i*3+1],Z0=p[i*3+2],X=Mi[0]*X0+Mi[4]*Y0+Mi[8]*Z0+Mi[12],Y=Mi[1]*X0+Mi[5]*Y0+Mi[9]*Z0+Mi[13],Z=Mi[2]*X0+Mi[6]*Y0+Mi[10]*Z0+Mi[14],cw=VP[3]*X+VP[7]*Y+VP[11]*Z+VP[15];if(cw<=1e-6)continue;ok[i]=1;
          sx[i]=((VP[0]*X+VP[4]*Y+VP[8]*Z+VP[12])/cw*.5+.5)*w;sy[i]=((VP[1]*X+VP[5]*Y+VP[9]*Z+VP[13])/cw*.5+.5)*h;}
        for(let t=R.start*3;t<(R.start+R.count)*3;t+=3){const a=ix[t],c=ix[t+1],d=ix[t+2];if(!ok[a]||!ok[c]||!ok[d]){bins=null;break;}
          const u0=Math.min(uv[a*2],uv[c*2],uv[d*2]),v0=Math.min(uv[a*2+1],uv[c*2+1],uv[d*2+1]),u1=Math.max(uv[a*2],uv[c*2],uv[d*2]),v1=Math.max(uv[a*2+1],uv[c*2+1],uv[d*2+1]);
          if(u0<0||v0<0||u1>1||v1>1){bins=null;break;}
          const x0=Math.max(0,Math.floor((Math.min(sx[a],sx[c],sx[d])-8)/w*16)),x1=Math.min(15,Math.floor((Math.max(sx[a],sx[c],sx[d])+8)/w*16)),
            y0=Math.max(0,Math.floor((Math.min(sy[a],sy[c],sy[d])-8)/h*16)),y1=Math.min(15,Math.floor((Math.max(sy[a],sy[c],sy[d])+8)/h*16));
          for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const j=(y*16+x)*4;B[j]=Math.min(B[j],u0);B[j+1]=Math.min(B[j+1],v0);B[j+2]=Math.max(B[j+2],u1);B[j+3]=Math.max(B[j+3],v1);}}
        if(!bins)break;bins.push(B);}}
    if(!bins)return null;const b=st.bb;if(!b||b[2]<b[0])return [0,0,0,0];
    const x0=clamp(Math.floor(b[0]/w*16),0,15),x1=clamp(Math.floor(b[2]/w*16),0,15),y0=clamp(Math.floor(b[1]/h*16),0,15),y1=clamp(Math.floor(b[3]/h*16),0,15);let u0=1,v0=1,u1=0,v1=0;
    for(const B of bins)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const j=(y*16+x)*4;u0=Math.min(u0,B[j]);v0=Math.min(v0,B[j+1]);u1=Math.max(u1,B[j+2]);v1=Math.max(v1,B[j+3]);}
    return u1<u0?[0,0,0,0]:[u0*doc.w-2,v0*doc.h-2,u1*doc.w+2,v1*doc.h+2];};
  return SPo={w,h,buf:M.buf,yup:true,viewportBounds,mesh:true,depthTex:M.dt,
    /* the uniforms that keep the brush round on a leaning surface (surface wrap only; off in orthographic views) */
    get tilt(){const s=v3s();if(s.paintAlign!=='wrap'||s.wrapKeep===false||s.ortho||replay)return null;return {uTiltK:2*Math.tan(s.fov*Math.PI/360)/Math.max(1,h),uTiltD:M.dt};},colourStencil:!!st3.img&&st3.mode==='colour',
    get paintProjection(){
      if(replay||!doc.p3||bake||useH||(st3.img&&st3.mode!=='off'))return null;
      return {mesh:p3PaintMeshKey(mesh),VP:Array.from(VP),eye:Array.from(eye),mirs:mirs.map(m=>Array.from(m)),
        uvs,udim,tile:{u:udimTile.u,v:udimTile.v},range:{start:R.start,count:R.count},...projectSettings()};
    },
    /* draws the model flat in its UV layout into a map with a shader of mesh-pull.js (same visibility rules as painting) */
    /* (0.96.7, Kenn: "blend and smooth should mirror") one view per mirror copy: the model seen through the mirror, so the copy's side
       sits under the brush exactly as the real side does (depth + UV picture of the mirrored model, made once per stroke) */
    mirrorViews(){if(SPo._mv)return SPo._mv;const out=[];for(const Mi of mirs.slice(1)){const R3=[Mi[0],Mi[1],Mi[2],Mi[4],Mi[5],Mi[6],Mi[8],Mi[9],Mi[10]],t=[Mi[12],Mi[13],Mi[14]],d=[eye[0]-t[0],eye[1]-t[1],eye[2]-t[2]];
        /* the camera in the copy's own space (the mirror is a rigid move: its inverse is the transpose) */
        const cam=[R3[0]*d[0]+R3[1]*d[1]+R3[2]*d[2],R3[3]*d[0]+R3[4]*d[1]+R3[5]*d[2],R3[6]*d[0]+R3[7]*d[1]+R3[8]*d[2]],VPm=m4mul(VP,Mi);
        const dt=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,dt);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
        gl.bindFramebuffer(gl.FRAMEBUFFER,M.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,dt,0);gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);
        useProg(P.depth,{uVP:{m4:VPm},uUVs:uvs,uH:useH?T.height.tex:dummy,uDisp:s.disp*.3,uUseH:useH,uUseUDIM:udim,uCamP:cam});gl.bindVertexArray(g.vao);gl.drawElements(gl.TRIANGLES,g.count,gl.UNSIGNED_INT,0);gl.bindVertexArray(vao);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,M.dt,0);gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);out.push({VP:VPm,cam,dt});}
      (M.mvFree||(M.mvFree=[])).push(...out.map(v=>v.dt));return SPo._mv=out;},
    pull(prog,target,extra,ov){useProg(prog,Object.assign({uVPm:{m4:ov?ov.VP:VP},uDepth:ov?ov.dt:M.dt,uCamP:ov?ov.cam:eye,uUVs:uvs,uH:useH?T.height.tex:dummy,uDisp:s.disp*.3,uUseH:useH,uUseUDIM:udim,uUDIMTile:[udimTile.u,udimTile.v]},extra));
      bindTarget(target);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
      const loc=gl.getUniformLocation(prog.p,'uShift'),alignLoc=gl.getUniformLocation(prog.p,'uAlign'),backLoc=gl.getUniformLocation(prog.p,'uNoBack');gl.bindVertexArray(g.vao);
      gl.uniform1i(alignLoc,s.paintAlign==='camera'?0:1);gl.uniform1i(backLoc,s.noBack===false?0:1);gl.uniform1f(gl.getUniformLocation(prog.p,'uCullCos'),meshCullCos());gl.uniform1f(gl.getUniformLocation(prog.p,'uCullSoft'),meshCullSoft());gl.uniform1f(gl.getUniformLocation(prog.p,'uWrapTol'),meshWrapTol());
      for(let j=0;j<uvs;j++)for(let i=0;i<uvs;i++){gl.uniform2f(loc,i,j);gl.drawElements(gl.TRIANGLES,R.count*3,gl.UNSIGNED_INT,R.start*12);}
      gl.bindVertexArray(vao);},
    /* The projection covers the whole texture, which at 4096 px is tens of millions of heavy fragments per frame (times each
       mirror). While a brush stroke is under way only the part of the texture its box can reach is cleared and drawn (the box
       only grows, and the last one is kept so nothing stale is left behind). */
    sync(){const st=stroke&&stroke.space&&stroke.space.buf===M.buf?stroke:null,b=st&&!doc.wrap?viewportBounds(st):null;
      if(!b)return SPo.syncAll();
      const W=doc.w,H=doc.h,x0=clamp(Math.floor(b[0]),0,W),y0=clamp(Math.floor(b[1]),0,H),x1=clamp(Math.ceil(b[2]),0,W),y1=clamp(Math.ceil(b[3]),0,H),q=st.syncR;
      const r=q?[Math.min(q[0],x0),Math.min(q[1],y0),Math.max(q[2],x1),Math.max(q[3],y1)]:(x1>x0&&y1>y0?[x0,y0,x1,y1]:null);
      if(!r)return;st.syncR=r;scissorDo([r[0],r[1],r[2]-r[0],r[3]-r[1]],()=>SPo.syncAll());},
    syncAll(){SPo.projectStroke(M.buf,strokeT,!!materialDab(stroke?.o.material),stroke?.o.tool==='brush'?stroke.o.worldNormal:null);
      const halo=stroke?.weldHeat;if(halo?.screen){SPo.projectStroke(halo.screen,halo.uv,true);halo.projected=true;}
      const folds=stroke?.stitchFolds;if(folds?.screen)SPo.projectStroke(folds.screen,folds.uv,true);},
    projectStroke(source,target,materialData,worldDirection){bindTarget(target);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
      const stU=replay?{uSt:{int:0},uStT:dummy}:st3Uniforms(w,h),normalBase=worldDirection&&meshNormalBase(),settings=replay||projectSettings();
      // A texel must get one direction, even when mirrored projections overlap. Give the original stroke priority.
      const copies=worldDirection?mirs.slice().reverse():mirs;
      for(const Mi of copies){useProg(P.proj,Object.assign({uVPm:{m4:VP},uStroke:source.tex,uDepth:M.dt,uCamP:eye,uUVs:uvs,uH:useH?T.height.tex:dummy,uDisp:s.disp*.3,uUseH:useH,uUseUDIM:udim,uUDIMTile:[udimTile.u,udimTile.v],uMir:{m4:Mi},uMaterialData:materialData,uWorldNormal:!!worldDirection,uWorldDirection:worldDirection||[0,0,1],uHasNormalBase:!!normalBase,uNormalBase:normalBase?.tex||dummy},stU));
      bindTarget(target);if(worldDirection)gl.disable(gl.BLEND);else{gl.enable(gl.BLEND);gl.blendEquation(gl.MAX);gl.blendFunc(gl.ONE,gl.ONE);}gl.disable(gl.CULL_FACE);
      const loc=gl.getUniformLocation(P.proj.p,'uShift'),alignLoc=gl.getUniformLocation(P.proj.p,'uAlign'),backLoc=gl.getUniformLocation(P.proj.p,'uNoBack');gl.bindVertexArray(g.vao);
      gl.uniform1i(alignLoc,settings.align);gl.uniform1f(gl.getUniformLocation(P.proj.p,'uCullCos'),settings.cull);gl.uniform1f(gl.getUniformLocation(P.proj.p,'uCullSoft'),settings.soft==null?meshCullSoft():settings.soft);gl.uniform1f(gl.getUniformLocation(P.proj.p,'uWrapTol'),settings.wrap);gl.uniform1i(backLoc,settings.back);
      for(let j=0;j<uvs;j++)for(let i=0;i<uvs;i++){gl.uniform2f(loc,i,j);gl.drawElements(gl.TRIANGLES,R.count*3,gl.UNSIGNED_INT,R.start*12);}}
      gl.bindVertexArray(vao);gl.blendEquation(gl.FUNC_ADD);gl.disable(gl.BLEND);},
    /* the part of the texture this stroke can have touched: triangles whose screen position meets the stroke */
    bbox(st){if(bins&&st){const cached=viewportBounds(st);if(cached)return cached;}const b=st&&st.bb;if(!b||b[2]<b[0]||mirs.length>1)return [0,0,doc.w,doc.h];/* (a stencil only takes paint away, so the box still holds) */let x0=1,y0=1,x1=0,y1=0;const p=mesh.pos,uv=mesh.uv,ix=mesh.idx,n=p.length/3,sx=new Float32Array(n),sy=new Float32Array(n),ok=new Uint8Array(n);
      for(let i=0;i<n;i++){const X=p[i*3],Y=p[i*3+1],Z=p[i*3+2],cw=VP[3]*X+VP[7]*Y+VP[11]*Z+VP[15];if(cw<=1e-6)continue;ok[i]=1;sx[i]=((VP[0]*X+VP[4]*Y+VP[8]*Z+VP[12])/cw*.5+.5)*w;sy[i]=((VP[1]*X+VP[5]*Y+VP[9]*Z+VP[13])/cw*.5+.5)*h;}
      const pad=Math.max(8,(s.disp||0)*w*.2);
      for(let t=R.start*3;t<(R.start+R.count)*3;t+=3){const a=ix[t],c=ix[t+1],d=ix[t+2];if(!ok[a]||!ok[c]||!ok[d])continue;
        if(Math.max(sx[a],sx[c],sx[d])<b[0]-pad||Math.min(sx[a],sx[c],sx[d])>b[2]+pad||Math.max(sy[a],sy[c],sy[d])<b[1]-pad||Math.min(sy[a],sy[c],sy[d])>b[3]+pad)continue;
        for(const v of [a,c,d]){const u=uv[v*2]*uvs,vv=uv[v*2+1]*uvs;x0=Math.min(x0,u);y0=Math.min(y0,vv);x1=Math.max(x1,u);y1=Math.max(y1,vv);}}
      if(x1<x0)return [0,0,0,0];if(uvs>1||x0<0||y0<0||x1>1||y1>1)return [0,0,doc.w,doc.h];
      return [x0*doc.w-2,y0*doc.h-2,x1*doc.w+2,y1*doc.h+2];}};}
/* ---- pointer on the 3D view ---- */
const MESH_TOOLS=['brush','erase','dodge','burn','smudge','liquify','heal','clone','material'];
const MESH_WRAP_ONLY=['smudge','liquify','heal','clone'];
function meshPaintReady(e){return v3.paintOn&&MESH_TOOLS.includes(ui.tool)&&!sel3.armed&&!e.altKey&&!v3PickHeld(e)&&e.button===0&&v3.gpu&&v3.mesh&&!v3.mesh.noUV;}
/* Brush size is measured against a fixed 512-pixel model diameter, not the zoomed viewport.
   Perspective and orthographic cameras share the same scale at their target plane. */
function meshBrushScaleObj(h){const radius=v3.mesh?.radius||1,depth=Math.max(.001,v3.cam.dist),half=Math.tan(v3s().fov*Math.PI/360);return h*radius/(512*depth*Math.max(.001,half));}
/* (0.95.5, Kenn: Painter's Projection › Size Space) Object: the brush keeps its size on the model as you zoom (the old way);
   Viewport: the size is in screen pixels; Texture: the size is in texture pixels (worked out under the pointer) */
function meshBrushScale(h){const sp=v3s().sizeSpace||'object';if(sp==='viewport')return 1;
  if(sp==='texture'){const hit=v3PickHold.hit,pt=v3PickHold.point;const k=hit&&pt?v3TexelPx(hit,pt):null;if(k)return k;}
  return meshBrushScaleObj(h);}
/* screen pixels per texture pixel at a point of the view (from the pick picture), or null off the model */
function v3TexelPx(hit,pt){const d=6,a=v3PickFast(hit,{clientX:pt.clientX-d,clientY:pt.clientY}),b=v3PickFast(hit,{clientX:pt.clientX+d,clientY:pt.clientY}),c=v3PickFast(hit,{clientX:pt.clientX,clientY:pt.clientY-d}),e=v3PickFast(hit,{clientX:pt.clientX,clientY:pt.clientY+d});
  const len=(p,q)=>p&&q&&p.set===q.set?Math.hypot((p.uv[0]-q.uv[0])*doc.w,(p.uv[1]-q.uv[1])*doc.h):null,l1=len(a,b),l2=len(c,e),ls=[l1,l2].filter(v=>v&&v<doc.w*.25);
  if(!ls.length)return null;const t=ls.reduce((x,y)=>x+y,0)/ls.length;return t>1e-6?2*d/t:null;}
const meshCullCos=()=>{const a=v3s().cullAngle;return Math.cos(clamp(a==null?90:+a,1,90)*Math.PI/180);};
/* (0.98.17) how far before the culling angle the paint starts to thin out: 0 = a hard edge, 1 = fades over the whole turn (in cosine units up to 0.7) */
const meshCullSoft=()=>{const f=v3s().cullSoft;return .02+.68*clamp(f==null?.45:+f,0,1);};
function meshPt(hit,e){const r=hit.getBoundingClientRect();return [e.clientX-r.left,r.height-(e.clientY-r.top)];}
/* (0.95.5, Kenn: 3D-Coat's Shift smooths) Shift + drag smooths and blends the paint under the brush; Shift + click without a
   drag still draws a straight line from the last point. The press waits until the pointer moves (or is let go) to know which. */
const SHIFT_SMOOTH_TOOLS=['brush','erase','dodge','burn','material'];
const evCopy=e=>({clientX:e.clientX,clientY:e.clientY,pointerId:e.pointerId,pressure:e.pressure,pointerType:e.pointerType,tiltX:e.tiltX,tiltY:e.tiltY,twist:e.twist,timeStamp:e.timeStamp,button:0,buttons:1,shiftKey:e.shiftKey,ctrlKey:e.ctrlKey,altKey:e.altKey,metaKey:e.metaKey});
function meshDown(hit,e){if(stroke||preview||selLive||v3.shiftPend)return false;const s=v3s();
  /* (0.95.6, Kenn: "no overlap between the blur and the straight line") Ctrl + drag smooths; Shift + click stays the straight line only */
  if(ui.mode==='p3d'&&prefs.ctrlLeft!==false&&(e.ctrlKey||e.metaKey)&&(prefs.ctrlDrag==='flowop')===!!e.shiftKey&&!e.altKey&&s.shiftSmooth!==false&&SHIFT_SMOOTH_TOOLS.includes(ui.tool))/* (0.96.6, Kenn) Ctrl smooths with Tangent | Wrap whatever the alignment (UV alignment cannot smooth) */return meshDown0(hit,Object.assign(evCopy(e),{ctrlKey:false,metaKey:false}),{smooth:true});
  /* (0.97.27, Kenn: "clone stamp isn't working") clone, heal, smudge and liquify read the paint around them, which UV alignment cannot
     do: they use Tangent | Wrap by themselves instead of refusing */
  if(ui.mode==='p3d'&&(s.paintAlign||'wrap')==='uv'&&!npWorldPaint(doc.active)&&!MESH_WRAP_ONLY.includes(ui.tool))return meshDownUV(hit,e);
  /* (0.98.13) Tangent | Wrap with the plain brush or eraser: the brush is measured on the surface (surface-wrap.js) */
  if(ui.mode==='p3d'&&s.paintAlign==='wrap'&&!npWorldPaint(doc.active)&&typeof swUsable==='function'&&swUsable()){const r=meshDownUV(hit,e,true);if(r)return true;}
  return meshDown0(hit,e);}
/* the pending Shift press: moved far enough = a Smooth stroke; let go = the straight line */
function meshShiftMove(hit,e){const P=v3.shiftPend;if(!P||e.pointerId!==P.id)return false;if(Math.hypot(e.clientX-P.ev.clientX,e.clientY-P.ev.clientY)<4)return true;
  v3.shiftPend=null;const ev=Object.assign({},P.ev,{shiftKey:false});if(meshDown0(P.hit,ev,{smooth:true})&&v3.mstroke)meshMove(hit,e);return true;}
function meshShiftUp(e){const P=v3.shiftPend;if(!P||(e&&e.pointerId!==P.id))return false;v3.shiftPend=null;meshDown0(P.hit,P.ev);if(v3.mstroke)meshUp(Object.assign({},P.ev,{pointerId:P.id}));return true;}
/* (0.95.5) Projection › Alignment › UV: the brush stamps straight onto the texture (the flat canvas), placed where the pointer
   is on the model; seams cut the stroke, like Painter's UV alignment */
function meshDownUV(hit,e,surf){if(typeof bk!=='undefined'&&bk.busy)return true;if(ui.tool==='material')materialBrushTarget();if(fillNoMask())return true;
  if(typeof npSync==='function')npSync();const et=editTarget();if(lockStop(et))return true;const o=paintOpts(et);if(!o)return true;
  const q=meshUVAt(hit,e);if(!q)return false;const r=hit.getBoundingClientRect(),k=v3TexelPx(hit,e);
  o.uvRs=true;o.cageRs=k?meshBrushScale(r.height)/k:1;
  /* (0.98.20) the size in texture pixels comes from the brush's size on the model and the packing right here (surface-wrap.js) */
  const um0=typeof uvmBuild==='function'&&ui.mode==='p3d'&&!p3.udim?uvmBuild():null,um=um0&&!um0.overlap?um0:null;if(um){const c=uvmPos(q[0],q[1]),w=swWpt(q[0],q[1]);if(c&&w)o.cageRs=Math.max(.02,swBaseR(o,c,q[0],q[1])/w/((o.size||brush.size)/2));}o.sym=typeof uvmSym==='function'?uvmSym():null;if(ui.tool!=='material')o.extras=[];/* (0.96.6) mirror/radial now work with UV alignment; the material brush keeps its other channels */const p=simPressStart(pressureOf(e),e);
  v3.mstroke={id:e.pointerId,uv:true,hit,last:q,sx:q[0],sy:q[1],sp:p,rx:q[0],ry:q[1],rp:p,smoothAt:e.timeStamp,sim:{x:e.clientX,y:e.clientY,t:e.timeStamp,spd:0,travel:0,pen:e.pointerType==='pen'}};
  if(um||surf)v3.mstroke.scr={sx:e.clientX,sy:e.clientY,sp:p,px:e.clientX,py:e.clientY,smoothAt:e.timeStamp};/* (0.98.24) the pen followed on screen *//* (0.98.20) the stroke knows from its first dab that it is on the surface (a single click was a plain flat stamp before) */o.surfStroke=surf?{right:swRight()}:null;o.uvClipStroke=!surf&&!!um;beginStroke(et.L,q[0],q[1],p,o);if(surf&&stroke)stroke.paintReplay=null;if(stroke)stroke.simOn=!v3.mstroke.sim.pen&&brush.simP==='taper';/* (0.97.8) Pressure without a pen on the model */return true;}
/* the texture pixel under a point of the view, on the active texture set only */
function meshUVAt(hit,e){const q=v3PickFast(hit,e);if(!q)return null;if(ui.mode==='p3d'&&v3.mesh?.setRanges&&typeof p3Range==='function'){const R=v3.mesh.setRanges[q.set],A=p3Range();if(R&&A&&R.start!==A.start)return null;}return [q.uv[0]*doc.w,q.uv[1]*doc.h];}
/* (0.98.24, Kenn's video: hiccups sent strokes across UV borders, "since the smoother soft brush") with the surface brush the pen is followed
   on the SCREEN, like Painter: smoothing and the lazy string work on screen positions (an average taken on the texture lands on whatever
   island lies between), a long move is filled in with points along the screen line, each found on the model, and two points are joined
   only when the texture between them is one piece of the model (swSegOk); otherwise the stroke carries on from the next one. */
function meshSurfFeed(m,q,pr){if(!stroke)return;swAdapt(stroke,q[0],q[1]);const L=m.last,reach=Math.max(8,(stroke.o.size||brush.size)*(stroke.rs||1)*3);
  if(!L||Math.hypot(q[0]-L[0],q[1]-L[1])>reach||!swSegOk(L[0],L[1],q[0],q[1])){m.lx=undefined;strokeJump(q[0],q[1],pr);}else addPoint(q[0],q[1],pr);
  m.last=q;m.sx=q[0];m.sy=q[1];m.sp=pr;}
function meshSurfTo(hit,m,x,y,pr){const S=m.scr,d=Math.hypot(x-S.px,y-S.py),r=hit.getBoundingClientRect(),rpx=Math.max(1,(stroke.o.size||brush.size)/2*meshBrushScale(r.height));
  const n=Math.min(64,Math.max(1,Math.ceil(d/Math.max(1.5,rpx*.35))));for(let i=1;i<=n;i++){const t=i/n,X=S.px+(x-S.px)*t,Y=S.py+(y-S.py)*t,q=meshUVAt(hit,{clientX:X,clientY:Y});if(q)meshSurfFeed(m,q,pr);}
  S.px=x;S.py=y;}
function meshMoveSurf(hit,m,list,e){const S=m.scr;
  for(const ev of list){let x=ev.clientX,y=ev.clientY;const pr=simPress(m,x,y,ev.timeStamp,pressureOf(ev,e));S.rx=x;S.ry=y;S.rp=pr;
    if(brush.lazy>0&&!ev.shiftKey){const z=lazyStep(S,x,y,brush.lazy);if(!z)continue;x=z[0];y=z[1];}
    strokeSmooth(S,x,y,pr,brush.smoothing,ev.timeStamp,ev.shiftKey);meshSurfTo(hit,m,S.sx,S.sy,S.sp);}}
function meshMoveUV(hit,e){const m=v3.mstroke;if(!m||!stroke)return;const evs=e.getCoalescedEvents?e.getCoalescedEvents():[];
  if(m.scr&&(stroke.surf||stroke.uvClip)){meshMoveSurf(hit,m,evs.length?evs:[e],e);return;}
  for(const ev of (evs.length?evs:[e])){const q=meshUVAt(hit,ev);if(!q)continue;
    /* (0.97.8) Smoothing and Lazy mouse work with UV alignment too (they were skipped): the point is smoothed in texels, the lazy string is in brush pixels */
    let x=q[0],y=q[1];const pr=simPress(m,x,y,ev.timeStamp,pressureOf(ev,e));m.rx=x;m.ry=y;m.rp=pr;if(stroke.surf||stroke.uvClip)swAdapt(stroke,x,y);
    if(brush.lazy>0&&!ev.shiftKey){const z=lazyStep(m,x,y,brush.lazy*(stroke.o.cageRs||1));if(!z)continue;x=z[0];y=z[1];}
    strokeSmooth(m,x,y,pr,brush.smoothing,ev.timeStamp,ev.shiftKey);
    const jump=Math.hypot(m.sx-m.last[0],m.sy-m.last[1]),reach=Math.max(8,(stroke.o.size||brush.size)*(stroke.rs||1)*3);
    /* (0.98.20) crossed a seam with the surface brush: the SAME stroke carries on from the other island (each dab is measured on the model,
       so nothing is lost at the seam); restarting it put a stroke start (the pen's ink blob, a taper) in the middle of the line, and made
       two undo steps */
    if((stroke.surf||stroke.uvClip)&&typeof strokeJump==='function'&&(jump>reach||!swSegOk(m.last[0],m.last[1],m.sx,m.sy))){m.sx=q[0];m.sy=q[1];m.sp=pr;m.lx=undefined;m.last=q;swAdapt(stroke,q[0],q[1]);strokeJump(q[0],q[1],pr);continue;}
    if(jump>reach){/* crossed a seam: lift and start again on the other island */const o=stroke.o,L=stroke.L;const sf=!!(stroke&&stroke.surf),uc=!!(stroke&&stroke.uvClip),rs0=stroke.rs;endStroke(true);m.sx=q[0];m.sy=q[1];m.sp=pr;m.lx=undefined;o.cageRs=rs0;o.surfStroke=sf?{right:swRight()}:null;o.uvClipStroke=uc;beginStroke(L,q[0],q[1],pr,o);if(stroke){if(sf)stroke.paintReplay=null;swAdapt(stroke,q[0],q[1]);}m.last=q;continue;}
    addPoint(m.sx,m.sy,m.sp);m.last=[m.sx,m.sy];}}
function meshDown0(hit,e,opt){if(typeof bk!=='undefined'&&bk.busy&&ui.mode==='bake'){toast('Wait for the bake to finish.');return true;}
  if(ui.mode==='p3d'&&p3.udim){const pk=v3PickAt(hit,e),R=pk&&v3.mesh?.setRanges?.[pk.set],i=pk&&pk.tile&&p3.sets.findIndex(S=>p3Binding(S)===(R&&R.name)&&S.tile&&S.tile.id===pk.tile.id);if(i>=0&&i!==p3.cur)p3SwitchSet(i,true);}
  if(ui.mode==='bake'&&(ui.tool==='smudge'||ui.tool==='liquify')){toast('Smudge and Liquify work in 3D Paint, on the model’s texture set.');return true;}
  if(ui.tool==='material')materialBrushTarget();if(fillNoMask())return true;
  if(typeof npSync==='function')npSync();const et=ui.mode==='bake'?bakeEditTarget():editTarget();if(ui.mode!=='bake'&&lockStop(et))return true;const o=paintOpts(et,true);if(!o)return true;
  if(opt&&opt.smooth){if(prefs.ctrlSmooth==='blend')Object.assign(o,{tool:'smudge',smooth3d:false,strength:clamp(.35+(o.opacity??1)*.45,.2,.85),charge:0,mix:false,paintMix:0,streak:0});/* Blend: drags the paint along */
    else Object.assign(o,{tool:'smudge',smooth3d:true,smoothK:clamp(.35+(o.opacity??1)*.45,.2,.85),charge:0,mix:false,paintMix:0,streak:0});}
  const r=hit.getBoundingClientRect(),w=Math.max(1,Math.round(r.width)),h=Math.max(1,Math.round(r.height)),sp=meshSpace(w,h);if(!sp)return true;
  if(o.tool==='liquify')return meshLiqDown(hit,e,et,o,sp);
  if(o.tool==='smudge'){o.extras=[];o.sym=null;if(!sp.mesh||(typeof p3!=='undefined'&&p3.udim)){toast('Smudge on the model needs a plain texture set (no UDIM tiles).');return true;}}
  if(o.tool==='heal'||o.tool==='clone'){const pk=v3PickAt(hit,e);if(!pk)return true;if(!healBegin(pk.uv[0]*doc.w,pk.uv[1]*doc.h,o.tool))return true;if(typeof scrBegin==='function')scrBegin(hit,e,o.tool);}
  o.space=sp;o.cageRs=meshBrushScale(h);o.sym=null;const [x,y]=meshPt(hit,e),p=simPressStart(pressureOf(e),e),line=brushLineStart(et,x,y,p,e,'mesh'),rs=Math.max(1e-3,o.cageRs||1);v3.mstroke={id:e.pointerId,sx:x,sy:y,sp:p,rx:x,ry:y,smoothAt:e.timeStamp,line,rs,sim:{x:x/rs,y:y/rs,t:e.timeStamp,spd:0,travel:0,pen:e.pointerType==='pen'}};beginStroke(et.L,line.x,line.y,line.p,o);if(stroke)stroke.simOn=!v3.mstroke.sim.pen&&brush.simP==='taper';/* (0.96) Pressure without a pen works on the model too */if(line.joined){let qx=x,qy=y;if(e.shiftKey&&e.ctrlKey)[qx,qy]=brushLineAngle(line,x,y);addPoint(qx,qy,p);v3.mstroke.rx=qx;v3.mstroke.ry=qy;}return true;}
function meshMove(hit,e){if(v3.shiftPend&&meshShiftMove(hit,e))return;const m=v3.mstroke;if(m&&m.uv&&e.pointerId===m.id){meshMoveUV(hit,e);return;}if(m&&m.liq&&e.pointerId===m.id){meshLiqMove(hit,e);return;}if(!m||e.pointerId!==m.id||!stroke)return;const evs=e.getCoalescedEvents?e.getCoalescedEvents():[];
  for(const ev of (evs.length?evs:[e])){let [x,y]=meshPt(hit,ev);const p=simPress(m,x/m.rs,y/m.rs,ev.timeStamp,pressureOf(ev,e));if(m.line)[x,y]=brushLineSnap(m.line,x,y,ev.shiftKey,ev.ctrlKey);m.rx=x;m.ry=y;if(brush.lazy>0&&!ev.shiftKey){const q=lazyStep(m,x,y,brush.lazy);if(!q)continue;x=q[0];y=q[1];}strokeSmooth(m,x,y,p,brush.smoothing,ev.timeStamp,ev.shiftKey);addPoint(m.sx,m.sy,m.sp);}}
function meshUp(e){if(v3.shiftPend&&meshShiftUp(e))return;const m=v3.mstroke;if(!m||(e&&e.pointerId!==m.id))return;if(m.uv){v3.mstroke=null;
    /* (0.98.24) a surface stroke ends where the pen did, followed on screen like the rest of it */if(stroke&&m.scr&&(stroke.surf||stroke.uvClip)){const S=m.scr;if(S.rx!==undefined&&(brush.smoothing>0||brush.lazy>0))meshSurfTo(m.hit,m,S.rx,S.ry,S.rp??m.sp);endStroke(true);return;}
    if(stroke){if(brush.smoothing>0&&m.rx!==undefined)addPoint(brush.lazy>0?m.sx:m.rx,brush.lazy>0?m.sy:m.ry,m.sp);endStroke(true);}return;}if(m.liq){meshLiqUp();return;}v3.mstroke=null;if(stroke){if(brush.smoothing>0)addPoint(brush.lazy>0?m.sx:m.rx,brush.lazy>0?m.sy:m.ry,m.sp);brushLineRemember(m.line,brush.lazy>0?m.sx:m.rx,brush.lazy>0?m.sy:m.ry,m.sp);endStroke(true);}}
/* (0.98.20) with the surface brush (Tangent | Wrap, and UV alignment, which now has the same size on the model) the outline is a ring
   drawn on the model itself (FS_3DRING): it follows the surface and shows exactly where the dab ends. Off the model: the flat circle. */
function meshRingOn(){if(ui.mode!=='p3d'||!['brush','erase','dodge','burn','material'].includes(ui.tool)||p3.udim||v3.rt)return false;const s=v3s(),a=s.paintAlign||'wrap';
  if(a==='wrap')return typeof swUsable==='function'&&swUsable();if(a!=='uv'||typeof uvmBuild!=='function')return false;const U=uvmBuild();return !!(U&&!U.overlap);}
function meshRingCursor(hit,e){const was=v3.ring;v3.ring=null;let ok=false;
  try{if(meshRingOn()){const q=meshUVAt(hit,e),c=q&&uvmPos(q[0],q[1]);if(c){const k=Math.max(1,doc.w/uvm.G),a=uvmPos(q[0]+k,q[1])||uvmPos(q[0]-k,q[1]),b=uvmPos(q[0],q[1]+k)||uvmPos(q[0],q[1]-k),ey=v3Eye();
      let n=a&&b?[(a[1]-c[1])*(b[2]-c[2])-(a[2]-c[2])*(b[1]-c[1]),(a[2]-c[2])*(b[0]-c[0])-(a[0]-c[0])*(b[2]-c[2]),(a[0]-c[0])*(b[1]-c[1])-(a[1]-c[1])*(b[0]-c[0])]:null,l=n?Math.hypot(...n):0;
      const v=[ey[0]-c[0],ey[1]-c[1],ey[2]-c[2]];if(l<1e-12){n=v;l=Math.hypot(...v);}n=n.map(x=>x/l);if(n[0]*v[0]+n[1]*v[1]+n[2]*v[2]<0)n=n.map(x=>-x);
      const R=swBaseR({size:brush.size},c,q[0],q[1]);if(R>0){v3.ring={c,n,r:R,q,size:brush.size};ok=true;}}}}catch(er){}
  if(ok||was){v3.dirty=true;requestRender();}return ok;}
/* round cursor showing the brush size over the model */
function meshCursor(hit,e){mir3CursorMove(hit,e);let c=v3.curEl;if(!c||!c.isConnected){c=v3.curEl=el('div',{class:'v3cur'});hit.parentNode.append(c);}
  if(e&&sel3.armed&&!e.altKey){c.hidden=true;hit.style.cursor='crosshair';return;}
  if(!e||!v3.paintOn||!MESH_TOOLS.includes(ui.tool)||e.altKey||v3PickHeld(e)||v3.drag){if(v3.ring){v3.ring=null;v3.dirty=true;requestRender();}c.hidden=true;hit.style.cursor=e&&v3PickHeld(e)?'crosshair':'';return;}hit.style.cursor='none';if(meshRingCursor(hit,e)){c.hidden=true;return;}const r=hit.getBoundingClientRect(),pr=hit.parentNode.getBoundingClientRect(),d=Math.max(3,(ui.tool==='liquify'?liq.size:brush.size)*meshBrushScale(r.height));
  c.hidden=false;c.style.width=c.style.height=d+'px';c.style.transform='translate('+(e.clientX-pr.left-d/2)+'px,'+(e.clientY-pr.top-d/2)+'px)';tipCursor(c,d);}
/* ---- what is under the pointer: the model's UV there (and how far away), from a one-pixel render ---- */
const FS_3DPICK=`in vec3 vP; in vec3 vN; in vec2 vT; in vec4 vTan; uniform vec3 uCamP; uniform float uSet; uniform int uOrtho; uniform vec3 uFwd; void main(){ o=vec4(vT,uOrtho==1?dot(vP-uCamP,uFwd):length(vP-uCamP),1.0+uSet); }`;
let P3PICK=null;
function v3PickAt(hit,e){const g=v3.gpu;if(!g||!v3.mesh)return null;if(!P3PICK)P3PICK=prog3(VS_3DD,FS_3DPICK);
  const r=hit.getBoundingClientRect(),w=Math.max(1,r.width),h=Math.max(1,r.height),px=e.clientX-r.left,py=h-(e.clientY-r.top);if(px<0||py<0||px>w||py>h)return null;
  let K=v3.pk;if(!K){K=v3.pk={};K.t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,K.t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,1,1,0,gl.RGBA,gl.FLOAT,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    K.fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,K.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,K.t,0);
    K.rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,K.rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,1,1);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,K.rb);}
  const s=v3s(),bake=ui.mode==='bake'||ui.mode==='convert',T=v3.tex,{VP,eye}=v3ViewProj(w,h),useH=!bake&&!!(T.height&&s.disp&&doc.maps.includes('height')),uvs=bake?1:(ui.mode==='p3d'&&(p3.udim||p3.ua)?1:s.uvs);
  /* a projection that blows the pixel under the pointer up to the whole (1×1) target */
  const cx=2*px/w-1,cy=2*py/h-1,M=m4();M[0]=w;M[5]=h;M[10]=1;M[15]=1;M[12]=-w*cx;M[13]=-h*cy;const VPp=m4mul(M,VP);
  gl.bindFramebuffer(gl.FRAMEBUFFER,K.fb);gl.viewport(0,0,1,1);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);
  const rs=ui.mode==='p3d'&&v3.mesh.setRanges?v3.mesh.setRanges:[{start:0,count:g.count/3}];gl.bindVertexArray(g.vao);
  rs.forEach((R,k)=>{useProg(P3PICK,{uVP:{m4:VPp},uUVs:uvs,uH:useH?T.height.tex:dummy,uDisp:s.disp*.3,uUseH:useH,uUseUDIM:ui.mode==='p3d'&&p3.udim,uCamP:eye,uSet:k,uOrtho:{int:s.ortho?1:0},uFwd:norm3(sub3([v3.cam.tx,v3.cam.ty,v3.cam.tz],eye))});gl.drawElements(gl.TRIANGLES,R.count*3,gl.UNSIGNED_INT,R.start*12);});gl.bindVertexArray(vao);
  gl.disable(gl.DEPTH_TEST);const out=new Float32Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,out);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  if(out[3]<.5)return null;const dist=out[2],ray=v3Ray(w,h,px,py),tile=p3UdimAddress(out[0],out[1]),uv=p3.udim&&tile?tile.uv:[out[0]-Math.floor(out[0]),out[1]-Math.floor(out[1])];
  if(s.ortho){/* the rays run side by side: each starts on the camera's plane at the pointer */
    const c=v3.cam,f=norm3(sub3([c.tx,c.ty,c.tz],eye)),r=norm3(cross3(f,[0,1,0])),u=cross3(r,f),hh=c.dist*Math.tan(s.fov*Math.PI/360),ox=(2*px/w-1)*hh*w/h,oy=(2*py/h-1)*hh,o=[eye[0]+r[0]*ox+u[0]*oy,eye[1]+r[1]*ox+u[1]*oy,eye[2]+r[2]*ox+u[2]*oy];
    return {uv,tile,set:Math.round(out[3]-1),dist,pos:[o[0]+f[0]*dist,o[1]+f[1]*dist,o[2]+f[2]*dist],dir:f,eye:o};}
  return {uv,tile,set:Math.round(out[3]-1),dist,pos:[eye[0]+ray[0]*dist,eye[1]+ray[1]*dist,eye[2]+ray[2]*dist],dir:ray,eye};}
/* the direction from the camera through a pixel of the view */
function v3Ray(w,h,px,py){const s=v3s(),eye=v3Eye(),c=v3.cam,f=norm3(sub3([c.tx,c.ty,c.tz],eye)),r=norm3(cross3(f,[0,1,0])),u=cross3(r,f),t=Math.tan(s.fov*Math.PI/360),x=(2*px/w-1)*t*w/h,y=(2*py/h-1)*t;
  return norm3([f[0]+r[0]*x+u[0]*y,f[1]+r[1]*x+u[1]*y,f[2]+r[2]*x+u[2]*y]);}
/* hold Alt over the model: its base colour there becomes the foreground colour (Alt+drag still turns) */
/* it picks when the pointer rests for a moment, not on every movement (each pick waits for the graphics card) */
let v3PickQ=null;
/* (0.95.5, Kenn: colour picking should be instant) what lies under every pixel of the view (UV, distance, set) is drawn ONCE into
   a half-size picture and read into memory; while the camera and model stay put every pick is a lookup there, with no wait
   for the graphics card. The pick runs at once on the key press and then at most once a frame (no more 60 ms pause). */
const v3PB={key:'',w:0,h:0,sc:2,data:null,fb:null,t:null,rb:null};
function v3PickBufKey(hit){const r=hit.getBoundingClientRect(),s=v3s(),c=v3.cam;return [Math.round(r.width),Math.round(r.height),c.tx,c.ty,c.tz,c.yaw,c.pitch,c.dist,c.roll||0,s.fov,s.ortho?1:0,s.disp,s.uvs,v3.gpu&&v3.gpu.count,v3.mesh&&v3.mesh.verts,ui.mode,p3.udim?1:0,p3.ua?1:0].join(',');}
const v3PickProg=()=>P3PICK||(P3PICK=prog3(VS_3DD,FS_3DPICK));
function v3PickBuild(hit){const g=v3.gpu;if(!g||!v3.mesh)return false;v3PickProg();
  const r=hit.getBoundingClientRect(),W=Math.max(1,r.width),H=Math.max(1,r.height),bw=Math.max(1,Math.ceil(W/v3PB.sc)),bh=Math.max(1,Math.ceil(H/v3PB.sc));
  if(!v3PB.fb||v3PB.w!==bw||v3PB.h!==bh){if(v3PB.fb){gl.deleteFramebuffer(v3PB.fb);gl.deleteTexture(v3PB.t);gl.deleteRenderbuffer(v3PB.rb);}
    v3PB.t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,v3PB.t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,bw,bh,0,gl.RGBA,gl.FLOAT,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    v3PB.fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,v3PB.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,v3PB.t,0);
    v3PB.rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,v3PB.rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,bw,bh);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,v3PB.rb);v3PB.w=bw;v3PB.h=bh;v3PB.data=new Float32Array(bw*bh*4);}
  const s=v3s(),T=v3.tex,{VP,eye}=v3ViewProj(W,H),useH=!!(T.height&&s.disp&&doc.maps.includes('height')),uvs=ui.mode==='p3d'&&(p3.udim||p3.ua)?1:s.uvs;
  gl.bindFramebuffer(gl.FRAMEBUFFER,v3PB.fb);gl.viewport(0,0,bw,bh);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);
  const rs=ui.mode==='p3d'&&v3.mesh.setRanges?v3.mesh.setRanges:[{start:0,count:g.count/3}];gl.bindVertexArray(g.vao);
  rs.forEach((R,k)=>{useProg(P3PICK,{uVP:{m4:VP},uUVs:uvs,uH:useH?T.height.tex:dummy,uDisp:s.disp*.3,uUseH:useH,uUseUDIM:ui.mode==='p3d'&&p3.udim,uCamP:eye,uSet:k,uOrtho:{int:s.ortho?1:0},uFwd:norm3(sub3([v3.cam.tx,v3.cam.ty,v3.cam.tz],eye))});gl.drawElements(gl.TRIANGLES,R.count*3,gl.UNSIGNED_INT,R.start*12);});gl.bindVertexArray(vao);
  gl.disable(gl.DEPTH_TEST);gl.readPixels(0,0,bw,bh,gl.RGBA,gl.FLOAT,v3PB.data);gl.bindFramebuffer(gl.FRAMEBUFFER,null);v3PB.key=v3PickBufKey(hit);v3PB.mesh=v3.mesh;v3PickStats.builds++;return true;}
const v3PickStats={builds:0,looks:0};
/* the colour-pick lookup: UV and texture set under the pointer, from the picture above (built again only when the view changed) */
function v3PickFast(hit,e){if((v3PB.key!==v3PickBufKey(hit)||v3PB.mesh!==v3.mesh)&&!v3PickBuild(hit))return null;const r=hit.getBoundingClientRect(),px=e.clientX-r.left,py=r.height-(e.clientY-r.top);if(px<0||py<0||px>r.width||py>r.height)return null;
  const x=clamp(Math.floor(px/v3PB.sc),0,v3PB.w-1),y=clamp(Math.floor(py/v3PB.sc),0,v3PB.h-1),i=(y*v3PB.w+x)*4,d=v3PB.data;v3PickStats.looks++;
  if(d[i+3]<.5)return null;const tile=p3UdimAddress(d[i],d[i+1]),uv=p3.udim&&tile?tile.uv:[d[i]-Math.floor(d[i]),d[i+1]-Math.floor(d[i+1])];return {uv,tile,set:Math.round(d[i+3]-1),dist:d[i+2]};}
const v3HP={busy:false};
function v3HoverPick(hit,e){if(prefs.altPickMode!=='hover'&&!e.force){if(!e.again&&!stroke&&v3PickHeld(e))v3PickPreview(hit,e);return;}if(!(e.again?v3PickHeld():v3PickHeld(e))||stroke)return;v3PickQ={clientX:e.clientX,clientY:e.clientY,hit};if(v3HP.busy)return;v3HP.busy=true;
  try{v3HoverPickRun();}finally{requestAnimationFrame(()=>{v3HP.busy=false;const q=v3PickQ;if(q)v3HoverPick(q.hit,{clientX:q.clientX,clientY:q.clientY,again:true});});}}
function v3HoverPickRun(){{const ev=v3PickQ;if(!ev)return;const hit=ev.hit;v3PickQ=null;if(!v3PickHeld()||!modal.hidden||v3.drag||v3.mstroke||!v3.on||!v3.hover)return;v3PickApply(hit,ev,false);}}
/* (0.98.4) sample size (prefs.pickSize: 1, 3, 5, 11, 31 texels, averaged) and masks: on a mask the grey value is picked */
function v3SampleAt(t,x,y){const n=Math.max(1,+prefs.pickSize||1),h=n>>1,x0=clamp(x-h,0,t.w-1),y0=clamp(y-h,0,t.h-1),w=Math.min(n,t.w-x0),hh=Math.min(n,t.h-y0),d=captureRegionNow(t,x0,y0,w,hh).data;
  const L=t.depth===16?h2fLut():null;let r=0,g=0,b=0,a=0;
  for(let i=0;i<w*hh;i++){const k=i*4;const R=L?L[d[k]]:d[k]/255,G=L?L[d[k+1]]:d[k+1]/255,B=L?L[d[k+2]]:d[k+2]/255,A=L?L[d[k+3]]:d[k+3]/255;r+=R;g+=G;b+=B;a+=A;}
  if(a<.02*w*hh)return null;return [r/a,g/a,b/a].map(v=>clamp(v,0,1));}
function v3PickColour(hit,e){const p=v3PickFast(hit,e);if(!p)return null;const act=typeof doc!=='undefined'&&doc.active;
  let t,mask=false;if(act&&act.editMask&&act.mask&&act.mask.target){t=act.mask.target;mask=true;}
  else t=ui.mode==='p3d'&&typeof p3SetTex==='function'?p3SetTex(p.set,'base'):v3.tex.base;if(!t)return null;
  const x=clamp(Math.floor(p.uv[0]*t.w),0,t.w-1),y=clamp(Math.floor(p.uv[1]*t.h),0,t.h-1);
  if(mask){const d=captureRegionNow(t,x,y,1,1).data;const L=t.depth===16?h2fLut():null;const v=L?L[d[3]||d[0]]:(d[3]||d[0])/255;return [v,v,v];}
  return v3SampleAt(t,x,y);}
function v3PickApply(hit,e,recent){const c=v3PickColour(hit,e);if(!c)return;if(toHex(c)!==toHex(ui.fg)){setFG(c);if(recent&&typeof pushRecent==='function')pushRecent(c);}}
/* (0.98.4) the colour that a click would pick, shown in a small swatch beside the pointer while the pick key is held */
function v3PickPreview(hit,e){let d=document.getElementById('pickPrev');if(!d){d=document.createElement('div');d.id='pickPrev';document.body.appendChild(d);}
  const c=v3PickColour(hit,e);if(!c){d.hidden=true;return;}d.hidden=false;d.style.background=toHex(c);d.style.left=(e.clientX+18)+'px';d.style.top=(e.clientY+18)+'px';}
function v3PickPreviewOff(){const d=document.getElementById('pickPrev');if(d)d.hidden=true;}
/* Alt + click (not drag) picks once; Preferences can bring the old pick-while-hovering back */
function v3PickOnce(hit,e){if(prefs.altPick===false||sel3.armed||['bake','convert'].includes(ui.mode)||['heal','clone'].includes(ui.tool)||!v3.on)return;v3PickApply(hit,e,true);}
/* (0.96.5) the Eyedropper tool on the model: the colour of the set's base colour under the pointer */
function v3ToolPick(hit,e){v3PickApply(hit,e,true);}
/* ---- mirror and radial painting on the model ----
   Mirrors across X, Y and/or Z planes (each can be moved off centre, snapping to the centre and to steps), and
   radial copies around an axis. The copies are matrices: every texel also takes the brush where its mirror image is. */
const mir3=Object.assign({x:false,y:false,z:false,off:[0,0,0],radial:0,axis:'y',snap:true,show:true,cursors:true},(()=>{try{return JSON.parse(localStorage.getItem('gs.mir3d')||'{}');}catch(e){return {};}})());
function mir3Save(){mir3RadSync();try{localStorage.setItem('gs.mir3d',JSON.stringify(mir3));}catch(e){}v3.dirty=true;requestRender();}
const mir3On=()=>ui.mode!=='bake'&&(mir3.x||mir3.y||mir3.z||mir3.radial>1);/* (0.96.9, Kenn) no symmetry for skew painting in the Bake tab */
function mir3Mats(){const I=()=>{const m=m4();m[0]=m[5]=m[10]=m[15]=1;return m;};let L=[I()];if(ui.mode==='bake')return L;const o=mir3.off;
  ['x','y','z'].forEach((a,i)=>{if(!mir3[a])return;const R=I();R[i*5]=-1;R[12+i]=2*o[i];L=L.concat(L.map(M=>m4mul(R,M)));});
  const n=mir3.radial|0;if(n>1){const ax=['x','y','z'].indexOf(mir3.axis),out=[];
    for(let k=0;k<n;k++){const a=2*Math.PI*k/n,c=Math.cos(a),sn=Math.sin(a),R=I(),u=(ax+1)%3,v=(ax+2)%3;
      R[u*4+u]=c;R[v*4+u]=-sn;R[u*4+v]=sn;R[v*4+v]=c;/* rotate about the axis through the centre point */
      const T1=I(),T2=I();for(let j=0;j<3;j++){T1[12+j]=o[j];T2[12+j]=-o[j];}const Rk=m4mul(T1,m4mul(R,T2));for(const M of L)out.push(m4mul(Rk,M));}L=out;}
  return L.slice(0,32);}
/* the mirror planes on the model, as outlines */
let mir3VB=null;
function mir3GuidePoints(r){const o=mir3.off,pts=[];
  ['x','y','z'].forEach((a,i)=>{if(!mir3[a])return;const u=(i+1)%3,v=(i+2)%3,c=[[-r,-r],[r,-r],[r,r],[-r,r]];
    for(let k=0;k<4;k++){const A=c[k],B=c[(k+1)%4];for(const P of [A,B]){const p=[0,0,0];p[i]=o[i];p[u]=P[0];p[v]=P[1];pts.push(...p);}}
    for(const P of [[0,-r],[0,r],[-r,0],[r,0]]){const p=[0,0,0];p[i]=o[i];p[u]=P[0];p[v]=P[1];pts.push(...p);}});
  if(mir3.radial>1){const ax=['x','y','z'].indexOf(mir3.axis),u=(ax+1)%3,v=(ax+2)%3,n=mir3.radial|0;
    const point=(a)=>{const p=o.slice();p[u]+=Math.cos(a)*r;p[v]+=Math.sin(a)*r;return p;};
    const lo=o.slice(),hi=o.slice();lo[ax]-=r;hi[ax]+=r;pts.push(...lo,...hi);
    for(let k=0;k<n;k++)pts.push(...o,...point(k*2*Math.PI/n));
    for(let k=0;k<64;k++)pts.push(...point(k*2*Math.PI/64),...point((k+1)*2*Math.PI/64));}
  return pts;}
function drawMir3(VP){if(!mir3.show||!mir3On()||!v3.mesh)return;const pts=mir3GuidePoints((v3.mesh.radius||1.2)*1.15);
  if(!pts.length)return;if(!mir3VB){mir3VB={vao:gl.createVertexArray(),vb:gl.createBuffer()};}
  gl.bindVertexArray(mir3VB.vao);gl.bindBuffer(gl.ARRAY_BUFFER,mir3VB.vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(pts),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0);
  for(const a of [1,2,3])gl.disableVertexAttribArray(a);gl.vertexAttrib3f(1,0,1,0);gl.vertexAttrib2f(2,0,0);gl.vertexAttrib4f(3,1,0,0,1);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  useProg(P3.line,{uVP:{m4:VP},uUVs:1,uH:dummy,uDisp:0,uUseH:false,uCol:[.35,.8,1,.4]});gl.drawArrays(gl.LINES,0,pts.length/3);
  gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(vao);}
/* Surface cursor copies share painting's projection and visibility test. One GPU pass
   draws all copies; hovering does not synchronously read pixels back to the CPU. */
let mir3CursorHover=null,mir3CursorGPU=null,mir3CursorDepth=null;
function mir3CursorMove(hit,e){const active=e&&v3.paintOn&&MESH_TOOLS.includes(ui.tool)&&!sel3.armed&&!e.altKey&&!v3PickHeld(e)&&!v3.drag;
  const r=active&&hit.getBoundingClientRect();mir3CursorHover=active?{hit,x:(e.clientX-r.left)/r.width,y:1-(e.clientY-r.top)/r.height}:null;
  if(mir3.cursors&&mir3On()){v3.dirty=true;requestRender();}}
const FS_MIR3CURSOR=`in vec3 vP; in vec3 vN; in vec2 vT; in vec4 vTan;
uniform mat4 uLookupVP; uniform mat4 uCopies[32]; uniform int uCopyCount;
uniform sampler2D uCursorDepth; uniform vec3 uCamP; uniform vec2 uCursorCentre;
uniform vec2 uCursorScreen; uniform float uCursorRadius; uniform float uCursorEdge;
void main(){float a=0.0;for(int i=1;i<32;i++){if(i>=uCopyCount)break;
 vec3 q=(uCopies[i]*vec4(vP,1.0)).xyz;vec4 c=uLookupVP*vec4(q,1.0);if(c.w<=1e-6)continue;
 vec2 s=c.xy/c.w*.5+.5;if(any(lessThan(s,vec2(0)))||any(greaterThan(s,vec2(1))))continue;
 float d=abs(length((s-uCursorCentre)*uCursorScreen)-uCursorRadius);if(d>uCursorEdge*1.65)continue;
 ivec2 ds=textureSize(uCursorDepth,0);float z=texelFetch(uCursorDepth,clamp(ivec2(s*vec2(ds)),ivec2(0),ds-1),0).r;
 if(z<=0.0||length(q-uCamP)>z*1.006+.004)continue;
 vec3 nq=mat3(uCopies[i])*vN;float facing=abs(dot(normalize(nq),normalize(uCamP-q)));
 a=max(a,(1.0-smoothstep(uCursorEdge*.65,uCursorEdge*1.65,d))*smoothstep(.04,.22,facing));}
 if(a<.01)discard;o=vec4(.35,.8,1.0,a*.95);}`;
function drawMir3Cursors(F,common){const hover=mir3CursorHover,g=v3.gpu;
  if(!hover||!hover.hit.isConnected||!mir3.cursors||!mir3On()||!v3.paintOn||!MESH_TOOLS.includes(ui.tool)||v3.drag||!g||v3.mesh?.noUV)return;
  const r=hover.hit.getBoundingClientRect();if(!r.width||!r.height)return;
  if(!mir3CursorGPU)mir3CursorGPU=prog3(VS_3DD,FS_MIR3CURSOR);
  let D=mir3CursorDepth;if(!D||D.w!==F.w||D.h!==F.h){if(D){gl.deleteTexture(D.tex);gl.deleteFramebuffer(D.fb);gl.deleteRenderbuffer(D.rb);}
    D=mir3CursorDepth={w:F.w,h:F.h,tex:gl.createTexture(),fb:gl.createFramebuffer(),rb:gl.createRenderbuffer()};
    gl.bindTexture(gl.TEXTURE_2D,D.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,D.w,D.h,0,gl.RGBA,gl.FLOAT,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER,D.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,D.tex,0);
    gl.bindRenderbuffer(gl.RENDERBUFFER,D.rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,D.w,D.h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,D.rb);}
  const {VP,eye}=v3ViewProj(F.w,F.h),depthU={...common,uVP:{m4:VP},uCamP:eye};
  const key=[g,...VP,common.uUVs,common.uH,common.uDisp,common.uUseH,...(common.uUseH&&common.uDisp?[v3Work.copies,v3Work.partialCopies]:[])];/* (0.94.10) painted colour cannot move the surface: redo the depth only when displacement is on */
  if(!D.key||key.some((x,i)=>x!==D.key[i])){D.key=key;
  gl.bindFramebuffer(gl.FRAMEBUFFER,D.fb);gl.viewport(0,0,D.w,D.h);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(g.vao);
  useProg(p3p().depth,depthU);gl.drawElements(gl.TRIANGLES,g.count,gl.UNSIGNED_INT,0);}
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.bindVertexArray(g.vao);
  gl.bindFramebuffer(gl.FRAMEBUFFER,F.ms);gl.viewport(0,0,F.w,F.h);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  const copies=mir3Mats(),matrices=new Float32Array(copies.length*16);copies.forEach((m,i)=>matrices.set(m,i*16));
  useProg(mir3CursorGPU,{...common,uLookupVP:{m4:VP},'uCopies[0]':{m4:matrices},uCopyCount:{int:copies.length},uCursorDepth:D.tex,uCamP:eye,
    uCursorCentre:[hover.x,hover.y],uCursorScreen:[F.w,F.h],uCursorRadius:Math.max(3,brush.size*meshBrushScale(r.height))*F.h/r.height/2,uCursorEdge:Math.max(.75,F.h/r.height)});
  const R=ui.mode==='p3d'?p3Range():{start:0,count:g.count/3};gl.drawElements(gl.TRIANGLES,R.count*3,gl.UNSIGNED_INT,R.start*12);
  gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(vao);}
/* the Mirror section (3D Paint panel, and the 3D view's settings in Paint) */
function mir3Box(noAxes){const box=el('div',{class:'dlg-grid',id:'mir3Box'}),redo=()=>{const n=mir3Box(noAxes);box.replaceWith(n);if(noAxes)mir3BarSync();};
  const tg=(k,l)=>el('button',{class:'optchip'+(mir3[k]?' on':''),id:'mir3_'+k,'aria-pressed':String(!!mir3[k]),text:l,onclick:()=>{mir3[k]=!mir3[k];mir3Save();redo();}});
  if(!noAxes)box.append(el('div',{class:'chips'},tg('x','Mirror X'),tg('y','Mirror Y'),tg('z','Mirror Z')));
  const snapV=v=>{if(Math.abs(v)<.025)return 0;return mir3.snap?Math.round(v/.05)*.05:v;};
  ['x','y','z'].forEach((a,i)=>{if(!mir3[a]&&!(mir3.radial>1))return;box.append(makeSlider({id:'mir3o_'+a,label:a.toUpperCase()+' plane',min:-1.2,max:1.2,step:.005,value:mir3.off[i],fmt:v=>v===0?'centre':(v>0?'+':'')+v.toFixed(2),
    onInput:v=>{mir3.off[i]=snapV(v);mir3Save();},onChange:()=>redo()}).el);});
  box.append(makeSlider({id:'mir3r',label:'Radial copies',min:1,max:16,step:1,value:Math.max(1,mir3.radial),fmt:v=>v<2?'off':v+'×',onInput:v=>{mir3.radial=v<2?0:v;mir3Save();},onChange:()=>redo()}).el);
  if(mir3.radial>1)box.append(seg([['x','Around X'],['y','Around Y'],['z','Around Z']],mir3.axis,v=>{mir3.axis=v;mir3Save();redo();},'Radial axis'));
  box.append(el('div',{class:'chips'},chk('mir3Snap','Snap planes',!!mir3.snap,v=>{mir3.snap=v;mir3Save();}),chk('mir3Show','Show guides',!!mir3.show,v=>{mir3.show=v;mir3Save();}),chk('mir3Cursors','Show copy cursors',!!mir3.cursors,v=>{mir3.cursors=v;mir3Save();}),
    el('button',{class:'btn sm',text:'Centre',onclick:()=>{mir3.off=[0,0,0];mir3Save();redo();}})));
  return box;}

/* 3D Paint: the mirror sits in the 3D view's top bar (X, Y, Z, radial copies; ▾ opens the planes and snapping) */
function mir3Bar(){const wrap=el('span',{class:'v3mir',id:'v3Mir'}),pop=el('div',{class:'v3set v3mirpop',id:'v3MirPop',hidden:true});
  const tg=(k,l)=>el('button',{class:'btn sm'+(mir3[k]?' on':''),id:'mir3_'+k,'aria-pressed':String(!!mir3[k]),text:l,title:'Mirror painting across the '+k.toUpperCase()+' plane',onclick:()=>{mir3[k]=!mir3[k];mir3Save();mir3BarSync();}});
  const rad=el('select',{id:'mir3Rad',class:mir3.radial>1?'on':'','aria-label':'Radial copies',title:'Radial painting: copies around an axis'},el('option',{value:0,text:'Radial off'}),...Array.from({length:15},(_,i)=>i+2).map(n=>el('option',{value:n,text:n+'× radial · '+mir3.axis.toUpperCase()})));
  rad.value=String(mir3.radial>1?mir3.radial:0);rad.onchange=()=>{mir3.radial=+rad.value;mir3Save();mir3BarSync();};
  const more=el('button',{class:'btn sm',id:'mir3More',text:'▾',title:'Mirror planes, radial axis and snapping','aria-expanded':'false',onclick:()=>{pop.hidden=!pop.hidden;more.setAttribute('aria-expanded',String(!pop.hidden));if(!pop.hidden){const bar=wrap.closest('.v3bar');if(bar)pop.style.top=(bar.offsetTop+bar.offsetHeight+6)+'px';const r=wrap.getBoundingClientRect(),pr=(bar||wrap).parentNode.getBoundingClientRect();pop.style.left=Math.max(8,r.left-pr.left)+'px';}if(!pop.hidden)pop.replaceChildren(el('div',{class:'sub',text:'Mirror'}),...[document.getElementById('mir3Rad')].filter(Boolean),mir3Box(true));}});
  /* (0.97.11, Kenn) the radial choice moved into the ▾ pop-up: the bar keeps Mirror X Y Z */
  pop.append(el('div',{class:'sub',text:'Mirror'}),rad);
  wrap.append(el('span',{class:'v3lab',text:'Mirror'}),tg('x','X'),tg('y','Y'),tg('z','Z'),more);return {wrap,pop};}
function mir3RadSync(){const r=document.getElementById('mir3Rad');if(!r)return;const on=mir3.radial>1;r.value=String(on?mir3.radial:0);r.classList.toggle('on',on);r.title=on?mir3.radial+' radial copies around '+mir3.axis.toUpperCase():'Radial symmetry off';r.setAttribute('aria-label',r.title);for(const opt of r.options)if(+opt.value>1)opt.textContent=opt.value+'× radial · '+mir3.axis.toUpperCase();}
function mir3BarSync(){mir3RadSync();for(const k of ['x','y','z']){const b=document.getElementById('mir3_'+k);if(b){b.classList.toggle('on',!!mir3[k]);b.setAttribute('aria-pressed',String(!!mir3[k]));}}
  const r=document.getElementById('mir3Rad');if(r)r.value=String(mir3.radial>1?mir3.radial:0);const p=document.getElementById('v3MirPop');if(p&&!p.hidden&&!p.contains(document.activeElement))p.replaceChildren(el('div',{class:'sub',text:'Mirror'}),...[r].filter(Boolean),mir3Box(true));
  v3.dirty=true;requestRender();}

/* ---- stencils (projection painting): a picture over the 3D view ----
   Mask: the brush paints only where the picture is light. Colour: the brush paints the picture's own colours.
   Hold S over the view: S+left-drag turns it, S+right-drag scales it, S+middle-drag moves it (like Substance Painter).
   Its place is kept relative to the view: centre (0..1 from the top left), height as a share of the view's height. */
const st3={img:null,name:'',mode:'mask',x:.5,y:.5,scale:.6,rot:0,show:.35,tile:false,invert:false,sKey:false,list:[]};
function st3Uniforms(w,h){if(!st3.img||st3.mode==='off'||st3.nKey)return {uSt:{int:0},uStT:dummy,uStC:[0,0],uStHalf:[1,1],uStRot:0,uScr:[w,h],uStTile:{int:0},uStInv:{int:0}};
  const S=st3.scale*h,a=st3.img.w/st3.img.h;return {uSt:{int:st3.mode==='colour'?2:1},uStT:st3.img.tex,uStC:[st3.x*w,(1-st3.y)*h],uStHalf:[S*a/2,S/2],uStRot:st3.rot*Math.PI/180,uScr:[w,h],uStTile:{int:st3.tile?1:0},uStInv:{int:st3.invert?1:0}};}
/* the picture shown over the view (a plain canvas, so it costs the GPU nothing) */
function st3Overlay(){const hit=document.getElementById('v3Hit');let c=st3.el;
  if(!hit||!st3.img||st3.mode==='off'||!st3.show){if(c)c.hidden=true;return;}
  if(!c||!c.isConnected){c=st3.el=el('canvas',{class:'v3stencil','aria-hidden':'true'});hit.parentNode.insertBefore(c,hit.nextSibling);st3.drawn=null;}
  if(st3.drawn!==st3.img){const w=Math.min(1024,st3.img.w),h=Math.round(w*st3.img.h/st3.img.w);c.width=w;c.height=h;const d=captureRegionNow(st3.img,0,0,st3.img.w,st3.img.h).data,src=document.createElement('canvas');src.width=st3.img.w;src.height=st3.img.h;
    const id=src.getContext('2d').createImageData(st3.img.w,st3.img.h);for(let i=0;i<d.length;i+=4){const a=d[i+3]||1;id.data[i]=d[i]*255/a;id.data[i+1]=d[i+1]*255/a;id.data[i+2]=d[i+2]*255/a;id.data[i+3]=d[i+3];}
    const sx=src.getContext('2d');sx.putImageData(id,0,0);const x=c.getContext('2d');x.clearRect(0,0,w,h);x.drawImage(src,0,0,w,h);st3.drawn=st3.img;}
  const r=hit.getBoundingClientRect(),pr=hit.parentNode.getBoundingClientRect(),S=st3.scale*r.height,a=st3.img.w/st3.img.h;
  c.hidden=false;c.style.width=S*a+'px';c.style.height=S+'px';c.style.opacity=String(st3.show);c.style.filter=st3.invert?'invert(1)':'';
  c.style.transform='translate('+(r.left-pr.left+st3.x*r.width-S*a/2)+'px,'+(r.top-pr.top+st3.y*r.height-S/2)+'px) rotate('+st3.rot+'deg)';}
async function st3Load(file){let t;try{t=await fileTarget(file);}catch(e){toast('Could not read '+file.name+': '+(e.message||e));return;}setWrap(t,true);st3Use(t,file.name);}
function st3Use(t,name){st3.want=false;if(st3.img&&!st3.list.some(s=>s.t===st3.img))disposeTarget(st3.img);st3.img=t;st3.name=name;if(!st3.list.some(s=>s.t===t))st3.list.unshift({t,name});st3.list=st3.list.slice(0,12);
  if(st3.mode==='off')st3.mode='mask';st3Overlay();if(typeof buildP3Panel==='function'&&ui.mode==='p3d')buildP3Panel();}
function st3Clear(){st3.img=null;st3.name='';st3Overlay();if(ui.mode==='p3d')buildP3Panel();}
/* built-in stencils, drawn once */
function st3Builtin(kind){const N=512,c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,N,N);x.fillStyle='#fff';x.strokeStyle='#fff';let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  if(kind==='dots'){for(let j=0;j<8;j++)for(let i=0;i<8;i++){x.beginPath();x.arc(32+i*64,32+j*64,20,0,7);x.fill();}}
  else if(kind==='stripes'){x.save();x.translate(N/2,N/2);x.rotate(Math.PI/4);for(let i=-N;i<N;i+=48)x.fillRect(i,-N,24,2*N);x.restore();}
  else if(kind==='scratches'){x.lineCap='round';for(let i=0;i<70;i++){x.lineWidth=.6+rnd()*2.2;x.globalAlpha=.4+rnd()*.6;const a=rnd()*Math.PI,l=40+rnd()*200,px=rnd()*N,py=rnd()*N;x.beginPath();x.moveTo(px,py);x.quadraticCurveTo(px+Math.cos(a)*l/2+rnd()*20,py+Math.sin(a)*l/2,px+Math.cos(a)*l,py+Math.sin(a)*l);x.stroke();}}
  else{/* grunge: blotches over noise */const id=x.getImageData(0,0,N,N);for(let i=0;i<id.data.length;i+=4){const v=rnd()<.5?rnd()*90:0;id.data[i]=id.data[i+1]=id.data[i+2]=v;}x.putImageData(id,0,0);
    for(let i=0;i<260;i++){x.globalAlpha=.08+rnd()*.35;x.beginPath();x.arc(rnd()*N,rnd()*N,4+rnd()*46,0,7);x.fill();}}
  const tex=uploadStraight({el:c,w:N,h:N}),t=makeTarget(N,N,8,true);premultInto(t,tex,[0,0],null);gl.deleteTexture(tex);return t;}
const ST3_BUILTIN=[['grunge','Grunge'],['scratches','Scratches'],['dots','Dots'],['stripes','Stripes']];
function st3Box(){const box=el('div',{class:'dlg-grid',id:'st3Box'});
  const tiles=el('div',{class:'st3tiles'},...ST3_BUILTIN.map(([k,l])=>el('button',{class:'btn sm'+(st3.name===l?' on':''),text:l,id:'st3_'+k,onclick:()=>{const f=st3.list.find(s=>s.name===l);st3Use(f?f.t:st3Builtin(k),l);}})),
    ...st3.list.filter(s=>!ST3_BUILTIN.some(b=>b[1]===s.name)).map(s=>el('button',{class:'btn sm'+(st3.img===s.t?' on':''),text:s.name,title:s.name,onclick:()=>st3Use(s.t,s.name)})),
    el('button',{class:'btn sm',text:'Load image…',id:'st3Load',onclick:async()=>{const fs=await pickFiles('image/*',false,'Images',['png','jpg','jpeg','webp','tga','tif','tiff','bmp','psd','exr']);if(fs[0])st3Load(fs[0]);}}));
  box.append(tiles);
  if(st3.img){box.append(seg([['mask','Mask'],['colour','Colour'],['off','Off']],st3.mode,v=>{st3.mode=v;st3Overlay();buildP3Panel();},'Stencil mode'),
    el('p',{class:'note',text:st3.mode==='colour'?'The brush paints the picture’s own colours onto the model.':'The brush paints only where the picture is light.'}),
    makeSlider({id:'st3Show',label:'Show',min:0,max:1,step:.05,value:st3.show,fmt:pct,onInput:v=>{st3.show=v;st3Overlay();}}).el,
    makeSlider({id:'st3Scale',label:'Size',min:.05,max:4,numericMax:20,step:.01,value:st3.scale,fmt:pct,onInput:v=>{st3.scale=v;st3Overlay();}}).el,
    makeSlider({id:'st3Rot',label:'Angle',min:-180,max:180,step:1,value:st3.rot,fmt:v=>v+'°',onInput:v=>{st3.rot=v;st3Overlay();}}).el,
    el('div',{class:'chips'},chk('st3Inv','Invert (X)',st3.invert,v=>{st3.invert=v;st3Overlay();}),chk('st3Tile','Repeat',st3.tile,v=>{st3.tile=v;}),el('button',{class:'btn sm',text:'Centre',onclick:()=>{Object.assign(st3,{x:.5,y:.5,rot:0});st3Overlay();buildP3Panel();}}),el('button',{class:'btn sm',text:'Remove',onclick:st3Clear})),
    el('p',{class:'note',text:'Hold Shift+S over the view: left-drag turns the stencil, right-drag scales it, middle-drag moves it. S selects Smudge.'}));}
  return box;}
/* (0.37.1, Kenn) Stencils are a switch in the Brushes panel: tick it, then drop a picture on it (or load one) */
function stBrushRender(){const b=document.getElementById('stBrush');if(!b)return;b.hidden=ui.mode!=='p3d';if(b.hidden)return;
  const on=!!st3.img&&st3.mode!=='off';
  const tick=chk('stUse','Use a stencil',on,v=>{if(v){if(st3.img){st3.mode=st3.mode==='off'?'mask':st3.mode;st3Overlay();}else{st3.want=true;}}else{st3.mode='off';st3Overlay();}stBrushRender();});
  b.replaceChildren(tick);
  if(on||st3.want){const drop=el('div',{class:'stdrop',id:'stDrop',tabindex:'0',role:'button','aria-label':'Drop a picture here or press Enter to choose one'},el('span',{text:st3.img?'Drop another picture here, or click to choose':'Drop a picture here, or click to choose'}));
    const pick=async()=>{const fs=await pickFiles('image/*',false,'Images',['png','jpg','jpeg','webp','tga','tif','tiff','bmp','psd','exr']);if(fs[0])st3Load(fs[0]);};
    drop.addEventListener('click',pick);drop.addEventListener('keydown',e=>{if(e.key==='Enter')pick();});
    drop.addEventListener('dragover',e=>{e.preventDefault();drop.classList.add('over');});drop.addEventListener('dragleave',()=>drop.classList.remove('over'));
    drop.addEventListener('drop',e=>{e.preventDefault();drop.classList.remove('over');const f=[...(e.dataTransfer&&e.dataTransfer.files||[])].find(f=>/^image\//.test(f.type)||/\.(png|jpe?g|webp|tga|tiff?|bmp|psd|exr)$/i.test(f.name));if(f)st3Load(f);});
    b.append(drop,st3Box());}}
/* Shift+S moves the stencil; S remains the Smudge tool shortcut. */
window.addEventListener('keydown',e=>{if((e.key==='s'||e.key==='S')&&e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&st3.img&&v3.on&&v3.hover&&!isTypingTarget(e.target)){e.preventDefault();e.stopImmediatePropagation();st3.sKey=true;}},true);
window.addEventListener('keyup',e=>{if(e.key==='s'||e.key==='S')st3.sKey=false;},true);
/* X over the 3D view with a stencil: swap black and white (elsewhere X still swaps the colours) */
function st3Invert(){st3.invert=!st3.invert;st3Overlay();const c=document.getElementById('st3Inv');if(c)c.checked=st3.invert;toast(st3.invert?'Stencil inverted.':'Stencil back to normal.');}
window.addEventListener('keydown',e=>{if((e.key==='x'||e.key==='X')&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&st3.img&&st3.mode!=='off'&&v3.on&&v3.hover&&!isTypingTarget(e.target)){e.preventDefault();e.stopImmediatePropagation();st3Invert();}},true);
function st3Drag(d,e,hit){const r=hit.getBoundingClientRect(),dx=e.clientX-d.x,dy=e.clientY-d.y;
  if(d.how==='stmove'){st3.x+=dx/r.width;st3.y+=dy/r.height;}
  else if(d.how==='stscale')st3.scale=clamp(st3.scale*Math.exp((dx-dy)*.005),.02,8);
  else{const cx=r.left+st3.x*r.width,cy=r.top+st3.y*r.height,a0=Math.atan2(d.y-cy,d.x-cx),a1=Math.atan2(e.clientY-cy,e.clientX-cx);st3.rot=((st3.rot+(a1-a0)*180/Math.PI+540)%360)-180;if(e.shiftKey)st3.rot=Math.round(st3.rot/90)*90;}
  st3Overlay();}


function meshBackfaceControl(id){const control=chk(id,'Paint back faces',v3s().noBack===false,on=>{
  v3s().noBack=!on;for(const root of [document,...(v3.pop?[v3.pop.win.document]:[])])for(const input of root.querySelectorAll('[data-backface-paint]'))input.checked=on;
  v3.dirty=true;requestRender(true);
});control.querySelector('input').setAttribute('data-backface-paint','');return control;}
/* ---- (0.95.5, Kenn: Painter's Projection section) how the 3D brush lands on the model ----
   Alignment: Tangent | Wrap (follows the surface, reaches just behind raised edges), Camera (flat from the view, only what is seen),
   UV (stamps straight onto the texture). Backface culling: surfaces turned away from you by more than the angle take no paint.
   Size Space: Object (the brush keeps its size on the model as you zoom), Viewport (screen pixels), Texture (texture pixels). */
/* (0.96.6, Kenn's defaults) UV alignment, backface culling on at 90°, object size space */
const PROJ_DEF={paintAlign:'wrap',surfWrap:true,noBack:true,cullAngle:90,cullSoft:.45,sizeSpace:'object'};
function projectionBox(){const s=v3s(),box=el('div',{class:'dlg-grid projbox',id:'p3Proj'});
  const redo=()=>{const n=projectionBox();box.replaceWith(n);for(const root of [document,...(v3.pop?[v3.pop.win.document]:[])])for(const input of root.querySelectorAll('[data-backface-paint]'))input.checked=s.noBack===false;v3.dirty=true;requestRender(true);refreshCursor();};
  const sel=(id,label,opts,val,on,title)=>{const x=el('select',{id,'aria-label':label,title:title||''},...opts.map(([v,t])=>el('option',{value:v,text:t})));x.value=val;x.onchange=()=>on(x.value);return el('label',{class:'hpsel'},el('span',{text:label}),x);};
  const head=el('div',{class:'sub projhead'},el('span',{text:'Projection'}),el('button',{class:'btn sm',type:'button',id:'projReset',title:'Back to the defaults','aria-label':'Reset projection',text:'↺',onclick:()=>{Object.assign(s,PROJ_DEF);redo();}}));
  const align=sel('projAlign','Alignment',[['wrap','Tangent | Wrap'],['camera','Camera'],['uv','UV']],s.paintAlign||'wrap',v=>{s.paintAlign=v;delete s.userAlign;redo();},'How the brush lands on the model');
  const on=s.noBack!==false,cull=el('button',{class:'btn sm'+(on?' on':''),type:'button',id:'projCull','aria-pressed':String(on),text:on?'On':'Off',title:'Backface culling: no paint on surfaces turned away from you',onclick:()=>{s.noBack=!on;redo();}});
  const ang=makeSlider({id:'projCullAng',label:'Angle',min:1,max:90,step:1,value:s.cullAngle??90,def:90,fmt:v=>Math.round(v)+'°',onInput:v=>{s.cullAngle=v;v3.dirty=true;}}).el;if(!on)ang.classList.add('dim');
  const soft=makeSlider({id:'projCullSoft',label:'Edge falloff',min:0,max:1,step:.01,value:s.cullSoft??.45,def:.45,fmt:pct,onInput:v=>{s.cullSoft=v;v3.dirty=true;}}).el;if(!on)soft.classList.add('dim');soft.title='How gradually the paint thins out as the surface turns away from you (0 = a hard edge)';
  const size=sel('projSize','Size Space',[['object','Object'],['viewport','Viewport'],['texture','Texture']],s.sizeSpace||'object',v=>{s.sizeSpace=v;redo();},'What the brush size is measured in');
  const a=s.paintAlign||'wrap',sz=s.sizeSpace||'object';
  const note=el('p',{class:'note',text:(a==='wrap'?'Tangent | Wrap follows the surface, even just behind a raised edge.':a==='camera'?'Camera projects the stroke flat from the view and only paints what you can see.':'UV stamps the brush straight onto the texture where you point; a seam starts a new stroke.')+
    ' Culling: surfaces turned away by more than the angle take no paint (90° = only those facing away). '+(sz==='object'?'Object: the brush keeps its size on the model as you zoom.':sz==='viewport'?'Viewport: the size is in screen pixels.':'Texture: the size is in texture pixels.')});
  const surf=a==='wrap'?el('div',{class:'frow'},el('span',{text:'Surface brush'}),(()=>{const k=s.surfWrap!==false,b=el('button',{class:'btn sm'+(k?' on':''),type:'button',id:'projSurf','aria-pressed':String(k),text:k?'On':'Off',title:'The brush is measured on the model itself: one size everywhere, round on the surface, over seams and round edges, and onto walls the camera cannot see. Off = the camera projection.',onclick:()=>{s.surfWrap=!k;redo();}});return b;})()):null;
  const keep=a==='wrap'?el('div',{class:'frow'},el('span',{text:'Keep the brush round'}),(()=>{const k=s.wrapKeep!==false,b=el('button',{class:'btn sm'+(k?' on':''),type:'button',id:'projKeep','aria-pressed':String(k),text:k?'On':'Off',title:'On a surface that leans away from you the brush is squeezed on screen, so it stays round on the model instead of stretching (like Painter)',onclick:()=>{s.wrapKeep=!k;redo();}});return b;})()):null;
  box.append(head,align,el('div',{class:'frow projcull'},el('span',{text:'Backface culling'}),cull,ang),soft,...(surf?[surf]:[]),...(keep?[keep]:[]),size,note);return box;}
