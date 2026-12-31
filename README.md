# Cross Kart Trainer

A browser cross kart racing simulator for training new race candidates, built with Three.js and WebXR.

**Play it:** https://thecuriousminutedaily.github.io/cross-kart-simulation/

![Cross Kart Trainer](docs/realism-preview.png)

## Tracks

Pick a track on the start screen, or from **Track** in the panel. The circuit is the same; the ground changes. Add `?track=mud` (or `tarmac`, `gravel`, `dirt`, `sand`, `mixed`) to the link to open a track directly.

| Track | What it is like |
|---|---|
| Mixed (default) | Every surface in one lap |
| Tarmac | Fastest, most grip |
| Gravel | Loose, long slides |
| Dirt | Packed clay, between gravel and tarmac |
| Mud | Slippery and slow |
| Sand | Soft, drags the kart down |

Best laps and the ghost are kept separately for each track.

## Race mode

Choose **Race** on the start screen, or **Session** in the panel, to practise against 1, 3, 5 or 7 computer drivers over 3, 5 or 10 laps. You start last on the grid. Add `?mode=race` to the link to open it directly.

| Level | Pace |
|---|---|
| Rookie | About a beginner on a keyboard |
| Club | About an average keyboard driver |
| Pro | Much faster: needs smooth, committed driving |

The computer drivers use the same kart, engine and tyre physics as you. They follow a racing line, brake for corners, go round slower karts and leave room side by side, and they are never sped up or slowed down to stay near you. The list at top left shows the order and the gap to you in seconds. Karts can touch, and contacts are counted in the session report. In VR, your place and lap show on the kart's dash; after the finish, hold the handbrake for two seconds to race again.

## How to drive

- **Keyboard:** W/↑ throttle · S/↓ brake (hold to reverse) · A D/← → steer · Space handbrake · Q/E gears · C camera · R reset
- **Driving help** (on by default): keys and screen buttons are all or nothing, so the kart eases the gas, steering and brakes for you and does not spin. Holding a steering key also eases the gas in tight corners, so the kart turns in instead of running wide. Tap the handbrake as you turn in to drift: the help then lets the tail out further. Keep the steering key and the gas held to hold the drift, and let go of the key to end it. Choose **Driving help: off** in the panel to control the raw kart yourself.
- **Gamepad:** left stick, RT, LT, A
- **Phone or tablet:** turn it sideways (or tap Full screen), slide the steering pad at bottom left and hold Gas, Brake or HB. For tilt steering, open the panel, turn on **Gyro steering**, hold the phone like a wheel and tap **Recenter**.
- **VR:** open the link in a Meta Quest browser and tap **Enter VR**.

## Graphics

![Before and after](docs/graphics-before-after.jpg)

![The racing effects off and on](docs/racing-effects.jpg)

Choose the level under **Graphics** in the panel, or add `?gfx=high` or `?gfx=light` to the link. **Auto** starts on high on a computer and light on a phone, and drops to light if frames are slow. VR always uses light.

| Effect | High | Light and VR |
|---|---|---|
| Blender models: trees, grandstand, marshal towers | yes | yes |
| Paint with clear coat, carbon weave, rubber, metal | yes | yes |
| Rough ground with colour and normal maps | yes | yes |
| Instanced forest | 23,000 trees | 11,500 trees |
| Volumetric clouds | drift with the wind | still |
| Sun shadows | two cascades: 48 m (4096 map) and 260 m (2048 map), also from the far trees | 50 m box, 2048 map |
| Live surroundings in the paint, metal flakes | yes | sky and flakes |
| Parallax road: stones and ruts with real depth | yes | no |
| Ripples and wheel wakes in puddles | yes | rain rings only |
| God rays, heat haze, motion blur | yes (no blur if the system asks for reduced motion) | no |
| Bounced light | ground colour, plus screen-space bounce and contact shade | ground colour |
| Rain and wet road | mirrors the scene (screen-space reflections) | reflects the sky only |
| Tyre smoke and dust | volumetric, shades itself | flat puffs |
| Spray and stones | yes | yes, thinner spray in VR |
| Bloom | yes | no |

On slower computers **Auto** first gives up the wide shadows, live reflections, god rays and volumetric smoke, and only then drops to light. In the code, `GFX.FX` has a switch for each racing effect, and `GFX.addMover(object)` keeps another moving kart sharp in the motion blur.

The racing effects follow the [Racing Game Graphics](https://augmentclaude.com/s/racing-game-graphics) and [3D Car Builder](https://augmentclaude.com/s/3d-car-builder) skills by the AugmentClaude Team (MIT). Both are in `.claude/skills/`, so Claude Code can use them in this repo. Their own code needs three.js r186, so the effects were rewritten for r128 here.

## Repo layout

| Path | What it is |
|---|---|
| `index.html` | The game: track, physics, controls, telemetry |
| `gfx.js` | The graphics: sky, materials, forest, particles, post effects |
| `textures/` | Ground, foliage and spray textures, drawn by `tools/make_textures.py` |
| `vendor/` | Three.js r128 and its GLTF loader, bundled so the game doesn't depend on a CDN |
| `models/` | The cross kart (`crosskart.gltf.json`, designed in 3D Builds), the earlier kart (`kart.glb`), cones and tyre stacks |
| `tests/` | `node tests/race_test.js` runs whole races on every track and level and checks the menu, order and results; `node tests/physics_test.js` checks launch, braking, cornering, catching a slide, a lap of every track and the barriers (driving help off); `node tests/keyboard_test.js` drives every track with on/off keys and human reaction times, with the help on and off; the `drift` files are results from the earlier driving model; `node tests/perf_test.js` measures draw calls, triangles and frame cost and checks the physics are unchanged; `node tests/graphics_test.js` checks every graphics level and weather for errors, and that each racing effect changes the picture |
| `.claude/skills/` | The two skills behind the racing effects, unchanged |
| `blender/` | `convert_kart.py` turns the 3D Builds design into the light game model, `crosskart.glb` and a preview render. `crosskart.py` builds the previous kart. `scenery.py` builds the trees, grandstand and towers |
| `REPORT.md` | Project report: what was built, findings, test results and next steps |

Hosted with GitHub Pages from the `main` branch.
