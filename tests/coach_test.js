// Coaching checks: known driving mistakes must get the right cause and advice. Run from the repo root:  node tests/coach_test.js
const C=require('../coach.js'),fail=[],ok=(n,c)=>{if(!c)fail.push(n)};
const best={ct:1.6,vin:20,vmin:15,vout:21,brk:18,thr:3,coast:.1,slip:5,lin:-3,lmid:3.5,lout:-3},pass=o=>({...best,ct:2.1,...o});
const cause=(n,o,code,b=best)=>{const d=C.diagnose(pass(o),b);ok(`${n}: got ${d&&d.code}, want ${code}`,(d?d.code:undefined)===code);if(d)ok(n+': no action',C.say(d).split('. ').length>1&&!/undefined|NaN|null/.test(C.say(d)))};
cause('hit a wall and crawled',{wall:true,vmin:1.1},'wall');cause('ran off',{off:true,vin:24},'off');cause('spun',{spin:true,slip:40},'spin');cause('contact',{kart:true},'kart');
cause('ran off, no reference yet',{off:true},'off',null);cause('no reference yet',{},undefined,null);
cause('too fast in',{vin:24,vmin:11,brk:10},'fast-in');cause('very slow in',{vin:12,vmin:14.5},'slow-in');cause('braked early',{brk:34,vin:19},'early-brake');
cause('slow in the middle',{vmin:11},'slow-mid');cause('late on the gas',{thr:14},'late-gas');cause('coasting',{coast:.7},'coast');cause('sliding',{slip:17},'slide');
cause('missed the apex',{lmid:.5},'apex');cause('turned in from the inside',{lin:1},'tight-in');cause('slow out',{vout:17},'slow-out');cause('braked for the next corner too soon',{vout:12,bout:true},'brake-out');cause('slow after a crash one corner earlier',{vin:9,vmin:9,after:'T6'},'after');cause('nothing stands out',{},'unclear');
cause('as good as the best',{ct:1.65,vmin:11},undefined);
// never braked, never lifted
cause('no pedals recorded',{brk:null,thr:null,vmin:11},'slow-mid');cause('best pass did not brake',{brk:12},'early-brake',{...best,brk:null});
// the whole session: the same cause with different numbers must add up, and beat a small loss that is seen more often
const T1={id:0,name:'T1',first:true},T2={id:1,name:'T2'},lap=(n,t,xs,o={})=>({n,t,s:[t/3,t/3,t/3],valid:true,corners:xs.map((x,i)=>({...x,id:i})),...o});
const L=[lap(1,46,[pass({ct:3}),pass({ct:2.5,vmin:9})],{stand:true}),lap(2,42,[best,pass({ct:2.4,vmin:10})]),lap(3,41,[best,pass({ct:1.75})]),lap(4,40,[best,pass({ct:1.74})]),lap(5,39,[best,pass({ct:1.73})])];
const R=C.review(L,{0:best,1:best},[T1,T2]);
ok('T2 cause '+R.cs[1].main.code,R.cs[1].main.code==='slow-mid');ok('text from the worst lap',/32 against/.test(R.cs[1].main.d.what));ok('T1 standing start counted',R.cs[0].loss===0);
ok('standing lap in the average',Math.abs(R.avg-40.5)<1e-9);ok('best',R.best===39);ok('work list',R.work.length===1&&R.work[0].c===T2);
// a slow lap driven before the best one still counts as a loss
ok('losses use one reference',Math.abs(R.cs[1].loss-(.9+.8+.15+.14+.13)/5)<1e-9);
// a lap off the track cannot be the best
const V=C.review([lap(2,38,[best,best],{valid:false,secOff:[true,false,false]}),lap(3,41,[best,best])],{},[T1,T2]);ok('invalid lap set the best',V.best===41&&V.quick===38);ok('cut sector in the theoretical best',Math.abs(V.theo-(41/3+38/3*2))<1e-9);
const E0=C.review([],{},[T1,T2]);ok('empty session',E0.best===null&&E0.theo===null&&E0.work.length===0);
console.log(fail.length?'FAIL\n'+fail.join('\n'):'PASS');process.exitCode=fail.length?1:0;
