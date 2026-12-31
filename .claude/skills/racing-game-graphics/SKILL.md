---
name: racing-game-graphics
description: Builds a racing game in three.js that looks real, or adds the missing effects to an existing one. Procedural modeling of road, town and trees, live reflections on the car, parallax mapping for a road with depth, leaf translucency, cascaded shadow maps, ripple simulation with spray, volumetric tire smoke, heat haze, god rays and motion blur. No models or images to download. Use it when the user wants a racing, driving, drifting, rally or kart game, a car chase or a race track in the browser, says a driving game looks flat, plastic or like a tech demo, or asks for one of these effects in three.js. Works with 3D Car Builder, which makes real car bodies. Not for Unity, Unreal, Godot or 2D games.
license: MIT
metadata:
  author: AugmentClaude Team
---

# Racing Game Graphics

`race.js`, at the end, does the hard part. Spend your effort on **the track, the place and how the car drives**.

## 1. Set up

Copy the code out, never retype it:

```bash
S=~/.claude/skills/racing-game-graphics/SKILL.md   # or wherever this file is
for f in race game; do awk "/^\`\`\`js $f/{p=1;next} /^\`\`\`/{p=0} p" $S > $f.js; done
```

With the skill 3D Car Builder, take its `car.js` out the same way. `index.html` next to them:

```html
<!doctype html><html lang="en"><meta charset="utf-8"><title>Race</title><link rel="icon" href="data:,"><meta name="viewport" content="width=device-width"><style>body{margin:0;overflow:hidden;background:#000}</style>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.186.1/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.186.1/examples/jsm/"}}</script>
<script type="module" src="game.js"></script>
```

Serve the folder (`python3 -m http.server`): a double-clicked file stays black. In Vite or Next.js, `npm i three@0.186.1` replaces the import map.

## 2. A whole game

It drives itself until a key is pressed. WASD or arrows, space to drift, shift for nitro. `?s=560` starts at metre 560. **Turn it into what the user asked for**: their place, track, rules and look of the clock.

```js game.js
import * as T from 'three';
import * as R from './race.js';
const newCar = R.simpleCar; // with the skill 3D Car Builder: import { car as newCar } from './car.js' instead

const renderer = new T.WebGLRenderer({powerPreference: 'high-performance'}), scene = new T.Scene(), camera = new T.PerspectiveCamera(56, 1, .3, 900), {PI, abs, sin, cos, min, hypot, atan2} = Math, rnd = R.random(4), pick = (a) => a[rnd()*a.length | 0];
const resize = () => {renderer.setPixelRatio(min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth/innerHeight;}; addEventListener('resize', resize); resize(); document.body.append(renderer.domElement);
const race = R.createRace(renderer, scene, camera, {height: 27, turn: -72}), haze = race.haze.value, sky = scene.environmentIntensity;

// The circuit: [x, z] or [x, height, z]. s = metres along it, d = metres to the right of the middle
const road = R.track([[0, 0], [120, 0], [222, 14], [262, 70], [214, 118], [226, 196], [105, 224], [65, -.5, 226], [-5, -.5, 227], [-45, 226], [-140, 235], [-225, 175], [-235, 75], [-150, 8]]), L = road.length, side = road.width/2;
const ford = road.where(30, 226).s, t0 = road.where(-225, 175).s, t1 = t0 + 94; // the lake, the tunnel
const lake = (x, z) => R.smooth(70, 40, hypot((x - 5)*.9, z - 262)), hills = (x, z) => 14*sin(x*.017 + 1)*sin(z*.014) + 5*sin(x*.05)*cos(z*.043) + 4 + 24*R.smooth(230, 340, hypot(x, z - 110));
const land = R.land(road, {height: (x, z) => R.mix(hills(x, z), -4, lake(x, z)), color: (x, z, y) => y < -.3 ? 0x9a8d68 : y > 20 ? 0x7f8a55 : 0x4f8a22}), water = R.water({width: 230, length: 150}); water.position.set(5, -.22, 262); scene.add(road.road(), land, water);

// Kerbs, barriers, town, trees, tunnel
const kerb = new R.Parts().color(0x6d28d9).box(0, .03, 0, 1.3, .1, .85).color(0xf0eee8).box(1.3, .034, 0, 1.3, .1, .85).done(), barrier = new R.Parts().color(0xb9b4a8).box(0, .4, 0, 3.7, .8, .34).box(0, .08, 0, 3.7, .2, .6).done();
for (const q of [-1, 1]) {
	scene.add(R.copies(kerb, road.along(0, ford - 60, 2.6, q*(side + .4))));
	for (const [a, b] of [[0, ford - 62], [ford + 62, t0 - 3], [t1 + 3, L - 4]]) scene.add(R.copies(barrier, road.along(a, b, 3.9, q*(side + 2))));
	for (let s = 14; s < 215; s += 17) scene.add(road.place(R.house({seed: s + q, floors: pick([2, 3]), width: 10 + rnd()*4, wall: pick([0xe8b04a, 0xd98a8a, 0x9cc7b0, 0xe6d6b8, 0xb7a5d8]), shutter: pick([0x2f5a3a, 0x7a2030, 0x2b4a7a])}), s, q*(side + 11), q > 0 ? PI : 0));
}
for (const seed of [1, 2, 3]) {
	const spots = Array.from({length: 70}, () => {const {x, z} = road.at(235 + rnd()*(L - 250), pick([-1, 1])*(side + 7 + rnd()*rnd()*45)); return [x, land.y(x, z) - .2, z, rnd()*6, .8 + rnd()*.6];});
	scene.add(R.copies(R.tree({seed, height: 9 + seed*2}), spots.filter(([x, , z]) => !lake(x, z) && abs(road.where(x, z).d) > side + 5)));
}
const arch = Array.from({length: 17}, (_, i) => [-cos(i/16*PI)*(side + 2), sin(i/16*PI)*7 - .1]), wall = R.matte({color: 0x9a968c, side: T.DoubleSide});
for (let s = t0; s < t1; s += 12) scene.add(road.strip(arch, wall, {from: s, to: s + 9.5, step: .5, shadow: true})); // the gaps let the sun rays in

// The cars, the clock
const board = document.createElement('div'); board.style = 'position:fixed;left:24px;top:20px;font:700 20px/1.4 system-ui;color:#fff;text-shadow:0 1px 6px #000c;white-space:pre'; document.body.append(board); let lap = 1, time = 0, best = 0, half = false;
const car = race.add(newCar()), rival = race.add(newCar({color: 0xe0a000})), jets = (car.pipes ?? [[-2.35, .33, -.37], [-2.35, .33, .37]]).map((p) => {const f = R.flame(); f.position.set(...p); car.add(f); return f;});
const keys = {}, held = (...k) => k.some((q) => keys[q]), turn = (a) => atan2(sin(a), cos(a)), ahead = (a) => new T.Vector3(cos(a), 0, -sin(a));
let auto = true, s = +new URLSearchParams(location.search).get('s') || 0, v = 30, steer = 0, nitro = 0, dark = 0, dir = road.heading(s), move = dir, look = dir; car.position.copy(road.at(s)); // dir: where the nose points, move: where the car really goes
for (const k of ['keydown', 'keyup']) addEventListener(k, (e) => {keys[e.code] = k === 'keydown'; auto = false;});
function drive(dt) {
	let gas = held('KeyW', 'ArrowUp'), brake = held('KeyS', 'ArrowDown'), drift = held('Space'), boost = held('ShiftLeft', 'ShiftRight'), want = held('KeyA', 'ArrowLeft') - held('KeyD', 'ArrowRight');
	if (auto) {// it drives by itself until a key is pressed
		const bend = abs(turn(road.heading(s + 30) - road.heading(s))), to = road.at(s + 6 + v*.45, 1.5).sub(car.position); want = R.clamp(turn(atan2(-to.z, to.x) - dir)*3.2, -1, 1);
		boost = bend < .1; drift = bend > .5; gas = v < (boost ? 54 : 38 - bend*16); brake = !boost && v > 44 - bend*18;
	}
	const p = car.position, wet = water.wet(p); nitro += ((boost && !brake) - nitro)*min(1, dt*6); v = Math.max(-8, v + (gas*11 + nitro*13 - brake*24 - v*(.12 + v*.0022 + wet*.25))*dt);
	steer += (want*.5/(1 + abs(v)*.022) - steer)*min(1, dt*8); dir += steer*v*(drift ? .55 : .37)*dt; move += turn(dir - move)*min(1, dt*(drift ? 1.7 : 7)); p.addScaledVector(ahead(move), v*dt);
	const here = road.where(p.x, p.z, s), slip = turn(dir - move), edge = side + 1.4; s = here.s; if (abs(here.d) > edge) {p.copy(road.at(s, Math.sign(here.d)*edge)); v *= 1 - dt*1.5;}
	time += dt; half ||= abs(s/L - .5) < .1; if (half && s < 40) {best = min(best || time, time); lap++; time = 0; half = false;} // a lap counts only by way of the far side
	board.textContent = `Lap ${lap}  ${time.toFixed(1)}${best ? `  best ${best.toFixed(1)}` : ''}\n${abs(v*3.6).toFixed()} km/h`;
	p.y = here.y + .02; car.rotation.set(-steer*v*.004, dir, 0, 'YXZ'); car.roll(v*dt, steer); for (const f of jets) f.power.value = nitro;
	if (abs(slip) > .12 && v > 9 && !wet) for (const w of car.wheels.slice(2)) race.smoke.puff(w.getWorldPosition(new T.Vector3()).setY(here.y + .35), ahead(move).multiplyScalar(v*.3));
	road.place(rival, s + 16 + sin(R.world.time.value*.3)*6, -3.2, 0, .02); rival.roll(v*dt);
	dark += ((s > t0 - 5 && s < t1 - 8) - dark)*min(1, dt*4); race.haze.value = haze + dark*.03; scene.environmentIntensity = sky*(1 - dark*.8); // dark and dusty in the tunnel, so the sun rays show
	look += turn(move + slip*.35 - look)*min(1, dt*5); camera.position.copy(p).addScaledVector(ahead(look), -6.6 - nitro*.8).y += 1.95; camera.lookAt(p.clone().addScaledVector(ahead(look), 4).setY(p.y + .95)); camera.fov = (camera.aspect < 1 ? 78 : 56) + nitro*9; camera.updateProjectionMatrix();
}
let last = performance.now(); renderer.setAnimationLoop((now) => {const dt = min(.05, Math.max(.001, (now - last)/1000)); last = now; drive(dt); race.update(dt); race.render();});
```

