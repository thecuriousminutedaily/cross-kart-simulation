---
name: 3d-car-builder
description: Builds real-looking 3D cars in the browser with three.js, from numbers, with no model files to download. Nine bodies are ready (sports car, GT, muscle car, sedan, hatchback, small city car, SUV, pickup, van), new ones are made by drawing a few lines, and each gets clear coat paint with metal flakes, live reflections, stripes, numbers and logos, wheels that turn, and a studio with moving lights and a mirror floor. Use it when the user wants a 3D car, a car configurator, a showroom or product page with a car, a car for a racing or driving game, their logo or livery on a car, better car paint in three.js, or says their 3D car looks like a toy or a box. Works with Racing Game Graphics, which makes the road and the race. Not for exact copies of a real brand's car, 3D printing, CAD, Unity, Unreal or Blender files.
license: MIT
metadata:
  author: AugmentClaude Team
---

# 3D Car Builder

`car.js`, at the end, does the hard part: body, paint, wheels, studio. Spend your effort on **the shape and the look the user asked for**.

## 1. Set up

Copy the code out, never retype it:

```bash
S=~/.claude/skills/3d-car-builder/SKILL.md   # or wherever this file is
for f in car showroom; do awk "/^\`\`\`js $f/{p=1;next} /^\`\`\`/{p=0} p" $S > $f.js; done
```

`index.html` next to them:

```html
<!doctype html><html lang="en"><meta charset="utf-8"><title>Cars</title><link rel="icon" href="data:,"><meta name="viewport" content="width=device-width"><style>body{margin:0;overflow:hidden;background:#15161c}</style>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.186.1/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.186.1/examples/jsm/"}}</script>
<script type="module" src="showroom.js"></script>
```

Serve the folder (`python3 -m http.server`): a double-clicked file stays black. In Vite or Next.js, `npm i three@0.186.1` replaces the import map, and the code runs in the browser only.

## 2. A showroom

It turns until somebody drags. `?body=suv&color=red` opens one car, handy for looking at each. **Turn it into what the user asked for**: their colors, their name, their buttons, their page around it.

```js showroom.js
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as K from './car.js';

const renderer = new T.WebGLRenderer({ antialias: true }), scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, .1, 80), look = new OrbitControls(camera, renderer.domElement);
document.body.append(renderer.domElement); camera.position.set(5.6, 1.5, 5); look.target.set(0, .55, 0);
Object.assign(look, { enableDamping: true, minDistance: 4, maxDistance: 12, maxPolarAngle: 1.54, enablePan: false, autoRotate: !matchMedia('(prefers-reduced-motion: reduce)').matches, autoRotateSpeed: 1.4 });
look.addEventListener('start', () => look.autoRotate = false); // it turns until somebody takes over
const resize = () => { // 6.2 m of width are always in view, so the whole car is, on a phone too
	renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
	camera.aspect = innerWidth/innerHeight; camera.fov = 2*Math.atan(.268*Math.max(1, 1.55/camera.aspect))*180/Math.PI; camera.updateProjectionMatrix();
}; addEventListener('resize', resize); resize();

const race = (g, view) => { // drawn in metres: x to the nose, y up. On 'top' y goes to the right side
	const { x, y } = g.door; g.fillStyle = '#e8e8ee';
	if (view === 'top') for (const side of [-.24, .08]) g.fillRect(-3, side, 6, .16);
	else { g.beginPath(); g.arc(x, y + .04, .19, 0, 7); g.fill(); g.fillStyle = '#111'; g.write('7', x, y + .04, .22); }
};
const room = K.studio(renderer, scene), wish = { body: 'sport', color: '#5a1fd8', ...Object.fromEntries(new URLSearchParams(location.search)) }; let car; // ?body=suv&color=red
function build(change) { Object.assign(wish, change); car = K.car(wish); room.show(car); }
build();

const bar = document.createElement('div'); bar.style = 'position:fixed;inset:auto 0 28px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap'; document.body.append(bar);
const button = (label, style, change) => { const b = document.createElement('button'); b.textContent = label; b.title = label || change().color; b.style = 'font:600 14px system-ui;color:#fff;border:1px solid #fff4;cursor:pointer;' + style; b.onclick = () => build(change()); bar.append(b); }, pill = 'background:#0006;border-radius:20px;padding:8px 16px';
for (const body in K.BODIES) button(body, pill, () => ({ body }));
button('stripes', pill, () => ({ livery: wish.livery ? undefined : race })); button('wing', pill, () => ({ wing: !wish.wing }));
for (const color of ['#5a1fd8', '#c81420', '#e0a000', '#0a6b4f', '#1552c8', '#d9dbe0', '#15161a']) button('', `background:${color};border-radius:50%;width:36px;height:36px`, () => ({ color }));

let last = 0; renderer.setAnimationLoop((ms) => { look.update(Math.min(.05, (ms - last)/1000)); last = ms; room.update(ms/1000); renderer.render(scene, camera); });
```

- **Words beside the car:** in `resize`, `camera.setViewOffset(innerWidth, innerHeight, -innerWidth*.2, 0, innerWidth, innerHeight)` moves it to the right. On a phone put the words above.
- **Another mood:** `K.studio(renderer, scene, { color: 0x20242c, lights: 1.6 })`, the background and the strength of the lights. Pale paint likes more light.
- **Things on the car** (taxi sign, roof box, surfboard): `car.add(thing)` before `room.show(car)`, so the floor mirrors them. The roof is at `new T.Box3().setFromObject(car.skin).max.y`.

## 3. One car, anywhere

`car(options)` gives a normal three.js group: metres, the road at y = 0, the nose along +x, about 4.6 m long.

| Option | What it does |
|---|---|
| `body` | `sport` `gt` `muscle` `sedan` `hatch` `city` `suv` `pickup` `van`, or your own (part 4) |
| `color`, `roof` | Paint, and another color for the roof and the window frames |
| `flakes` | Color of the metal flakes. They show from close up, as on a real car. `null` for plain paint: taxis, vans, old cars, yellow and pastel |
| `finish` | Any `MeshPhysicalMaterial` value. Matte: `{ clearcoat: 0, roughness: .62, metalness: .3 }`. Chrome: `{ metalness: 1, roughness: .06 }` with white and no flakes. Pearl: `{ iridescence: 1, iridescenceIOR: 1.6 }` with a pale color |
| `livery(g, view)` | Stripes, numbers, logos, see below |
| `rims`, `spokes`, `calipers` | Wheel color, pairs of spokes, brake color |
| `wing`, `exhaust` | `wing: true` adds one, `exhaust: false` takes the pipes away (electric, city car) |
| `detail` | Size of the mesh in metres. .02 is about 220,000 triangles. Use .035 for traffic. The same body is only built once |

**Livery.** You draw on a canvas in real metres, x to the nose, y up, for `view` = `'right'`, `'left'` and `'top'` (there y goes to the right side of the car). `g.door` is the free place on the doors: `{ x, y, width, height }`. `g.write(what, x, y, height, width, font)` puts a text or a loaded picture there, as large as fits, the right way round on both sides:

