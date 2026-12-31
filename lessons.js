// Driving lessons: what each one asks, and how a try is judged. No page or 3D code, so tests/coach_test.js can check the judging in Node.
// Where a lesson runs is worked out by index.html from the circuit itself (first straight, tightest corner and so on), so they fit every circuit.
//
// A try (s): t seconds from lights out; off, wall, spin counts; drift widest slide angle in degrees; box metres from the middle of the
// stopping box (negative: short of it); vline speed over the line in m/s; early metres before the line that braking began (0: not early);
// stop metres from the line to standstill; ideal the shortest possible stop from that speed; par seconds for a tidy run; laps clean lap times in a row.
(function(root,make){if(typeof module==='object'&&module.exports)module.exports=make();else root.LESSONS=make()})(typeof self!=='undefined'?self:this,function(){
const tidy=s=>[['On the track',s.off?'left it':'yes',!s.off],['Barriers',s.wall?'hit':'not touched',!s.wall]];
const timed=(s,pass,gold)=>['Time',`${s.t.toFixed(2)} s (pass ${(s.par*pass).toFixed(1)}, gold ${(s.par*gold).toFixed(1)})`,s.t<=s.par*pass];
const list=[
 {id:'stop',n:'Start and stop',track:'tarmac',wx:'dry',kind:'box',goal:'When the lights go out, drive off and stop inside the green box. The yellow line is a good place to brake.',
  tip:'Look at the box, not at the front of the kart. Squeeze the brake early and ease it off as you roll to a stop.',
  judge(s){const d=Math.abs(s.box);return{pass:d<=5,gold:d<=1.5&&s.t<=s.par*1.35,rows:[['Stopped',d<=5?`${d.toFixed(1)} m from the middle`:`${d.toFixed(1)} m ${s.box<0?'too short':'too far'}`,d<=5],['Time',`${s.t.toFixed(2)} s (gold ${(s.par*1.35).toFixed(1)})`,true]],
   tip:d<=5?(d>1.5?'Now stop within 1.5 m of the middle.':'Now do it quicker: harder on the gas, later on the brake.'):s.box<0?'You braked too early. Wait a moment longer.':'You braked too late. Start a little earlier.'}}},
 {id:'brake',n:'Hard, straight braking',track:'tarmac',wx:'dry',kind:'brake',goal:'Cross the red line as fast as you can. Brake only after the line, and stop in the shortest distance.',
  tip:'Keep the wheel straight. A tyre that is turning cannot brake as hard.',
  judge(s){const k=s.stop/s.ideal,fast=s.vline*3.6>=55,ok=s.early<=1.5;return{pass:fast&&ok&&k<=1.75&&!s.off&&!s.wall,gold:fast&&ok&&k<=1.5&&!s.off&&!s.wall,rows:[['Speed at the line',`${Math.round(s.vline*3.6)} km/h (at least 55)`,fast],['Braked',ok?'after the line':`${Math.round(s.early)} m too early`,ok],['Stopped in',`${s.stop.toFixed(1)} m (pass ${(s.ideal*1.75).toFixed(1)}, gold ${(s.ideal*1.5).toFixed(1)})`,k<=1.75]],
   tip:!fast?'Stay on the gas all the way to the line.':!ok?'Wait for the red line before you touch the brake.':k>1.5?'Press the brake fully at once and lift off the gas completely.':'Perfect stop.'}}},
 {id:'corner',n:'Slow in, fast out',track:'tarmac',wx:'dry',kind:'corner',goal:'Take one corner: outside edge in, inside edge in the middle, outside edge out. Stay on the track.',
  tip:'Finish braking before you turn. Get back on the gas as you straighten the wheel.',
  judge(s){const T=timed(s,1.4,1.15),ok=!s.off&&!s.wall;return{pass:ok&&T[2],gold:ok&&s.t<=s.par*1.15,rows:[...tidy(s),T],tip:!ok?'Go in slower. A clean slow corner beats a fast messy one.':'Carry a little more speed in, and squeeze the gas earlier.'}}},
 {id:'gravel',n:'Loose gravel',track:'gravel',wx:'dry',kind:'part',from:.02,to:.42,goal:'Drive the first part of the lap on gravel without leaving the track.',
  tip:'Everything takes longer on gravel. Brake sooner, turn sooner, and let the kart slide a little.',
  judge(s){const T=timed(s,1.4,1.15),ok=!s.off&&!s.wall;return{pass:ok&&T[2]&&!s.spin,gold:ok&&!s.spin&&s.t<=s.par*1.15,rows:[...tidy(s),T],tip:!ok?'Slow down more before each corner, then use the gas to steer.':'Turn in earlier and keep some gas on through the corner.'}}},
 {id:'drift',n:'Handbrake turn',track:'dirt',wx:'dry',kind:'tight',goal:'Take the tightest corner with a handbrake slide of at least 15 degrees, and stay on the track.',
  tip:'Steer in, tap the handbrake, then hold the steering and the gas. Let go of the steering to end the slide.',
  judge(s){const d=Math.round(s.drift),ok=!s.off&&!s.wall&&!s.spin;return{pass:ok&&s.hb&&d>=15,gold:ok&&s.hb&&d>=22&&s.t<=s.par*1.3,rows:[...tidy(s),['Slide angle',`${d}° (pass 15, gold 22)`,d>=15],['Handbrake',s.hb?'used':'not used',!!s.hb],['Time',`${s.t.toFixed(2)} s (gold ${(s.par*1.3).toFixed(1)})`,true]],
   tip:!s.hb?'Tap the handbrake as you turn in.':!ok?'Arrive slower. The slide needs less speed than you think.':d<15?'Steer in first, then hold the handbrake a moment longer.':'Get back on the gas sooner to pull the kart out of the corner.'}}},
 {id:'rain',n:'Heavy rain',track:'tarmac',wx:'storm',kind:'part',from:.42,to:.86,goal:'Drive the second part of the lap in heavy rain without leaving the track or spinning.',
  tip:'Wet tarmac has about half the grip. Do everything earlier and more gently.',
  judge(s){const T=timed(s,1.4,1.15),ok=!s.off&&!s.wall&&!s.spin;return{pass:ok&&T[2],gold:ok&&s.t<=s.par*1.15,rows:[...tidy(s),['Spins',s.spin||'none',!s.spin],T],tip:!ok?'Brake much earlier than in the dry, and be gentle with the gas on the way out.':'Smooth and clean. Now find a little more speed on the straights.'}}},
 {id:'laps',n:'Two clean laps',track:'tarmac',wx:'dry',kind:'laps',goal:'Drive two clean laps in a row, within 3 seconds of each other. The first lap from the start is a warm-up. A lap off the track starts the count again.',
  tip:'Drive at 90 percent. Being the same every lap matters more than being fast.',
  judge(s){const L=s.laps,d=L.length?Math.max(...L)-Math.min(...L):0;return{pass:L.length>=2&&d<=3,gold:L.length>=2&&d<=.5,rows:[['Clean laps in a row',`${L.length} of 2`,L.length>=2],['Slowest minus quickest',`${d.toFixed(2)} s (pass 3.0, gold 0.5)`,d<=3]],tip:d>.5?'Pick one braking point for every corner and use it every lap.':'That is how a race is driven. Try Race mode next.'}}}];
return{list,get:id=>list.find(l=>l.id===id)||null}});