## 3. The effects

| Effect | Where | What makes it look right |
|---|---|---|
| Procedural modeling | `Parts` `house` `tree` `copies` `track` `land` | Real sizes: storey 3 m, lane 3.5, barrier 0.8. Detail close to the road |
| Dynamic reflections | `race.add(car)` | Walls, trees, arches beside the road. On an empty plain the car looks like plastic |
| Parallax mapping | `road.road()`, `asphalt()` | Low sun, camera near the road. `depth` above 0.06 tears |
| Leaf translucency | `tree()`, `leaf()` | Drive towards the sun, trees between |
| Cascaded shadow maps | `createRace` | Sun from the side, shadows across the road. A larger `shadowFar` makes all of it coarser |
| Ripple simulation | `water()` | Road 0.2 to 0.4 m below the water |
| Volumetric smoke | `race.smoke.puff(at, speed, size)` | One puff per rear wheel and frame, only while sliding. On gravel always, size .25 |
| Heat haze | `flame()` | Lines and edges behind the flame, not plain sky |
| God rays | `race.haze.value` | Sun ahead, dark around, gaps for the beams: arches, trees. 0.001 is clear air, 0.03 dusty |
| Motion blur | `shutter` | Low camera, wide view (56 to 70). Longer than 1/60 is mush |

`on.smoke.value = 0` turns one off (`mirror parallax leaves shadows ripples smoke haze rays blur`), for a before and after.

## 4. Other places

`turn` is where the sun stands: 0 is ahead when driving along +x, 90 along +z. On a straight at metre s, `turn: -road.heading(s)*57.3` puts it ahead.

| Place | `createRace(..., {})` | And |
|---|---|---|
| Golden evening | `height: 11, color: 0xffb070, zenith: 0x3f6fae, horizon: 0xf3c79a, ambient: .6, haze: .003` | Sun ahead on the long straight |
| Night | `height: 35, color: 0x9db8ff, strength: .5, zenith: 0x0a1430, horizon: 0x1c2c50, ambient: .3, bloom: .6` | Two `SpotLight(0xfff2dc, 180, 110, .42, .8, 1)` on the car, aimed 20 m ahead |
| Desert | `height: 38, zenith: 0x2f6fc0, horizon: 0xe9d3b0, clouds: .1, dust: 0xd8b48a` | Land `0xc99a5e`, low trees `leaves: 0x8a8a4a` |
| Desert sunset | `height: 9, color: 0xff8a4a, zenith: 0x4a5a9a, horizon: 0xffb98a, ambient: .6, haze: .004, dust: 0xd8c8b8` | The same |
| Snow | `height: 22, strength: 3.4, zenith: 0x4f86c6, horizon: 0xe6eef7` | Land `0xeef3fa`, `leaves: 0xe6edf5` |

- **Gravel road:** `road.road({lines: false, tint: 0xc9a273, depth: .055})`. `dust` colors the smoke.
- **Anything along the road:** `road.strip([[d, height], ...], material, {from, to})` pulls a side view along it: walls, ditches, tunnels.
- **River:** the road dips with `[x, -.35, z]` between two points at height 0, the land beside it goes below -1, `water({width, length})` lies at y = -.18. It cannot be turned, so let the road cross it along x or z. `clear: .1` is muddy, 1 is clear.
- **Canyon:** `R.land(road, {flat: 12, blend: 14, height: () => 30})`.
- **Rocks:** `new R.Parts().color(0xa5654a).add(new T.IcosahedronGeometry(2, 2)).done()`, its points moved by a function of their place. Random numbers tear it.

## 5. A game that exists already

1. `createRace` brings its own sun, sky and picture passes: take out the old lights, `scene.background`, fog and EffectComposer.
2. In the loop: `race.update(dt); race.render()` instead of `renderer.render(scene, camera)`.
3. `race.add(car)` for all that moves, the player first, or motion blur smears it. Any model works: y up, nose along +x. With `car.wheels` (four objects) the water knows the wheels.
4. Road: `asphalt()` on your own mesh if its uv is in metres (u across from the middle, v along), or lay `track(points).road()` over it.

It needs `WebGLRenderer`, not `WebGPURenderer`.

## 6. Before you hand it over

- Look at it: a straight, a bend, the water, the tunnel mouth. No warnings in the console.
- Watch a whole lap. Nothing stands on the road or in the camera's way.
- Too slow? In this order: `setPixelRatio(1)`, fewer trees, `shadowSize: 1024`, `mirrorSize: 128`. On a phone all four.
- What makes it a game: a start light, rivals that race, a finish, sound. Ask which matter.