```js
const livery = (g, view) => { const d = g.door; g.fillStyle = '#111'; if (view !== 'top') g.write('MIA PIZZA', d.x, d.y, d.height*.7, d.width*.95); };
```

- **Driving:** every frame `car.roll(metres, steer)`. `car.wheels` has the four wheels (`front`, `radius`, `side`), `car.pipes` the ends of the exhaust, for flames.
- **With Racing Game Graphics:** `import { car } from './car.js'`, then `race.add(car({ ... }))`. Nothing else, it mirrors the street by itself.
- **In another scene:** `const live = reflect(renderer, scene, thing)` once, then `live()` before every render. Paint shows what is around it, so give it something to show: walls, trees, soft lights. It also needs a light or `scene.environment`.
- `on.flakes.value = 0` and `on.mirror.value = 0` turn an effect off, for a before and after.

## 4. A new body

Take the nearest one and change it, for example a long, low coupe:

```js
const { gt } = K.BODIES;
K.BODIES.mine = { ...gt, long: 1.1, tall: .98, mouths: [[.3, .06, 0, .7, .03]], lines: { ...gt.lines, hood: [-2.3, .88, -1.2, .9, -.5, .88, .1, .84, .7, .8, 1.35, .74, 1.75, .67, 2.08, .58, 2.3, .5] } };
const car = K.car({ body: 'mine' });
```

Two or three numbers make a sister of the first car. A really different one needs most lines: start from the side view, then from above, then the face. Take the heights off a photo or sketch: the wheels are 0.69 m high and stand at x = 1.35 and x = -1.36.

| Number | Meaning |
|---|---|
| `long` `tall` `wide` | Stretch the whole body. The wheels move with it and keep their size, that is `wheel`. `lift` raises the body off the road |
| `lines.hood` `lines.hips` | Height along the middle and above the wheels, as x, height, x, height, from the tail (-2.3) to the nose (2.3) |
| `lines.roof` | Height of the cabin. Where it drops below `hood`, the windscreen or the back window ends |
| `lines.wide` `lines.cabin` `lines.glass` | Half the width of the body, of the cabin at height .8 (it leans in above), and of the windscreen with the back window |
| `lines.crease` | Height of the fold along the side |
| `cowl` `bow` | Where the windscreen meets the hood in the middle, and how far it curves back |
| `belt` `back` | Lower edge of the side windows, and how far back they go |
| `posts` `doors` | Places of the posts between the side windows. 2 or 4 doors, or your own lines: `[[x, y, x, y, ...], ...]` |
| `top` | `[front, back]`: a painted roof between those two places. Left out, the roof is glass |
| `hatch` `sill` | 1: a steep back with its own window, starting at that height |
| `bed` `cab` | 1: an open bed behind the cabin, which ends at `cab` |
| `skirt` `rump` `clad` | Height of the black sill as `[behind, in front]`, height of the black part at the back, width of black trim around the wheels |
| `scoop` | 1: air intakes in the sides, only on the sports car |
| `mouths` | Grilles: `[height, half height, side, half width, roundness]`. `side` above 0 makes a pair. `[]` for none |
| `lamps` | Four points of the headlight line as side, height, then height and half length of the rear light. This is the character of the face |
| `glow` | .016 is a thin line of light. Above .03 the lamps are round with a black ring, that is their radius: all four points in one place, then height and side of the round rear lights |
| `crisp` | 1: tucked waist, folded sides, sharp tail. 0: soft and round, for small and old cars |

All heights are before `tall` and `lift`. Change a few, look, go on. Pointed corners in the lines give dents: move the neighbours too. `city` is the example for everything round.

**Do not copy a real brand's model or badge.** "Like an old American muscle car" is fine: long flat hood, short tail, wide grille. Give it its own face and name.

## 5. Anything else that is smooth

`sculpt(f, low, high, step)` turns one formula into a clean mesh, sharp edges included. `f(x, y, z)` is the distance to the surface, below 0 inside. A crash helmet:

```js
const ball = (x, y, z, r) => Math.hypot(x, y, z*1.1) - r; // a shell with a hole for the visor and an open neck
const helmet = sculpt((x, y, z) => cut(cut(cut(ball(x, y, z, .15), -ball(x, y, z, .132), .004), -block(x, y, z, [.14, .01, 0], [.09, .04, .115], .03), .004), -.1 - y, .01), [-.2, -.2, -.2], [.2, .2, .2], .006);
```

`join(a, b, k)` melts two shapes together over `k` metres, `cut(a, b, k)` keeps what is in both, `cut(a, -b, k)` takes b away. `block` is a rounded box, `rod` a bar between two points. Good for spoilers, roof racks, boats, bikes, toys. Give the mesh `paint({ color })` and it gets the same paint: `new T.Mesh(helmet, paint({ color: '#c81420' }))`.

## 6. Before you hand it over

- Look at it from the front corner, the side and the back corner, then close to a wheel and the face. No warnings in the console.
- Turn the car. The highlight should run along the side as one clean band. If it breaks, a line has a kink there.
- Letters on both sides read the right way.
- A phone: the whole car is in the picture. Slow? `setPixelRatio(1)`, `detail: .03`, `reflect(..., { size: 128 })`.
- It needs `WebGLRenderer`, not `WebGPURenderer`.

