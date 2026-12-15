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

`tests/drift_test.js` drives the kart with scripted inputs on an open surface (walls off) and records what the physics does. Results are in `tests/drift-test-results.json`. Figures below are after the 15 Dec loose-surface grip update (section 5.1).

| Test | Tarmac | Gravel | Mud |
|---|---|---|---|
| Speed after 4 s full-throttle launch | 99 km/h | 60.9 km/h | 33.3 km/h |
| Time in wheelspin during launch | 1.0 s | 3.8 s | 3.9 s |
| Steady corner, lateral g | 0.94 g | 0.65 g | 0.44 g |
| Power drift held (12–45° slip) out of 6 s | 0 s | 2.8 s | 3.0 s |
| Average drift angle | 2.9° | 10.4° | 12.5° |
| Spun out during drift test | No | No | No |
| Slip angle 1.2 s after lifting off throttle | 0.2° | −0.1° | −61° (spins) |
| Full throttle + steer with no counter-steer | −4° | −40° | −48° |
| Handbrake turn from 40 km/h, yaw | 169° | 129° | 86° |

### 5.1 Catching a slide with throttle and counter-steer (15 Dec)

The expected technique on dirt: the rear steps out under power, the driver steers the other way (front wheels pointed where the kart is travelling) while staying on the throttle, the slide is held, and the kart straightens as the throttle is eased. `tests/drift_catch_test.js` checks exactly this with a reactive "human" driver.

**Before the fix**, the kart spun in 10 of 12 catch attempts (4 of 6 on gravel), even with correct counter-steer. Two causes: on gravel and mud the tyre lost too much side grip once it slid past its peak, and a spinning rear tyre kept only about 30% of its side grip. Mud at just 35% throttle in a steady corner slid to 78°.

**Fix:** on loose surfaces the tyre now keeps close to its peak grip when sliding (it ploughs into the gravel or mud, as real tyres do), and wheelspin costs less side grip. Tarmac is unchanged (every tarmac test result is identical).

**After the fix:**

- **Gravel:** 0 of 6 spins. Throttle + counter-steer holds the slide at 12–25°, and easing the throttle brings the kart straight. Too much opposite lock for too long still flicks the kart into a slide the other way, like a real tank-slapper.
- **Mud:** still spins at 50% throttle or more and is only catchable with gentle throttle. Lifting off suddenly mid-slide at speed spins the kart. That makes mud the advanced lesson: smooth, light throttle.

![Gravel drift trace](tests/drift-test-gravel.png)

## 6. Next steps

1. Test gyro steering and Enter VR on real devices using the GitHub Pages link (Android Chrome, iPhone Safari, Meta Quest browser).
2. Decide whether mud should be a little more forgiving at medium throttle.
3. Add structured lessons (launch, braking point, gravel drift, handbrake hairpin) with pass marks from telemetry.
4. Save driver progress between sessions and compare candidates.
5. Run the full-lap bot test on the real track again after the grip update.