```js race.js
// race.js, for three.js r186 or newer. Metres, y is up, cars look along +x
import * as T from 'three';
import {SunLight} from 'three/addons/lights/SunLight.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';

const {PI,abs,min,max,sin,cos,sqrt,hypot,floor,ceil,round,exp,atan2}=Math,TAU=PI*2,set=Object.assign;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),V4=()=>new T.Vector4(),M4=()=>new T.Matrix4(),C=(c)=>new T.Color(c),val=(value)=>({value});
export const clamp=(x,a=0,b=1)=>min(b,max(a,x)),mix=(a,b,t)=>a + (b - a)*t,smooth=(a,b,x)=>{x=clamp((x - a)/(b - a)); return x*x*(3 - 2*x);};
export const random=(seed=1)=>{seed=seed*7919 % 2147483647 || 1; return ()=>(seed=seed*16807 % 2147483647)/2147483647;};
const geo=(lists,index)=>{const g=new T.BufferGeometry(); for (const k in lists) g.setAttribute(k,new T.Float32BufferAttribute(...lists[k])); if (index) g.setIndex(index); return g;};
const solid=(g,m)=>set(new T.Mesh(g,m),{castShadow:true,receiveShadow:true});

// One switch per effect, 0 to 1
export const on={}; for (const k of ['mirror','parallax','leaves','shadows','ripples','smoke','haze','rays','blur']) on[k]=val(1);

// == 1. Procedural modeling
export function simpleCar({color=0x5a1fd8}={}) {// a stand-in for 3D Car Builder, with the same .wheels and .roll
	const car=new T.Group(),skin=(color,roughness,more)=>new T.MeshPhysicalMaterial({color,roughness,...more}),hull=(w,m,low,top)=>{// a side view pulled to a width
		const s=new T.Shape().moveTo(...low[0]); for (const q of low) q[2] ? s.absarc(...q,PI,0,true) : s.lineTo(...q); s.splineThru(top.map((q)=>new T.Vector2(...q)));
		car.add(solid(new T.ExtrudeGeometry(s,{depth:w,bevelSize:.16,bevelThickness:.16,bevelOffset:-.16,bevelSegments:5,curveSegments:24}).translate(0,0,-w/2),m));};
	hull(1.58,skin(color,.4,{metalness:.5,clearcoat:1}),[[-2.25,.3],[-1.36,.33,.43],[1.35,.33,.42],[2.2,.25]],[[2.28,.45],[1.6,.74],[.7,.86],[-1.2,.95],[-2.2,.93],[-2.25,.3]]);
	hull(1.1,skin(0x080a0e,.05),[[-2,.7],[1.3,.7]],[[.9,.86],[.1,1.14],[-.7,1.15],[-1.7,.97],[-2,.7]]);
	for (const [x,y,emissive] of [[2.2,.55,0xffffff],[-2.24,.8,0xff2010]]) car.add(new T.Mesh(new T.BoxGeometry(.08,.05,1.5).translate(x,y,0),new T.MeshStandardMaterial({emissive,emissiveIntensity:2})));
	const tyre=new T.CylinderGeometry(.345,.345,.25,40).rotateX(PI/2),rim=mergeGeometries([...'0123456789'].map((i)=>new T.BoxGeometry(.25,.05,.03).translate(.12,0,i % 2 ? .12 : -.12).rotateZ(i*TAU/5)));
	car.wheels=[[1.35,.82],[1.35,-.82],[-1.36,.82],[-1.36,-.82]].map(([x,z])=>{const w=new T.Group().add(solid(tyre,skin(0x0c0c0d,.85)),solid(rim,skin(0x9a9ca2,.3))); w.position.set(x,.345,z); w.rotation.order='YXZ'; car.add(w); return w;});
	car.roll=(metres,steer=0)=>{for (const w of car.wheels) {w.rotation.z -= metres/.345; if (w.position.x > 0) w.rotation.y=steer;}}; return car;
}
export class Parts {// many coloured pieces, one mesh
	list=[]; base=M4(); tint=C(0x888888);
	color(c) {this.tint=C(c); return this;}
	at(x,y,z,turn=0) {this.base.makeRotationY(turn).setPosition(x,y,z); return this;} // what follows starts here
	add(g,m=M4()) {g=(g.index ? g.toNonIndexed() : g).applyMatrix4(m).applyMatrix4(this.base); this.list.push(g.setAttribute('color',new T.Float32BufferAttribute(Array.from(g.attributes.position.array,(_,i)=>this.tint.toArray()[i % 3]),3))); return this;}
	box(x,y,z,w,h,d,turn=[0,0,0]) {return this.add(new T.BoxGeometry(w,h,d),M4().makeRotationFromEuler(new T.Euler(...turn)).setPosition(x,y,z));}
	tube(points,r,end=r,sides=6) {// from radius r to radius end
		const n=points.length + 1,c=new T.CatmullRomCurve3(points.map((p)=>V(...p))),g=new T.TubeGeometry(c,n,r,sides),a=g.attributes.position,q=V();
		for (let i=0; i < a.count; i++) {const t=floor(i/(sides + 1))/n,o=c.getPointAt(t); a.setXYZ(i,...q.fromBufferAttribute(a,i).sub(o).multiplyScalar(mix(1,end/r,t)).add(o));} return this.add(g);}
	done(m=matte()) {return solid(mergeGeometries(this.list),m);}
}
export function house({seed=1,width=11,depth=8,floors=2,wall=0xe0a040,roof=0xb04a2a,shutter=0x2f5a3a}={}) {// the door looks along +z
	const r=random(seed),P=new Parts(),h=floors*3.1 + .4,n=round(width/2.7),up=depth*.36,k=depth/2 + .7,tilt=atan2(up,depth/2),white=0xf2eee4,door=floor(r()*n);
	P.color(wall).box(0,h/2,0,width,h,depth).add(new T.CylinderGeometry(1,1,width,3).rotateZ(PI/2).rotateX(-PI/2).scale(1,up/1.5,depth/1.732).translate(0,h + up/3,0)).color(white).box(0,h - .1,0,width + .16,.22,depth + .16); for (const x of [-1,1]) for (const z of [-1,1]) P.box(x*width/2,h/2,z*depth/2,.35,h,.35);
	for (const s of [1,-1]) for (let i=0; i < 12; i++) {const t=(i + .5)/12; P.color(C(roof).multiplyScalar(.8 + .4*r())).box(0,h + up*(1 - t*k/(depth/2)) + .07,s*t*k,width + 1.1,.06,k/cos(tilt)/12 + .06,[s*(tilt + .06),0,0]);} // rows of tiles
	P.color(0x7a4030).box(width*.28,h + depth*.4,-1,.8,2,.7).color(0x8d8880).box(0,.2,0,width + .3,.5,depth + .3);
	const hole=(x,y,w,h,c)=>P.color(white).box(x,y,.05,w + .25,h + .25,.1).color(c).box(x,y,.06,w,h,.1);
	for (let f=0; f < floors; f++) for (let a=0; a < 4; a++) for (let i=0,m=a % 2 ? 2 : n; i < m; i++) {// windows on all four sides
		const w=a % 2 ? depth : width,x=(i + .5)/m*w - w/2,y=1.9 + f*3.1,t=a*PI/2,o=(width + depth - w)/2; P.at(sin(t)*o,0,cos(t)*o,t); if (!f && !a && i === door) {hole(x,1.4,1.1,2.3,shutter); continue;}
		hole(x,y,1,1.4,0x27323c).color(white).box(x,y,.1,.05,1.4,.06).box(x,y + .15,.1,1,.05,.06).box(x,y - .85,.12,1.4,.08,.25).color(shutter); for (const s of [-.9,.9]) P.box(x + s,y,.05,.5,1.6,.08);
	}
	return P.done();
}
export function tree({seed=1,height=9,wide=.5,leaves=0x6f9a1e,bark=0x4a3b2e,cards=17}={}) {
	const r=random(seed),H=height,P=new Parts().color(bark),tips=[],any=()=>V(r() - .5,r() - .5,r() - .5),p=[],n=[],u=[],c=[],t=new T.Group();
	const grow=(from,d,len,rad,deep)=>{
		const q=[from]; for (let i=0; i < 3; i++) {d=d.clone().addScaledVector(any(),.35).normalize(); q.push(q[i].clone().addScaledVector(d,len/3));}
		P.tube(q,rad,rad*.55,deep ? 5 : 8); if (deep === 2) return tips.push(...q.slice(1));
		for (let i=0,m=deep ? 3 : 7; i < m; i++) {const a=i*2.4 + r(); grow(q[deep ? 1 + i : i < 2 ? 2 : 3],V(cos(a),deep ? .25 : mix(.1,1,i/m),sin(a)).normalize().lerp(d,.25).normalize(),len*(deep ? .62 : wide),rad*.5,deep + 1);}
	};
	grow(V(0,-.3,0),V(0,1,0),H*.55,H*.03,0);
	for (const o of tips) for (let i=0; i < cards; i++) {// cards of leaves, lit like one round crown
		const q=any().multiplyScalar(H*.22).add(o),a=any().normalize(),b=any().cross(a).normalize(),s=H*(.05 + .03*r()),k=q.clone().sub(V(0,H*.52,0)).normalize(),tint=C(leaves).offsetHSL((r() - .5)*.03,0,(r() - .5)*.07);
		for (const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]) {p.push(...q.clone().addScaledVector(a,x*s).addScaledVector(b,y*s)); n.push(...k); u.push(x/2 + .5,y/2 + .5); c.push(...tint);}
	}
	t.add(P.done(),solid(geo({position:[p,3],normal:[n,3],uv:[u,2],color:[c,3]}),leaf())); return t;
}
export function copies(object,spots) {// spots: [[x, y, z, turn, size], ...]
	const g=new T.Group(); object.updateMatrixWorld(true);
	object.traverse((o)=>{if (!o.isMesh) return; const I=new T.InstancedMesh(o.geometry,o.material,spots.length); spots.forEach(([x,y,z,a=0,s=1],i)=>I.setMatrixAt(i,M4().makeRotationY(a).scale(V(s,s,s)).setPosition(x,y,z).multiply(o.matrixWorld))); I.castShadow=I.receiveShadow=true; g.add(I);});
	return g;
}

// A road through [x, z] or [x, height, z]. s: metres along it, d: metres right of the middle
export function track(points,{width=14,closed=true}={}) {
	const line=new T.CatmullRomCurve3(points.map((p)=>p.length > 2 ? V(...p) : V(p[0],0,p[1])),closed,'centripetal'),length=line.getLength(),n=ceil(length/2),P=line.getSpacedPoints(n),wrap=(i)=>closed ? (i % n + n) % n : clamp(i,0,n),D=P.map((_,i)=>P[wrap(i + 1)].clone().sub(P[wrap(i - 1)]).normalize());
	const read=(A,s)=>{s *= n/length; const i=floor(s); return A[wrap(i)].clone().lerp(A[wrap(i + 1)],s - i);},heading=(s)=>{const t=read(D,s); return atan2(-t.z,t.x);};
	const at=(s,d=0,h=0)=>{const a=heading(s); return read(P,s).add(V(sin(a)*d,h,cos(a)*d));};
	const where=(x,z,guess)=>{// the other way round. guess: the last s, it looks close by only
		let b=0,q=1e9; for (let i=0; i < n; i++) {const p=P[i],d=(p.x - x)**2 + (p.z - z)**2; if (d < q && !(abs(sin((i/n - guess/length)*PI)) > .1)) {q=d; b=i;}}
		const t=D[b],X=x - P[b].x,Z=z - P[b].z,s=b/n*length + X*t.x + Z*t.z; return {s,d:Z*t.x - X*t.z,y:read(P,s).y};};
	const strip=(profile,material,{from=0,to=length,step=2,shadow=false}={})=>{// profile: [d, height] points across
		const m=ceil((to - from)/step),p=[],u=[],I=[],w=profile.length;
		for (let i=0; i <= m; i++) profile.forEach(([d,h],j)=>{const s=mix(from,to,i/m),a=i*w + j; p.push(...at(s,d,h)); u.push(d,s); if (i < m && j < w - 1) I.push(a,a + 1,a + w,a + 1,a + w + 1,a + w);});
		const g=geo({position:[p,3],uv:[u,2],color:[p.map(()=>1),3]},I); g.computeVertexNormals(); return set(solid(g,material),{castShadow:shadow});};
	const along=(from,to,step,d,turn=0)=>Array.from({length:max(0,floor((to - from)/step))},(_,i)=>[...at(from + i*step,d),heading(from + i*step) + turn]); // spots for copies()
	const place=(o,s,d=0,turn=0,h=0)=>{o.position.copy(at(s,d,h)); o.rotation.y=heading(s) + turn; return o;};
	return {length,width,at,heading,where,strip,along,place,road:(options)=>strip([[-width/2,0],[0,.04],[width/2,0]],asphalt({width,...options}))};
}
export function land(road,{size=700,cells=220,height=()=>0,color=()=>0x5f8a2c,flat=16,blend=40}={}) {// flat beside the road, then height(x, z). .y(x, z): the ground
	const g=new T.PlaneGeometry(size,size,cells,cells).rotateX(-PI/2),p=g.attributes.position,c=[],y=(x,z)=>{const w=road.where(x,z); return mix(w.y - .12,height(x,z),smooth(flat,flat + blend,abs(w.d)));};
	for (let i=0; i < p.count; i++) {const x=p.getX(i),z=p.getZ(i),h=y(x,z); p.setY(i,h); c.push(...C(color(x,z,h)));}
	g.setAttribute('color',new T.Float32BufferAttribute(c,3)); g.computeVertexNormals(); return set(solid(g,matte({grain:.5,tile:5})),{castShadow:false,y});
}
// == Materials. They all read these
export const world={time:val(0),sun:val(V(.5,.6,.4)),sunColor:val(C(0xffffff)),haze:val(C(0xffffff)),cube:val(null),noise:val(null),road:val(null)};
const tiling=(m,r)=>{// smooth noise that repeats after m cells
	const v=Array.from({length:m*m},r),at=(a,b)=>v[(a % m + m) % m + (b % m + m) % m*m];
	return (x,y)=>{x *= m; y *= m; const i=floor(x),j=floor(y),u=smooth(0,1,x - i); return mix(mix(at(i,j),at(i + 1,j),u),mix(at(i,j + 1),at(i + 1,j + 1),u),smooth(0,1,y - j));};
};
const picture=(n,pixel)=>{// pixel(x, y): 4 numbers from 0 to 1
	const p=new Uint8Array(n*n*4); for (let i=0; i < n*n; i++) p.set(pixel(i % n,floor(i/n)).map((v)=>clamp(v)*255),i*4);
	return set(new T.DataTexture(p,n,n),{wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true,anisotropy:8,needsUpdate:true});
};
const canvas=(n)=>new OffscreenCanvas(n,n).getContext('2d');
function bake() {
	const r=random(3),n=512,m=1024,layers=(sizes,weights,k)=>{const f=sizes.map((s)=>tiling(s,r)); return (x,y)=>f.reduce((a,g,i)=>a + g(x/k,y/k)*weights[i],0);};
	const h=layers([4,8,16,32,64,128],[.44,.256,.148,.086,.05,.02],n),cloud=layers([5,11,23],[.55,.3,.15],n),gravel=layers([40,90,200,420],[.2,.25,.3,.25],m);
	world.noise.value=picture(n,(i,j)=>[.5 + (h(i + 1,j) - h(i - 1,j))*5,.5 + (h(i,j + 1) - h(i,j - 1))*5,h(i,j),cloud(i,j)]); // slope, slope, height, clouds
	const g=canvas(m),nine=(draw)=>{for (const x of [-m,0,m]) for (const y of [-m,0,m]) {g.setTransform(1,0,0,1,x,y); g.beginPath(); draw();}}; // so it repeats without a seam
	g.fillRect(0,0,m,m); g.lineCap=g.lineJoin='round'; g.globalCompositeOperation='lighten';
	const crack=(x,y,to,w,len)=>{const p=[]; let a=to; for (let i=0; i < len; i++) {p.push([x,y]); a=mix(a,to,.12) + (r() - .5)*1.5; x += cos(a)*7; y += sin(a)*7; if (w > 1 && r() < .055) crack(x,y,a + (r() < .5 ? -1 : 1)*(.7 + r()*.6),w*.62,len*.45);}
		for (const [k,c] of [[2.6,40],[1.5,130],[.8,255]]) nine(()=>{g.strokeStyle=`rgb(${c},0,0)`; g.lineWidth=w*k; for (const q of p) g.lineTo(...q); g.stroke();});};
	for (let i=0; i < 9; i++) crack(r()*m,r()*m,r()*TAU,1.5 + r()*2.6,30 + r()*70);
	const D=g.getImageData(0,0,m,m).data;
	world.road.value=picture(m,(i,j)=>{const c=D[(j*m + i)*4]/255,s=gravel(i,j); return [.62 + .38*s - .6*c*(.6 + .8*s),c,s,1];}); // height, crack, gravel
}
// Adds shader code after the named three.js chunks. '@': the chunk itself, '=': instead of it
function patch(name,m,uniforms,{vars='',vertex='',head='',...code}) {
	if (!world.noise.value) bake();
	const all=`varying vec3 vRc,vRn; uniform float rcTime; ${vars}`,put=(t,k,c)=>t.replace(`#include <${k}>`,(q)=>c[0] === '=' ? c.slice(1) : c.includes('@') ? c.replace('@',()=>`\n${q}\n`) : `${q}\n${c}`);
	m.onBeforeCompile=(s)=>{
		set(s.uniforms,{rcTime:world.time,rcSun:world.sun,rcNoise:world.noise,rcRoad:world.road},uniforms);
		s.vertexShader=put(put(s.vertexShader,'common',all),'project_vertex',`vec4 rcW=vec4(transformed,1.); vec3 rcM=objectNormal;
			#ifdef USE_INSTANCING
			rcW=instanceMatrix*rcW; rcM=mat3(instanceMatrix)*rcM;
			#endif
			vRc=(modelMatrix*rcW).xyz; vRn=mat3(modelMatrix)*rcM; ${vertex}`);
		s.fragmentShader=put(s.fragmentShader,'common',`${all} uniform vec3 rcSun; uniform sampler2D rcNoise,rcRoad; vec4 noise(vec2 p){return texture(rcNoise,p);}\n${head}`);
		for (const k in code) s.fragmentShader=put(s.fragmentShader,k,code[k]);
	};
	m.customProgramCacheKey=()=>'race-' + name; return m;
}
const DIRECT=(code)=>`@
	void rcDirect(const in IncidentLight l,const in vec3 P,const in vec3 N,const in vec3 V,const in vec3 cN,const in PhysicalMaterial m,inout ReflectedLight r){ ${code} }
	#undef RE_Direct
	#define RE_Direct rcDirect`;
