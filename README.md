# Cross Kart Trainer

A browser cross kart racing simulator for training new race candidates, built with Three.js and WebXR.

**Play it:** https://thecuriousminutedaily.github.io/cross-kart-simulation/

![Cross Kart Trainer](docs/realism-preview.png)

## How to drive

- **Keyboard:** W/↑ throttle · S/↓ brake (hold to reverse) · A D/← → steer · Space handbrake · Q/E gears · C camera · R reset
- **Gamepad:** left stick, RT, LT, A
- **Phone or tablet:** turn it sideways (or tap Full screen), slide the steering pad at bottom left and hold Gas, Brake or HB. For tilt steering, open the panel, turn on **Gyro steering**, hold the phone like a wheel and tap **Recenter**.
- **VR:** open the link in a Meta Quest browser and tap **Enter VR**.

## Repo layout

| Path | What it is |
|---|---|
| `index.html` | The whole game in one file |
| `vendor/` | Three.js r128 and its GLTF loader, bundled so the game doesn't depend on a CDN |
| `models/` | The cross kart (`crosskart.gltf.json`, designed in 3D Builds), the earlier kart (`kart.glb`), cones and tyre stacks |
| `tests/` | Scripted drift tests and their results; `node tests/perf_test.js` measures draw calls, triangles and frame cost and checks the physics are unchanged |
| `blender/` | `convert_kart.py` turns the 3D Builds design into the light game model, `crosskart.glb` and a preview render. `crosskart.py` builds the previous kart |
| `REPORT.md` | Project report: what was built, findings, test results and next steps |

Hosted with GitHub Pages from the `main` branch.
