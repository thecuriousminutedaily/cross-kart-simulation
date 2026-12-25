// Driving-model and barrier checks. Run from the repo root:  node tests/physics_test.js [--shots=dir]
// Opens the page in headless Chromium with test hooks added to the served copy only. Needs Playwright.
//  - per surface, on an endless flat pad: launch, braking, cornering grip, slide-and-catch, handbrake turn
//  - per track: a simple autopilot must finish a lap
//  - barriers: karts are thrown off the track all round the lap; every stop must be against something drawn there, and none may stay stuck
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),shots=(process.argv.find(a=>a.startsWith('--shots='))||'').slice(8);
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
const inPage=()=>{__R.setAnimationLoop(null);__HELP.on=false;const S=__S,P=__P,h=1/240,out={pad:{},laps:{},fail:[]},deg=x=>x*57.2958,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),kmh=()=>Math.hypot(S.vx,S.vy)*3.6;
 const I=(thr,st=0,brk=0,hb=0)=>({thr,st,brk,hb}),pad=k=>{__reset(0);window.__pad=k;S.psi=0;S.auto=true},run=(t,f)=>{for(let i=0;i<t*240;i++)__step(h,typeof f==='function'?f(i*h):f)};
 // driver who feeds the throttle in: backs off when the rear spins up
 const upTo=(k,max=25)=>{let t=0,th=.4;while(kmh()<k&&t<max){th=cl(th+(S.ws>.25?-4:2)*h,.1,1);__step(h,I(th,cl(-S.r*.5-S.vy*.1,-1,1)));t+=h}return t};
 for(const k of __RIDE){const o=out.pad[k]={};
  pad(k);const ta=upTo(100);pad(k);let tb=0;while(kmh()<100&&tb<25){__step(h,I(1,cl(-S.r*.5,-1,1)));tb+=h}o.t0_100_s=+Math.min(ta,tb).toFixed(1);pad(k);upTo(400,30);o.top_kmh=Math.round(kmh());
  pad(k);upTo(80);const x0=S.dist;let n=0;while(kmh()>2&&n++<240*12)__step(h,I(0,0,1));o.brake80_m=+(S.dist-x0).toFixed(0);
  let best=0,bb=0;for(const st of[.15,.25,.35,.5,.7,1]){pad(k);upTo(55);run(1.2,I(.25,st));let a=0,m=0;for(let i=0;i<240;i++){__step(h,I(.25,st));a+=Math.abs(S.ay);m=Math.max(m,Math.abs(S.beta))}a/=240*9.81;if(a>best){best=a;bb=m}}o.corner_g=+best.toFixed(2);o.corner_beta=Math.round(deg(bb));
  pad(k);run(1,I(1));o.wheelspin_1s=+S.ws.toFixed(2);
  // throw it sideways with a boot of throttle, then catch it: front wheels along the direction of travel, 0.15 s reaction time
  o.catch={};for(const thr of[1,.6,.35]){pad(k);upTo(50);run(.45,I(1,.8));const buf=[];let mx=0,held=0;const H=()=>{buf.push(S.beta);return cl((buf.length>36?buf.shift():0)/P.maxSt,-1,1)};
   for(let i=0;i<3*240;i++){__step(h,I(thr,H()));const b=Math.abs(deg(S.beta));mx=Math.max(mx,b);if(b>10)held+=h}let sw=0;run(2.5,()=>{sw=Math.max(sw,Math.abs(deg(S.beta)));return I(Math.min(thr,.25),H())});o.catch['thr'+thr]={max:Math.round(mx),held:+held.toFixed(1),easing:Math.round(sw),end:Math.round(deg(S.beta)),spun:Math.max(mx,sw)>80};if(Math.max(mx,sw)>80&&thr<1)out.fail.push(k+': slide at '+thr+' throttle not catchable')}
  // same boot of throttle, but keep steering into the corner: loose ground should let go
  {pad(k);upTo(45);let m=0;run(3,()=>{m=Math.max(m,Math.abs(deg(S.beta)));return I(1,.8)});o.no_catch_deg=Math.round(m)}
  pad(k);upTo(45);const p0=S.psi;run(.7,I(0,1,0,1));run(.6,I(.2,0));o.handbrake_deg=Math.round(deg(S.psi-p0));
  pad(k);let bad=0;for(let i=0;i<240*20;i++){__step(h,I(Math.sin(i/90)>0?1:0,Math.sin(i/70),Math.sin(i/130)>.6?1:0,i%900>850?1:0));if(!(Math.abs(S.vx)<70&&Math.abs(S.vy)<50&&Math.abs(S.r)<15))bad++}if(bad)out.fail.push(k+': unstable');
  pad(k);run(3,I(0));if(kmh()>.2)out.fail.push(k+': creeps when parked')}
 window.__pad=null;
 // autopilot: aim ahead on the centre line, slow for the curvature coming up
 for(const tk in __TRACKS){__setTrack(tk);__reset(0);let t=0,prev=0,half=false,done=false,wall=0,vm=0,th=0;while(t<200&&!done){const v=Math.hypot(S.vx,S.vy),a=__pts[(S.idx+Math.round(5+v*.55))%__N],dx=a.x-S.x,dz=a.z-S.z,e=Math.atan2(Math.sin(Math.atan2(dx,dz)-S.psi),Math.cos(Math.atan2(dx,dz)-S.psi));
   let c=0;for(let k=4;k<14+v*v*.09;k+=2)c=Math.max(c,Math.abs(__curv[(S.idx+k)%__N]));const mu=Math.min(__SURF[S.surf].mu,...[10,25].map(k=>__SURF[__TRACKS[tk].seg.find(s=>((S.idx+k)%__N)/__N<s[1])[2]].mu)),vt=Math.min(40,Math.sqrt(mu*9.81*.6*14.5/Math.max(c,.03)));
   th=cl(th+(S.ws>.3||v>vt?-6:3)*h,0,1);__step(h,I(th,cl(e*2.2-S.r*.12,-1,1),v>vt+2?.5:0));S.hit>1.5&&wall++;S.hit=0;t+=h;vm=Math.max(vm,v);if(S.idx>.45*__N&&S.idx<.55*__N)half=true;if(half&&prev>.9*__N&&S.idx<.1*__N)done=true;prev=S.idx}
  out.laps[tk]={s:done?+t.toFixed(1):null,wall,top:Math.round(vm*3.6)};if(!done)out.fail.push(tk+': autopilot did not finish')}
 // barriers
 __setTrack('mixed');const tyres=[];{const m=__bar.isObject3D&&__bar,M=m.instanceMatrix.array;for(let i=0;i<m.count;i+=2)tyres.push([M[i*16+12],M[i*16+14]])}
 const b={drives:0,stops:0,onTyres:0,onFence:0,onNothing:0,stuck:0,slowedOnOpenGrass:0};
 for(let i=0;i<__N;i+=6)for(const s of[-1,1])for(const ang of[.35,.9]){b.drives++;__reset(i);S.psi+=s*-ang*-1;S.vx=14;S.wr=S.vx/P.rw;S.wf=S.vx/P.rf;let hitDone=false;
  for(let k=0;k<240*3;k++){const v0=Math.hypot(S.vx,S.vy);__step(h,I(.4));const v1=Math.hypot(S.vx,S.vy);
   if(S.hitT>0&&v0-v1>.4)b.slowedOnOpenGrass++;
   if(S.hit&&!hitDone){hitDone=true;b.stops++;const t=__tang[S.idx],sd=Math.sign(S.lat),L=__barAt(S.idx,S.lat),q=__pts[S.idx];
    if(L<__FENCE-.35){let m=1e9;for(const w of tyres)m=Math.min(m,Math.hypot(w[0]-S.x,w[1]-S.z));m<2.2?b.onTyres++:b.onNothing++}else b.onFence++}S.hit=0}
  // then it must be able to leave: in reverse, or forwards while steering back to the track
  const x=S.x,z=S.z,gone=()=>Math.hypot(S.x-x,S.z-z)>1.5;run(.6,I(0,0,.4));run(4,I(0,0,1));if(!gone())run(4,()=>I(.4,Math.sign(S.lat)*(Math.cos(S.psi-Math.atan2(__tang[S.idx].x,__tang[S.idx].z))>0?-1:1)));if(!gone())b.stuck++}
 out.barriers=b;if(b.onNothing||b.stuck||b.slowedOnOpenGrass||!b.stops)out.fail.push('barriers');return out};