export function matte({grain=.35,tile=2.2,...more}={}) {// vertex colours, dirt, bumps. more: any MeshStandardMaterial option
	return patch('matte',new T.MeshStandardMaterial({vertexColors:true,roughness:.85,shadowSide:T.DoubleSide,...more}),{rcGrain:val(grain),rcTile:val(tile)},{head:'uniform float rcGrain,rcTile; vec2 rcS; bool rcUp,rcX;',
		color_fragment:'{vec3 a=abs(vRn); rcUp=a.y>max(a.x,a.z); rcX=a.x>a.z; vec2 q=rcUp?vRc.xz:rcX?vRc.zy:vRc.xy; vec4 n=noise(q/rcTile); rcS=(n.rg-.5)*rcGrain*1.3; diffuseColor.rgb*=1.+rcGrain*((n.b-.5)*1.6+(noise(q/(rcTile*7.3)+.3).a-.5)*1.8);}',
		normal_fragment_maps:'normal=normalize(normal-(viewMatrix*vec4(rcUp?vec3(rcS.x,0.,rcS.y):rcX?vec3(0.,rcS.yx):vec3(rcS,0.),0.)).xyz);'});
}
// == 2. Live reflections. race.add() turns them on for everything glossy
function reflective(m) {
	m.live=true; const old=m.onBeforeCompile,key=m.customProgramCacheKey(); m.onBeforeCompile=(s,r)=>{old.call(m,s,r); set(s.uniforms,{rcLive:world.cube,onMirror:on.mirror}); s.fragmentShader=s.fragmentShader.replace('#include <envmap_physical_pars_fragment>',`$&
		uniform samplerCube rcLive; uniform float onMirror; vec3 rcRadiance(vec3 v,vec3 n,float r){return mix(getIBLRadiance(v,n,r),min(textureLod(rcLive,transformDirectionByInverseViewMatrix(reflect(-v,n),viewMatrix),r*6.).rgb,3.),onMirror);}
		#define getIBLRadiance rcRadiance`);}; m.customProgramCacheKey=()=>key + 'live';
}
// == 3. Parallax mapping: a road with real depth in it
export function asphalt({width=14,depth=.04,lines=true,tint=0x868b94,tile=12}={}) {
	return patch('asphalt' + lines,new T.MeshStandardMaterial({color:tint,roughness:.86}),{rcDepth:val(depth),rcTile:val(tile),rcHalf:val(width/2),onParallax:on.parallax},{
		vars:'varying vec2 vRoad;',vertex:'vRoad = uv;',head:`uniform float rcDepth,rcTile,rcHalf,onParallax; vec4 rcR; vec3 rcG; float rcLit=1.,rcLine;
		float high(vec2 p,vec2 a,vec2 b){return textureGrad(rcRoad,p/rcTile,a,b).r;}`,
		color_fragment:`rcG=normalize(vNormal); {vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition),v=normalize(vViewPosition),s=(viewMatrix*vec4(rcSun,0.)).xyz; vec2 a=dFdx(vRoad),b=dFdy(vRoad),p=vRoad; float det=a.x*b.y-a.y*b.x;
			vec3 t=(X*b.y-Y*a.y)/det,u=(Y*a.x-X*b.x)/det; a/=rcTile; b/=rcTile; float deep=rcDepth*onParallax*smoothstep(45.,20.,length(vViewPosition)),h=1.,y=0.,was=1.;
			if(deep>.001){ // follow the view ray into the height map
				float n=mix(28.,10.,max(dot(v,rcG),0.)); vec2 go=vec2(dot(v,t),dot(v,u))/max(dot(v,rcG),.15)*deep/n;
				for(int i=0; i<28; i++){y=high(p,a,b); if(y>=h||h<=0.) break; was=h-y; h-=1./n; p-=go;}
				p+=go*clamp((y-h)/(y-h+was+1e-4),0.,1.); y=high(p,a,b); vec2 to=vec2(dot(s,t),dot(s,u))/max(dot(s,rcG),.2)*deep; // cracks have shadows too
				for(int i=1; i<8; i++){float q=float(i)/8.*(1.-y); rcLit=min(rcLit,1.-(high(p+to*q,a,b)-y-q)*4.);} rcLit=max(rcLit,.15);}
			vec2 e=vec2(rcTile/1024.,0.),g=vec2(high(p+e,a,b)-high(p-e,a,b),high(p+e.yx,a,b)-high(p-e.yx,a,b))/(2.*e.x)*max(deep,.012*onParallax); rcG=normalize(rcG-t*g.x-u*g.y); rcR=textureGrad(rcRoad,p/rcTile,a,b); float f=noise(p/.9).b;
			diffuseColor.rgb*=(.3+.5*rcR.b*f+.35*f*f)*(.72+.6*noise(vRoad/31.).a); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02,.018,.016),rcR.g*${lines ? .88 : .25});}
		${lines ? `{float d=abs(vRoad.x),w=fwidth(vRoad.x); rcLine=(smoothstep(.07+w,.07-w,abs(d-rcHalf+.45))+smoothstep(.06+w,.06-w,d)*smoothstep(.02,0.,abs(fract(vRoad.y/9.)-.25)-.16))*smoothstep(.1,.5,rcR.r-rcR.g+noise(vRoad/2.7).b*.5-.2); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7),rcLine*.9);}` : ''}`,
		roughnessmap_fragment:'roughnessFactor=mix(roughnessFactor,.55,rcLine)-.12*rcR.b;',normal_fragment_maps:'normal=rcG;',
		lights_physical_pars_fragment:DIRECT('IncidentLight q = l; q.color *= rcLit; RE_Direct_Physical(q, P, N, V, cN, m, r);')});
}
// == 4. Leaf translucency: the sun shines through
let leafMap;
export function leaf({glow=1.3}={}) {
	if (!leafMap) {
		const g=canvas(256),r=random(9); for (let i=0; i < 15; i++) {const a=r()*TAU,d=r()*62,v=120 + r()*125,s=26 + r()*16; g.setTransform(1,0,0,1,128 + cos(a)*d,128 + sin(a)*d); g.rotate(a + r() - .5); g.fillStyle=`rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(0,0); g.quadraticCurveTo(s*.8,-s*.75,s*2,0); g.quadraticCurveTo(s*.8,s*.75,0,0); g.fill();}
		leafMap=new T.CanvasTexture(g.canvas);}
	const {normal_fragment_begin:n,lights_fragment_begin:l}=T.ShaderChunk;
	return patch('leaf',new T.MeshStandardMaterial({map:leafMap,alphaTest:.42,side:T.DoubleSide,vertexColors:true,roughness:.62}),{rcGlow:val(glow),onLeaf:on.leaves},{head:'uniform float rcGlow,onLeaf;',
		normal_fragment_begin:'=' + n.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0'),
		lights_fragment_begin:'=' + l.replace('getSunShadow(','mix(.3*onLeaf, 1., getSunShadow(').replace('UNROLLED_LOOP_INDEX ) : 1.0','UNROLLED_LOOP_INDEX )) : 1.0'), // some light gets through the leaves in front
		lights_physical_pars_fragment:DIRECT('RE_Direct_Physical(l,P,N,V,cN,m,r); float b=max(dot(V,-l.direction),0.); r.directDiffuse+=l.color*m.diffuseColor*rcGlow*onLeaf*(.1+.3*max(-dot(N,l.direction),0.)+.55*b*b*b);')});
}
const target=(w,h,o)=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false,...o}),tall=val(900),four=(f)=>val([0,1,2,3].map(f));
const quad=(uniforms,code)=>new FullScreenQuad(new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 vUv;' + code}));

// == 5. Cascaded shadows and the sky. SunLight keeps two shadow maps: a fine one close by, a wide one behind it
function daylight(renderer,scene,{height=40,turn=60,color=0xfff0dc,strength=4.2,zenith=0x0f55c4,horizon=0xbfdcf5,ground=0x9a9680,clouds=.6,ambient=.9,shadowSize=2048,shadowFar=130}) {
	const c=C(color),sun=new SunLight(c,strength),sh=sun.shadow,h=height*PI/180,a=turn*PI/180;
	sun.position.copy(world.sun.value.set(cos(h)*cos(a),sin(h),cos(h)*sin(a))); sun.castShadow=renderer.shadowMap.enabled=true; set(sh,{radius:2.2,normalBias:.05,bias:-.0003}); sh.mapSize.setScalar(shadowSize); sh.camera.far=shadowFar;
	world.sunColor.value.copy(c).multiplyScalar(strength); world.air=C(horizon); if (!world.noise.value) bake();
	const dome=(seen)=>set(new T.Mesh(new T.SphereGeometry(1,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
		uniforms:{t:world.time,tex:world.noise,s:world.sun,c:val(c),z:val(C(zenith).lerp(C(0xffffff),seen ? 0 : .6)),h:val(C(seen ? horizon : 0xf4f2ec)),g:val(C(ground)),k:val(clouds)},
		vertexShader:'varying vec3 d; void main(){d=position; gl_Position=(projectionMatrix*mat4(mat3(viewMatrix))*vec4(d,1.)).xyww;}',
		fragmentShader:`varying vec3 d; uniform vec3 s,c,z,h,g; uniform float t,k; uniform sampler2D tex; float puff(vec2 p){return textureLod(tex,p,1.).b*.5+textureLod(tex,p*2.7+.3,1.).b*.32+textureLod(tex,p*7.9-t*.002,1.).b*.18;}
			void main(){vec3 v=normalize(d); float a=max(dot(v,s),0.); vec3 q=mix(sqrt(h),sqrt(z),pow(smoothstep(0.,.55,v.y),.6)); q=q*q+c*(pow(a,8.)*.05+pow(a,80.)*.4${seen ? ' + smoothstep(.9994, .9997, a)*30.' : ''});
				vec2 p=v.xz/(max(v.y,0.)+.14)*.05+t*.0008; float n=puff(p); q=mix(q,h*mix(vec3(.62),.75+c,smoothstep(-.06,.1,n-puff(p+s.xz*.02))),smoothstep(.75-k*.4,.88-k*.3,n)*smoothstep(.02,.18,v.y)*.92); gl_FragColor=vec4(mix(q,g,smoothstep(0.,-.12,v.y)),1.);}`})),{frustumCulled:false});
	scene.environment=new T.PMREMGenerator(renderer).fromScene(new T.Scene().add(dome(false)),.02).texture; scene.environmentIntensity=ambient; scene.add(dome(true),sun); return sun; // one sky to see, a softer one as light
}

// == 6. Ripple simulation: a grid of heights around the car. Wheels push it down, the waves run off
const lakes=[];
export function water({width=200,length=200,color=0x1f9488,clear=.28,size=40,drops=4000}={}) {// the road has to dip below its .position.y
	const n=512,r=random(5),H=val(null),win=val(V4().set(0,0,size,1/n)),w=win.value,u={t:val(null),move:val(new T.Vector2()),hit:four(V4)}; let a=target(n,n),b=a.clone(),next=0,rest=0,last;
	const step=quad(u,`uniform sampler2D t; uniform vec2 move; uniform vec4 hit[4]; float at(vec2 q){return texture(t,vUv+move+q).r;}
		void main(){vec2 e=vec2(1./${n}.,0.),o=texture(t,vUv+move).rg,k=smoothstep(vec2(.5),vec2(.44),abs(vUv-.5)); float v=(o.r*2.-o.g+(at(e)+at(-e)+at(e.yx)+at(-e.yx)-o.r*4.)*.24)*.994;
			for(int i=0; i<4; i++){vec2 d=(vUv-hit[i].xy)/hit[i].z; v-=hit[i].w*exp(-dot(d,d));} gl_FragColor=vec4(vec2(v,o.r)*k.x*k.y,0.,1.);}`);
	const m=new T.Mesh(new T.PlaneGeometry(width,length).rotateX(-PI/2),patch('water',new T.MeshPhysicalMaterial({roughness:.04,transmission:1,ior:1.33,thickness:.12,attenuationColor:color,attenuationDistance:clear}),{rcH:H,rcWin:win,onRipple:on.ripples},{
		head:'uniform sampler2D rcH; uniform vec4 rcWin; uniform float onRipple; float rcFoam; float wave(vec2 q){return texture(rcH,(vRc.xz-rcWin.xy)/rcWin.z+.5+q).r;}',
		normal_fragment_maps:`{vec2 e=vec2(rcWin.w,0.),p=vRc.xz,g=vec2(wave(e)-wave(-e),wave(e.yx)-wave(-e.yx))/(2.*rcWin.w*rcWin.z); rcFoam=onRipple*smoothstep(.25,1.,length(g))*smoothstep(.35,.6,noise(p/1.3).b);
			g+=(noise(p/5.+rcTime*vec2(.03,.01)).rg+noise(p/3.1-rcTime*vec2(.01,.035)).rg-1.)*.16/(1.+length(vViewPosition)*.02); g*=onRipple*.5/(.5+length(g)); normal=normalize((viewMatrix*vec4(-g.x,1.,-g.y,0.)).xyz);}`,
		transmission_fragment:'vec3 rcDry=totalDiffuse; @ totalDiffuse=mix(totalDiffuse,rcDry,rcFoam);',lights_fragment_maps:'radiance*=vec3(.42,.66,.95);'})); m.receiveShadow=true;
	const g=geo({position:[drops*3,3],fly:[drops*4,4]}),{position:P,fly:F}=g.attributes,spray=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:world.time,c:world.haze,s:world.sunColor,k:on.ripples,H:tall}, // drops and mist. fly: speed, start time
		vertexShader:`attribute vec4 fly; uniform float t,H; varying float a; void main(){float l=t-fly.w,q=fract(float(gl_VertexID)*.618),mist=step(.93,q); vec3 o=position+fly.xyz*l-vec3(0.,4.9*l*l,0.); vec4 p=projectionMatrix*modelViewMatrix*vec4(o,1.);
			gl_Position=o.y>0.&&l<1.3?p:vec4(2.,2.,2.,1.); gl_PointSize=max(1.5,H*mix(.012+.035*q*q,.3+l,mist)/p.w); a=(1.-l/1.3)*mix(.75,.09,mist);}`,
		fragmentShader:'varying float a; uniform vec3 c,s; uniform float k; void main(){float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; gl_FragColor=vec4(c*.7+s*.22,(1.-d*d)*a*k);}'})); spray.frustumCulled=false; m.add(spray);
	m.wet=(p)=>abs(p.x - m.position.x) < width/2 && abs(p.z - m.position.z) < length/2 && p.y < m.position.y;
	m.update=(renderer,dt,car)=>{
		const q=car.position,feet=(car.wheels ?? [car]).slice(0,4).map((o)=>o.getWorldPosition(V()).setY(q.y)),low=feet.map(m.wet),f=q.clone().sub(last ?? q),v=f.length()/dt,c=size/n,x=round(q.x/c)*c,z=round(q.z/c)*c; last=q.clone(); f.normalize(); rest=min(rest + dt*120,5);
		if (rest >= 1) {u.move.value.set((x - w.x)/size,(z - w.y)/size); w.x=x; w.y=z; feet.forEach((p,i)=>u.hit.value[i].set((p.x - x)/size + .5,(p.z - z)/size + .5,.3/size,low[i] ? min(.05,.004 + v*.0022) : 0));}
		for (; rest >= 1; rest--) {u.t.value=a.texture; renderer.setRenderTarget(b); step.render(renderer); [a,b]=[b,a]; u.move.value.set(0,0);} H.value=a.texture;
		feet.forEach((p,i)=>{if (!low[i] || v < 4) return; const o=p.clone().sub(q); o.addScaledVector(f,-o.dot(f)).normalize(); for (let k=min(26,v*.9)*dt*60; k > 0; k--) {next=(next + 1) % drops; P.setXYZ(next,p.x - m.position.x + (r() - .5)*.5,.02,p.z - m.position.z + (r() - .5)*.5); F.setXYZW(next,...o.clone().multiplyScalar(1.5 + 4*r()).addScaledVector(f,v*(.25 + .4*r())).setY((1.5 + 4.5*r())*min(1.3,v/22)),world.time.value);} P.needsUpdate=F.needsUpdate=true;});
	};
	lakes.push(m); return m;
}

// == 7. Volumetric smoke: soft balls in a small 3D grid, cut into billows and lit by the shader
const X=80,Y=20,Z=80,CELL=.34,BOX=`vec3(${[X,Y,Z].map((g)=>(g*CELL).toFixed(2))})`;
function smoking() {
	const S=new Float32Array(X*Y*Z),D=new Uint8Array(X*Y*Z),r=random(7),from=val(V()),many=val(0),tex=val(set(new T.Data3DTexture(D,X,Y,Z),{format:T.RedFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter})); let L=[];
	return {from,many,tex,
		puff(at,speed=V(),size=.5,life=2.6) {L.push({p:at.clone(),v:V(r()*3 - 1.5,.6 + r()*1.6,r()*3 - 1.5).add(speed),size:size*(.6 + .8*r()),life,age:0}); if (L.length > 170) L.shift();},
		update(dt) {
			L=L.filter((q)=>(q.age += dt) < q.life); many.value=L.length; if (!L.length) return;
			const F=from.value.set(0,0,0); for (const q of L) F.addScaledVector(q.p,1/L.length); F.lerp(L.at(-1).p,.3).sub(V(X*CELL/2,0,Z*CELL/2)).y=L.at(-1).p.y - .8; S.fill(0);
			for (const q of L) {q.v.multiplyScalar(exp(-dt*1.8)).y += dt*.5; q.p.addScaledVector(q.v,dt); const t=q.age/q.life,R=(q.size + 1.9*sqrt(t))/CELL,k=min(1,q.age*8)*(1 - t)**1.2,[x,y,z]=q.p.clone().sub(F).divideScalar(CELL).subScalar(.5);
				for (let c=max(0,ceil(z - R)); c < min(Z,z + R); c++) for (let b=max(0,ceil(y - R)); b < min(Y,y + R); b++) for (let a=max(0,ceil(x - R)); a < min(X,x + R); a++) {const d=1 - ((a - x)**2 + (b - y)**2 + (c - z)**2)/(R*R); if (d > 0) S[(c*Y + b)*X + a] += d*d*k;}}
			S.forEach((v,i)=>{D[i]=255*(1 - exp(-v*.8));}); tex.value.needsUpdate=true;
		}};
}
// == 8. Flames, and the hot air behind them: the picture is bent there
const flames=[];
export function flame({length=1.8,radius=.15}={}) {// points along -x. power.value: 0 to 1
	const power=val(0),m=new T.Points(geo({position:[240,3]}),new T.ShaderMaterial({transparent:true,depthWrite:false,premultipliedAlpha:true,uniforms:{p:power,t:world.time,H:tall},
		vertexShader:`uniform float p,t,H; varying vec4 c; void main(){float i=float(gl_VertexID),l=fract(i*.618+t*4.),s= ${radius}*(.7+1.4*l)*(1.-l*l*.8); vec4 q=projectionMatrix*modelViewMatrix*vec4(-l*${length.toFixed(2)}*(.4+.6*p),sin(i*2.4+t*9.)*l*.07+l*l*.1,cos(i*2.4)*l*.07,1.); gl_Position=q; gl_PointSize=H*s*projectionMatrix[1][1]/q.w; c=vec4(mix(vec3(1.7,1.25,.5),vec3(1.15,.3,.01),smoothstep(.05,.5,l)),p*.5*(1.-l)*smoothstep(0.,.06,l));}`,
		fragmentShader:'varying vec4 c; void main(){float d=length(gl_PointCoord-.5)*2.,f=max(1.-d*d,0.)*c.a; gl_FragColor=vec4(c.rgb*f,f);}'})); set(m,{frustumCulled:false,power,long:length}); flames.push(m); return m;
}

export function createRace(renderer,scene,camera,{haze=.0014,bloom=.3,shutter=1/90,mirrorSize=256,dust=0xffffff,...light}={}) {
	const sun=daylight(renderer,scene,light),smoke=smoking(),size=new T.Vector2(),mt=()=>val(M4());
	const ct=new T.WebGLCubeRenderTarget(mirrorSize,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}),cube=new T.CubeCamera(.4,500,ct); cube.coordinateSystem=renderer.coordinateSystem; cube.updateCoordinateSystem(); world.cube.value=ct.texture;
	const full=target(1,1,{samples:4,depthBuffer:true,depthTexture:new T.DepthTexture(1,1,T.FloatType)}),[half,one,two]=[0,0,0].map(()=>target(1,1)),obj=target(1,1,{depthBuffer:true,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
	const u={tC:val(null),tD:val(full.depthTexture),tA:val(half.texture),tV:val(obj.texture),tS:val(null),tG:smoke.tex,tN:world.noise,inv:mt(),was:mt(),S:four(M4),K:four(V4),eye:val(V()),fwd:val(V()),sun:world.sun,sunC:world.sunColor,hz:world.haze,box:smoke.from,many:smoke.many,dust:val(C(dust)),time:world.time,thick:val(haze),px:val(new T.Vector2()),k:val(0),heat:four(V4),hot:four(()=>0),onSmoke:on.smoke,onRays:on.rays,onHaze:on.haze,onBlur:on.blur},vp=M4();
	const pass=(code)=>quad(u,`uniform sampler2D tC,tD,tA,tV,tN; uniform mat4 inv,was; uniform vec3 eye,fwd,sun,sunC,hz,box,dust; uniform vec2 px; uniform float time,thick,many,k,onSmoke,onRays,onHaze,onBlur;
		vec3 at(vec2 q){vec4 p=inv*vec4(vec3(q,texture(tD,q).r)*2.-1.,1.); return p.xyz/p.w;} float grain(){return fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));}\n` + code);
	const air=pass(`precision highp sampler3D; precision highp sampler2DShadow; uniform sampler2DShadow tS; uniform sampler3D tG; uniform mat4 S[4]; uniform vec4 K[4];
		float lit(vec3 w){float z=dot(w-eye,fwd); if(z>K[1].y) return 1.; vec3 c=(S[z<K[0].z?0:1]*vec4(w,1.)).xyz; return texture(tS,vec3(c.xy,c.z-.0006));} // is this bit of air in the sun?
		float fold(vec3 p){return min(abs(texture(tN,p.xy*.12+p.z*.07).b+texture(tN,p.zy*.12-p.x*.06+.4).b-1.)*4.,1.);} // round bulges with sharp creases
		float dens(vec3 w){vec3 q=(w-box)/${BOX}; if(any(greaterThan(abs(q-.5),vec3(.5)))) return 0.; float d=texture(tG,q).r; w.y-=time*.6; return d<.02?0.:smoothstep(0.,.3,d-.52+fold(w)*.42+fold(w*2.7)*.18);}
		void main(){vec3 d=at(vUv)-eye; float L=length(d),g=grain(),clear=1.,sunny=0.,all=0.,far=texture(tD,vUv).r>.99999?50.:L; d/=L;
			for(int i=0; i<28; i++){ // 9. God rays: walk through the air, ask at every step for the sun
				float a=pow(float(i)/28.,1.6)*far,b=pow(float(i+1)/28.,1.6)*far,q; vec3 w=eye+d*mix(a,b,g); q=clear*(1.-exp(-thick*exp(-max(w.y,0.)*.045)*(b-a))); all+=q; sunny+=q*lit(w); clear-=q;}
			vec3 light=mix(hz*all,hz*all*.8+sunC*sunny*.1/pow(1.3-1.1*dot(d,sun),1.25),onRays);
			if(many*onSmoke>.5){
				vec3 a=(box-eye)/d,b=(box+ ${BOX} -eye)/d,lo=min(a,b),hi=max(a,b),sum=vec3(0.); float t0=max(max(lo.x,max(lo.y,lo.z)),0.),t1=min(min(hi.x,min(hi.y,hi.z)),L),T=1.,st=(t1-t0)/56.;
				if(st>0.) for(int i=0; i<56&&T>.02; i++){float s=t0+st*(float(i)+g); vec3 w=eye+d*s; float n=dens(w)*smoothstep(3.,8.,s); if(n>.01){float o=dens(w+sun*.35)*.5+dens(w+sun*.95)*.8,q=T*(1.-exp(-n*st*4.)); sum+=q*(sunC*(exp(-o*2.4)*.19+.012)*lit(w)+hz*(.3+.12*clamp(w.y-box.y,0.,2.))); T-=q;}}
				light=light*T+sum*dust; clear*=T;}
			gl_FragColor=vec4(light,clear);}`);
	const blend=pass(`uniform vec4 heat[4]; uniform float hot[4]; void main(){vec2 q=vUv,as=vec2(px.y/px.x,1.),o=vUv*as;
			for(int i=0; i<4; i++) if(hot[i]>.01){vec2 a=heat[i].xy*as,b=heat[i].zw*as-a; float r=max(length(b)*.55,.05),m=smoothstep(r,0.,length(o-a-b*clamp(dot(o-a,b)/max(dot(b,b),1e-6),0.,1.))); vec2 w=o/r*.22; q+=(vec2(texture(tN,w-vec2(0.,time*.9)).b,texture(tN,w*1.3+vec2(.5,-time*1.2)).b)-.5)*.05*m*hot[i]*onHaze/as;} q=1.-abs(1.-abs(q));
			float z=distance(at(q),eye),sum=0.; vec4 A=vec4(0.); for(int i=0; i<9; i++){vec2 s=q+vec2(i % 3-1,i/3-1)*px*2.; float w=exp(-abs(distance(at(s),eye)-z)/(z*.06))+.002; A+=texture(tA,s)*w; sum+=w;} A/=sum; // the air has half the size: keep it inside the edges
			gl_FragColor=vec4(texture(tC,q).rgb*A.a+A.rgb,1.);}`);
	const smear=pass(`vec2 vel(vec2 q){vec4 o=texture(tV,q); if(o.a>.5) return o.xy*k; vec4 p=was*vec4(at(q),1.); return (q-p.xy/p.w*.5-.5)*k;}
		void main(){ // 10. Motion blur: every pixel is smeared along its own speed. Slow ones stay out of fast ones: the car stays sharp
			vec2 v=vel(vUv)*onBlur; float l=length(v),w=1.; v*=min(1.,.07/max(l,1e-6)); vec3 c=texture(tC,vUv).rgb;
			if(l>.0007) for(int i=0; i<17; i++){vec2 q=vUv+v*((float(i)+grain())/17.-.5); float s=smoothstep(.2,.7,length(vel(q))/l); c+=texture(tC,q).rgb*s; w+=s;} gl_FragColor=vec4(min(c/w,7.),1.);}`);
	const show=pass('void main(){vec2 q=vUv-.5; gl_FragColor=vec4(texture(tC,vUv).rgb*(1.-.35*dot(q,q)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}');
	const speed=new T.ShaderMaterial({uniforms:{A:mt(),B:mt(),tD:u.tD},vertexShader:'uniform mat4 A,B; varying vec4 a,b; void main(){gl_Position=a=A*vec4(position,1.); b=B*vec4(position,1.);}',fragmentShader:'varying vec4 a,b; uniform sampler2D tD; void main(){if(gl_FragCoord.z>texelFetch(tD,ivec2(gl_FragCoord.xy),0).r+.0004) discard; gl_FragColor=vec4((a.xy/a.w-b.xy/b.w)*.5,0.,1.);}'});
	const glow=new UnrealBloomPass(size.clone(),bloom,.5,1.4),moving=[],to=(t,face)=>renderer.setRenderTarget(t,face),draw=(q,from,t)=>{u.tC.value=from?.texture ?? null; to(t); q.render(renderer);}; let face=0,first=true,dt=1/60,hero;
	renderer.toneMapping=T.NeutralToneMapping;
	return {sun,smoke,haze:u.thick,
		add(thing) {// all that moves. The first is the player: it gets reflections and makes waves
			hero ??= thing; moving.push(thing); scene.add(thing); thing.traverse((o)=>{const {material:m}=o; if (!o.isMesh || m.transparent) return; if (m.roughness < .5 && !m.live) reflective(m); o.layers.enable(9);
				o.onBeforeRender=(r,s,c,g,m)=>{if (m !== speed) return; const {A,B}=m.uniforms,w=o.matrixWorld; A.value.multiplyMatrices(vp,w); B.value.multiplyMatrices(u.was.value,o.userData.was ?? w); m.uniformsNeedUpdate=true;};}); return thing;},
		update(d) {dt=max(d,1e-3); world.time.value += d; smoke.update(d); if (hero) for (const w of lakes) w.update(renderer,dt,hero);},
		render() {
			const sm=renderer.shadowMap,sh=sun.shadow,L=camera.layers.mask,live=on.mirror.value; renderer.getDrawingBufferSize(size); const {x,y}=size;
			if (full.width !== x || full.height !== y) {for (const t of [full,one,two,obj]) t.setSize(x,y); half.setSize(ceil(x/2),ceil(y/2)); glow.setSize(x,y); u.px.value.set(1/x,1/y); tall.value=y;}
			if (hero && !first && live) {hero.visible=sm.autoUpdate=false; sh.intensity=on.mirror.value=0; world.cube.value=null; cube.position.copy(hero.position).y += .7; cube.updateMatrixWorld(); for (let i=0; i < 2; i++) {to(ct,face); renderer.render(scene,cube.children[face]); face=(face + 1) % 6;} hero.visible=sm.autoUpdate=true; on.mirror.value=live; world.cube.value=ct.texture;} // two sides of the reflection a frame
			sh.intensity=on.shadows.value; world.haze.value.copy(world.air).multiplyScalar(scene.environmentIntensity*.7); to(full); renderer.render(scene,camera); vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse); if (first) u.was.value.copy(vp); u.inv.value.copy(vp).invert(); u.eye.value.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(u.fwd.value); u.k.value=shutter/dt;
			sm.autoUpdate=false; camera.layers.set(9); scene.overrideMaterial=speed; to(obj); renderer.setClearColor(0,0); renderer.render(scene,camera); scene.overrideMaterial=null; camera.layers.mask=L; sm.autoUpdate=true;
			u.tS.value=sh.map?.depthTexture ?? null; for (const i of [0,1]) {u.S.value[i].copy(sh.getMatrix(i)); u.K.value[i].copy(sh._cascadeData[i]);}
			flames.slice(0,4).forEach((f,i)=>{const a=f.localToWorld(V(-f.long*.4)).project(camera),b=f.localToWorld(V(-f.long*2.2,.35)).project(camera); u.heat.value[i].set(a.x,a.y,b.x,b.y).multiplyScalar(.5).addScalar(.5); u.hot.value[i]=max(a.z,b.z) < 1 ? f.power.value : 0;});
			draw(air,null,half); draw(blend,full,one); draw(smear,one,two); glow.render(renderer,null,two,dt,false); draw(show,two,null);
			u.was.value.copy(vp); for (const c of moving) c.traverse((o)=>{(o.userData.was ??= M4()).copy(o.matrixWorld);}); first=false;
		}};
}
```
