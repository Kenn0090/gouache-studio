/* 0.98.25 (Georgian: roughness, specular, translucency and the other one-channel maps showed red on the model): on big textures the 3D view keeps
   one-channel copies, and the channel view read them through mapSample(), which the packed/mono decoding does not reach. */
const {chromium}=require('playwright');let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};const R={};
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(m.text().slice(0,200));});
 await p.addInitScript(()=>{window.__v3MonoPx=1;try{localStorage.setItem('gs.p3d',JSON.stringify({size:256,layout:'3d'}));localStorage.setItem('gs.welcome','no');}catch(e){}});
 await p.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
 await p.goto('file://'+require('path').resolve(__dirname,'../../dist-web/index.html')+'?debug');await p.waitForTimeout(2500);
 await p.evaluate(()=>__gs.newDoc(300,200,8,[1,1,1],'painting',false));await p.waitForTimeout(300);
 await p.click('#modeTabs [data-mode=p3d]',{noWaitAfter:true});await p.waitForTimeout(2500);await p.waitForFunction(()=>__gs.ui.mode==='p3d'&&!!document.getElementById('v3Hit'),null,{timeout:60000}).catch(e=>console.log('mode',e.message.slice(0,80)));console.log('state',await p.evaluate(()=>[__gs.ui.mode,!!document.getElementById('v3Hit'),document.querySelector('.modal:not([hidden]) .dlgTitle,#dlgTitle')?.textContent]));const hb=await p.locator('#v3Hit').boundingBox();
 await p.evaluate(()=>{const g=__gs,s=g.v3s();s.model='sphere';g.v3.mesh=null;Object.assign(g.v3.cam,{yaw:0,pitch:.15,dist:7,tx:0,ty:0,tz:0});g.v3.mapsDirty=true;g.v3.dirty=true;g.requestRender(true);});await p.waitForTimeout(3000);
 const px=async()=>{await p.waitForTimeout(2500);const buf=await p.screenshot({clip:{x:hb.x+hb.width*.45,y:hb.y+hb.height*.45,width:20,height:20}});return p.evaluate(b64=>new Promise(r=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');x.drawImage(im,0,0);const d=x.getImageData(10,10,1,1).data;r([d[0],d[1],d[2]]);};im.src='data:image/png;base64,'+b64;}),buf.toString('base64'));};
 const keys=await p.evaluate(()=>__gs.p3ChannelKeys?__gs.p3ChannelKeys():__gs.doc.maps);console.log('keys',keys);
 for(const k of ['rough','metal','base']){await p.evaluate(k=>{const s=document.getElementById('p3ChannelView');if(s){s.value=k;s.dispatchEvent(new Event('change'));}else{__gs.v3s().channelView=k;__gs.v3.dirty=true;}},k);const c=await px();R[k]=c;console.log(k,JSON.stringify(c),await p.evaluate(k=>{const t=__gs.v3.tex[k];return t?{mono:!!t.mono,packed:!!t.packed}:null;},k));}
 ok(R.rough&&R.rough[0]>60&&Math.abs(R.rough[0]-R.rough[1])<6&&Math.abs(R.rough[0]-R.rough[2])<6,'one-channel roughness shows grey, not red ('+R.rough+')');
 ok(R.base&&Math.abs(R.base[0]-R.base[1])<6,'base colour unchanged');
 const bad=errs.filter(e=>!/ERR_FAILED|GPU stall|GL Driver/.test(e));ok(!bad.length,'no page errors '+bad.slice(0,2).join(' | '));await b.close();console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);})();