```js car.js
// car.js: real car bodies from numbers, for three.js r186 or newer. Metres, y is up, the nose looks along +x
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const { PI, abs, min, max, sin, cos, sqrt, hypot, floor, ceil, exp, atan2 } = Math, TAU = PI*2, set = Object.assign;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), C = (c) => new T.Color(c), val = (value) => ({ value });
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a)*t, smooth = (a, b, x) => { x = clamp((x - a)/(b - a)); return x*x*(3 - 2*x); };
const geo = (lists, index) => { const g = new T.BufferGeometry(); for (const k in lists) g.setAttribute(k, new T.Float32BufferAttribute(...lists[k])); return g.setIndex(index); };
const solid = (g, m) => set(new T.Mesh(g, m), { castShadow: true, receiveShadow: true });
export const on = { flakes: val(1), mirror: val(1) }; // one switch per effect, 0 to 1

// == 1. Procedural modeling. Any shape as one formula: f(x, y, z) is the distance to its skin, below 0 inside. tag(x, y, z, normal): glass, trim, roof color, each above 0 inside. -3 first: no artwork
export function sculpt(f, lo, hi, step = .02, tag = () => [-3, -1, -1]) {
	const [nx, ny, nz] = lo.map((a, i) => ceil((hi[i] - a)/step) + 1), v = new Float32Array(nx*ny*nz), at = (i, j, k) => (i*ny + j)*nz + k, id = new Int32Array(v.length).fill(-1), P = [], N = [], G = [], I = [], q = [], e = step*.1;
	const F = (i, j, k) => f(lo[0] + i*step, lo[1] + j*step, lo[2] + k*step), all = (a, b, s, go) => { for (let i = a; i < nx - b; i += s) for (let j = a; j < ny - b; j += s) for (let k = a; k < nz - b; k += s) go(i, j, k); };
	const slope = ({ x, y, z }, h = e) => V(f(x + h, y, z) - f(x - h, y, z), f(x, y + h, z) - f(x, y - h, z), f(x, y, z + h) - f(x, y, z - h)).divideScalar(2*h), pull = (p) => { const g = slope(p); p.addScaledVector(g, -clamp(f(...p)/max(g.lengthSq(), .05), -.4*step, .4*step)); return g.normalize(); };
	all(0, 0, 4, (i, j, k) => { const d = F(i + 1.5, j + 1.5, k + 1.5), far = abs(d) > step*6; for (let a = i; a < min(i + 4, nx); a++) for (let b = j; b < min(j + 4, ny); b++) for (let c = k; c < min(k + 4, nz); c++) v[at(a, b, c)] = far ? d : F(a, b, c); }); // blocks far from the skin are skipped
	all(0, 1, 1, (i, j, k) => { // one point in every cell the skin runs through
		let inside = 0; for (let c = 0; c < 8; c++) inside += (q[c] = v[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]) < 0; if (inside % 8 === 0) return;
		const o = V(lo[0] + i*step, lo[1] + j*step, lo[2] + k*step), hits = [], p = V(), bend = [1, 2, 4].map((b) => [0, 1, 2, 3, 4, 5, 6, 7].filter((c) => !(c & b)).map((c) => q[c | b] - q[c])), sharp = bend.some((g) => max(...g) - min(...g) > .15*hypot(...bend.map((g) => (g[0] + g[1] + g[2] + g[3])/4)));
		for (let c = 0; c < 8; c++) for (let b = 0; b < 3; b++) { const d = c | 1 << b; if (d !== c && q[c] < 0 !== q[d] < 0) {
			const on = (t) => V(...[0, 1, 2].map((a) => (c >> a & 1) + (a === b ? t : 0))).multiplyScalar(step).add(o); let t = q[c]/(q[c] - q[d]);
			if (sharp) { t = .5; for (let h = .25; h > .01; h /= 2) t += f(...on(t)) < 0 === q[c] < 0 ? h : -h; } hits.push(on(t)); } }
		for (const h of hits) p.addScaledVector(h, 1/hits.length);
		if (sharp) { // an edge runs through: the point goes where the faces meet
			const dirs = hits.map((h) => slope(h).normalize()); for (let r = 0; r < 12; r++) { const s = V(); hits.forEach((h, m) => s.addScaledVector(dirs[m], dirs[m].dot(h.clone().sub(p)))); p.addScaledVector(s, 1.4/hits.length); }
			p.clamp(o, o.clone().addScalar(step));
		} else pull(p);
		pull(p); const n = slope(p, step*.6).normalize(), t = tag(...p, n);
		id[at(i, j, k)] = P.length/3; P.push(...p); N.push(...n); G.push(...t);
	});
	all(1, 1, 1, (i, j, k) => { const s = v[at(i, j, k)] < 0; for (let a = 0; a < 3; a++) if (s !== v[at(i + (a === 0), j + (a === 1), k + (a === 2))] < 0) {
		const [A, B, D, E] = [[1, 1], [0, 1], [0, 0], [1, 0]].map(([p, q]) => id[a === 0 ? at(i, j - p, k - q) : a === 1 ? at(i - q, j, k - p) : at(i - p, j - q, k)]); if (min(A, B, D, E) < 0) continue;
		const like = (a, b) => N[3*a]*N[3*b] + N[3*a + 1]*N[3*b + 1] + N[3*a + 2]*N[3*b + 2], t = like(A, D) > like(B, E) - .001 ? [A, B, D, A, D, E] : [B, D, E, B, E, A]; I.push(...(s ? t : t.reverse())); } }); // each square is split along its edge, not across it
	return geo({ position: [P, 3], normal: [N, 3], tag: [G, 3] }, I);
}
export const join = (a, b, k) => { const h = max(k - abs(a - b), 0)/k; return min(a, b) - h*h*h*k/6; }, cut = (a, b, k) => -join(-a, -b, k); // soft "or", soft "and". k: how round the seam is
export const block = (x, y, z, c, h, r) => { const a = abs(x - c[0]) - h[0] + r, b = abs(y - c[1]) - h[1] + r, d = abs(z - c[2]) - h[2] + r; return hypot(max(a, 0), max(b, 0), max(d, 0)) + min(max(a, b, d), 0) - r; };
export const rod = (x, y, z, a, b, r) => { const [i, j, k] = [0, 1, 2].map((n) => b[n] - a[n]), t = clamp(((x - a[0])*i + (y - a[1])*j + (z - a[2])*k)/(i*i + j*j + k*k)); return hypot(x - a[0] - t*i, y - a[1] - t*j, z - a[2] - t*k) - r; };
const bell = (t) => exp(-t*t), near = (x, y, p) => { let d = 9; for (let i = 2; i < p.length; i += 2) { const a = p[i - 2], b = p[i - 1], c = p[i] - a, e = p[i + 1] - b, t = clamp(((x - a)*c + (y - b)*e)/(c*c + e*e)); d = min(d, hypot(x - a - t*c, y - b - t*e)); } return d; }; // distance to a drawn line
const curve = (p, s) => { // a smooth line through x, value, x, value, ... kept as a table
	const X = p.filter((_, i) => i % 2 === 0), c = new T.CubicInterpolant(X, p.filter((_, i) => i % 2), 1); let t = Array.from({ length: 541 }, (_, i) => c.evaluate(clamp(i/100 - 2.7, X[0], X.at(-1)))[0]);
	for (let n = 0; n < 2; n++) t = t.map((_, i) => { let a = 0; for (let k = -s; k <= s; k++) a += t[clamp(i + k, 0, 540)]; return a/(2*s + 1); });
	return (x) => { x = clamp((x + 2.7)*100, 0, 539.99); const i = floor(x); return mix(t[i], t[i + 1], x - i); };
};

// The lines of a car as x, value, x, value, ... from the tail (-2.3) to the nose (2.3). A body is a set of lines, then stretched: long, tall, wide, and lifted off the ground
const SPORT = {
	hood: [-2.3, .922, -1.8, .905, -1.2, .905, -.5, .87, .4, .83, .95, .785, 1.35, .728, 1.75, .655, 2.08, .575, 2.3, .5], // height of the middle
	hips: [-2.3, .92, -1.75, .955, -1.25, .958, -.6, .86, 0, .785, .45, .775, .95, .8, 1.38, .812, 1.75, .735, 2.08, .59, 2.3, .455], // height above the wheels
	roof: [-2.3, .8, -1.85, .925, -1.45, .996, -1.05, 1.062, -.65, 1.112, -.25, 1.13, .05, 1.112, .38, 1.045, .72, .925, 1.02, .806, 1.6, .6],
	wide: [-2.3, .955, -1.85, .985, -1.36, 1.005, -.85, .97, -.35, .93, .2, .918, .85, .945, 1.38, .972, 1.9, .95, 2.3, .925], // half the width
	cabin: [-2.2, .58, -1.7, .64, -1.2, .715, -.7, .79, -.2, .825, .35, .825, .8, .765, 1.15, .62, 1.6, .4], // half the width of the cabin
	crease: [-2.3, .7, -1.4, .72, -.7, .665, 0, .6, .7, .575, 1.4, .6, 2.3, .52],
	glass: [-1.95, .585, -1.6, .56, -1.05, .52, -.5, .5, .05, .515, .45, .56, .85, .6, 1.6, .6], // half the width of the windscreen and back window
};
const flat = { hood: [-2.3, .8, -1, .8, .6, .79, 1.2, .775, 1.8, .745, 2.15, .7, 2.3, .64], hips: [-2.3, .8, -1.3, .815, 0, .79, .9, .8, 1.4, .8, 1.9, .755, 2.15, .7, 2.3, .62], crease: [-2.3, .66, -1.4, .68, 0, .64, 1.4, .65, 2.3, .6] };
export const BODIES = {
	sport: {},
	gt: { scoop: 0, tall: 1.05, long: 1.03, belt: .86, back: -1.72, cowl: .52, mouths: [[.33, .105, 0, .4, .09]], lamps: [.55, .535, .83, .59, .845, .54, .55, .535, .8, .8], lines: {
		hood: [-2.3, .86, -1.9, .87, -1.2, .88, -.5, .87, .1, .845, .7, .815, 1.35, .765, 1.75, .7, 2.08, .615, 2.3, .53], roof: [-2.3, .86, -2.05, .895, -1.7, .985, -1.3, 1.075, -.9, 1.125, -.5, 1.13, -.2, 1.09, .1, .99, .42, .86, .9, .7, 1.6, .5],
		cabin: [-2.2, .56, -1.7, .66, -1.2, .75, -.7, .8, -.2, .8, .2, .76, .5, .66, .9, .45, 1.6, .3], glass: [-2.1, .5, -1.6, .5, -1, .48, -.6, .49, -.35, .54, -.05, .59, .25, .61, 1.6, .61] } },
	muscle: { scoop: 0, top: [-.12, -.86], tall: 1.12, long: 1.06, belt: .86, back: -1.5, cowl: .62, mouths: [[.44, .075, 0, .8, .03]], lamps: [.58, .44, .74, .44, .74, .441, .58, .441, .74, .8], lines: {
		hood: [-2.3, .84, -1.6, .86, -.6, .86, .3, .85, 1.2, .82, 1.9, .78, 2.3, .72], hips: [-2.3, .84, -1.3, .87, -.4, .84, .6, .82, 1.4, .82, 2, .77, 2.3, .7], roof: [-2.3, .8, -1.75, .88, -1.35, 1, -.95, 1.09, -.5, 1.11, -.1, 1.08, .2, .98, .5, .85, .9, .7, 1.6, .5],
		cabin: [-2.2, .56, -1.7, .66, -1.2, .75, -.7, .8, -.2, .8, .2, .76, .5, .66, .9, .45, 1.6, .3], glass: [-2.1, .5, -1.6, .5, -1, .48, -.6, .49, -.35, .54, -.05, .59, .25, .61, 1.6, .61] } },
	sedan: { scoop: 0, doors: 4, posts: [-.2], skirt: [.2, .2], rump: .3, top: [.14, -.8], tall: 1.25, long: 1.05, wide: .97, lift: .01, belt: .84, back: -1.4, cowl: 1.02, mouths: [[.31, .06, 0, .56, .05]], lamps: [.5, .615, .84, .645, .84, .58, .72, .57, .77, .84], lines: { ...flat,
		hood: [-2.3, .84, -1.9, .865, -1.3, .865, 0, .83, .7, .8, 1.3, .775, 1.8, .74, 2.15, .69, 2.3, .63], hips: [-2.3, .82, -1.8, .845, -1.3, .85, -.5, .82, .4, .8, 1.4, .8, 1.9, .75, 2.15, .69, 2.3, .61],
		roof: [-2.3, .7, -1.85, .81, -1.5, .92, -1.15, 1.035, -.8, 1.115, -.4, 1.15, 0, 1.14, .32, 1.075, .68, .95, 1, .81, 1.6, .6], cabin: [-2.2, .6, -1.6, .7, -1.1, .78, -.5, .83, .2, .83, .7, .78, 1.1, .67, 1.6, .5], glass: [-1.9, .62, -1.4, .6, -.9, .54, -.4, .5, .05, .53, .4, .61, .8, .66, 1.6, .67] } },
	hatch: { scoop: 0, doors: 4, posts: [-.22], skirt: [.2, .2], rump: .3, tall: 1.24, long: .88, wide: .95, lift: .02, wheel: .95, belt: .83, back: -1.9, cowl: 1.06, hatch: 1, mouths: [[.27, .075, 0, .6, .04]], lamps: [.55, .615, .83, .63, .84, .56, .56, .55, .77, .83], lines: { ...flat, wide: [-2.3, .93, -1.85, .96, -1.36, .97, -.85, .945, -.35, .93, .2, .925, .85, .94, 1.38, .955, 1.9, .93, 2.3, .9],
		roof: [-2.3, 1.02, -1.95, 1.07, -1.3, 1.12, -.6, 1.15, -.1, 1.145, .25, 1.1, .65, .97, 1, .82, 1.6, .6], cabin: [-2.2, .76, -1.2, .82, -.2, .84, .4, .83, .8, .78, 1.1, .68, 1.6, .5], glass: [-2, .5, -.5, .5, 0, .56, .35, .63, .7, .67, 1.6, .67] } },
	city: { scoop: 0, crisp: 0, top: [.1, -1.3], posts: [-.3], skirt: [.2, .2], rump: .24, long: .72, tall: 1.22, wide: .86, lift: .02, wheel: .86, belt: .86, back: -1.62, cowl: .95, glow: .085, mouths: [[.32, .03, 0, .36, .03]], lamps: [.6, .6, .6, .6, .6, .6, .6, .6, .58, .66], lines: {
		hood: [-2.3, .8, -1, .82, .4, .81, 1, .8, 1.6, .77, 2, .71, 2.3, .6], hips: [-2.3, .74, -1.6, .8, -.6, .8, .6, .8, 1.4, .79, 1.9, .72, 2.3, .58], roof: [-2.3, .74, -2, .86, -1.6, 1.03, -1.1, 1.16, -.5, 1.2, 0, 1.19, .4, 1.11, .75, .98, 1.1, .8, 1.6, .55],
		wide: [-2.3, .8, -1.7, .94, -1, .99, 0, 1, 1, .98, 1.7, .92, 2.3, .78], cabin: [-2.2, .5, -1.4, .7, -.4, .77, .4, .76, .9, .68, 1.3, .52, 1.6, .4], glass: [-2, .4, -1.5, .46, -.5, .46, .1, .52, .5, .58, 1.6, .6] } },
	suv: { scoop: 0, doors: 4, posts: [-.2, -1.14], skirt: [.22, .22], rump: .34, tall: 1.36, long: 1.02, lift: .1, wheel: 1.12, belt: .8, back: -1.98, cowl: 1.06, hatch: 1, clad: .05, mouths: [[.42, .1, 0, .5, .05], [.2, .04, 0, .62, .03]], lamps: [.55, .61, .845, .62, .85, .5, .85, .5, .75, .84], lines: { ...flat,
		roof: [-2.3, 1.08, -1.9, 1.125, -1.2, 1.16, -.4, 1.175, .1, 1.165, .4, 1.1, .75, .95, 1.05, .8, 1.6, .6], cabin: [-2.2, .82, -1.2, .85, -.2, .86, .4, .85, .8, .8, 1.1, .7, 1.6, .5], glass: [-2, .5, -.5, .5, .1, .58, .45, .66, .8, .69, 1.6, .69] } },
	pickup: { scoop: 0, skirt: [.2, .2], rump: .36, top: [.5, -9], tall: 1.38, long: 1.16, lift: .14, wheel: 1.16, belt: .81, back: -.42, cab: -.55, cowl: 1.17, hatch: 1, bed: 1, sill: .79, clad: .05, mouths: [[.45, .1, 0, .58, .04], [.21, .045, 0, .5, .03]], lamps: [.85, .62, .67, .62, .67, .48, .85, .48, .69, .84], lines: { ...flat,
		roof: [-2.3, 1.1, -.5, 1.13, -.1, 1.155, .3, 1.14, .6, 1.06, .9, .93, 1.15, .81, 1.6, .6], cabin: [-2.2, .84, -.2, .86, .6, .85, .9, .8, 1.15, .7, 1.6, .5], glass: [-2, .5, -.5, .5, .3, .58, .6, .66, .9, .69, 1.6, .69] } },
	van: { scoop: 0, doors: 4, posts: [-.2, -1.16], skirt: [.17, .17], rump: .3, top: [.86, -9], tall: 1.62, long: 1.06, lift: .06, belt: .72, back: -2.1, cowl: 1.65, bow: .6, hatch: 1, sill: .81, mouths: [[.26, .06, 0, .55, .04]], lamps: [.55, .56, .845, .57, .85, .47, .85, .47, .66, .84], lines: { ...flat,
		hood: [-2.3, .72, 1, .72, 1.6, .7, 2, .65, 2.3, .58], hips: [-2.3, .72, 1, .72, 1.6, .7, 2, .65, 2.3, .58], roof: [-2.3, 1.08, -1.9, 1.12, -.6, 1.14, .5, 1.13, .85, 1.07, 1.2, .93, 1.5, .78, 1.8, .6, 2.1, .4], cabin: [-2.2, .86, -.2, .88, .8, .87, 1.2, .82, 1.5, .74, 1.8, .6], glass: [-2, .5, .3, .5, .7, .6, 1, .68, 1.6, .7] } },
};
const WHEEL = [.345, .362];
function bodywork({ lines = {}, long = 1, tall = 1, wide = 1, lift = 0, wheel = 1, belt = .88, back = -1.28, cab = -2.02, scoop = 1, clad = 0, hatch = 0, bed = 0, cowl = 1.05, bow = .9, sill = belt + .03, top, posts = [], skirt = [.34, .07], rump = .43, crisp = 1, doors = 2, lid = LID, glow = .016, mouths = [[.255, .062, .665, .15, .03], [.245, .05, 0, .42, .025]], lamps = [.4, .57, .62, .612, .835, .64, .868, .59, .815, .835] }, step) {
	const all = { ...SPORT, ...lines }, L = {}; for (const [k, v] of Object.entries(all)) L[k] = curve(v, k === 'wide' ? 9 : 6);
	const R = WHEEL.map((r) => r*wheel), arch = (x, y, i) => hypot(x - [1.35, -1.36][i]*long, y - R[i]) - R[i] - .057*wheel;
	const vent = (x, y) => { if (!scoop) return 9; const u = ((x + .8)*.94 + (y - .6)*.34)/.235, w = (y - .6)*.94 - (x + .8)*.34; return (hypot(u, w/(.082*(1 - .45*clamp(u, -1, 1)))) - 1)*.075; };
	const mouth = (x, y, a) => { let d = 9; for (const [Y, h, z, w, r] of mouths) d = min(d, block(x, y, z ? a - .1*(y - .24) : a, [2.23, Y, z], [.26, h, w], r)); return d; }, hut = (x, y, a) => cut(cut(cut(y - L.roof(x) + .15*a*a + 1.1*max(a - .42, 0)**2, a - L.cabin(x) + .6*max(y - .8, -.08) + .35*max(y - .96, 0)**2, .11), .64 - y, .02), max(cab - x + .12*max(y - .8, 0)*hatch, x - cowl - .45), .06), tub = (x, y, a) => bed ? block(x, y, a, [(cab - 2.1)/2, .95, 0], [(cab + 2)/2, .42, .74], .03) : 9, tail = glow > .03 ? -9 : lamps[8];
	let seam, skin; const f = (X, Y, Z) => { // the distance to the skin
		const x = X/long, y = (Y - lift)/tall, a = sqrt(Z*Z + 1e-5)/wide, A = arch(X, Y, 0), B = arch(X, Y, 1), top = mix(L.hood(x), L.hips(x), smooth(.24, .74, a)) - 1.7*max(a - .75, 0)**2, c = y - L.crease(x);
		const w = L.wide(x) - max(.45 - y, 0)**2 - .6*max(y - .62, 0)**2 - .06*crisp*bell((x - .1)/.62)*bell((y - .43)/.15) + .022*bell((A - .02)/.05) + .022*bell((B - .02)/.05) + .014*crisp*bell(c/(c < 0 ? .085 : .036));
		let d = cut(cut(y - top, a - w, .15), .125 - y, .035);
		d = cut(d, x - 2.275 + .4*a**3.1 + .55*max(y - .4, 0)**2 + .3*max(y - .52, 0), .11); d = cut(d, -2.285 + .27*a**3.4 + .055*crisp*bell((y - .7)/.1) + .12*(1 - crisp)*max(y - .6, 0)**2 + .55*max(.44 - y, 0) - x, mix(.2, .045, crisp)); // nose, tail
		const c2 = hut(x, y, a), d2 = d; d = join(d, c2, .05); seam = d2 - c2;
		if (bed) d = cut(d, -tub(x, y, a), .002);
		d = join(d, min(block(x + .35*(a - .95), y, a, [cowl - .33, belt + .035, .98], [.05, .05, .095], .042), rod(x, y, a, [cowl - .3, L.hips(cowl - .3) - .02, .8], [cowl - .33, belt + .02, .96], .016)), .02); // mirrors
		skin = d; for (const q of [A, B]) d = cut(d, -cut(q, .57 - a, .03), .002);
		return cut(cut(cut(d, -max(vent(x, y), .875 - a), .002), -mouth(x, y, a), .002), -block(x, y, a, [-2.3, tail, 0], [.085, .034, lamps[9] + .025], .014), .002);
	};
	const high = max(...['roof', 'hood', 'hips'].flatMap((k) => all[k].filter((_, i) => i % 2))) + .05, g = sculpt(f, [-2.4*long, .06 + lift*.8, -.04], [2.38*long, high*tall + lift, max(1.12, max(...all.wide.filter((_, i) => i % 2)) + .06)*wide], step, (X, Y, Z, n) => { const x = X/long, y = (Y - lift)/tall, a = abs(Z)/wide, r = L.roof(x), e = .012; f(X, Y, Z); const t = [abs(x - cowl + .33) < .13 && abs(y - belt - .035) < .08 && a > .86 ? -3 : // glass and black trim: above 0 inside, so their edges stay sharp
		max(min(L.glass(x) - a, cowl - bow*a*a - x, x + 1.955, y - .6, n.y - .12, seam + .01, top ? max(x - top[0] + .2*a*a, top[1] - x) : 9), min(y - belt, r - .14 - y, x - back + .8*(y - .9), a - .45, .9 - a, ...posts.map((p) => abs(x - p - .12*(y - .9)) - .03)), hatch ? min(-n.x - .4, y - sill, r - .1 - y, .66 - a) : -1),
		max(min(mix(...skirt, smooth(.1, 1.05, x)) - y + .06*smooth(0, -.6, x)*(skirt[0] > skirt[1]), x + 1.02, 1.05 - x), .128 - y, min(.19 - y, x - 1.72), min(rump - y, -1.7 - x), min(e - vent(x, y), a - .7), e - mouth(x, y, a), min(.046 - abs(y - tail), -1.93 - x), e - tub(x, y, a), min(clad + (a > .8 ? .02 : .003) - min(arch(X, Y, 0), arch(X, Y, 1)), a - .47)), min(seam, y - belt + .06)];
		if (t[1] > 0 && abs(skin) < step*.3) { const s = (x, y, z) => (f(x, y, z), skin), h = step*.3; n.set(s(X + h, Y, Z) - s(X - h, Y, Z), s(X, Y + h, Z) - s(X, Y - h, Z), s(X, Y, Z + h) - s(X, Y, Z - h)).normalize(); } return t; }); // at the rim of an opening the light falls as if there was none
	const m = g.clone().scale(1, 1, -1); m.index.array.reverse(); return set(mergeGeometries([g, m]), { fit: [long, tall, wide, lift], lamps, doors, lid, glow, pipes: [-.37, .37].map((z) => [-2.255*long, (rump - .105)*tall + lift, z]) }); // the left half is the right half in a mirror
}

// Panel gaps, stripes, numbers and logos are one picture, laid on from the sides and from above. livery(g, view) draws in real metres: x to the nose, y up ('top': y to the right side)
const GAPS = { 2: [[.86, .815, .8, .62, .7, .42, .51, .325, .2, .4, -.4, .425, -.5, .62, -.44, .8, -.3, 1.01]], 4: [[.86, .82, .82, .62, .76, .42, .66, .3, -.2, .27, -.215, .8, -.18, 1.06], [-.2, .27, -.7, .28, -.84, .42, -1.01, .68, -1.06, .83, -1.1, 1]] }, LID = [.98, .655, 1.4, .6, 1.8, .575, 2.02, .5, 2.06, .3, 2.06, -.3, 2.02, -.5, 1.8, -.575, 1.4, -.6, .98, -.655];
function artwork(livery, { fit: [long, tall, wide, lift] = [1, 1, 1, 0], doors = 2, lid = LID } = {}) {
	const n = 2048, k = n/4.8, g = new OffscreenCanvas(n, n).getContext('2d');
	for (const [i, view] of ['top', 'right', 'left'].entries()) {
		g.save(); g.beginPath(); g.rect(0, [0, .5, .75][i]*n, n, [.5, .25, .25][i]*n); g.clip(); g.setTransform(k, 0, 0, i ? -k : k, n/2, [.25, .75, 1][i]*n);
		g.door = { x: (doors > 2 ? .02 : .15)*long, y: .52*tall + lift, width: (doors > 2 ? 1.36 : .98)*long, height: .3*tall }; // the free place on the doors
		g.write = (what, x, y, height, width = 9, font = '900 100px "Avenir Next", system-ui, sans-serif') => { // a text or a loaded picture, as large as fits into height and width, the right way round on every side
			g.save(); set(g, { font, textAlign: 'center', textBaseline: 'middle' }); const w = what.width ? 72*what.width/what.height : g.measureText(what).width, s = min(height/72, width/w); g.translate(x, y); g.scale(i === 2 ? -s : s, i ? -s : s); what.width ? g.drawImage(what, -w/2, -36, w, 72) : g.fillText(what, 0, 4); g.restore(); };
		g.save(); g.scale(1/long, 1/(i ? tall : wide)); g.translate(0, i ? -lift : 0); livery?.(g, view); g.restore();
		set(g, { lineJoin: 'round', lineWidth: .009, strokeStyle: '#000e' }); for (const p of i ? GAPS[doors] ?? doors : [lid]) { g.beginPath(); for (let j = 0; j < p.length; j += 2) g.lineTo(p[j], p[j + 1]); g.stroke(); } if (i) for (const x of doors > 2 ? [-.14, -.98] : [-.31]) g.strokeRect(x, .72, .16, .022); g.restore();
	}
	return set(new T.CanvasTexture(g.canvas), { colorSpace: T.SRGBColorSpace, anisotropy: 8, premultiplyAlpha: true, flipY: false });
}

// == 2. Clear coat with metal flakes. Glass, trim and lights come from the 'tag' of every point
export function paint({ color = 0x5a1fd8, roof = color, flakes = C(color).offsetHSL(.03, 0, .2), glow = .016, finish, art = artwork(), fit = [1, 1, 1, 0], lamps = [] } = {}) {
	const m = new T.MeshPhysicalMaterial({ color, metalness: flakes ? .55 : .1, roughness: flakes ? .48 : .34, clearcoat: 1, clearcoatRoughness: .03, ...finish }), code = {
		color_fragment: `rcGlass = edge(vTag.x); rcTrim = edge(vTag.y); vec3 rcAt = (vOwn - vec3(0., rcFit.w, 0.))/rcFit.xyz; diffuseColor.rgb = mix(diffuseColor.rgb, rcRoof, edge(vTag.z)); // rcAt: the place on the unstretched car
		{ // flakes: tiny mirrors, each tilted its own way. They grow with distance, or they would turn into noise
			float px = length(fwidth(vOwn))*.8, s = exp2(ceil(log2(max(px, .0014)))), k = onFlake*(.05 + .95*smoothstep(.005, .0008, px)); vec3 c = vOwn/s; c += hash(floor(c*1.7))*.9; vec3 q = hash(floor(c) + 7.); rcSpark = (q - .5)*k; diffuseColor.rgb = mix(diffuseColor.rgb, mix(rcFlake, rcRoof, edge(vTag.z)*rcTwo), mix(.17*onFlake, onFlake*q.x*q.x*.5, k));
			vec3 b = rcAt/4.8, d = abs(vDir); vec2 at = vec2(b.x + .5, d.y > d.z ? .25 + b.z : (vOwn.z > 0. ? .75 : 1.) - b.y); rcArt = textureGrad(rcMap, at, vec2(dFdx(b.x), dFdx(d.y > d.z ? b.z : b.y)), vec2(dFdy(b.x), dFdy(d.y > d.z ? b.z : b.y)))*smoothstep(.45, .6, max(d.y, d.z))*step(-1., vTag.x); }
		{ vec2 h = vec2(abs(rcAt.z), rcAt.y); rcLit = vec2(9.); for (int i = 0; i < 3; i++) { vec2 a = rcLamp[i], b = rcLamp[i + 1] - a; rcLit.x = min(rcLit.x, length(h - a - b*clamp(dot(h - a, b)/max(dot(b, b), 1e-6), 0., 1.))); }
			rcLit = vec2(rcGlow - rcLit.x, rcGlow > .03 ? rcGlow*.7 - length(h - rcLamp[4].yx) : min(.012 - abs(h.y - rcLamp[4].x), rcLamp[4].y - h.x)); vec2 on = vec2(step(1.5, rcAt.x)*step(.05, vDir.x), step(rcAt.x, -1.9)); // front and rear lights: above 0 inside
			if (rcGlow > .03) rcTrim = max(rcTrim, max(edge(.02 + rcLit.x)*on.x, edge(.02 + rcLit.y)*on.y)); rcOn = vec2(edge(rcLit.x), edge(rcLit.y))*on*(rcGlow > .03 ? vec2(.3 + .5*smoothstep(0., .06, rcLit.x), .4) : vec2(1.)); }
		diffuseColor.rgb = mix(diffuseColor.rgb*(1. - rcArt.a) + rcArt.rgb, vec3(.012), max(rcGlass, rcTrim)); rcSpark *= 1. - rcArt.a;`,
		roughnessmap_fragment: 'roughnessFactor = mix(mix(roughnessFactor, .06, rcGlass), .55, rcTrim*(1. - rcGlass));', metalnessmap_fragment: 'metalnessFactor *= (1. - rcGlass)*(1. - rcTrim)*(1. - rcArt.a*.8);',
		normal_fragment_maps: 'normal = normalize(normal + rcSpark*.5*(1. - max(rcGlass, rcTrim)));', emissivemap_fragment: 'totalEmissiveRadiance += rcOn.x*vec3(2.4,2.6,2.9) + rcOn.y*vec3(3.,.1,.06);',
		lights_physical_fragment: `
		#ifdef USE_CLEARCOAT
			material.clearcoat *= 1. - rcTrim*(1. - rcGlass);
		#endif
		material.specularF90 *= 1. - .85*rcTrim*(1. - rcGlass);
		#ifdef USE_IRIDESCENCE
			material.iridescence *= 1. - max(rcGlass, rcTrim);
		#endif` };
	m.onBeforeCompile = (s) => {
		set(s.uniforms, { rcFlake: val(C(flakes || color)), rcRoof: val(C(roof)), rcTwo: val(+(roof !== color)), rcGlow: val(glow), onFlake: flakes ? on.flakes : val(0), rcMap: val(art), rcFit: val(new T.Vector4(...fit)), rcLamp: val([0, 2, 4, 6, 8].map((i) => new T.Vector2(lamps[i] ?? 9, lamps[i + 1] ?? i))) }); const vars = 'varying vec3 vTag, vOwn, vDir;', after = (t, k, c) => t.replace(`#include <${k}>`, (q) => `${q}\n${c}`);
		s.vertexShader = after(after(s.vertexShader, 'common', 'attribute vec3 tag; ' + vars), 'project_vertex', 'vTag = tag; vOwn = position; vDir = normal;');
		s.fragmentShader = after(s.fragmentShader, 'common', vars + `uniform vec3 rcFlake, rcRoof; uniform float rcTwo, rcGlow; uniform vec4 rcFit; uniform vec2 rcLamp[5]; uniform float onFlake; uniform sampler2D rcMap; vec4 rcArt; vec3 rcSpark; vec2 rcLit, rcOn; float rcGlass, rcTrim; float edge(float d) { return clamp(d/max(fwidth(d), 1e-5) + .5, 0., 1.); }
			vec3 hash(vec3 p) { p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx)*p.zyx); }`); for (const k in code) s.fragmentShader = after(s.fragmentShader, k, code[k]);
	};
	m.customProgramCacheKey = () => 'car-paint'; return m;
}

