/* 0.98.25: Unity HDRP materials (HDRP/Lit via GouacheAssign.cs), pipeline read from the project, Godot model import uses the Gouache materials */
const {chromium}=require('playwright');
const OLD=__dirname+'/';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();
 await p.addInitScript(()=>{try{localStorage.setItem("gs.p3d",JSON.stringify({size:128,layout:"3d"}));}catch(e){}});
 await p.route('**/*',r=>{const u=r.request().url();
  if(u.includes('pako'))return r.fulfill({path:OLD+'node_modules/pako/dist/pako.min.js',contentType:'text/javascript'});
  if(u.includes('UTIF.js'))return r.fulfill({path:OLD+'node_modules/utif/UTIF.js',contentType:'text/javascript'});
  if(u.includes('ag-psd'))return r.fulfill({path:OLD+'node_modules/ag-psd/dist/bundle.js',contentType:'text/javascript'});
  if(u.startsWith('file:'))return r.continue();return r.abort();});
 const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+e.message+' '+e.stack));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_'))errs.push(m.text());});
 await p.goto('file://'+require('path').resolve(__dirname,'../../dist-web/index.html')+'?debug');await p.waitForTimeout(2500);
 const r=await p.evaluate(async()=>{const G=__gs,o={};const tex={BaseColor:{name:'Head_Face_BaseColor.png'},ORM:{name:'Head_Face_ORM.png'},Normal:{name:'Head_Face_Normal.png'},MaskMap:{name:'Head_Face_MaskMap.png'}};
   const info={'Face skin':{sh:{kind:'skin',p:{}},tex,alpha:false},Eyes:{sh:{kind:'ink',p:{}},tex,alpha:false}};
   G.texCfg.unityRP='hdrp';const u=G.eshFiles('unity','Head',info,1,'Head.fbx');o.unames=u.map(f=>f.name);
   const js=u.find(f=>f.name==='Face_skin.gouache-hdrp.json');o.spec=js?JSON.parse(new TextDecoder().decode(js.data)):null;
   const mm=u.find(f=>f.name==='Head_Face_MaskMap.png.meta');o.maskLinear=mm?/sRGBTexture: 0/.test(new TextDecoder().decode(mm.data)):null;
   o.cs=new TextDecoder().decode(u.find(f=>f.name==='../GouacheAssign.cs').data);o.noShader=!u.some(f=>/\.shader$/.test(f.name));
   G.texCfg.unityRP='urp';o.urp=G.eshFiles('unity','Head',info,1,'Head.fbx').some(f=>f.name==='../GouacheShaded.shader');
   const g=G.eshFiles('godot','Head',info,1,'Head.glb');const im=g.find(f=>f.name==='Head.glb.import');o.gimp=im?new TextDecoder().decode(im.data):null;
   o.gobj=G.eshFiles('godot','Head',info,1,'Head.obj').some(f=>/\.import$/.test(f.name));
   const old='[remap]\n\nimporter="scene"\nimporter_version=1\ntype="PackedScene"\nuid="uid://abc123"\npath="res://.godot/imported/Head.glb-1.scn"\n\n[deps]\n\nsource_file="res://gouache/Head/Head.glb"\n\n[params]\n\nnodes/root_type=""\nmeshes/generate_lods=true\n_subresources={\n"materials": {\n"Old": {\n"use_external/enabled": true\n}\n}\n}\ngltf/naming_version=1\n';
   o.merged=G.eshGodotImportMerge(old,'res://gouache/Head/Head.glb',[['Face skin','res://gouache/Head/Face_skin.tres']]);
   /* pipeline detection from Packages/manifest.json */
   const P=G.platform,keep=[P.isDesktop,P.readFile];P.isDesktop=true;const man={'C:/hd':'{"dependencies":{"com.unity.render-pipelines.high-definition":"17.0.3"}}','C:/u':'{"dependencies":{"com.unity.render-pipelines.universal":"17.0.3"}}','C:/b':'{"dependencies":{"com.unity.ugui":"2.0.0"}}'};
   P.readFile=async f=>{const k=Object.keys(man).find(k=>f.startsWith(k));if(!k)throw new Error('no');return new TextEncoder().encode(man[k]);};
   o.det=[];for(const d of ['C:/hd','C:/u','C:/b']){G.texCfg.unityRPAuto=true;await G.esDetectUnityRP(d,true);o.det.push(G.texCfg.unityRP);}
   G.texCfg.unityRPAuto=false;G.texCfg.unityRP='builtin';await G.esDetectUnityRP('C:/hd',false);o.keep=G.texCfg.unityRP;
   P.isDesktop=keep[0];P.readFile=keep[1];return o;});
 console.log(JSON.stringify({unames:r.unames,spec:r.spec,det:r.det,keep:r.keep}));console.log(r.gimp);console.log(r.merged);
 ok(r.spec&&r.spec.skin===true&&r.spec.maskMap==='Head_Face_MaskMap.png'&&r.spec.name==='Face_skin','HDRP: a material description per set, with its mask map, skin marked');
 ok(r.unames.includes('Eyes.gouache-hdrp.json')&&r.noShader,'HDRP: no Gouache .shader file (HDRP/Lit is used)');
 ok(r.maskLinear===true,'HDRP: mask map imported as linear data');
 ok(/Shader.Find\("HDRP\/Lit"\)/.test(r.cs)&&/gouache-hdrp\.json/.test(r.cs)&&/ValidateMaterial/.test(r.cs)&&/SetDiffusionProfile/.test(r.cs),'GouacheAssign.cs builds HDRP/Lit materials');
 ok(!/\$\{/.test(r.cs)&&(r.cs.match(/\{/g)||[]).length===(r.cs.match(/\}/g)||[]).length,'C# braces balance, no leftover template');
 ok(r.urp,'URP still gets the Gouache shader');
 ok(r.gimp&&/"Face skin": \{\n"use_external\/enabled": true,\n"use_external\/path": "res:\/\/gouache\/Head\/Face_skin.tres"/.test(r.gimp)&&/source_file="res:\/\/gouache\/Head\/Head.glb"/.test(r.gimp),'Godot: the model import uses the Gouache materials');
 ok(!r.gobj,'Godot: no import file for OBJ (it keeps its .mtl)');
 ok(!/\n\}\n\}\ngltf/.test(r.merged)&&(r.merged.match(/\{/g)||[]).length===(r.merged.match(/\}/g)||[]).length&&/uid="uid:\/\/abc123"/.test(r.merged)&&/meshes\/generate_lods=true/.test(r.merged)&&/gltf\/naming_version=1/.test(r.merged)&&!/"Old"/.test(r.merged)&&/Face_skin.tres/.test(r.merged),'Godot: an existing import file keeps its uid and settings');
 ok(JSON.stringify(r.det)==='["hdrp","urp","builtin"]','pipeline read from the project');
 ok(r.keep==='builtin','a pipeline picked by hand for that project is kept');
 ok(!errs.length,'no errors '+errs.slice(0,3).join(' | '));
 await b.close();console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);})();
