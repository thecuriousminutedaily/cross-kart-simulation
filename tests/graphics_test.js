// Graphics check. Run from the repo root:  node tests/graphics_test.js
// Switches weather, graphics level and a pretend VR session on one page, and fails on shader or script errors, a blank picture,
// a missing forest, post effects left on in VR, or a racing effect (parallax, cascades, ripples ...) that no longer changes the picture. Needs Playwright. It does not measure speed: use perf_test.js for that.
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),TYPES={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp'};
const swap=(s,a,b)=>{if(!s.includes(a))throw new Error('hook point not found: '+a);return s.replace(a,()=>b)};
const hook=s=>{s=swap(s,'R.setAnimationLoop(()=>{const dt=Math.min(clock.getDelta(),.05)','R.setAnimationLoop(window.__frame=()=>{const dt=window.__dt||Math.min(clock.getDelta(),.05)');
 return swap(s,'window.__S=S;','Object.assign(window,{__R:R,__scene:scene,__GFX:GFX,__pts:pts,__cam:cam,__tang:tang,__start:()=>{started=true},__reset:reset,__ready:()=>MW.front.length>0});window.__S=S;')};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]),f=path.join(root,u==='/'?'index.html':path.normalize(u));if(!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});r.end(u==='/'?hook(fs.readFileSync(f,'utf8')):fs.readFileSync(f))});
// runs in the page
function effects(){const R=__R,G=__GFX,gl=R.getContext(),o={},bad=[];R.setAnimationLoop(null);window.__dt=.034;const wx=document.getElementById('wx');
  // each racing effect, switched off on its own, must change the picture
  const S=__S,pts=__pts,tang=__tang,shot=()=>{G.render();const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,px=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);return px},diff=(a,b)=>{let d=0;for(let i=0;i<a.length;i+=4)d+=Math.abs(a[i+1]-b[i+1]);return d/a.length*4};
  const drive=(from,v,slip)=>{const real=G.render;G.render=()=>{};for(let k=0;k<50;k++){const j=from+Math.floor(k*.034*v/pts[0].distanceTo(pts[1]));S.x=pts[j].x;S.z=pts[j].z;S.psi=Math.atan2(tang[j].x,tang[j].z)+slip;S.idx=j;S.vx=v;S.vy=S.r=0;S.wr=v/.3*(slip?2:1);__start();if(k>47)G.render=real;__frame()}G.render=real};
  const same=(k,min)=>{const a=shot();G.FX[k].value=0;const b=shot();G.FX[k].value=1;const d=diff(a,b);fx[k]=+d.toFixed(3);if(!(d>min))bad.push('effect does nothing: '+k)},fx=o.effects={};
  drive(195,16,.35);{const a=shot();fx.still=+diff(a,shot()).toFixed(2)}for(const k of['parallax','smoke','haze','rays'])same(k,.03);
  {for(let i=0;i<7;i++)G.render();same('mirror',.001)}
  {G.FX.cascades.value=0;G.setMode('high');__frame();G.render();const n=__scene.children.filter(c=>c.isDirectionalLight&&c.visible).length;G.FX.cascades.value=1;G.setMode('high');__frame();const m=__scene.children.filter(c=>c.isDirectionalLight&&c.visible).length;fx.cascades=m;if(n!==1||m!==2)bad.push('cascaded shadows do not switch')}
  drive(195,16,0);{let a,b;for(const v of[1,0]){G.FX.blur.value=v;S.x+=.3;S.z+=.2;__frame();const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,px=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);v?a=px:b=px}G.FX.blur.value=1;fx.blur=+diff(a,b).toFixed(2);if(!(fx.blur>.5))bad.push('effect does nothing: blur')}
  // eight karts: one that drives along with the camera must stay sharper than the same kart left out of the movers
  {const T=THREE,mk=()=>{const m=new T.Mesh(new T.BoxGeometry(1.4,1.2,2.6,1,1,1).translate(0,.7,0),new T.MeshStandardMaterial({color:0xffffff}));const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');for(let i=0;i<8;i++){g.fillStyle=i%2?'#fff':'#000';g.fillRect(i*8,0,8,64)}m.material.map=new T.CanvasTexture(c);return m},ks=Array.from({length:7},mk),row=()=>ks.forEach((m,i)=>{const s=Math.sin(S.psi),c=Math.cos(S.psi),a=i<6?-60-i*4:-1.5,b=i<6?0:3.2;m.position.set(S.x+a*s+b*c,S.y,S.z+a*c-b*s);m.rotation.y=S.psi});
   ks[0].material=G.kartMaterial([{coat:1,r:.3,m:0,kind:0}],0); // the opponents' paint, which also reads the live reflections
   ks.forEach(m=>{__scene.add(m);G.addMover(m)});const real=G.render,look=()=>{G.render=()=>{row();real()};drive(195,24,0);const p=shot0();G.render=real;return p},shot0=()=>{const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,px=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);return px};
   // sharpness of the last kart's stripes, where it stands on screen
   const sharp=px=>{const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,v=ks[6].position.clone();v.y+=.8;v.project(__cam);const x=(v.x*.5+.5)*w|0,y=(v.y*.5+.5)*h|0;let s=0;for(let j=-6;j<=6;j++)for(let i=-14;i<14;i++){const k=((y+j)*w+x+i)*4;s+=Math.abs(px[k+1]-px[k+5])}return s};
   const A=sharp(look());G.FX.blur.value=0;const C=sharp(look());G.FX.blur.value=1;G.dropMover(ks[6]);const B=sharp(look());fx.eighthKart={kept:A,noBlur:C,leftOut:B};if(!(Math.abs(A-C)<C*.03&&B<C*.95))bad.push('the eighth kart is smeared');ks.forEach(m=>{G.dropMover(m);__scene.remove(m)})}
  wx.value='storm';wx.onchange({target:wx});drive(430,16,0);same('ripples',.001);
  // the middle step for slower machines: post effects stay, the dearest extras go
  G.Q.slow=1;R.xr.dispatchEvent({type:'sessionend'});__frame();if(!G.Q.hi||G.airOn())bad.push('the in-between level is broken');{const e=gl.getError();if(e)bad.push('in-between level: GL error '+e)}G.setMode('high');
  return{o,bad}}
