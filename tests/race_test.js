// Race mode checks. Run from the repo root:  node tests/race_test.js [--tracks=mixed,mud] [--levels=pro] [--n=5] [--wx=wet]
// Runs whole races with no drawing: the real physics for every kart, with the player's kart driven by the same computer driver at Club pace.
// Every kart must finish, in a consistent order, without being stuck or driving off much; levels must get faster. Then it drives a race
// through the page itself: menu, lights, positions, results, race again, back to solo. Needs Playwright.
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),arg=k=>(process.argv.find(a=>a.startsWith('--'+k+'='))||'').slice(k.length+3);
const TYPES={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png'};
const swap=(s,a,b)=>{if(!s.includes(a))throw new Error('hook point not found: '+a);return s.replace(a,()=>b)};
const hook=s=>{s=swap(s,'R.setAnimationLoop(()=>{const dt=Math.min(clock.getDelta(),.05)','R.setAnimationLoop(window.__frame=()=>{const dt=window.__dt||Math.min(clock.getDelta(),.05)');
 return swap(s,'window.__S=S;','Object.assign(window,{__R:R,__RACE:RACE,__grid:grid,__raceStep:raceStep,__asKart:asKart,__drive:drive,__step:step,__timing:timing,__T:T,__TR:TR,__N:N,__W:W,__HELP:HELP,__setTrack:setTrack,__TRACKS:TRACKS,__setWx:w=>{wx=w},__rank:rank,__go:()=>{started=true},__finish:()=>{RACE.me.prog=RACE.laps*N},__ready:()=>MW.front.length>0});window.__S=S;')};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]),f=path.join(root,u==='/'?'index.html':path.normalize(u));
 if(!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});r.end(u==='/'?hook(fs.readFileSync(f,'utf8')):fs.readFileSync(f))});
const race=([tk,level,n,wx])=>{__R.setAnimationLoop(null);__setTrack(tk);__setWx(wx);const S=__S,h=1/240,A=__RACE;Object.assign(A,{on:true,level,n,laps:3});__grid();__go();
 const pilot=Object.assign(A.me,{f0:.98,f:.98,fT:0,sh:0,side:0,lost:0,resets:0,inp:{thr:0,brk:0,st:0,hb:0}}),all=A.all,st=all.map(()=>({grass:0,walls:0,spins:0}));let t=0,passes=0,prev=0,i=0,over=0;__T.lap=0;const c0=__TR.ev.length,l0=__T.laps.length;const t0=performance.now();
 const hit=all.map(()=>0);
 while(t<600&&all.some(k=>!k.fin)){const p=S.idx;if(i%4===0)__asKart(pilot,()=>__drive(pilot));__step(h,pilot.inp);__T.t+=h;__timing(p);
  __raceStep(h);all.forEach((k,j)=>{const s=k.s,o=st[j];if(Math.abs(s.lat)>__W/2+.3)o.grass+=h;if(s.hitT<h&&!hit[j])o.walls++;hit[j]=s.hitT<1;const b=Math.abs(s.beta)>1.2;if(b&&!o.b)o.spins++;o.b=b});
  if(i%60===0){__rank();const me=A.me.place;if(prev&&me<prev)passes+=prev-me;prev=me;
   for(let a=0;a<all.length;a++)for(let b=a+1;b<all.length;b++){const d=Math.hypot(all[a].s.x-all[b].s.x,all[a].s.z-all[b].s.z);if(d<1.2)over++}}t+=h;i++}
 __rank();return{t:+t.toFixed(0),realMs:Math.round(performance.now()-t0),place:A.me.place,passes,over,contacts:__TR.ev.slice(0,__TR.ev.length-c0).filter(e=>e.type==='kart').length,order:A.order.map(k=>k.name).join(' '),fin:A.order.map(k=>k.fin?+k.fin.toFixed(1):null),
  best:A.order.map(k=>k.best&&+k.best.toFixed(1)),resets:A.npc.reduce((a,k)=>a+k.resets,0),grass:+st.slice(1).reduce((a,o)=>a+o.grass,0).toFixed(1),walls:st.slice(1).reduce((a,o)=>a+o.walls,0),spins:st.slice(1).reduce((a,o)=>a+o.spins,0),lapsTimed:__T.laps.length-l0}};
(async()=>{await new Promise(r=>srv.listen(0,r));const b=await chromium.launch(),errors=[],fail=[];
 const open=async()=>{const c=await b.newContext({viewport:{width:1280,height:720}}),p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());
  await p.goto(`http://localhost:${srv.address().port}/?gfx=light`,{timeout:90000});await p.waitForFunction(()=>window.__ready&&__ready(),null,{timeout:90000});return p};
 const p0=await open(),tracks=arg('tracks')?arg('tracks').split(','):await p0.evaluate(()=>Object.keys(__TRACKS)),levels=arg('levels')?arg('levels').split(','):['rookie','club','pro'],n=+arg('n')||5;
 // tracks side by side, a few pages at a time
 const todo=tracks.slice(),res={};await Promise.all([0,1,2].map(async()=>{let tk;while((tk=todo.shift())){const p=await open();for(const l of levels)res[tk+' '+l]=await p.evaluate(race,[tk,l,n,arg('wx')||'dry']);await p.context().close()}}));
 for(const tk of tracks){let last=1e9;for(const l of levels){const k=tk+' '+l,o=res[k];console.log(k.padEnd(14),JSON.stringify(o));
  if(o.fin.includes(null))fail.push(k+': not everyone finished');if(o.resets>1)fail.push(k+': karts stuck '+o.resets);if(o.over)fail.push(k+': karts inside each other');if(o.lapsTimed!==3)fail.push(k+': player laps timed '+o.lapsTimed);
  const f=Math.min(...o.best);if(f>=last)fail.push(k+': not faster than the level below');last=f}}
 // through the page
 const p=p0,txt=s=>p.textContent(s);p.setDefaultTimeout(120000);await p.evaluate(()=>__R.setPixelRatio(.25)); // few pixels, so that it runs without a graphics card
 await p.click('#modePick label:nth-of-type(2)');if(await txt('#go')!=='Start race')fail.push('start button');await p.selectOption('#raceStart [data-r=n]','3');await p.click('#go');
 if(await txt('#cPos')!=='P4/4')fail.push('not last on the grid');await p.waitForFunction(()=>__RACE.t>2,null,{timeout:240000});
 if(await p.evaluate(()=>__RACE.npc.every(k=>k.s.vx<2)))fail.push('opponents did not start');await p.evaluate(()=>__finish());await p.waitForSelector('#resRows tr');
 if(await p.locator('#resRows tr').count()!==4)fail.push('results rows');await p.click('#resAgain');await p.waitForTimeout(300);if(await p.evaluate(()=>__RACE.over||__RACE.t>0||document.getElementById('rep').classList.contains('open')))fail.push('race again');
 await p.selectOption('#mode','solo');await p.waitForTimeout(300);if(await p.evaluate(()=>__RACE.npc.length||!document.getElementById('cPos').hidden))fail.push('back to solo');
 fail.push(...errors);console.log(fail.length?'FAIL '+fail.join('; '):'PASS');process.exitCode=fail.length?1:0;await b.close();srv.close()})().catch(e=>{console.error(e);process.exit(1)});
