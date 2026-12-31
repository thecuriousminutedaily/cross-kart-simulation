// Gamepads, steering wheels and pedals. Any axis or button on any connected device can be given a job, so a wheel and separate USB pedals work together.
// makePads takes the browser's gamepad list and a place to store the set-up, so tests/pads_test.js can check it with pretend devices.
(function(root,make){if(typeof module==='object'&&module.exports)module.exports=make();else root.makePads=make()})(typeof self!=='undefined'?self:this,function(){
return function makePads({pads,load,save,now}){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),btn=b=>b==null?0:typeof b==='object'?b.value||(b.pressed?1:0):+b;
 const list=()=>{try{return[...(pads()||[])].filter(p=>p&&p.connected!==false)}catch(e){return[]}};
 let map=null;try{map=load()}catch(e){}if(!map||typeof map!=='object')map=null;
 // A wheel reports 0 on every axis until that axis first moves. Pedals rest at one end, so that 0 would read as half gas: ignore an axis until it is not exactly 0.
 const awake=new Set(),raw=(p,s)=>{if(s.k==='b')return btn(p.buttons[s.i]);const x=p.axes[s.i]||0,id=p.index+':'+s.i;if(x!==0)awake.add(id);return awake.has(id)?x:null};
 const find=s=>s&&list().find(p=>p.id===s.id),part=s=>{const p=find(s);if(!p)return 0;const x=raw(p,s);if(x==null)return 0;const v=clamp((x-s.rest)/((s.full-s.rest)||1),0,1);return v<.04?0:(v-.04)/.96};
 const ROLES=['gas','brake','hb','up','down','cam','reset','menu'];
 // standard gamepads need no set-up
 const STD={up:5,down:4,cam:3,reset:8,menu:9},was={},edge=(k,v)=>{const w=was[k];was[k]=v;return v&&!w};
 function read(){const o={st:0,thr:0,brk:0,hb:0,analog:false,ev:{}},ps=list(),used=new Set();
  if(map&&map.steer){const s=map.steer,p=find(s);if(p){used.add(p.id);const x=raw(p,s);if(x!=null){const l=(x-s.mid)/((s.left-s.mid)||1),r=(x-s.mid)/((s.right-s.mid)||1),v=l>r?clamp(l,0,1):-clamp(r,0,1);o.st=Math.abs(v)<.015?0:v}}}
  if(map)for(const k of ROLES){const s=map[k];if(!s||!find(s))continue;used.add(s.id);const v=part(s);if(k==='gas')o.thr=v;else if(k==='brake')o.brk=v;else if(k==='hb')o.hb=v>.4?1:0;else if(edge('m'+k,v>.5))o.ev[k]=1}
  for(const p of ps){if(used.has(p.id))continue;const x=p.axes[0]||0,dz=.08;if(Math.abs(x)>dz&&!o.st)o.st=-Math.sign(x)*(Math.abs(x)-dz)/(1-dz);
   o.thr=Math.max(o.thr,btn(p.buttons[7]));o.brk=Math.max(o.brk,btn(p.buttons[6]));if(btn(p.buttons[0])>.5)o.hb=1;
   for(const k in STD)if(edge(p.index+k,(p.mapping==='standard'||k==='up'||k==='down')&&btn(p.buttons[STD[k]])>.5))o.ev[k]=1}
  o.st=clamp(o.st,-1,1);return o}
 // moving around menus with a pad: d-pad or stick, A to choose, B to go back
 function nav(){let r=null;for(const p of list()){const b=i=>btn(p.buttons[i])>.5,std=p.mapping==='standard',y=std?p.axes[1]||0:0,x=std?p.axes[0]||0:0;
  for(const[k,v]of[['up',std&&(b(12)||y<-.6)],['down',std&&(b(13)||y>.6)],['left',std&&(b(14)||x<-.6)],['right',std&&(b(15)||x>.6)],['ok',std&&b(0)],['back',std&&b(1)]])if(edge(p.index+'n'+k,v))r=k}
  // a wheel that was set up: turn it to change, shift buttons to move, gas to choose, brake or the menu button to go back
  if(map){let st=0;const s=map.steer,p=find(s);if(p){const x=raw(p,s);if(x!=null){const l=(x-s.mid)/((s.left-s.mid)||1),q=(x-s.mid)/((s.right-s.mid)||1);st=l>q?-l:q}}
   for(const[k,v]of[['left',st<-.6],['right',st>.6],['up',part(map.up)>.5],['down',part(map.down)>.5],['ok',part(map.gas)>.6],['back',part(map.menu)>.5||part(map.brake)>.6]])if(edge('nw'+k,v))r=k}return r}
 // --- set-up: asks for one control at a time and watches which one moves
 const STEPS=[['left','Turn the wheel (or stick) as far LEFT as you want to turn it, and hold it there.'],['right','Now turn it the same way to the RIGHT, and hold it there.'],['gas','Press the GAS all the way down, hold it, then let go.'],['brake','Press the BRAKE all the way down, hold it, then let go.'],
  ['hb','Press or pull the HANDBRAKE, then let go.',1],['up','Press the button for SHIFT UP.',1],['down','Press the button for SHIFT DOWN.',1],['reset','Press the button for RESET TO TRACK.',1],['menu','Press the button for the PAUSE MENU.',1]];
 const snap=()=>list().map(p=>({id:p.id,index:p.index,a:[...p.axes],b:p.buttons.map(btn)}));
 const W={on:false,i:0,note:'',names:[]};let base=null,held=null,t0=0,out=null;
 const next=()=>{W.i++;held=null;base=null;if(W.i>=STEPS.length){W.on=false;W.done=true;map=out;save(map)}};
 function start(){Object.assign(W,{on:true,done:false,i:0,note:''});out={};held=null;base=null}
 function tick(){if(!W.on)return;const s=snap(),t=now();W.names=s.map(p=>p.id.replace(/\s*\(.*$/,''));if(!s.length){W.note='No wheel or gamepad found. Plug it in and press a button on it.';base=null;return}W.note='';if(!base||base.length!==s.length){base=s;held=null;return}
  const step=STEPS[W.i][0],read1=h=>{const p=s.find(q=>q.id===h.id);return p?(h.k==='a'?p.a[h.i]:p.b[h.i]):0};
  if(held&&held.rel){const x=read1(held),far=Math.abs(x-held.full)>.3;if(!far){held.t=t;held.last=x;return}if(Math.abs(x-held.last)>.03){held.last=x;held.t=t;return}if(t-held.t<250)return;out[step]={id:held.id,k:held.k,i:held.i,rest:x,full:held.full};next();return}
  // the control that has moved furthest since this step began
  let m=null;s.forEach((p,j)=>{const q=base[j];p.a.forEach((x,i)=>{const d=Math.abs(x-q.a[i]);if(step==='right'&&(!out.steer||p.id!==out.steer.id||i!==out.steer.i||(x-out.steer.mid)*(out.steer.left-out.steer.mid)>=0))return;if(step!=='right'&&step!=='left'&&out.steer&&p.id===out.steer.id&&i===out.steer.i)return;
    const e=step==='right'?Math.abs(x-out.steer.mid):d;if(e>.3&&(!m||e>m.d))m={id:p.id,k:'a',i,x,d:e,rest:q.a[i]}});
   if(step!=='left'&&step!=='right')p.b.forEach((x,i)=>{q.b[i]=Math.min(q.b[i],x);const d=x-q.b[i];if(d>.5&&(!m||d>m.d))m={id:p.id,k:'b',i,x,d,rest:0}})});
  if(!m){held=null;return}if(!held||held.i!==m.i||held.k!==m.k||held.id!==m.id||Math.abs(held.full-m.x)>.03){held={...m,full:m.x,t};return}if(t-held.t<350)return;
  if(step==='left'){out.steer={id:m.id,k:'a',i:m.i,mid:m.rest,left:m.x,right:2*m.rest-m.x};next()}
  else if(step==='right'){out.steer.right=m.x;out.steer.mid=Math.abs(out.steer.mid-(out.steer.left+m.x)/2)<.12*Math.abs(m.x-out.steer.left)?out.steer.mid:(out.steer.left+m.x)/2;next()}
  else{held.rel=true;held.last=m.x;held.t=t}}
 return{read,nav,list,W,STEPS,start,tick,skip(){if(W.on&&STEPS[W.i][2])next()},cancel(){W.on=false},clear(){map=null;save(null)},get map(){return map},
  unknown:()=>list().filter(p=>p.mapping!=='standard'&&!(map&&Object.values(map).some(s=>s&&s.id===p.id))),
  rumble(strong,ms){for(const p of list()){const v=p.vibrationActuator;try{v&&v.playEffect&&v.playEffect('dual-rumble',{duration:ms,strongMagnitude:strong,weakMagnitude:strong*.6}).catch(()=>{})}catch(e){}}}}}});