(async()=>{await new Promise(r=>srv.listen(0,r));const b=await chromium.launch(),p=await b.newPage({viewport:{width:1280,height:720}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));await p.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());
 await p.goto(`http://localhost:${srv.address().port}/`);await p.waitForFunction(()=>window.__ready&&__ready());await p.waitForTimeout(300);
 const o=await p.evaluate(inPage);for(const k in o.pad){const{catch:c,...r}=o.pad[k];console.log(k.padEnd(7),JSON.stringify(r),'\n        catch',JSON.stringify(c))}
 console.log('laps',JSON.stringify(o.laps));console.log('barriers',JSON.stringify(o.barriers));
 if(shots){fs.mkdirSync(shots,{recursive:true});for(const[tk,i,m]of[['mixed',60,0],['mixed',360,0],['mixed',620,0],['tarmac',300,0],['gravel',300,0],['dirt',300,0],['mud',300,0],['sand',300,0],['mixed',715,2]]){
  const d=await p.evaluate(([tk,i,m])=>{document.getElementById('start')?.remove();__setTrack(tk);__camMode(m);window.__dt=.24;for(let k=0;k<3;k++){__reset(i);__frame()}return __R.domElement.toDataURL('image/jpeg',.85)},[tk,i,m]);fs.writeFileSync(path.join(shots,`${tk}-${i}-cam${m}.jpg`),Buffer.from(d.split(',')[1],'base64'))}}
 o.fail.push(...errors);console.log(o.fail.length?'FAIL '+o.fail.join('; '):'PASS');await b.close();srv.close();process.exitCode=o.fail.length?1:0})().catch(e=>{console.error(e);process.exit(1)});