const shared = {}, turned = (p, n) => new T.LatheGeometry(p.map((q) => new T.Vector2(...q)), n); // p: [radius, height] from bottom to top
export function car({ body = 'sport', color = 0x5a1fd8, roof, flakes, finish, livery, rims = 0x9a9ea8, spokes = 5, calipers = 0xf0b000, wing = false, exhaust = true, lines = {}, detail = .02 } = {}) {
	const B = { ...BODIES[body] }; B.lines = { ...B.lines, ...lines }; const { long = 1, tall = 1, wide = 1, lift = 0, wheel = 1 } = B, g = shared[JSON.stringify([B, detail])] ??= bodywork(B, detail), car = new T.Group(), plain = (color, metalness, roughness) => new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide });
	const rim = shared['rim' + spokes] ??= sculpt((x, y, z) => { // pairs of spokes and a hub
		const r = hypot(x, y) + 1e-6, s = TAU/spokes, q = ((atan2(y, x) + s/2) % s + s) % s - s/2, face = .05 + .05*clamp((r - .05)/.19)**2; let d = 9;
		for (const k of [-1, 1]) d = min(d, r*abs(sin(clamp(q - k*(.105 + .3*clamp((r - .06)/.18)**1.3)*5/spokes, -1.5, 1.5))) - (.021 - .022*(r - .05)));
		return join(cut(cut(d, abs(z - face + .022) - .022, .03), r - .252, .004), cut(r - .06, abs(z - .035) - .034, .012), .02);
	}, [-.26, -.26, -.01], [.26, .26, .115], .009);
	shared.ring ??= turned([[.247, -.118], [.262, -.12], [.264, 0], [.262, .116], [.257, .12], [.25, .117], [.244, .105], [.24, 0], [.247, -.118]], 72).rotateX(PI/2);
	shared.tyre ??= turned([[.258, -.11], [.3, -.135], [.325, -.133], [.34, -.12], [.345, -.09], [.345, .09], [.34, .12], [.325, .133], [.3, .135], [.258, .11]], 48).rotateX(PI/2);
	shared.pipe ??= mergeGeometries([-.37, .37].map((z) => turned([[.062, .3], [.062, 0], [.074, 0], [.08, .3]], 24).rotateZ(-PI/2).translate(0, 0, z)));
	const metal = plain(rims, .9, .3), rubber = plain(0x141416, 0, .8), clip = plain(calipers, 0, .4), steel = plain(0x8a8d92, 1, .35), pipe = solid(shared.pipe, steel); pipe.position.set(g.pipes[0][0], g.pipes[0][1], 0); car.wheels = []; car.pipes = exhaust ? g.pipes : [];
	car.add(car.skin = solid(g, paint({ color, roof, flakes, finish, glow: g.glow, art: livery ? artwork(livery, g) : shared['art' + g.doors] ??= artwork(null, g), fit: g.fit, lamps: g.lamps }))); if (exhaust) car.add(pipe);
	[1.35, -1.36].forEach((x, i) => { for (const s of [1, -1]) {
		const w = new T.Group(), spin = new T.Group(), pad = solid(new T.BoxGeometry(.07, .15, .08), clip), disc = solid(new T.CylinderGeometry(.17, .17, .03, 40).rotateX(PI/2), steel), r = WHEEL[i]*wheel; w.position.set(x*long, r, s*.845*wide); w.scale.set(r/.345, r/.345, s*(i ? 1.18 : 1)); pad.position.set(-.15, .03, 0);
		spin.add(solid(rim, metal), solid(shared.ring, metal), solid(shared.tyre, rubber), disc); w.add(spin, pad); set(w, { spin, front: !i, radius: r, side: s }); car.add(w); car.wheels.push(w);
	} });
	if (wing) { const up = B.hatch && !B.bed, y = up ? B.lines.roof[1] + .045 : (B.lines.hood ?? SPORT.hood)[1] + .36, h = up ? .1 : .4; // on the edge of a tall roof, else on two posts
		car.add(solid(mergeGeometries([[up ? .3 : .36, .025, up ? 1.2 : 1.72, -2.02, y, 0], ...[-1, 1].flatMap((s) => [[.1, h, .03, -1.95, y - h/2, s*.5], ...up ? [] : [[.42, .2, .02, -2.02, y - .02, s*.87]]])].map(([w, h, d, x, y, z]) => new T.BoxGeometry(w, h, d).rotateZ(h < .05 ? .12 : 0).translate(x*long, y*tall + lift, z*wide))), plain(0x101012, .3, .4))); }
	car.roll = (metres, steer = 0) => { for (const w of car.wheels) { w.spin.rotation.z -= metres/w.radius; if (w.front) w.rotation.y = steer; } }; // call it every frame
	return car;
}

