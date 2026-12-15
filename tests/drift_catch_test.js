// Drift-catch test: kick the rear out on gravel/mud, then a "human" driver counter-steers (front wheels pointed along
// the direction of travel, 0.15 s reaction delay) while holding throttle; then eases to 30% throttle.
// Needs the test hooks (window.__step, __free, __P) added to a local copy of index.html. Set window.__GRID=[null] first.
(() => {
const S=__S,P=__P,h=1/240,deg=x=>x*57.2958,cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const free=surf=>{window.__free={surf};Object.assign(S,{x:0,z:0,psi:0,vx:0,vy:0,r:0,st:0,thr:0,brk:0,hb:0,ws:0,ax:0,axF:0,gear:1,rpm:1900,shiftT:0})};
const tick=i=>__step(h,i);
const toSpeed=k=>{let n=0;while(Math.hypot(S.vx,S.vy)*3.6<k&&n++<240*20)tick({thr:.8,brk:0,st:0,hb:0})};
const human=(gain)=>{const buf=[];return()=>{buf.push(S.beta);const b=buf.length>36?buf.shift():0;return cl(gain*b/P.maxSt,-1,1)}};
const trial=(surf,thr,gain)=>{free(surf);toSpeed(50);let held=0,spun=false,maxA=0;const H=human(gain);
 for(let i=0;i<.45*240;i++)tick({thr:1,st:.8,brk:0,hb:0});
 for(let i=0;i<3*240;i++){tick({thr,st:H(),brk:0,hb:0});const b=Math.abs(deg(S.beta));maxA=Math.max(maxA,b);if(b>10)held+=h;if(b>75)spun=true}
 for(let i=0;i<2*240;i++){tick({thr:Math.min(thr,.3),st:H(),brk:0,hb:0});if(Math.abs(deg(S.beta))>75)spun=true}
 return {spun,held:+held.toFixed(1),max:+maxA.toFixed(0),end:+deg(S.beta).toFixed(1)}};
const res={};
for(const T of window.__GRID){window.__T1=T;const k=JSON.stringify(T);res[k]={};let spins=0;
 for(const surf of ['gravel','mud'])for(const thr of [1,.7,.5])for(const g of [.6,1]){const r=trial(surf,thr,g);res[k][surf+' t'+thr+' g'+g]=r;if(r.spun)spins++}
 res[k].spins=spins}
return JSON.stringify(res)})()
