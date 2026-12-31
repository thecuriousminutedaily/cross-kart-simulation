// Wheel, pedal and gamepad checks with pretend devices. Run from the repo root:  node tests/pads_test.js
const makePads=require('../input.js'),fail=[],ok=(n,c)=>{if(!c)fail.push(n)},near=(a,b)=>Math.abs(a-b)<.03;
let T=0,dev=[],saved=null;const mk=()=>makePads({pads:()=>dev,load:()=>saved,save:m=>{saved=m&&JSON.parse(JSON.stringify(m))},now:()=>T});
const b=n=>Array.from({length:n},()=>({value:0,pressed:false})),press=(d,i,v)=>{d.buttons[i]={value:v,pressed:v>.5}};
// a wheel whose centre is 0, and separate pedals that rest at 1, go to -1 when pressed, and report 0 until first touched
const wheel={id:'Wheel (Vendor: 1)',index:0,mapping:'',axes:[0,0,0],buttons:b(12)},ped={id:'Pedals',index:1,mapping:'',axes:[0,0,0],buttons:b(0)};dev=[null,wheel,ped];
let P=mk();ok('unknown wheel is noticed',P.unknown().length===2);
const wait=ms=>{for(let t=0;t<ms;t+=16){T+=16;P.tick()}};
P.start();wait(100);
for(const x of[-.2,-.5,-.6]){wheel.axes[0]=x;wait(50)}wait(500);ok('left found',P.W.i===1);
wheel.axes[0]=0;wait(300);ok('waits for right',P.W.i===1);wheel.axes[0]=.6;wait(500);ok('right found',P.W.i===2);wheel.axes[0]=0;wait(100);
const pedal=i=>{for(const x of[.6,0.1,-.5,-1]){ped.axes[i]=x;wait(40)}wait(500);for(const x of[-.4,.3,1]){ped.axes[i]=x;wait(40)}wait(500)};
pedal(1);ok('gas found',P.W.i===3);pedal(2);ok('brake found',P.W.i===4);P.skip();
for(const i of[4,5]){wait(50);press(wheel,i,1);wait(500);press(wheel,i,0);wait(500)}P.skip();P.skip();ok('finished',P.W.done&&!P.W.on&&!!saved);
let r=P.read();ok('at rest '+JSON.stringify(r),r.thr===0&&r.brk===0&&r.st===0);
wheel.axes[0]=-.3;ped.axes[1]=0;r=P.read();ok('half left, half gas '+JSON.stringify(r),near(r.st,.5)&&near(r.thr,.48)&&r.brk===0);
wheel.axes[0]=.9;ped.axes[1]=1;ped.axes[2]=-1;r=P.read();ok('full right, full brake',near(r.st,-1)&&r.thr===0&&near(r.brk,1));
press(wheel,4,1);ok('shift up once',P.read().ev.up===1&&!P.read().ev.up);press(wheel,4,0);
// next day: the pedals report 0 until touched, which must not be read as half gas
wheel.axes=[0,0,0];ped.axes=[0,0,0];P=mk();r=P.read();ok('untouched pedals give no gas '+r.thr+' '+r.brk,r.thr===0&&r.brk===0);ped.axes[1]=1;ok('released pedal',P.read().thr===0);ped.axes[1]=.02;ok('pressed pedal',near(P.read().thr,.47));ok('known now',P.unknown().length===0);
P.nav();ped.axes[1]=-1;wheel.axes[0]=0;ok('gas chooses in menus',P.nav()==='ok'&&P.nav()===null);wheel.axes[0]=.6;ok('wheel changes a row',P.nav()==='right');
// one axis for both pedals
saved={steer:{id:'C',k:'a',i:0,mid:0,left:-1,right:1},gas:{id:'C',k:'a',i:1,rest:0,full:-1},brake:{id:'C',k:'a',i:1,rest:0,full:1}};const C={id:'C',index:0,mapping:'',axes:[0,-1],buttons:b(4)};dev=[C];P=mk();r=P.read();ok('shared axis gas',near(r.thr,1)&&r.brk===0);C.axes[1]=1;r=P.read();ok('shared axis brake',near(r.brk,1)&&r.thr===0);
// an ordinary gamepad with nothing set up
saved=null;const G={id:'Pad',index:0,mapping:'standard',axes:[.09,0,0,0],buttons:b(17)};dev=[G];P=mk();r=P.read();ok('no jump after the dead zone '+r.st,Math.abs(r.st)<.02);G.axes[0]=-1;press(G,7,.6);press(G,0,1);press(G,9,1);r=P.read();ok('gamepad',near(r.st,1)&&near(r.thr,.6)&&r.hb===1&&r.ev.menu===1);
P=mk();press(G,13,1);ok('menu down',['down','ok'].includes(P.nav()));dev=[];ok('nothing connected',P.read().thr===0&&P.nav()===null);
// broken saved set-up
saved='nonsense';P=mk();ok('bad saved data',P.read().thr===0);
console.log(fail.length?'FAIL\n'+fail.join('\n'):'PASS');process.exitCode=fail.length?1:0;
