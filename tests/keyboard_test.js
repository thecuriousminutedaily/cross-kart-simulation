// Is it playable on a keyboard? Run from the repo root:  node tests/keyboard_test.js [--tracks=tarmac,mud] [--runs=6]
// Drives every track the way a person does on arrow keys: keys are only up or down, are held for at least a moment, and every
// decision uses what was on screen a quarter of a second or more ago. Needs Playwright.
// The driver steers to point the nose where they want to go, which is also how a slide gets caught.
//  - beginner: slow reactions, brakes late, keeps the gas down in a slide
//  - average: quicker, brakes in time, lifts off the gas when the kart slides far
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),arg=k=>(process.argv.find(a=>a.startsWith('--'+k+'='))||'').slice(k.length+3);
const TYPES={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png'};
const swap=(s,a,b)=>{if(!s.includes(a))throw new Error('hook point not found: '+a);return s.replace(a,()=>b)};
const hook=s=>{s=swap(s,"S.surf=Math.abs(S.lat)>W/2+.3?'grass':","S.surf=window.__pad?window.__pad:Math.abs(S.lat)>W/2+.3?'grass':");
 s=swap(s,'const h0=gAt(S.x,S.z),hx=','if(window.__pad)S.lat=0;const h0=window.__pad?0:gAt(S.x,S.z),hx=window.__pad?0:');
 s=swap(s,',hz=gAt(S.x,S.z+.6)',',hz=window.__pad?0:gAt(S.x,S.z+.6)');
 s=swap(s,'R.setAnimationLoop(()=>{const dt=Math.min(clock.getDelta(),.05)','R.setAnimationLoop(window.__frame=()=>{const dt=window.__dt||Math.min(clock.getDelta(),.05)');
 return swap(s,'window.__S=S;','Object.assign(window,{__R:R,__scene:scene,__step:step,__P:P,__HELP:HELP,__reset:reset,__N:N,__W:W,__pts:pts,__tang:tang,__curv:CURV,__barAt:barAt,__FENCE:FENCE,__SURF:SURF,__setTrack:setTrack,__TRACKS:TRACKS,__RIDE:RIDE,__camMode:m=>{camMode=m},__ready:()=>MW.front.length>0});window.__S=S;')};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]),f=path.join(root,u==='/'?'index.html':path.normalize(u));
 if(!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});r.end(u==='/'?hook(fs.readFileSync(f,'utf8')):fs.readFileSync(f))});
