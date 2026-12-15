// Scripted test drives on an open surface (walls off). Runs inside the page.
(()=>{const S=__S,R={},h=1/240;
const free=(surf)=>{__free.surf=surf;Object.assign(S,{x:0,z:0,psi:0,vx:0,vy:0,r:0,st:0,thr:0,brk:0,hb:0,ws:0,ax:0,axF:0})};
const deg=x=>x*57.2958,trace=[];let T=0;
const tick=(inp,rec)=>{__step(h,inp);T+=h;if(rec&&Math.round(T*240)%12===0)rec.push([+T.toFixed(2),+(Math.hypot(S.vx,S.vy)*3.6).toFixed(1),+S.thr.toFixed(2),+S.st.toFixed(2),+deg(S.beta).toFixed(1),+deg(S.ar).toFixed(1),+deg(S.af).toFixed(1),+S.r.toFixed(2),+S.ws.toFixed(2),S.hb])};
const run=(sec,f,rec)=>{for(let i=0;i<sec*240;i++)tick(typeof f==='function'?f():f,rec)};
const toSpeed=(kmh,rec)=>{let n=0;while(Math.hypot(S.vx,S.vy)*3.6<kmh&&n++<240*20)tick({thr:.8,brk:0,st:0,hb:0},rec)};
// "driver": steer so the front tyres point near the direction of travel (counter-steer),
// throttle with PID on drift angle (more throttle = more rear wheelspin = more angle)
const drifter=(bt,dir,base=.55)=>{let I=0,pb=null;return()=>{const vx=Math.max(S.vx,1),b=Math.abs(S.beta)*(S.beta*dir>0?1:-1);
 const e=b-bt,db=pb==null?0:(b-pb)/h;pb=b;I=clamp(I-e*h*1.5,-.4,.4);
 const want=Math.atan2(S.vy+P.a*S.r,vx)-dir*0.07;const ctr=want*S.r<0&&Math.abs(S.beta)>.08;const st=clamp(want/(P.maxSt/(ctr?1:1+Math.abs(S.vx)/30)),-1,1);
 const wrong=S.beta*dir<-.05;return{thr:wrong?.15:clamp(base+I-2.5*e-.9*db,0,1),brk:0,st,hb:0}}};
for(const surf of['tarmac','gravel','mud']){const o=R[surf]={};
 // 1 launch
 free(surf);let spin=0;T=0;for(let i=0;i<4*240;i++){tick({thr:1,brk:0,st:0,hb:0});if(S.ws>.5)spin+=h}
 o.launch_kmh_4s=+(S.vx*3.6).toFixed(1);o.wheelspin_s=+spin.toFixed(2);o.launch_rear_slip_max='-';
 // 2 steady corner at part throttle
 free(surf);toSpeed(45);let mb=0;run(4,()=>({thr:.35,brk:0,st:.45,hb:0}));for(let i=0;i<240;i++){tick({thr:.35,brk:0,st:.45,hb:0});mb=Math.max(mb,Math.abs(deg(S.beta)))}
 o.steady_corner_beta_deg=+mb.toFixed(1);o.steady_lat_g=+(Math.abs(S.ay)/9.81).toFixed(2);
 // 3 power-on drift: turn in + full throttle, then hold with counter-steer and throttle
 free(surf);const rec=surf===(window.__TS||'gravel')?trace:null;T=0;toSpeed(50,rec);run(.45,{thr:surf==="mud"?.6:1,brk:0,st:.8,hb:0},rec);
 const peak=deg(S.beta);const D=drifter(.33,-1,surf==='mud'?.35:.5);let held=0,spun=false,bs=[];
 for(let i=0;i<6*240;i++){tick(D(),rec);const b=Math.abs(deg(S.beta));if(b>12&&b<45)held+=h;if(b>75)spun=true;bs.push(b)}
 o.drift_beta_after_turnin=+peak.toFixed(1);o.drift_held_s_of_6=+held.toFixed(2);o.drift_avg_beta=+(bs.slice(240).reduce((a,b)=>a+b,0)/(bs.length-240)).toFixed(1);o.spun=spun;o.drift_base_throttle=surf==='mud'?.3:.55;o.drift_end_kmh=+(Math.hypot(S.vx,S.vy)*3.6).toFixed(1);
 // 4 lift-off: rear grips again
 run(1.2,{thr:0,brk:0,st:0,hb:0},rec);o.beta_1_2s_after_lift=+deg(S.beta).toFixed(1);
 // 5 throttle-only spin test with no counter-steer (should rotate on loose ground)
 free(surf);toSpeed(45);run(1.5,{thr:1,brk:0,st:.6,hb:0});o.no_countersteer_beta=+deg(S.beta).toFixed(1);
 // 6 handbrake turn at 40 km/h
 free(surf);toSpeed(40);const p0=S.psi;run(.7,{thr:0,brk:0,st:1,hb:1});run(.6,{thr:.3,brk:0,st:0,hb:0});o.handbrake_yaw_deg=+deg(S.psi-p0).toFixed(0);
 // 7 RWD proof: front/rear slip under wheelspin from a standstill with steering straight
 free(surf);let fmax=0,rmax=0;run(1.5,()=>({thr:1,brk:0,st:.3,hb:0}));o.rwd_wheelspin_level=+S.ws.toFixed(2);
}
window.__RESULT=JSON.stringify({R,trace});console.log('RESULT '+window.__RESULT);})();
