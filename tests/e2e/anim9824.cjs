/* 0.98.24: move a layer across frames, seamless loop window, lit sprites (normal maps) */
const {chromium}=require('playwright');
const OLD=__dirname+'/';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();
 await p.route('**/*',r=>{const u=r.request().url();
  if(u.includes('pako'))return r.fulfill({path:OLD+'node_modules/pako/dist/pako.min.js',contentType:'text/javascript'});
  if(u.includes('UTIF.js'))return r.fulfill({path:OLD+'node_modules/utif/UTIF.js',contentType:'text/javascript'});
  if(u.includes('ag-psd'))return r.fulfill({path:OLD+'node_modules/ag-psd/dist/bundle.js',contentType:'text/javascript'});
  if(u.startsWith('file:'))return r.continue();return r.abort();});
 const errs=[];p.on('pageerror',e=>errs.push('PAGEERR '+e.stack));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_'))errs.push(m.text());});
 await p.goto('file://'+require('path').resolve(__dirname,'../../dist-web/index.html')+'?debug');await p.waitForTimeout(2500);
 const W=ms=>p.waitForTimeout(ms||200);
 await p.evaluate(()=>__gs.newDoc(64,64,8,[1,1,1],'a25',false));await W(300);
 await p.click('#modeTabs [data-mode=anim]');await W(300);
 /* a red square, top-left area (image rows 8..20, cols 8..20) on the frame's layer; the frame has no background */
 const put=async(x0,y0,sz,rgb)=>p.evaluate(([x0,y0,sz,rgb])=>{const A=__gs.anim,F=A.frames[A.cur],L=__gs.activeLayer(),w=64,h=64,d=new Uint8ClampedArray(w*h*4);
   for(let y=y0;y<y0+sz;y++)for(let x=x0;x<x0+sz;x++){const i=(y*w+x)*4;d[i]=rgb[0];d[i+1]=rgb[1];d[i+2]=rgb[2];d[i+3]=255;}
   const tex=__gs.uploadStraight({w,h,data:d,bits:8});__gs.premultInto(L.target,tex,[0,0],null);__gs.requestRender(true);},[x0,y0,sz,rgb]);
 const info=await p.evaluate(()=>{const A=__gs.anim,L=__gs.activeLayer();return {n:A.frames.length,par:L&&L.parent===A.frames[A.cur],kids:A.frames[0].children.length};});console.log(JSON.stringify(info));
 await put(8,8,12,[255,0,0]);
 /* centre of the red pixels in a frame (image coords, y down) */
 const centre=i=>p.evaluate(i=>{const c=__gs.frameCanvas(__gs.anim.frames[i]),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let sx=0,sy=0,n=0;
   for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const k=(y*c.width+x)*4;if(d[k+3]>128&&d[k]>128&&d[k+1]<100){sx+=x;sy+=y;n++;}}return n?[sx/n,sy/n,n]:null;},i);
 console.log('start',JSON.stringify(await centre(0)));
 /* the window opens from the Tools menu */
 await p.selectOption('select[aria-label="Frame tools"]','tween');await W(400);
 ok(await p.evaluate(()=>!!document.getElementById('atw_to_x')&&!!document.querySelector('canvas.atwprev')),'move-a-layer window opens from Tools');
 await p.keyboard.press('Escape');await W(200);
 /* move right 30, down 20, frames 1..7 (6 new), steady */
 const r=await p.evaluate(()=>__gs.animTween({layer:__gs.activeLayer(),a:0,b:6,back:false,rep:1,e:'lin',c:[1/3,2/3],pivot:'layer',from:{x:0,y:0,rot:0,scale:100,op:100},to:{x:30,y:20,rot:0,scale:100,op:100}}));await W(400);
 ok(r===true&&await p.evaluate(()=>__gs.anim.frames.length)===7,'adds the frames it needs (7)');
 const c0=await centre(0),c3=await centre(3),c6=await centre(6);console.log(JSON.stringify([c0,c3,c6]));
 ok(c0&&Math.abs(c0[0]-13.5)<1&&Math.abs(c0[1]-13.5)<1,'first frame stays where it was');
 ok(c6&&Math.abs(c6[0]-43.5)<1.2&&Math.abs(c6[1]-33.5)<1.2,'last frame moved right 30 and down 20');
 ok(c3&&Math.abs(c3[0]-28.5)<1.2&&Math.abs(c3[1]-23.5)<1.2,'middle frame half way');
 await p.keyboard.press('Control+z');await W(400);
 ok(await p.evaluate(()=>__gs.anim.frames.length)===1,'undo takes the frames away');
 ok(JSON.stringify(await centre(0))===JSON.stringify(c0),'undo keeps the original');
 /* turn and size: 90 degrees, 50% */
 await p.evaluate(()=>__gs.animTween({layer:__gs.activeLayer(),a:0,b:3,back:true,rep:1,e:'io',c:[1/3,2/3],pivot:'canvas',from:{x:0,y:0,rot:0,scale:100,op:100},to:{x:0,y:0,rot:180,scale:50,op:60}}));await W(400);
 const t2=await centre(2),n0=(await centre(0))[2];console.log('turned',JSON.stringify(t2));
 ok(t2&&Math.abs(t2[0]-41.25)<1.5&&Math.abs(t2[1]-41.25)<1.5,'180° and half size around the canvas middle at the end of the forward part');
 ok(t2[2]<n0*.4,'and half size ('+t2[2]+' of '+n0+' px)');
 ok((await centre(3))&&Math.abs((await centre(3))[0]-13.5)<1,'there and back returns');
 await p.keyboard.press('Control+z');await W(400);
 /* seamless loop: 10 frames, the square moving right 3 px a frame */
 await p.evaluate(()=>__gs.animTween({layer:__gs.activeLayer(),a:0,b:9,back:false,rep:1,e:'lin',c:[1/3,2/3],pivot:'layer',from:{x:0,y:0,rot:0,scale:100,op:100},to:{x:27,y:0,rot:0,scale:100,op:100}}));await W(400);
 const pl=await p.evaluate(()=>__gs.loopPlan(0,9,3,'overlap','lin'));ok(pl.k===3&&pl.list[0].A===7&&pl.list[0].B===0&&pl.drop[0]===7,'overlap plan');
 const pf=await p.evaluate(()=>__gs.loopPlan(0,9,3,'fade','lin'));ok(pf.list.length===3&&pf.list[2].at===9&&pf.list[2].B===0&&pf.list[2].t===.75&&!pf.drop,'fade plan keeps the count');
 await p.selectOption('select[aria-label="Frame tools"]','loopfix');await W(800);
 ok(await p.evaluate(()=>!!document.getElementById('lfMethod')&&/Jump/.test(document.querySelector('.lfmeter').textContent)),'loop window opens with the jump meter');
 const mt=await p.evaluate(()=>document.querySelector('.lfmeter').textContent);console.log(mt);
 const nums=mt.match(/([\d.]+)%/g).map(parseFloat);ok(nums[1]<nums[0],'the jump is smaller after ('+nums.join(' → ')+')');
 await p.selectOption('#lfMethod','fade');await W(300);await p.click('#dlgOk');await W(600);
 ok(await p.evaluate(()=>__gs.anim.frames.length)===10,'fade keeps 10 frames');
 ok(await p.evaluate(()=>__gs.anim.frames[9].children.some(c=>c.name==='Loop blend')),'blended frame has a Loop blend layer');
 await p.keyboard.press('Control+z');await W(400);
 await p.evaluate(()=>__gs.loopFix({k:3,method:'overlap',e:'lin',keep:true,range:[0,9]}));await W(400);
 ok(await p.evaluate(()=>__gs.anim.frames.length)===7,'overlap removes 3 frames');
 ok(await p.evaluate(()=>{const F=__gs.anim.frames[0];return F.children.some(c=>c.type==='group'&&c.name==='Before loop blend'&&!c.visible);}),'old layers kept in a hidden folder');
 await p.keyboard.press('Control+z');await W(400);
 /* lit sprites: a disc, its normal map */
 const N=await p.evaluate(()=>{const A=__gs.anim;A.cur=0;const L=__gs.activeLayer(),w=64,h=64,d=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(Math.hypot(x-32,y-32)<20){const i=(y*w+x)*4;d[i]=d[i+1]=d[i+2]=200;d[i+3]=255;}
   const F=__gs.newFrameForTest?null:null;const tex=__gs.uploadStraight({w,h,data:d,bits:8});const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').putImageData(new ImageData(d,w,h),0,0);
   const s=Object.assign(__gs.litSet(),{edge:8,round:1,detail:0,soft:0,dx:false}),n=__gs.litNormalCanvas(null,s,c).getContext('2d').getImageData(0,0,w,h).data;
   const px=(x,y)=>{const i=(y*w+x)*4;return [n[i],n[i+1],n[i+2]];};
   s.dx=true;const n2=__gs.litNormalCanvas(null,s,c).getContext('2d').getImageData(0,0,w,h).data;
   return {top:px(32,15),bottom:px(32,49),left:px(15,32),right:px(49,32),mid:px(32,32),out:px(2,2),topDX:[n2[(15*w+32)*4],n2[(15*w+32)*4+1]]};});
 console.log(JSON.stringify(N));
 ok(N.top[1]>150&&N.bottom[1]<105,'green points up at the top of the disc (OpenGL)');
 ok(N.left[0]<105&&N.right[0]>150,'red points right on the right side');
 ok(Math.abs(N.mid[0]-128)<12&&Math.abs(N.mid[1]-128)<12&&N.mid[2]>240,'middle faces the viewer');
 ok(N.out[0]===128||Math.abs(N.out[0]-128)<2,'outside is flat');
 ok(N.topDX[1]<105,'DirectX flips green');
 await p.selectOption('select[aria-label="Frame tools"]','lit');await W(800);
 ok(await p.evaluate(()=>!!document.getElementById('litEdge')&&document.querySelector('canvas.litprev').width>0),'lit sprites window opens with a preview');
 await p.mouse.move(...await p.evaluate(()=>{const r=document.querySelector('canvas.litprev').getBoundingClientRect();return [r.left+5,r.top+5];}));await W(300);
 await p.screenshot({path:'/tmp/claude-0/-home-user-gouache-studio/abee61df-93e6-5aa1-a700-8567e8c6f383/scratchpad/lit.png'});
 await p.keyboard.press('Escape');await W(200);
 await p.evaluate(()=>__gs.dlgExportSheet?__gs.dlgExportSheet():document.querySelector('#exNrm'));await W(800);
 ok(await p.evaluate(()=>!!document.getElementById('exNrm')&&document.querySelector('.sheetview').width>0),'sheet export has the normal-map sheet tick');
 ok(!errs.length,'no errors '+errs.slice(0,3).join(' | '));
 await b.close();console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);})();