// == 3. Live reflections. Everything glossy in thing mirrors what is around it. Call the function you get before every render. (race.js does this by itself)
export function reflect(renderer, scene, thing, { size = 256, floor = -1e5 } = {}) {
	const target = new T.WebGLCubeRenderTarget(size, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), cube = new T.CubeCamera(.1, 300, target), live = val(target.texture); cube.layers.enableAll();
	thing.traverse(({ material }) => { for (const m of [material].flat()) { if (!m?.isMeshStandardMaterial || m.live || m.roughness > .5) continue; m.live = true; const old = m.onBeforeCompile, key = m.customProgramCacheKey();
		m.onBeforeCompile = (s, r) => { old.call(m, s, r); set(s.uniforms, { rcLive: live, onMirror: on.mirror, rcSharp: val(Math.log2(size)), rcFloor: val(floor) }); s.fragmentShader = s.fragmentShader.replace('#include <envmap_physical_pars_fragment>', `$&
			uniform samplerCube rcLive; uniform float onMirror, rcSharp, rcFloor; vec3 rcRadiance(vec3 v, vec3 n, float r) { vec3 d = transformDirectionByInverseViewMatrix(reflect(-v, n), viewMatrix); if ((inverse(viewMatrix)*vec4(-vViewPosition, 1.)).y < rcFloor) d.y = -d.y; return mix(getIBLRadiance(v, n, r), textureLod(rcLive, d, r*(1.7 - .7*r)*rcSharp).rgb, onMirror); }
			#define getIBLRadiance rcRadiance`); }; m.customProgramCacheKey = () => key + 'live'; } });
	return set(() => { thing.visible = false; thing.getWorldPosition(cube.position).y += .7; cube.update(renderer, scene); thing.visible = true; }, { dispose: () => target.dispose() });
}

