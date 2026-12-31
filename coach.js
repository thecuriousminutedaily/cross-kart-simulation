// Driving coach: turns what happened in a corner into one cause and one thing to do about it.
// No page or 3D code in here, so tests/coach_test.js can check it with known mistakes in plain Node.
//
// A corner record (one pass through one corner). Speeds in m/s, distances in metres, times in seconds:
//   ct time in the corner    vin, vmin, vout  speed going in, slowest, coming out
//   brk  where braking began, metres before the middle of the corner (null: did not brake)
//   thr  where the gas went back on, metres after the slowest point (null: never lifted, or never got back on)
//   coast time with neither pedal    slip average rear slip angle, degrees
//   lin, lmid, lout  distance from the centre line at entry, middle and exit; positive is the inside of the corner
//   bout  braking again on the way out, for the next corner
//   after  name of the corner before this one, if something went wrong there
//   off, wall, kart, spin, reset  true if that happened in this corner
(function(root,make){if(typeof module==='object'&&module.exports)module.exports=make();else root.COACH=make()})(typeof self!=='undefined'?self:this,function(){
const KMH=3.6,MIN_LOSS=.1; // below a tenth of a second a corner is as good as the best one; advice would be noise
const kmh=v=>Math.round(v*KMH),has=v=>v!=null&&isFinite(v);
// things that went wrong outweigh any comparison of speeds: a kart that hit a wall was not "too slow at the apex"
const INCIDENT=[['wall','Hit the barrier here','Brake earlier, and leave room at the exit until you can finish the corner on the track.'],
 ['spin','Spun here','Feed the gas in later and more gently, and straighten the wheel as the power comes in.'],
 ['kart','Touched another kart here','Back off and set up a pass for the next straight. Contact costs more than waiting.'],
 ['off','Ran off the track here','Go in slower. When you can keep it on the track, add speed a little at a time.'],
 ['reset','Reset to the track here','Go in slower and finish this corner before you add speed.']];
const clean=r=>!INCIDENT.some(([k])=>r[k]);
function incident(r){const i=INCIDENT.find(([k])=>r[k]);return i?{code:i[0],what:i[1],act:i[2]}:null}
// Why was pass r slower than the reference pass b? Every possible cause is scored by how far it is past what counts as a real difference,
// and the largest one is the answer. If nothing is, it says so rather than guess.
function diagnose(r,b){const bad=incident(r);if(bad)return bad;if(!b)return null;if(r.ct-b.ct<MIN_LOSS)return null;
 if(r.after)return{code:'after',what:`Still slow after the mistake in ${r.after}`,act:`Get ${r.after} right first.`};
 const L=[],add=(code,score,what,act)=>{if(score>=1)L.push({code,score,what,act})};
 const dv=b.vin-r.vin,dm=b.vmin-r.vmin,dx=b.vout-r.vout,early=has(r.brk)&&has(b.brk)?r.brk-b.brk:has(r.brk)&&!has(b.brk)?r.brk:0,late=has(r.thr)&&has(b.thr)?r.thr-b.thr:0;
 if(dv<-1.4&&dm>.8)add('fast-in',(-dv/1.4+dm/1.4)/1.4,`Went in too fast (${kmh(r.vin)} against ${kmh(b.vin)} km/h) and then had to slow to ${kmh(r.vmin)}`,early<-3?`Brake about ${Math.round(-early)} m earlier.`:'Brake a little earlier, then go back to the gas sooner.');
 if(early>4)add('early-brake',early/5,`Braked ${Math.round(early)} m earlier than on your best pass`,`Move your braking point about ${Math.max(2,Math.round(early/2))} m closer to the corner.`);
 if(dv>1.4)add('slow-in',dv/2,`Went in slowly (${kmh(r.vin)} against ${kmh(b.vin)} km/h)`,'Carry more speed out of the corner before this one, and lift later.');
 if(r.slip>10&&r.slip>b.slip+4)add('slide',(r.slip-b.slip)/4,`The rear slid more than on your best pass (${Math.round(r.slip)}° against ${Math.round(b.slip)}°)`,'Squeeze the gas instead of stamping on it, and use less steering.');
 if(dm>1.2)add('slow-mid',dm/1.6,`Slowest point ${kmh(r.vmin)} against ${kmh(b.vmin)} km/h`,'Come off the brake sooner and let the kart roll through the middle of the corner.');
 if(late>4)add('late-gas',late/5,`Back on the gas ${Math.round(late)} m later than on your best pass`,'Start to squeeze the gas as soon as you begin to straighten the wheel.');
 if(r.coast-b.coast>.2)add('coast',(r.coast-b.coast)/.2,`${r.coast.toFixed(1)} s with neither pedal pressed`,'Always be on the brake or on the gas. Brake later instead of rolling.');
 if(has(r.lmid)&&has(b.lmid)&&b.lmid-r.lmid>.9)add('apex',(b.lmid-r.lmid)/1.1,`Passed the middle of the corner ${(b.lmid-r.lmid).toFixed(1)} m wider than on your best pass`,'Turn in a little later and aim for the inside edge.');
 if(has(r.lin)&&has(b.lin)&&r.lin-b.lin>1.2)add('tight-in',(r.lin-b.lin)/1.5,`Started the corner ${(r.lin-b.lin).toFixed(1)} m too far to the inside`,'Use the outside edge before you turn in. It makes the corner wider.');
 if(dx>1.4&&r.bout&&!b.bout)add('brake-out',dx/1.6,'Was already braking on the way out of this corner','Stay on the gas longer. You are braking too early for the next corner.');
 else if(dx>1.4)add('slow-out',dx/2,`Came out at ${kmh(r.vout)} against ${kmh(b.vout)} km/h`,'Be patient in the middle, then use the full width of the track on the way out.');
 if(!L.length)return{code:'unclear',what:'Several small differences, no single cause',act:'Drive it again next to the ghost and watch where it pulls away.'};
 L.sort((p,q)=>q.score-p.score);return{code:L[0].code,what:L[0].what,act:L[0].act}}
const say=d=>d?`${d.what}. ${d.act}`:'';
const mean=a=>a.reduce((p,q)=>p+q,0)/a.length;
// Laps to judge pace on: not the standing start, and only clean ones if there are any.
const rolling=L=>L.filter(l=>!l.stand),counted=L=>rolling(L).filter(l=>l.valid);
// The whole session, measured afterwards against one reference: the best clean pass through each corner (refs), whenever it was driven.
function review(laps,refs,corners){
 const roll=rolling(laps),good=counted(laps),pace=good.length?good:roll,ts=pace.map(l=>l.t),avg=ts.length?mean(ts):null;
 const sd=ts.length>1?Math.sqrt(ts.reduce((a,t)=>a+(t-avg)**2,0)/(ts.length-1)):null;
 const all=laps.filter(l=>l.valid),best=all.length?Math.min(...all.map(l=>l.t)):null,quick=laps.length?Math.min(...laps.map(l=>l.t)):null;
 const secs=[0,1,2].map(k=>{const v=laps.filter(l=>!(l.secOff||[])[k]).map(l=>l.s[k]);return v.length?Math.min(...v):null}),theo=secs.every(has)?mean(secs)*3:null;
 const cs=corners.map(c=>{const b=refs[c.id]||null,xs=laps.flatMap(l=>l.corners.filter(x=>x.id===c.id&&!(l.stand&&c.first)).map(x=>({lap:l.uid==null?l.n:l.uid,r:x}))),by={};let lost=0;
  for(const x of xs){const loss=b?Math.max(0,x.r.ct-b.ct):0,d=diagnose(x.r,b);lost+=loss;if(!d)continue;const e=by[d.code]=by[d.code]||{code:d.code,sum:0,n:0,top:-1,d:null,lap:0};e.sum+=loss;e.n++;if(loss>e.top){e.top=loss;e.d=d;e.lap=x.lap}}
  const rank=Object.values(by).sort((p,q)=>q.sum-p.sum||q.n-p.n),main=rank[0]||null;
  return{c,b,n:xs.length,loss:xs.length?lost/xs.length:0,main,bad:xs.filter(x=>!clean(x.r)).length}});
 const work=cs.filter(x=>x.main&&x.main.code!=='after'&&x.loss>=MIN_LOSS).sort((p,q)=>q.loss-p.loss).slice(0,3);
 return{n:laps.length,nGood:all.length,nPace:pace.length,cleanPace:!!good.length,best,quick,avg,sd,secs,theo,cs,work}}
return{MIN_LOSS,clean,incident,diagnose,say,review}});
