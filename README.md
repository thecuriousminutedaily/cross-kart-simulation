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

## How to drive

- **Keyboard:** W/↑ throttle · S/↓ brake (hold to reverse) · A D/← → steer · Space handbrake · Q/E gears · C camera · R reset
- **Driving help** (on by default): keys and screen buttons are all or nothing, so the kart eases the gas, steering and brakes for you and does not spin. Tap the handbrake as you turn in to drift: the help then lets the tail out further. Choose **Driving help: off** in the panel to control the raw kart yourself.
- **Gamepad:** left stick, RT, LT, A
- **Phone or tablet:** turn it sideways (or tap Full screen), slide the steering pad at bottom left and hold Gas, Brake or HB. For tilt steering, open the panel, turn on **Gyro steering**, hold the phone like a wheel and tap **Recenter**.
- **VR:** open the link in a Meta Quest browser and tap **Enter VR**.

## Repo layout

| Path | What it is |
|---|---|
| `index.html` | The whole game in one file |
| `vendor/` | Three.js r128 and its GLTF loader, bundled so the game doesn't depend on a CDN |
| `models/` | The cross kart (`crosskart.gltf.json`, designed in 3D Builds), the earlier kart (`kart.glb`), cones and tyre stacks |
| `tests/` | `node tests/physics_test.js` checks launch, braking, cornering, catching a slide, a lap of every track and the barriers (driving help off); `node tests/keyboard_test.js` drives every track with on/off keys and human reaction times, with the help on and off; the `drift` files are results from the earlier driving model; `node tests/perf_test.js` measures draw calls, triangles and frame cost and checks the physics are unchanged |
| `blender/` | `convert_kart.py` turns the 3D Builds design into the light game model, `crosskart.glb` and a preview render. `crosskart.py` builds the previous kart |
| `REPORT.md` | Project report: what was built, findings, test results and next steps |

Hosted with GitHub Pages from the `main` branch.