// A dark studio with soft lights that glide over the paint, and a floor that mirrors. room.show(car) puts a car in, room.update(seconds) before every render
export function studio(renderer, scene, { color = 0x15161c, lights = 1.3 } = {}) {
	const haze = (g, shadowColor, shadowBlur, x, y, w, h) => set(g, { shadowColor, shadowBlur, shadowOffsetX: 999 }).fillRect(x - 999, y, w, h), b = new OffscreenCanvas(128, 128).getContext('2d'); b.fillRect(0, 0, 128, 128); haze(b, '#fff', 24, 24, 24, 80, 80);
	const glow = new T.CanvasTexture(b.canvas), panels = new T.Group(), panel = (w, h, x, y, z, k) => { const p = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: C(0xffffff).multiplyScalar(k*lights), alphaMap: glow, transparent: true, depthWrite: false, side: T.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, .5, 0); panels.add(p); return p; };
	panel(9, 5, 0, 6, 0, 5); const glide = [panel(2, 7, 7, 2.6, 0, 6), panel(2, 7, -7, 2.6, 0, 6)]; panel(15, 2, 0, 3, 8, 3.4); panel(15, 2, 0, 3, -8, 3.4);
	const soft = (w, h, draw, size, y) => { const g = new OffscreenCanvas(w, h).getContext('2d'); draw(g); const m = new T.Mesh(new T.PlaneGeometry(...size).rotateX(-PI/2), new T.MeshBasicMaterial({ map: set(new T.CanvasTexture(g.canvas), { colorSpace: T.SRGBColorSpace }), transparent: true, depthWrite: false, toneMapped: false })); m.position.y = y; return m; };
	const floor = soft(512, 512, (g) => { const q = g.createRadialGradient(256, 256, 0, 256, 256, 256), near = C(color).lerp(C(0xffffff), .1).getStyle().slice(4, -1); q.addColorStop(0, `rgba(${near},.86)`); q.addColorStop(.3, `rgba(${near},.8)`); q.addColorStop(1, `rgba(${near},0)`); g.fillStyle = q; g.fillRect(0, 0, 512, 512); }, [30, 30], 0);
	const shade = soft(256, 128, (g) => haze(g, '#000', 24, 38, 34, 180, 60), [6, 3], .004); shade.material.opacity = .9;
	scene.background = C(color); scene.add(floor, panels); const around = scene.clone(); scene.environment = new T.PMREMGenerator(renderer).fromScene(around, .03).texture; renderer.toneMapping = T.NeutralToneMapping; panels.traverse((o) => o.layers.set(1));
	const parts = (o) => { const a = []; o.traverse((q) => a.push(q)); return a; }; let shown, twin, pairs; return {
		show(car) { if (shown) { scene.remove(shown, twin); shown.live.dispose(); } shown = car; car.add(shade); car.live ??= reflect(renderer, scene, car, { floor: 0 }); twin = car.clone(); twin.scale.y = -1; const b = parts(twin); pairs = parts(car).map((a, i) => [a, b[i]]); scene.add(car, twin); },
		update(t) { glide.forEach((p, i) => { p.position.set(cos(t*.5 + i*PI)*6.5, 2.4, sin(t*.5 + i*PI)*6.5); p.lookAt(0, .5, 0); }); for (const [a, b] of pairs) { b.quaternion.copy(a.quaternion); b.position.copy(a.position); } twin.visible = false; shown.live(); twin.visible = true; } };
}
```
