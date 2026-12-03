/* 0.98.25 (Georgian): the 2D side of 3D Paint uses the 3D side’s controls: right drag pans, Alt + right drag zooms, Z + click picks the colour, Ctrl + right drag sets size */
const {chromium}=require('playwright');let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};const R={};
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(m.text().slice(0,200));});
 await p.addInitScript(()=>{try{localStorage.setItem('gs.p3d',JSON.stringify({size:256,layout:'3d'}));localStorage.setItem('gs.welcome','no');}catch(e){}});
 await p.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
 await p.goto('file://'+require('path').resolve(__dirname,'../../dist-web/index.html')+'?debug');await p.waitForTimeout(2500);
 await p.evaluate(()=>__gs.newDoc(300,200,8,[1,1,1],'painting',false));await p.waitForTimeout(300);
 await p.click('#modeTabs [data-mode=p3d]',{noWaitAfter:true});await p.waitForTimeout(2500);const hb=await p.locator('#v3Hit').boundingBox();
 await p.evaluate(()=>{__gs.p3SetLayout('split');});await p.waitForTimeout(2500);
 const cb=await p.locator('#gl').boundingBox();console.log('cv',JSON.stringify(cb),await p.evaluate(()=>__gs.kbKeyOf('p3:pick')));
 const hb2=await p.locator('#v3Hit').boundingBox();console.log('hit',JSON.stringify(hb2));
 const left=hb2.x-cb.x>cb.x+cb.width-(hb2.x+hb2.width),cx=left?cb.x+(hb2.x-cb.x)*.5:(hb2.x+hb2.width+cb.x+cb.width)/2,cy=cb.y+cb.height*.5;console.log('2D at',cx,cy);
 const V=()=>p.evaluate(()=>({x:__gs.view.x,y:__gs.view.y,z:__gs.view.zoom,size:__gs.brush.size,fg:__gs.ui.fg.map(v=>+v.toFixed(2))}));
 /* paint the 2D picture a known colour */
 await p.evaluate(()=>{const G=__gs,L=G.doc.active;G.setFG([.9,.2,.1]);G.fillLayerColour?G.fillLayerColour(L,[.9,.2,.1]):null;});
 const v0=await V();
 await p.mouse.move(cx,cy);await p.mouse.down({button:'right'});await p.mouse.move(cx+60,cy+30,{steps:6});await p.mouse.up({button:'right'});await p.waitForTimeout(300);const v1=await V();
 await p.keyboard.down('Alt');await p.mouse.move(cx,cy);await p.mouse.down({button:'right'});await p.mouse.move(cx+80,cy-40,{steps:8});await p.mouse.up({button:'right'});await p.keyboard.up('Alt');await p.waitForTimeout(300);const v2=await V();
 await p.keyboard.down('Control');await p.mouse.move(cx,cy);await p.mouse.down({button:'right'});await p.mouse.move(cx+120,cy,{steps:8});await p.mouse.up({button:'right'});await p.keyboard.up('Control');await p.waitForTimeout(300);const v3=await V();
 await p.evaluate(()=>__gs.setFG([0,0,1]));await p.mouse.move(cx,cy);await p.keyboard.down('z');await p.waitForTimeout(100);const held=await p.evaluate(()=>__gs.snav.pick);await p.mouse.down();await p.mouse.up();await p.keyboard.up('z');await p.waitForTimeout(300);const v4=await V();
 console.log(JSON.stringify({v0,v1,v2,v3,v4,held}));
 ok(Math.abs(v1.x-v0.x-60)<3&&Math.abs(v1.y-v0.y-30)<3&&v1.z===v0.z,'right drag pans the 2D side');
 ok(v2.z!==v1.z,'Alt + right drag zooms ('+v1.z+' → '+v2.z+')');
 ok(v3.size>v2.size,'Ctrl + right drag sets the brush size ('+v2.size+' → '+v3.size+')');
 ok(held&&!(v4.fg[0]===0&&v4.fg[1]===0&&v4.fg[2]===1),'Z + click picks the colour from the texture ('+v4.fg+')');
 ok(await p.evaluate(()=>__gs.ui.tool)!=='zoom','holding Z over the 2D side does not switch to the Zoom tool');
 const bad=errs.filter(e=>!/ERR_FAILED|GPU stall|GL Driver/.test(e));ok(!bad.length,'no page errors '+bad.slice(0,2).join(' | '));await b.close();console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);})();
