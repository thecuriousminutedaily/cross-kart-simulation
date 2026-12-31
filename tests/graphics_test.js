// Graphics check. Run from the repo root:  node tests/graphics_test.js
// Switches weather, graphics level and a pretend VR session on one page, and fails on shader or script errors, a blank picture,
// a missing forest, or post effects left on in VR. Needs Playwright. It does not measure speed: use perf_test.js for that.
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),TYPES={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp'};
const swap=(s,a,b)=>{if(!s.includes(a))throw new Error('hook point not found: '+a);return s.replace(a,()=>b)};
const hook=s=>{s=swap(s,'R.setAnimationLoop(()=>{const dt=Math.min(clock.getDelta(),.05)','R.setAnimationLoop(window.__frame=()=>{const dt=window.__dt||Math.min(clock.getDelta(),.05)');
 return swap(s,'window.__S=S;','Object.assign(window,{__R:R,__scene:scene,__GFX:GFX,__reset:reset,__ready:()=>MW.front.length>0});window.__S=S;')};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]),f=path.join(root,u==='/'?'index.html':path.normalize(u));if(!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});r.end(u==='/'?hook(fs.readFileSync(f,'utf8')):fs.readFileSync(f))});
(async()=>{await new Promise(r=>srv.listen(0,r));const b=await chromium.launch(),fail=[],p=await b.newPage({viewport:{width:810,height:300}}),url=`http://localhost:${srv.address().port}/`;
 p.on('pageerror',e=>fail.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_/.test(m.text()))fail.push(m.text().slice(0,400))});p.on('response',r=>{if(r.status()>=400&&!/favicon/.test(r.url()))fail.push(r.status()+' '+r.url())});
 await p.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());await p.goto(url+'?gfx=high');await p.waitForFunction(()=>window.__ready&&__ready());await p.waitForTimeout(800);
 const out=await p.evaluate(()=>{const R=__R,G=__GFX,gl=R.getContext(),o={},bad=[];R.setAnimationLoop(null);window.__dt=.034;const wx=document.getElementById('wx');
  const look=(name,hi)=>{const real=G.render;G.render=()=>{};for(let k=0;k<20;k++){__reset(430);__frame()}G.render=real;__reset(430);__frame();const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,px=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
   let m=0,s=0,n=0;for(let i=0;i<px.length;i+=52){const v=px[i+1];m+=v;s+=v*v;n++}m/=n;const sd=Math.sqrt(s/n-m*m);o[name]={mean:Math.round(m),spread:Math.round(sd),level:G.Q.hi?'high':'light'};if(sd<12||m<15||m>235)bad.push(name+': picture looks blank');if(G.Q.hi!==hi)bad.push(name+': wrong graphics level');const e=gl.getError();if(e)bad.push(name+': GL error '+e)};
  const weather=v=>{wx.value=v;wx.onchange({target:wx})};
  look('dry high',true);weather('storm');look('storm high',true);G.setMode('light');look('storm light',false);weather('dry');look('dry light',false);G.setMode('high');look('back to high',true);
  // the parts of a headset session that change graphics: post effects must stop, and come back afterwards
  const x=R.xr;x.isPresenting=true;x.dispatchEvent({type:'sessionstart'});if(G.Q.hi||R.toneMapping===0)bad.push('post effects still on in VR');x.isPresenting=false;x.dispatchEvent({type:'sessionend'});look('after VR',true);
  let trees=0;__scene.traverse(m=>{if(m.geometry&&m.geometry.attributes.tp)trees+=m.geometry.instanceCount});o.trees=trees;if(trees<20000)bad.push('forest is missing trees');return{o,bad}});
 fail.push(...out.bad);const q=await b.newContext({viewport:{width:740,height:360},hasTouch:true,isMobile:true}),t=await q.newPage();t.on('pageerror',e=>fail.push('phone: '+e.message));await t.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());await t.goto(url);await t.waitForFunction(()=>window.__GFX);if(await t.evaluate(()=>__GFX.Q.hi))fail.push('phone started on high');
 console.log(JSON.stringify(out.o,null,1));console.log(fail.length?'FAIL\n'+[...new Set(fail)].join('\n'):'PASS');await b.close();srv.close();process.exit(fail.length?1:0)})().catch(e=>{console.error(e);process.exit(1)});
