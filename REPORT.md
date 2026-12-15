# Cross Kart Trainer: project report

_Curious Minute · December 2026_

## 1. Goal

Build a cross kart racing simulator that new race candidates can use to learn car control (throttle steering, counter-steer, handbrake turns, reading surfaces) before they get in a real kart, with VR support for immersion and phone support so anyone can practise.

**Live build:** https://thecuriousminutedaily.github.io/cross-kart-simulation/

## 2. What was built

- **Single-file web game** (`index.html`) using Three.js r128 and WebXR. No install, runs in any modern browser.
- **Cross kart model** made in Blender from a script (`blender/crosskart.py`): tube frame, roll cage, knobbly tyres and a driver.
- **Vehicle physics** at 240 steps per second with a rear-wheel-drive tyre model: wheelspin, slip angles front and rear, handbrake rear lock, gears and RPM.
- **Four surfaces** with different grip: tarmac, gravel, mud and grass. The HUD shows the current surface.
- **Training tools:** lap timer and lap list, delta to best, corner-by-corner instructor feedback, a ghost of your best lap, live telemetry (speed, gear, RPM, g-g plot, drift angle, wheelspin, lateral g), a post-run report and CSV export of telemetry.
- **Controls:** keyboard, gamepad, on-screen touch pad, gyro tilt steering, and VR (cockpit view in a headset).
- **Weather, camera views and engine, tyre and gravel sounds.**

## 3. Recent changes

- **Landscape mode on phones.** A Full screen button requests full screen and locks the screen to landscape where the browser allows it. If it can't, the coach panel tells the driver to rotate the phone or turn off rotation lock.
- **Analog steering slider.** The left/right touch buttons were replaced by a slide pad, so steering is proportional instead of all-or-nothing. This matters for a trainer: smooth inputs are the skill being taught.
- **Gyro steering** uses the gravity vector in screen coordinates, so it works in portrait or landscape on Android and iOS, with Recenter and Invert options.

## 4. Key finding: gyro is blocked inside Claude's viewer

When the game runs as a Claude artifact, the page sits in a sandboxed iframe that does not pass phone motion sensor events through. Gyro steering therefore never receives data there. The game now detects this after 2 seconds and tells the driver to use the steering slider instead.

**Fix:** host the game as a normal web page. This repo and its GitHub Pages site are that standalone copy, so gyro steering and Quest VR work there (both need https, which GitHub Pages provides).

## 5. Drift test results

`tests/drift_test.js` drives the kart with scripted inputs on an open surface (walls off) and records what the physics does. Results are in `tests/drift-test-results.json`.

| Test | Tarmac | Gravel | Mud |
|---|---|---|---|
| Speed after 4 s full-throttle launch | 97.6 km/h | 65.9 km/h | 34.4 km/h |
| Time in wheelspin during launch | 0 s | 3.73 s | 3.83 s |
| Steady corner, lateral g | 0.95 g | 0.67 g | 0.08 g |
| Power drift held (12–45° slip) out of 6 s | 0 s | 2.91 s | 2.85 s |
| Average drift angle | 2.8° | 9.9° | 21.6° |
| Spun out during drift test | No | No | Yes |
| Slip angle 1.2 s after lifting off throttle | 0.2° | −0.6° | 0° |
| Full throttle + steer with no counter-steer | −4.6° | −75.5° (spins) | −72.6° (spins) |
| Handbrake turn from 40 km/h, yaw | 166° | 136° | 94° |

**What this shows**

- Tarmac grips: the kart can't be powered into a slide, which is right for a high-grip surface.
- Gravel behaves like real loose-surface driving: the rear steps out under power, a held drift is possible with counter-steer and throttle control, and the kart spins if the driver doesn't counter-steer.
- Mud is the hardest surface: very low grip and the scripted driver spun, so it's a good advanced exercise.
- Lifting off the throttle brings the rear back in line on every surface, so the car is recoverable.
- Handbrake turns rotate the kart strongly on every surface, most on tarmac.

![Gravel drift trace](tests/drift-test-gravel.png)

## 6. Next steps

1. Test gyro steering and Enter VR on real devices using the GitHub Pages link (Android Chrome, iPhone Safari, Meta Quest browser).
2. Tune mud grip so a skilled driver can hold a drift without spinning.
3. Add structured lessons (launch, braking point, gravel drift, handbrake hairpin) with pass marks from telemetry.
4. Save driver progress between sessions and compare candidates.
5. Bundle Three.js locally instead of loading it from a CDN, so the game works offline at the track.
