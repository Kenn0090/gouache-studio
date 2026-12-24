/* ================= Splash and welcome screen (0.25) =================
   The splash (logo, version, a moving bar) shows while the app loads, then the welcome screen: New document,
   Open, a new 3D Paint project, recent files (desktop), examples (the cobblestone tile used to open at start-up),
   and any autosaved work to recover. "Show at start-up" can be turned off; File › Welcome screen brings it back. */
const EXAMPLES=[
  {id:'cobble',name:'Cobblestone tile',kind:'Paint',text:'A hand-painted, tiling stone texture in layers and groups.',icon:'▦',async run(){if(!(await askReplace()))return;buildSample();fit();}},
  {id:'p3metal',name:'Smart materials on a cube',kind:'3D Paint',text:'Gun metal with dust in 3D Paint: open the folders to see the generated masks.',icon:'◈',async run(){if(ui.mode!=='p3d'&&!setMode('p3d',true))return;await tick();await new Promise(r=>setTimeout(r,300));
    for(const n of ['Gun Metal','Dust']){const rec=smBuiltins().find(r=>r.name.toLowerCase()===n.toLowerCase());if(rec)smApply(rec);}}}];
const welcomeOn=()=>!prefs.noWelcome;
/* where to start: each tab of the app (Kenn: choose the starting section right after the splash) */
const WELCOME_MODES=[['paint','2D Paint','Paint textures on a flat canvas; the 3D preview is optional','▨'],['photo','Photo','Edit photos like Lightroom','◑'],['p3d','3D Paint','Paint directly on a model with texture sets and materials','◈'],['anim','Animation','Flipbooks and sprite sheets','▶'],
  ['bake','Bake','Bake maps from a high-poly model','◎'],['convert','Convert','Normal, height, AO and more from a photo','◐'],['brush','Brush','Draw your own brush tips','✎']];
/* (0.98.11, Kenn: maximising the window while it opened in 3D Paint left a black, half-drawn window) wait until the window has stopped changing size, say what is loading, let it paint, then switch */
/* (0.98.27, Kenn: "start in 2D paint and then freeze before loading over there") the start-up screen stays until the chosen section is really
   there: it waits for the graphics programs (progsReady, its bar keeps moving), switches behind the screen, and done() lifts it after the first
   picture of the section has been drawn */
/* nothing is drawn behind the start-up screen while the programs are being prepared: the first picture would stop its moving bar */
const startHold={on:false};
function welcomeStartMode(m,done){let last='',same=0,n=0;const lab=(WELCOME_MODES.find(x=>x[0]===m)||[m,m])[1],msg=document.querySelector('#splash .spmsg');if(msg)msg.textContent='Opening '+lab+'…';if(m==='p3d')p3ProgsStart();
  const after=k=>k?requestAnimationFrame(()=>after(k-1)):done&&done(),t0=performance.now();
  const go=()=>{if(ui.mode!=='paint'||window.__gsOpened){startHold.on=false;after(1);return;}if(!progsReady()&&performance.now()-t0<P3R_PROGS){setTimeout(go,60);return;}
    startHold.on=false;requestAnimationFrame(()=>setTimeout(()=>{try{if(ui.mode==='paint'&&!window.__gsOpened)setMode(m,true);}catch(e){console.error('start in '+m,e);}after(3);},0));};
  const poll=()=>{const cur=innerWidth+'x'+innerHeight+'@'+screenX+','+screenY;same=cur===last?same+1:0;last=cur;n++;if(same>=3||n>30)go();else setTimeout(poll,150);};poll();}
