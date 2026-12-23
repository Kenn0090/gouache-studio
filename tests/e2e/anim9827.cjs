/* 0.98.27: timeline layers (a static background, a looping row), copy/paste of picked frames, Ctrl+Shift+D, Show on all frames,
   the onion skin over a background, undo, save and reopen. Real keys and clicks where the user has them. */
const {chromium}=require('playwright');
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const c=await b.newContext({viewport:{width:1500,height:950}});const p=await c.newPage();
 await p.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+require('path').resolve(__dirname,'../../dist-web/index.html')+'?debug');
 await p.waitForFunction(()=>window.__gs&&!document.getElementById('splash'),null,{timeout:60000});
 const W=ms=>p.waitForTimeout(ms),fresh=async()=>{await p.evaluate(()=>{document.querySelector('.welcome')?.remove();if(__gs.ui.mode==='anim')__gs.setMode('paint',true);__gs.newDoc(64,64,8,[1,1,1],'Anim',false,'hand');__gs.setMode('anim',true);});await W(400);};
 await p.evaluate(()=>{const G=__gs;window.T={
   fill:(L,c)=>{G.clearTarget(L.target,c);G.changedAll();},
   box:(L,c)=>{/* the middle only */const g=G.captureRegion(L.target,0,0,64,64);G.clearTarget(L.target,[0,0,0,0]);const d=new Uint8Array(16*16*4);for(let i=0;i<256;i++)for(let k=0;k<4;k++)d[i*4+k]=c[k]*255;G.writeRegion(L.target,24,24,16,16,d);G.changedAll();},
   px:(i,x,y)=>{const t=G.frameFlat(G.anim.frames[i]),d=G.readRGBA8(t);G.release(t);return [...d.slice((y*64+x)*4,(y*64+x)*4+4)];},
   mids:()=>G.anim.frames.map((F,i)=>T.px(i,32,32).slice(0,3).map(v=>v>128?1:0).join('')).join(' '),
   edges:()=>G.anim.frames.map((F,i)=>T.px(i,2,2).map(v=>v>128?1:0).join('')).join(' ')};});
 const key=k=>p.keyboard.press(k),E=(f,a)=>p.evaluate(f,a),n=()=>E(()=>__gs.anim.frames.length);
 const cell=i=>p.locator('.tlframes .fcell').nth(i);

 /* ---- + Frame key, copy five, paste five ---- */
 await fresh();await E(()=>T.box(__gs.frameLayer(__gs.anim.frames[0]),[1,0,0,1]));
 await key('Control+Shift+D');await W(150);ok(await n()===2&&await E(()=>__gs.anim.cur)===1,'Ctrl+Shift+D adds a frame after this one and goes to it');
 ok(await E(()=>T.px(1,32,32)[3])===0,'and it is blank');
 await key('Control+f');await W(100);ok(await n()===3,'Ctrl+F still does too');
 await E(()=>{T.box(__gs.frameLayer(__gs.anim.frames[1]),[0,1,0,1]);T.box(__gs.frameLayer(__gs.anim.frames[2]),[0,0,1,1]);});
 await cell(0).click();await cell(2).click({modifiers:['Shift']});await W(100);await key('Control+c');await W(200);await key('Control+v');await W(300);
 ok(await E(()=>T.mids())==='100 010 001 100 010 001','three picked frames copied and pasted make six, in order ('+await E(()=>T.mids())+')');
 await E(()=>T.box(__gs.frameLayer(__gs.anim.frames[0]),[1,1,1,1]));ok(await E(()=>T.px(3,32,32)[1])<50,'the pasted frames are their own copies');
 await key('Control+v');await W(200);ok(await n()===9&&await E(()=>__gs.anim.cur)===6,'pasting again goes after the pasted ones');
 await E(()=>__gs.undo());await W(200);ok(await n()===6,'one undo takes a paste back');
 await cell(4).click();await cell(5).click({modifiers:['Shift']});await key('Shift+D');await W(200);ok(await E(()=>T.mids())==='111 010 001 100 010 001 010 001','Shift+D duplicates the picked frames');
 await key('Delete');await W(200);ok(await n()===6,'Delete removes the picked frames');
 /* Quick dupli marks its copies, but Delete after it is one frame; stepping away ends a pick */
 await E(()=>__gs.quickDupli(3,'after'));await W(200);await key('Delete');await W(200);ok(await n()===8,'after Quick dupli, Delete removes one frame ('+await n()+')');
 await E(async()=>{await __gs.undo();await __gs.undo();});await W(200);await cell(0).click();await cell(2).click({modifiers:['Shift']});await key('.');await key('Delete');await W(200);ok(await n()===5,'stepping to another frame ends the pick');await E(()=>__gs.undo());await W(200);
 /* paste into frames that are already there */
 await cell(0).click();await cell(1).click({modifiers:['Shift']});await key('Control+c');await W(150);await cell(4).click({button:'right'});await W(100);
 await p.locator('#menuPop .mi',{hasText:'Paste into the frames'}).click();await W(250);ok(await E(()=>T.mids())==='111 010 001 100 111 010','Paste into fills the frames that are there ('+await E(()=>T.mids())+')');
 /* pixels still copy when no frames are picked */
 await cell(0).click();await key('Control+c');await W(150);await key('Control+v');await W(250);ok(await n()===6&&await E(()=>__gs.allLayers(__gs.anim.frames[0]).length)===2,'with one frame picked Ctrl+C / Ctrl+V still copy the picture');
 await cell(1).click();await cell(3).click({modifiers:['Shift']});await key('Control+x');await W(250);ok(await n()===3,'Ctrl+X cuts the picked frames');await key('Control+v');await W(250);ok(await n()===6,'and Ctrl+V puts them back in');

 /* ---- a static background ---- */
 await fresh();await E(()=>T.box(__gs.frameLayer(__gs.anim.frames[0]),[1,0,0,1]));await key('Control+Shift+D');await key('Control+Shift+D');await W(150);
 await p.selectOption('#arwAdd','back');await W(250);
 ok(await E(()=>{const G=__gs;return !!G.arwOf(G.activeLayer())&&G.anim.frames.every(F=>F.children[0]===G.activeLayer());}),'+ Layer › Background puts one layer at the bottom of every frame and picks it');
 await E(()=>T.fill(__gs.activeLayer(),[0,0,1,1]));ok(await E(()=>T.edges())==='0011 0011 0011'&&await E(()=>T.mids())==='100 001 001','it shows in every frame, behind the drawing');
 await key('Control+Shift+D');await W(200);
 ok(await E(()=>{const G=__gs,L=G.activeLayer();return !L.shared&&G.anim.frames[G.anim.cur].children.includes(L);})&&await E(()=>T.edges())==='0011 0011 0011 0011','a new frame has the background too, and painting goes on its own layer');
 /* onion skin shows over the background: the view of the last frame, whose neighbour is given a green box */
 const on=await E(()=>{const G=__gs,i=G.anim.cur;T.box(G.frameLayer(G.anim.frames[i-1]),[0,1,0,1]);G.anim.onion.on=true;G.buildOnion();const o=G.onionNow(),d=G.readRGBA8(o.t),e=G.readRGBA8(o.f);return {mid:d[(32*64+32)*4+3],edge:d[(2*64+2)*4+3],front:e[(2*64+2)*4+3]};});
 ok(on.mid>40&&on.edge===0&&on.front===0,'the onion skin holds the drawing of the frame before, without the background '+JSON.stringify(on));
 const seen=async()=>{await E(()=>__gs.requestRender(true));await W(300);return E(()=>{const G=__gs,cv=G.cvCanvas;G.drawView();const g=cv.getContext('webgl2'),r=document.querySelector('#stage').getBoundingClientRect(),d=cv.height/cv.clientHeight,b=new Uint8Array(4),v=G.view;const X=Math.round((v.x+32*v.zoom)*d),Y=Math.round((v.y+32*v.zoom)*d);g.readPixels(X,cv.height-1-Y,1,1,g.RGBA,g.UNSIGNED_BYTE,b);return [...b];});};
 const v1=await seen();await E(()=>{__gs.anim.onion.on=false;});const v2=await seen();ok(v2[2]>240&&v2[0]<15&&v1[0]>v2[0]+40,'and it is visible on the canvas over the blue background ('+v1+' / '+v2+')');await E(()=>{__gs.anim.onion.on=true;});

 /* ---- a looping row ---- */
 const btn=t=>p.locator('.arwrow .arwhead .btn',{hasText:t}).first();
 await btn('+ Drawing').click();await W(300);let s=await E(()=>({n:__gs.arwRows()[0].cels.length,cur:__gs.anim.cur,f:__gs.anim.frames.length,on:__gs.arwRows()[0].cels.indexOf(__gs.activeLayer())}));
 ok(s.n===2&&s.cur===2&&s.on===1,'+ Drawing adds a second drawing and goes to the frame that shows it '+JSON.stringify(s));
 await E(()=>T.fill(__gs.activeLayer(),[0,1,0,1]));for(let i=0;i<3;i++){await cell(await n()-1).click();await key('Control+Shift+D');}await W(300);
 ok(await E(()=>T.edges())==='0011 0011 0101 0101 0011 0011 0101','each drawing stays two frames, then they start again ('+await E(()=>T.edges())+')');
 await E(()=>__gs.arwSet(__gs.arwRows()[0],{loop:false}));ok(await E(()=>T.edges())==='0011 0011 0101 0101 0101 0101 0101','without Loop the last drawing stays');
 await E(()=>__gs.arwSet(__gs.arwRows()[0],{loop:true,hold:1}));ok(await E(()=>T.edges())==='0011 0101 0011 0101 0011 0101 0011','one frame each');
 await cell(2).click();await key('Delete');await W(200);ok(await E(()=>T.edges())==='0011 0101 0011 0101 0011 0101','deleting a frame does not break the loop');
 /* in front, and back */
 await E(()=>__gs.arwMove(__gs.arwRows()[0],1));ok(await E(()=>T.mids())==='001 010 001 010 001 010','moved up it covers the frames');await E(()=>__gs.undo());await W(200);ok((await E(()=>T.mids())).startsWith('100'),'undo puts it behind again');
 /* the Layers panel cannot break a row */
 await p.locator('.arwcel').first().click();await W(150);ok(await E(()=>!!__gs.arwOf(__gs.activeLayer())),'a click on a drawing in the row picks it');
 await E(()=>{__gs.cmdGroup();__gs.cmdMerge();});ok(await E(()=>__gs.anim.frames.every(F=>F.children.filter(c=>__gs.arwOf(c)).length===1)),'grouping or merging leaves it where it is');
 await E(()=>{__gs.activeLayer().opacity=.5;__gs.showFrame(1);});ok(await E(()=>__gs.arwRows()[0].cels.every(c=>c.opacity===.5)),'opacity goes for the whole row');await E(()=>{for(const c of __gs.arwRows()[0].cels)c.opacity=1;});
 /* a real stroke with the mouse on the row's drawing: lands on that drawing, in every frame that shows it, and on no other */
 {await p.locator('.arwcel').first().click();await E(()=>{const G=__gs;G.setTool('brush');G.setFG([1,0,0]);});await W(200);
  const own=()=>E(()=>{const G=__gs,L=G.activeLayer(),R=G.arwRows()[0],rd=t=>{const d=G.readRGBA8(t);let n=0;for(let i=0;i<d.length;i+=4)if(d[i]>120&&d[i+1]<100&&d[i+3]>100)n++;return n;};return {on:R.cels.indexOf(L),red:R.cels.map(c=>rd(c.target)),own:G.anim.frames.map(F=>rd(G.frameLayer(F).target))};});
  const b0=await own(),at=await E(()=>{const r=document.querySelector('#gl').getBoundingClientRect(),v=__gs.view,P=(x,y)=>[r.left+v.x+x*v.zoom,r.top+v.y+y*v.zoom],a=P(8,8),z=P(40,8);return {a,z};});
  await p.mouse.move(...at.a);await p.mouse.down();await p.mouse.move(...at.z,{steps:10});await p.mouse.up();await W(500);const b1=await own();
  ok(b1.red[b0.on]>b0.red[b0.on]+20&&b1.red.every((v,i)=>i===b0.on||v===b0.red[i])&&JSON.stringify(b1.own)===JSON.stringify(b0.own),'a mouse stroke paints on the picked drawing only '+JSON.stringify([b0,b1]));
  await E(()=>__gs.undo());await W(200);ok(JSON.stringify(await own())===JSON.stringify(b0),'and one undo takes it back');}
 /* save and reopen */
 const before=await E(()=>T.edges());const re=await E(async()=>{const G=__gs,bl=await G.encodeGouache();await G.openGouache(await bl.arrayBuffer(),'rt');return {r:G.arwRows().map(r=>[r.name,r.hold,r.loop,r.back,r.cels.length]),e:T.edges(),one:G.anim.frames[0].children[0]===G.anim.frames[2].children[0]};});await W(300);
 ok(re.e===before&&re.one&&JSON.stringify(re.r)==='[["Background",1,true,true,2]]','saved and reopened the same '+JSON.stringify(re));
 /* deleting: drawing, then the row; undo brings the picture back */
 await E(()=>__gs.arwDelCel(__gs.arwRows()[0]));await E(()=>__gs.arwDelCel(__gs.arwRows()[0]));ok(await E(()=>T.edges())==='0000 0000 0000 0000 0000 0000','the row can be removed');
 await E(async()=>{await __gs.undo();await __gs.undo();});await W(300);ok(await E(()=>T.edges())===before,'two undos bring both drawings back');

 /* ---- right-click a layer › Show on all frames, on a frame with a single layer ---- */
 await fresh();await key('Control+Shift+D');await cell(0).click();await E(()=>T.fill(__gs.frameLayer(__gs.anim.frames[0]),[0,0,1,1]));await W(150);
 await p.locator('#layerList .lrow').first().click({button:'right'});await W(150);
 ok((await p.locator('#menuPop .mi').first().textContent()).includes('Show on all frames'),'Show on all frames is the first thing in the menu');
 await p.locator('#menuPop .mi').first().click();await W(250);ok(await E(()=>T.edges())==='0011 0011','the layer shows on all frames');
 await cell(1).click();await key('Control+Shift+D');await W(200);
 ok(await E(()=>T.edges())==='0011 0011 0011'&&await E(()=>!__gs.activeLayer().shared),'new frames have it, and get a layer of their own to paint on');
 await E(()=>__gs.putFrames([__gs.newFrame()],false,'Import'));ok(await E(()=>T.edges())==='0011 0011 0011 0011','imported and generated frames have it too');
 if(process.env.SHOT){await E(()=>{__gs.arwAdd(true);__gs.arwAddCel(__gs.arwRows()[0]);__gs.arwAddCel(__gs.arwRows()[0]);__gs.arwAdd(false);});await W(800);await p.screenshot({path:process.env.SHOT});}
 ok(!errs.length,'no page errors '+errs.slice(0,3).join(' | '));
 await b.close();console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