const inPage=([tracks,runs,set])=>{__R.setAnimationLoop(null);Object.assign(__HELP,set);const S=__S,h=1/240,D=57.2958,out={},wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const WHO={beginner:{ahead:.12,react:.32,hold:.14,judge:.25,over:1.12,lift:1e9},average:{ahead:.25,react:.24,hold:.09,judge:.12,over:1,lift:20}};
 for(const tk of tracks)for(const who in WHO){const w=WHO[who],o={laps:0,times:[],spins:0,walls:0,slide_pct:0,grass_pct:0,runs};let T=0,sl=0,gr=0;
  for(let run=0;run<runs;run++){let seed=run*7919+13;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;__setTrack(tk);__reset(0);
   const seen=[],key={st:0,thr:1,brk:0,tS:0,tG:0};let t=0,prev=0,half=false,done=false,spun=false,j=1,mid=0;
   while(t<220&&!done){const v=Math.hypot(S.vx,S.vy);
    if(Math.round(t*240)%4===0){ // the screen, 60 times a second
     const a=__pts[(S.idx+Math.round(5+v*.6))%__N],e=wrap(Math.atan2(a.x-S.x,a.z-S.z)-S.psi);let vt=99;
     const mu=__SURF[S.surf].mu;for(let k=2;k<90;k+=2){const c=Math.abs(__curv[(S.idx+k)%__N])/14.5,vc=Math.sqrt(mu*9.81*.75/Math.max(c,.002));vt=Math.min(vt,Math.sqrt(vc*vc+2*mu*9.81*.45*Math.max(0,k-3)*__step1))}
     seen.push({e,v,vt,b:S.beta*D,r:S.r});if(seen.length>w.react*60)seen.shift();const p=seen[0];
     if(rnd()<.01)j=1+(rnd()-.5)*2*w.judge;
     if(t>key.tS){const x=p.e-p.r*w.ahead,want=Math.abs(x)>.07?Math.sign(x):0;if(want!==key.st){key.st=want;key.tS=t+w.hold*(.7+.6*rnd())}}
     if(t>key.tG){const lim=p.vt*w.over*j,thr=p.v<lim&&Math.abs(p.b)<w.lift?1:0,brk=p.v>lim*1.12&&p.v>4&&Math.abs(p.b)<15?1:0;if(thr!==key.thr||brk!==key.brk){key.thr=thr;key.brk=brk;key.tG=t+w.hold*(.7+.6*rnd())}}}
    __step(h,{st:key.st,thr:key.thr,brk:key.brk,hb:0,keys:1});t+=h;if(S.hit>1.5)o.walls++;S.hit=0;
    const b=Math.abs(S.beta)*D;if(v>3){if(b>12&&S.surf!=='grass')sl+=h;if(b>70&&!spun){spun=true;o.spins++}}if(b<20&&S.vx>2)spun=false;if(S.surf==='grass')gr+=h;
    if(v<1.5){mid+=h;if(mid>3){__reset(S.idx);mid=0;o.resets=(o.resets||0)+1}}else mid=0; // stuck: press R
    // turned round: press R, as a player does
    const tg=__tang[S.idx];if(Math.cos(S.psi-Math.atan2(tg.x,tg.z))<-.3&&v<4){__reset(S.idx);o.resets=(o.resets||0)+1}
    if(S.idx>.45*__N&&S.idx<.55*__N)half=true;if(half&&prev>.9*__N&&S.idx<.1*__N)done=true;prev=S.idx}
   T+=t;if(done){o.laps++;o.times.push(+t.toFixed(1))}}
  o.slide_pct=Math.round(sl/T*100);o.grass_pct=Math.round(gr/T*100);out[tk+' '+who]=o}
 // deliberate drift on an open pad: handbrake and steer for 0.4 s, then stay on the gas and tap the steering to hold it, 0.25 s reactions
 const dr=out.drift={};for(const k of tracks)if(k!=='mixed'){const d=dr[k]={max:[],held_s:0,spins:0};for(const v0 of[45,65])for(let n=0;n<3;n++){__setTrack(k);__reset(0);window.__pad=k;S.psi=0;S.vx=v0/3.6;S.wr=S.vx/__P.rw;S.wf=S.vx/__P.rf;S.gear=v0<50?1:2;
   const seen=[];let st=1,tS=0,m=0,sp=0;for(let i=0;i<960;i++){const t=i*h,hb=t<.4;if(i%4===0){seen.push([-S.beta*D,S.r*D]);if(seen.length>15+n*2)seen.shift();const p=seen[0],a=p[0]+p[1]*.15,w=a>30?-1:a<16?1:0;if(t>.45&&t>tS&&w!==st){st=w;tS=t+.1}}
    __step(h,{st,thr:hb?0:1,brk:0,hb:hb?1:0});const b=Math.abs(S.beta)*D;m=Math.max(m,b);if(b>70)sp=1;if(b>15&&b<60&&!sp)d.held_s+=h/6}d.max.push(Math.round(m));d.spins+=sp}d.held_s=+d.held_s.toFixed(1)}
 window.__pad=null;return out};
(async()=>{await new Promise(r=>srv.listen(0,r));const b=await chromium.launch(),p=await b.newPage({viewport:{width:640,height:360}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));await p.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());
 await p.goto(`http://localhost:${srv.address().port}/`);await p.waitForFunction(()=>window.__ready&&__ready());
 await p.evaluate(()=>{window.__step1=Math.hypot(__pts[1].x-__pts[0].x,__pts[1].z-__pts[0].z)});
 const tracks=arg('tracks')?arg('tracks').split(','):await p.evaluate(()=>Object.keys(__TRACKS));
 const runs=+arg('runs')||4,set=JSON.parse(arg('set')||'{}'),fail=[...errors];
 for(const on of[true,false]){const o=await p.evaluate(inPage,[tracks,runs,{...set,on}]);console.log('Driving help '+(on?'on':'off'));
  for(const k in o)if(k!=='drift')console.log(' '+k.padEnd(16),JSON.stringify(o[k]));for(const k in o.drift)console.log(' drift '+k.padEnd(8),JSON.stringify(o.drift[k]));
  if(on){for(const k in o)if(k!=='drift'){if(o[k].laps<runs)fail.push(k+': laps not finished');if(o[k].spins>runs/4)fail.push(k+': spins')}for(const k in o.drift)if(o.drift[k].spins||o.drift[k].held_s<.4)fail.push(k+': drift not playable')}}
 console.log(fail.length?'FAIL '+fail.join('; '):'PASS');process.exitCode=fail.length?1:0;await b.close();srv.close()})().catch(e=>{console.error(e);process.exit(1)});