(async()=>{await new Promise(r=>srv.listen(0,r));const b=await chromium.launch(),fail=[],url=`http://localhost:${srv.address().port}/`;
 const open=async(width,height)=>{const p=await b.newPage({viewport:{width,height}});p.on('pageerror',e=>fail.push(e.message));p.on('console',m=>{if((m.type()==='error'&&!/ERR_/.test(m.text()))||/GL_INVALID/.test(m.text()))fail.push(m.text().slice(0,400))});p.on('response',r=>{if(r.status()>=400&&!/favicon/.test(r.url()))fail.push(r.status()+' '+r.url())});
 await p.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());await p.goto(url+'?gfx=high');await p.waitForFunction(()=>window.__ready&&__ready());await p.waitForTimeout(800);return p};
 const levels=async()=>{const p=await open(810,300);return p.evaluate(()=>{const R=__R,G=__GFX,gl=R.getContext(),o={},bad=[];R.setAnimationLoop(null);window.__dt=.034;const wx=document.getElementById('wx');
  const look=(name,hi)=>{const real=G.render;G.render=()=>{};for(let k=0;k<20;k++){__reset(430);__frame()}G.render=real;__reset(430);__frame();const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,px=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
   let m=0,s=0,n=0;for(let i=0;i<px.length;i+=52){const v=px[i+1];m+=v;s+=v*v;n++}m/=n;const sd=Math.sqrt(s/n-m*m);o[name]={mean:Math.round(m),spread:Math.round(sd),level:G.Q.hi?'high':'light'};if(sd<12||m<15||m>235)bad.push(name+': picture looks blank');if(G.Q.hi!==hi)bad.push(name+': wrong graphics level');const e=gl.getError();if(e)bad.push(name+': GL error '+e)};
  const weather=v=>{wx.value=v;wx.onchange({target:wx})};
  look('dry high',true);weather('storm');look('storm high',true);G.setMode('light');look('storm light',false);weather('dry');look('dry light',false);G.setMode('high');look('back to high',true);
  // the parts of a headset session that change graphics: post effects must stop, and come back afterwards
  const x=R.xr;x.isPresenting=true;x.dispatchEvent({type:'sessionstart'});if(G.Q.hi||R.toneMapping===0)bad.push('post effects still on in VR');x.isPresenting=false;x.dispatchEvent({type:'sessionend'});look('after VR',true);
  let trees=0;__scene.traverse(m=>{if(m.geometry&&m.geometry.attributes.tp)trees+=m.geometry.instanceCount});o.trees=trees;if(trees<20000)bad.push('forest is missing trees');return{o,bad}})},racing=async()=>(await open(690,240)).evaluate(effects);
 const[out,fx]=await Promise.all([levels(),racing()]);fail.push(...fx.bad);Object.assign(out.o,fx.o);
 fail.push(...out.bad);const q=await b.newContext({viewport:{width:740,height:360},hasTouch:true,isMobile:true}),t=await q.newPage();t.on('pageerror',e=>fail.push('phone: '+e.message));await t.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());await t.goto(url);await t.waitForFunction(()=>window.__GFX);if(await t.evaluate(()=>__GFX.Q.hi))fail.push('phone started on high');
 console.log(JSON.stringify(out.o,null,1));console.log(fail.length?'FAIL\n'+[...new Set(fail)].join('\n'):'PASS');await b.close();srv.close();process.exit(fail.length?1:0)})().catch(e=>{console.error(e);process.exit(1)});
