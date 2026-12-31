// Performance and regression check for the trainer. Run from the repo root:
//   node tests/perf_test.js [path/to/index.html] [--shots=dir] [--gfx=high|light]     (light is the default: no GPU here)
// Serves the repo, opens the page in headless Chromium with a fixed random seed, and reports load time, CPU cost per
// frame, draw calls and triangles (shadow pass included) at fixed spots on the lap, plus a scripted-drive fingerprint:
// if that changes, the physics changed. Needs Playwright. Milliseconds depend on the machine; counts do not.
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),args=process.argv.slice(2),shots=(args.find(a=>a.startsWith('--shots='))||'').slice(8);
const gfx=(args.find(a=>a.startsWith('--gfx='))||'--gfx=light').slice(6);
const page0=path.resolve(args.find(a=>!a.startsWith('--'))||path.join(root,'index.html'));
const TYPES={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png'};
// test hooks, added to the served copy only
const swap=(s,a,b)=>{if(!s.includes(a))throw new Error('hook point not found: '+a);return s.replace(a,()=>b)};
const hook=s=>{s=swap(s,'R.setAnimationLoop(()=>{const dt=Math.min(clock.getDelta(),.05)','R.setAnimationLoop(window.__frame=()=>{const dt=window.__dt||Math.min(clock.getDelta(),.05)');
 return swap(s,'window.__S=S;','Object.assign(window,{__R:R,__scene:scene,__cam:cam,__step:step,__P:P,__reset:reset,__N:N,__go:()=>{started=true},__camMode:m=>{camMode=m},__nearest:nearest,__ready:()=>MW.front.length>0});window.__S=S;')};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]),f=u==='/'?page0:path.join(root,path.normalize(u));
 if(!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});r.end(u==='/'?hook(fs.readFileSync(f,'utf8')):fs.readFileSync(f))});
const seed=()=>{let a=12345;Math.random=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
(async()=>{await new Promise(r=>srv.listen(0,r));const b=await chromium.launch(),p=await b.newPage({viewport:{width:1280,height:720}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_|404/.test(m.text()))errors.push(m.text())});
 await p.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());await p.addInitScript(seed);
 await p.goto(`http://localhost:${srv.address().port}/?gfx=${gfx}`);await p.waitForFunction(()=>window.__ready&&__ready());await p.waitForTimeout(1500);
 const out=await p.evaluate(()=>{const R=__R,gl=R.getContext(),px=new Uint8Array(4),o={};R.setAnimationLoop(null);
  const nav=performance.getEntriesByType('navigation')[0];o.pageReadyMs=Math.round(nav.domContentLoadedEventEnd);document.getElementById('start').remove();
  R.info.autoReset=false;const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);window.__dt=1/60;o.views={};
  for(const[m,name]of[[0,'chase'],[1,'cockpit'],[2,'top']]){__camMode(m);let c=0,t=0,ms=0,n=0,cm=0,tm=0;
   for(let i=0;i<__N;i+=75){__reset(i);for(let k=0;k<4;k++)__frame();sync();R.info.reset();const t0=performance.now();__frame();sync();ms+=performance.now()-t0;const f=R.info.render;c+=f.calls;t+=f.triangles;cm=Math.max(cm,f.calls);tm=Math.max(tm,f.triangles);n++}
   o.views[name]={calls:Math.round(c/n),callsMax:cm,triangles:Math.round(t/n),trianglesMax:tm,softwareFrameMs:+(ms/n).toFixed(1)}}
  __camMode(0);
  // scripted drive, physics only
  __reset(0);const h=1/240,S=__S;let x=0;const t0=performance.now();for(let i=0;i<240*60;i++){__step(h,{thr:.55+.4*Math.sin(i/500),brk:i%2400>2200?.6:0,st:.5*Math.sin(i/310),hb:i%5000>4900?1:0});x=(x*31+S.x*1e6+S.z*1e6+S.psi*1e6)%1e12}
  o.physicsUsPerStep=+((performance.now()-t0)/14400*1000).toFixed(2);o.driveFingerprint=[S.x,S.z,S.psi,S.rpm,x].map(v=>+v.toFixed(6)).join(' ');
  // whole frame without the GPU: draw calls stubbed, throttle held
  __reset(0);__go();const K=t=>dispatchEvent(new KeyboardEvent(t,{code:'KeyW'}));K('keydown');const real=R.render;R.render=()=>{};const t1=performance.now();for(let i=0;i<1800;i++)__frame();o.scriptMsPerFrame=+((performance.now()-t1)/1800).toFixed(3);R.render=real;K('keyup');return o});
 if(shots){fs.mkdirSync(shots,{recursive:true});for(const[i,m]of[[0,0],[200,0],[450,0],[560,1],[700,0],[300,2]]){
  const d=await p.evaluate(([i,m])=>{const S=__S;__camMode(m);__reset(i);window.__dt=.05;const r=Math.random;Math.random=()=>.5;for(let k=0;k<40;k++){__reset(i);__frame()}Math.random=r;return __R.domElement.toDataURL('image/png')},[i,m]);
  fs.writeFileSync(path.join(shots,`spot${i}-cam${m}.png`),Buffer.from(d.split(',')[1],'base64'))}}
 out.errors=errors;console.log(JSON.stringify(out,null,1));await b.close();srv.close()})().catch(e=>{console.error(e);process.exit(1)});
