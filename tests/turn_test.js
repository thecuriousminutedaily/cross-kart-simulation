// Does the kart turn when asked? Run from the repo root:  node tests/turn_test.js [--off]  (about 5 s; --off = driving help off, no pass marks)
// Holds a steering key on an endless flat pad, at a steady speed and with the gas held down, on every surface. Needs Playwright.
//  R: radius of the turn in metres, best: tightest the surface's grip allows, t45: seconds to turn 45 degrees,
//  off: seconds to stop turning once the key is released, gas: degrees turned in 1.5 s with the gas held down, slide: widest slide doing so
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
const inPage=on=>{__R.setAnimationLoop(null);__HELP.on=on;const S=__S,P=__P,h=1/240,D=57.2958,rows=[];
 for(const k of __RIDE)for(const kmh of[20,30,45,70]){const v0=kmh/3.6,V=()=>Math.hypot(S.vx,S.vy),hold=()=>Math.max(0,Math.min(1,.15+(v0-V())*.5)),go=(st,thr)=>__step(h,{st,thr,brk:0,hb:0});
  const start=()=>{__setTrack(k);__reset(0);window.__pad=k;S.psi=S.x=S.z=S.dist=S.thr=S.brk=S.shiftT=0;S.vx=v0;S.wr=v0/P.rw;S.wf=v0/P.rf;S.gear=kmh<35?1:kmh<60?2:3},o={k,kmh};
  start();let t45=9,v=0,r=0,n=0;for(let i=1;i<=720;i++){go(1,hold());if(t45===9&&S.psi*D>45)t45=i*h;if(i>360){v+=V();r+=S.r;n++}}v/=n;r/=n;
  o.R=+(v/r).toFixed(1);o.best=+Math.max(P.L/Math.tan(P.maxSt),v*v/(__SURF[k].mu*9.81)).toFixed(1);o.t45=+t45.toFixed(2);
  start();for(let i=0;i<240;i++)go(1,hold());const r1=S.r;let t=0;while(S.r>r1*.2&&t<2){go(0,hold());t+=h}o.off=+t.toFixed(2);
  start();let m=0;for(let i=0;i<360;i++){go(1,1);m=Math.max(m,Math.abs(S.beta*D))}o.gas=Math.round(S.psi*D);o.slide=Math.round(m);
  start();for(let i=0;i<360;i++)go(-1,1);o.right=Math.round(-S.psi*D);rows.push(o)}
 return rows};
(async()=>{await new Promise(r=>srv.listen(0,r));const b=await chromium.launch(),p=await b.newPage({viewport:{width:320,height:200}}),fail=[],off=process.argv.includes('--off');
 p.on('pageerror',e=>fail.push(e.message));await p.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());await p.goto(`http://localhost:${srv.address().port}/`);await p.waitForFunction(()=>window.__ready&&__ready());
 for(const o of await p.evaluate(inPage,!off)){const n=o.k+' '+o.kmh+' km/h';console.log(n.padEnd(16),JSON.stringify({...o,k:undefined,kmh:undefined}));if(off)continue;
  if(o.kmh<=45&&o.R>o.best*1.45)fail.push(n+': runs wide');if(o.off>.75)fail.push(n+': keeps turning after the key is released');if(o.slide>35)fail.push(n+': slides too far');if(Math.abs(o.gas-o.right)>2)fail.push(n+': left and right differ')}
 console.log(fail.length?'FAIL '+fail.join('; '):'PASS');process.exitCode=fail.length?1:0;await b.close();srv.close()})().catch(e=>{console.error(e);process.exit(1)});
