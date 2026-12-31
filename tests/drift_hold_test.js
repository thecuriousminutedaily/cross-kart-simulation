// Can a person start, hold and end a drift with driving help on? Run from the repo root:  node tests/drift_hold_test.js  (about 10 s)
// On an endless flat pad: handbrake and steering for 0.4 s, then gas for the rest of 6 s, with three reaction times. Needs Playwright.
//  hold: steering key kept into the corner; keep: key tapped both ways to hold an angle; straight: key released, so the drift should end
//  held: seconds between 15 and 60 degrees, max: widest angle, until: when the drift ended, v: speed at the end, then the angle every half second
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),arg=k=>(process.argv.find(a=>a.startsWith('--'+k+'='))||'').slice(k.length+3);
const TYPES={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png'};
const swap=(s,a,b)=>{if(!s.includes(a))throw new Error('hook point not found: '+a);return s.replace(a,()=>b)};
const hook=s=>{s=swap(s,"S.surf=Math.abs(S.lat)>W/2+.3?'grass':","S.surf=window.__pad?window.__pad:Math.abs(S.lat)>W/2+.3?'grass':");
 s=swap(s,'const h0=gAt(S.x,S.z),hx=','if(window.__pad)S.lat=0;const h0=window.__pad?0:gAt(S.x,S.z),hx=window.__pad?0:');
 s=swap(s,',hz=gAt(S.x,S.z+.6)',',hz=window.__pad?0:gAt(S.x,S.z+.6)');
 s=swap(s,'R.setAnimationLoop(()=>{const dt=Math.min(clock.getDelta(),.05)','R.setAnimationLoop(window.__frame=()=>{const dt=window.__dt||Math.min(clock.getDelta(),.05)');
 return swap(s,'window.__S=S;','Object.assign(window,{__R:R,__scene:scene,__step:step,__P:P,__HELP:HELP,__reset:reset,__N:N,__W:W,__pts:pts,__tang:tang,__curv:CURV,__barAt:barAt,__FENCE:FENCE,__SURF:SURF,__setTrack:setTrack,__TRACKS:TRACKS,__RIDE:RIDE,__camMode:m=>{camMode=m},__ready:()=>MW.front.length>0});window.__S=S;').replace('__setTrack:setTrack','__setWx:w=>{wx=w},__setTrack:setTrack')};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]),f=path.join(root,u==='/'?'index.html':path.normalize(u));
 if(!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});r.end(u==='/'?hook(fs.readFileSync(f,'utf8')):fs.readFileSync(f))});
const inPage=wx=>{__R.setAnimationLoop(null);__HELP.on=true;__setWx(wx);const S=__S,P=__P,h=1/240,D=57.2958,rows=[];
 // k: surface, a person with reaction rt: handbrake+steer for hbT, then gas; taps steering to keep angle in a band
 for(const k of __RIDE)for(const kmh of[45,65])for(const mode of['hold','keep','straight']){const o={k,kmh,mode};let H=0,M=0,ang=0,vEnd=0,rec=0,tr=[];const N=3;
  for(let n=0;n<N;n++){__setTrack(k);__reset(0);__HELP.k=0;window.__pad=k;S.psi=S.x=S.z=S.dist=S.thr=S.brk=S.shiftT=0;S.vx=kmh/3.6;S.wr=S.vx/P.rw;S.wf=S.vx/P.rf;S.gear=kmh<50?1:2;
   const seen=[];let st=1,tS=0,end=null,lost=null;for(let i=0;i<1440;i++){const t=i*h,hb=mode!=='nobrake'&&t<.4;if(i%4===0){seen.push([-S.beta*D,S.r*D]);if(seen.length>15+n*2)seen.shift();const p=seen[0],a=p[0]+p[1]*.15;
      let w=mode==='keep'?(a>32?-1:a<18?1:0):mode==='straight'?0:1;if(t>.45&&t>tS&&w!==st){st=w;tS=t+.1}}
     __step(h,{st,thr:hb?0:1,brk:0,hb:hb?1:0});const b=Math.abs(S.beta)*D;M=Math.max(M,b);if(b>15&&b<60){H+=h/N;end=t}if(n==0&&i%120===119)tr.push(Math.round(-S.beta*D))}
   vEnd+=Math.hypot(S.vx,S.vy)*3.6/N;ang+=S.psi*D/N;rec+=(end||0)/N}
  Object.assign(o,{held:+H.toFixed(1),max:Math.round(M),until:+rec.toFixed(1),yaw:Math.round(ang),v:Math.round(vEnd),tr:tr.join(' ')});rows.push(o)}
 window.__pad=null;return rows};
(async()=>{await new Promise(r=>srv.listen(0,r));const b=await chromium.launch(),fail=[];
 const open=async wx=>{const p=await b.newPage({viewport:{width:320,height:200}});p.on('pageerror',e=>fail.push(e.message));await p.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());await p.goto(`http://localhost:${srv.address().port}/?gfx=light`);await p.waitForFunction(()=>window.__ready&&__ready());return p.evaluate(inPage,wx)};
 const all=await Promise.all(['dry','storm'].map(async wx=>[wx,await open(wx)]));
 for(const[wx,rows]of all)for(const o of rows){const n=[wx,o.k,o.kmh+' km/h',o.mode].join(' ');console.log(n.padEnd(30),'held',o.held,'max',o.max,'until',o.until,'v',o.v,'|',o.tr);
  if(o.max>50)fail.push(n+': tail goes too far');if(o.mode==='hold'&&(o.held<5||o.v<o.kmh*.45))fail.push(n+': drift dies');if(o.mode==='keep'&&o.held<2.5)fail.push(n+': drift hard to hold');if(o.mode==='straight'&&o.until>3)fail.push(n+': drift does not end')}
 console.log(fail.length?'FAIL '+fail.join('; '):'PASS');process.exitCode=fail.length?1:0;await b.close();srv.close()})().catch(e=>{console.error(e);process.exit(1)});