function welcomeGo(m,remember){if(remember){prefs.startMode=m;savePrefs();}closeWelcome();if(ui.mode!==m)setMode(m);}
function closeWelcome(){const w=document.getElementById('welcome');if(w){w.remove();if(typeof aiOfferOnce==='function')setTimeout(aiOfferOnce,700);}document.removeEventListener('keydown',welcomeKey,true);}
function welcomeKey(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeWelcome();}}
async function showWelcome(){closeWelcome();
  const act=(label,sub,id,fn)=>el('button',{class:'wact',id,onclick:()=>{closeWelcome();fn();}},el('b',{text:label}),el('span',{text:sub}));
  const recentBox=el('div',{class:'wlist',id:'wRecent'},el('p',{class:'note',text:platform.isDesktop?'Loading…':'In the browser, open files with Open… (recent files are listed in the desktop app).'}));
  const recover=el('div',{id:'wRecover'});
  const card=el('div',{class:'wcard',role:'dialog','aria-modal':'true','aria-label':'Welcome'},
    el('div',{class:'whead'},el('i',{class:'spdab'}),el('div',{},el('div',{class:'wname'},'Gouache ',el('small',{text:'Studio'})),el('div',{class:'dim',text:'Version '+APP_VERSION})),
      el('button',{class:'btn sm wclose',text:'×','aria-label':'Close the welcome screen',onclick:closeWelcome})),
    recover,
    el('div',{class:'sub',text:'Start in'}),el('div',{class:'wmodes',role:'group','aria-label':'Start in'},...WELCOME_MODES.map(([m,l,t,i])=>el('button',{class:'wmode'+(ui.mode===m?' on':''),id:'wMode_'+m,title:t,onclick:()=>welcomeGo(m,document.getElementById('wRemember')&&document.getElementById('wRemember').checked)},el('span',{class:'wmicon',text:i}),el('b',{text:l}),el('small',{text:t})))),
    el('div',{class:'wcols'},
      el('div',{class:'wcol'},el('div',{class:'sub',text:'Start'}),
        act('New document…','A blank canvas for painting and texture maps','wNew',()=>actions.new()),
        act('Open…','A .gouache, PSD, image or 3D Paint project','wOpen',()=>actions.open()),
        act('New 3D Paint project','Paint on a model with texture sets and materials','wP3',()=>setMode('p3d'))),
      el('div',{class:'wcol'},el('div',{class:'sub',text:'Recent'}),recentBox),
      el('div',{class:'wcol'},el('div',{class:'sub',text:'Examples'}),...EXAMPLES.map(x=>el('button',{class:'wex',id:'wEx_'+x.id,onclick:()=>{closeWelcome();x.run();}},
        el('span',{class:'wexicon',text:x.icon}),el('span',{},el('b',{text:x.name}),el('small',{text:x.kind+' · '+x.text})))))),
    el('div',{class:'wfoot'},chk('wShow','Show this at start-up',welcomeOn(),v=>{prefs.noWelcome=!v;savePrefs();}),chk('wRemember','Always start in the section I pick',!!prefs.startMode,v=>{if(!v){delete prefs.startMode;savePrefs();}}),el('span',{class:'dim',text:'File › Welcome screen opens it again.'})));
  const w=el('div',{id:'welcome',class:'welcome'},card);w.addEventListener('pointerdown',e=>{if(e.target===w)closeWelcome();});document.body.append(w);document.addEventListener('keydown',welcomeKey,true);
  /* autosaved work from a session that did not end saved */
  const rs=await asRecoveries();if(rs.length&&recover.isConnected)recover.replaceWith(el('div',{class:'wrecover',id:'wRecover'},el('b',{text:'Unsaved work was kept by autosave:'}),
    ...rs.map(r=>{const row=el('div',{class:'wrrow'},el('span',{text:(r.kind==='p3d'?'3D Paint · ':'Paint · ')+r.name+(r.t?' · '+agoText(r.t):'')}),
      el('button',{class:'btn sm',text:'Recover',onclick:()=>{closeWelcome();asRecover(r);}}),el('button',{class:'btn sm',text:'Discard',onclick:async()=>{await asDiscard(r);row.remove();}}));return row;})));
  if(platform.isDesktop){const list=await platform.recentDetails();if(!recentBox.isConnected)return;
    recentBox.replaceChildren(...(list.length?list.slice(0,8).map(r=>recentItem(r,()=>{closeWelcome();openRecent(r.path);})):[el('p',{class:'note',text:'Files you open or save appear here.'})]));}}
/* after loading: fade the splash out, then the welcome screen */
function bootDone(){const s=document.getElementById('splash');const go=()=>{if(s){s.classList.add('out');setTimeout(()=>s.remove(),400);}};
  const t0=window.__gsT0||0,wait=Math.max(0,700-(performance.now()-t0));
  const test=/[?&]debug\b/.test(location.search);
  /* the section picked with "Always start in" */
  const other=!test&&prefs.setupDone&&prefs.startMode&&prefs.startMode!=='paint'&&WELCOME_MODES.some(x=>x[0]===prefs.startMode);
  const then=()=>{go();if(!test&&!prefs.setupDone){setTimeout(()=>showSetup(true),50);return;}if(test?/[?&]welcome\b/.test(location.search):welcomeOn())setTimeout(showWelcome,50);};
  if(test||prefs.setupDone)applyLevel();if(other){startHold.on=true;setTimeout(()=>welcomeStartMode(prefs.startMode,then),20);}else setTimeout(then,wait);}
Object.assign(actions,{welcome:()=>showWelcome(),examples:()=>showWelcome()});
