# Cross Kart Trainer: project report

_Curious Minute · December 2026_

## 1. Goal

Build a cross kart racing simulator that new race candidates can use to learn car control (throttle steering, counter-steer, handbrake turns, reading surfaces) before they get in a real kart, with VR support for immersion and phone support so anyone can practise.

**Live build:** https://thecuriousminutedaily.github.io/cross-kart-simulation/

## 2. What was built

- **Single-file web game** (`index.html`) using Three.js r128 and WebXR. No install, runs in any modern browser.
- **Cross kart model** made in Blender from a script (`blender/crosskart.py`): tube frame, roll cage, knobbly tyres and a driver.
- **Vehicle physics** at 240 steps per second with a rear-wheel-drive tyre model: wheelspin, slip angles front and rear, handbrake rear lock, gears and RPM.
- **Six surfaces** with different grip: tarmac, gravel, dirt, mud, sand and grass. Drive a track of one surface or the mixed default. The HUD shows the current surface.
- **Training tools:** lap timer and lap list, delta to best, corner-by-corner instructor feedback, a ghost of your best lap, live telemetry (speed, gear, RPM, g-g plot, drift angle, wheelspin, lateral g), a post-run report and CSV export of telemetry.
- **Controls:** keyboard, gamepad, on-screen touch pad, gyro tilt steering, and VR (cockpit view in a headset).
- **Weather, camera views and engine, tyre and gravel sounds.**

## 3. Recent changes

- **Landscape mode on phones.** A Full screen button requests full screen and locks the screen to landscape where the browser allows it. If it can't, the coach panel tells the driver to rotate the phone or turn off rotation lock.
- **Analog steering slider.** The left/right touch buttons were replaced by a slide pad, so steering is proportional instead of all-or-nothing. This matters for a trainer: smooth inputs are the skill being taught.
- **Gyro steering** uses the gravity vector in screen coordinates, so it works in portrait or landscape on Android and iOS, with Recenter and Invert options.

- **Track choice, roadside fix and new driving model (25 Dec).** See section 5.2.

## 4. Key finding: gyro is blocked inside Claude's viewer

When the game runs as a Claude artifact, the page sits in a sandboxed iframe that does not pass phone motion sensor events through. Gyro steering therefore never receives data there. The game now detects this after 2 seconds and tells the driver to use the steering slider instead.

**Fix:** host the game as a normal web page. This repo and its GitHub Pages site are that standalone copy, so gyro steering and Quest VR work there (both need https, which GitHub Pages provides).

## 5. Drift test results

`tests/drift_test.js` drives the kart with scripted inputs on an open surface (walls off) and records what the physics does. Results are in `tests/drift-test-results.json`. Figures below are after the 15 Dec loose-surface grip update (section 5.1). **The driving model was replaced on 25 Dec (section 5.2), so these are history.**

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

### 5.2 Driving model matched to real karts (25 Dec)

What it was matched to:

| Real reference | Value | Used for |
|---|---|---|
| [Onboard at Hyvinkää](https://www.youtube.com/watch?v=YFgjIBR0q08), owner's description | 312 kg, 150 hp, rear-wheel drive, 0–100 km/h in 3.5 s | Weight, power, launch |
| [Kartcross first drive](https://www.youtube.com/watch?v=Sw1UTbQtG7I), driver's commentary | 600cc, 120 hp, revs to 14,500; too much throttle spins the wheels in place or swings the tail round | Rev range, wheelspin |
| [Kouvola race onboard](https://www.youtube.com/watch?v=H1is5rn5oq8), data-logger gauges on a still | About 10,300 rpm in 3rd mid-corner, peak needle near 14,500 | Rev range, gears |
| [FIA Cross Car Academy](https://www.autourheilu.fi/site/assets/files/45507/xc-academy-trophy_presentation-marketing_22.pdf) | 345 kg, six-speed sequential | Weight, gearbox |
| [Rally car slip measurements, Cranfield University](https://core.ac.uk/download/138158.pdf) | Gravel 0.6–0.7 g, grip peaks near 12° of slip; tarmac about 1.4 g, peak at 8–10° | Tyre grip and shape |

The videos were studied from stills, descriptions and a transcript, not full playback. Dirt, mud and sand grip, the weight distribution, yaw inertia and self-steer strength are estimates, the last two tuned so that slides can be caught.

What changed: each axle has its own spinning wheels, so revs flare with wheelspin and wheels lock under braking; drive, braking and cornering share one grip budget; the solid rear axle resists turning; weight moves back, forward and sideways; the front wheels swing into a slide by themselves; and the body moves on its springs.

Results from `node tests/physics_test.js`:

| | Tarmac | Gravel | Dirt | Mud | Sand |
|---|---|---|---|---|---|
| 0–100 km/h | 4.2 s | 7.6 s | 6.0 s | 19.2 s | 15.1 s |
| Cornering | 1.10 g | 0.69 g | 0.84 g | 0.44 g | 0.53 g |
| Full-throttle slide, caught with counter-steer | 14° | 25° | 26° | 23° | 24° |
| Autopilot lap | 52.8 s | 69.2 s | 63.2 s | 87.2 s | 80.8 s |

**Roadside bug.** Three things stopped the kart on empty grass: the tyre stacks stood 4.5 m apart but blocked as one solid line, the grass banks were drawn too coarsely to see, and touching the line cut speed by 40% on every physics step, which held the kart there. Now the drawing and the collision use the same line, tyre walls are solid and stand on the outside of corners, a visible fence runs round the rest, and the kart slides along a barrier. In 600 test runs off the track, every stop was against a tyre wall or the fence.

### 5.3 Playable on a keyboard (25 Dec)

After 5.2 went live, the tar track was reported to skid too much. `tests/keyboard_test.js` drives like a person: keys are only up or down, and each decision uses what was on screen 0.24 s (average) or 0.32 s (beginner) earlier. The report was right. Holding gas and steering at 50 km/h spun the kart in about 1.3 s, and a real driver would feed both in, which keys cannot do.

**Driving help** (on by default, off in the panel) does that feeding-in: it eases the gas and the turn-in as the tail swings past the tyres' best angle, limits steering to what the front tyres can use, and brakes just short of locking. It only changes the driver's controls; the tyre model is the same. Pulling the handbrake raises the allowed angle until the kart is straight again, so drifts are still there.

Four laps each, spins in total and typical lap:

| | Average, help off | Average, help on | Beginner, help off | Beginner, help on |
|---|---|---|---|---|
| Tarmac | 37 spins, 94 s | 0, 50 s | 117 spins, 134 s | 0, 62 s |
| Dirt | 19, 92 s | 0, 62 s | 95, 157 s | 0, 67 s |
| Mud | 12, 125 s | 0, 94 s | 56, 183 s | 0, 103 s |

Handbrake drifts with help on peak at 19–35° on tarmac and 28–41° on the loose surfaces, with no spins. The beginner still runs wide onto the grass, because it enters corners too fast; the help does not brake for the driver. This is a simulated driver, not a person.

### 5.4 Turning (31 Dec)

The kart was reported as hard to turn. `tests/turn_test.js` holds a steering key on a flat pad and measures the turn. The report was right, with driving help on:

- In slow corners on tarmac the kart turned much wider than its tyres allow. The solid rear axle pushed it straight on, because the model left too much weight on the inside rear wheel. A real kart is set up so that wheel goes light.
- Holding the gas and the steering together, as keys invite, ran the kart wide: the help limited the steering but kept the power on.
- After letting go of the key the kart kept turning for about half a second.

**Changes:** the rear axle now carries 70% of the cornering weight transfer, up from 50% (an estimate); the help eases the gas when the driver asks for more turn than the front tyres can give; and with help on the steering answers twice as fast.

| Tarmac, steering key held | Before | After |
|---|---|---|
| Turn radius at 30 km/h | 9.0 m | 5.9 m |
| Turn radius, entering at 45 km/h | 15.6 m | 9.8 m |
| Turned in 1.5 s from 45 km/h, gas held | about 60° | 74° |
| Time to stop turning after release, 45 km/h | 0.50 s | 0.38 s |

In `tests/keyboard_test.js` (48 laps, all tracks, help on) barrier hits fell from 82 to 5, still with no spins. The beginner's time on the grass on tarmac fell from 37% to 6%. The average driver is about 3 s a lap slower on tarmac, because the help lifts the gas in corners. With help off the kart now spins more easily (177 spins against 107 for the average driver); slides are still catchable in `tests/physics_test.js`. These are simulated drivers, not people.

### 5.5 Drifting (31 Dec)

`tests/drift_hold_test.js` starts a drift with 0.4 s of handbrake on a flat pad, then stays on the gas for the rest of 6 s, dry and in a storm, with driving help on. Before, a drift started easily but was not worth holding: with the steering key kept down the tail went to 45-80 degrees and the kart slowed almost to a stop, spinning on mud and sand.

**Changes, all in driving help:** once the handbrake has started a drift, holding the key into the corner keeps some gas on and adds opposite lock if the tail goes too far; releasing the key ends the drift; the angle aimed for is a little smaller, more so on mud and sand. Without the handbrake nothing changes, and neither does the kart with help off.

| Key held, from 45 km/h, dry | Widest angle before | After | Speed after 6 s before | After |
|---|---|---|---|---|
| Tarmac | 45 deg | 27 deg | 19 km/h | 53 km/h |
| Gravel | 51 deg | 30 deg | 18 km/h | 47 km/h |
| Dirt | 48 deg | 29 deg | 17 km/h | 51 km/h |
| Mud | 69 deg | 30 deg | 4 km/h | 35 km/h |
| Sand | 72 deg | 31 deg | 7 km/h | 34 km/h |

In a storm the widest angle is 38 degrees, with no spins. The drivers are simulated and the pad is open and flat; a person has not judged the feel yet.

### 5.6 Independent review (31 Dec)

A reviewer with no part in building the game played it and scored 14 areas out of 10. The weakest were fixed first, then the reviewer scored it again. The reviewer was a separate Claude session, not a person, and had no headset, wheel, phone or graphics card.

| Area | First review | After the fixes |
|---|---|---|
| First-time use | 5 | 7 |
| Coaching | 3 | 7.5 |
| Driving feel | 7 | 7 |
| Racing | 7 | 7 |
| Track variety | 4 | 6.5 |
| Graphics | 8 | 8 |
| On-screen information | 4 | 7.5 |
| Sound | 6 | 7 |
| Phone | 5 | 7.5 |
| VR | 4 | 6.5 |
| Wheels and pads | 3 | 7 |
| Easy to read and use | 4 | 7 |
| Robustness | 6 | 7 |
| Speed on real devices | not scored | not scored |

**What changed:** coaching that names a cause and one fix for each corner, seven lessons, two more circuits, a pause menu, a racing line, a wheel and pedal set-up, a menu and tips inside the headset, saved settings, driver names and larger text. How the kart drives was not changed.

The second review also listed 12 smaller problems. All 12 were changed afterwards, but the reviewer has not scored that version. The main ones: the racing line was red for about half of a normal lap and now marks only braking; a change in the pause menu could wipe a session and now waits for a yes; race resets and corner cuts now cost time.

**Not tested:** a real headset (only an emulated Quest 3), a real steering wheel (only a simulated one), a real phone, frame rate on real devices, and the sound by ear. The lesson marks were set with a computer driver.

## 6. Next steps

1. Test gyro steering and Enter VR on real devices using the GitHub Pages link (Android Chrome, iPhone Safari, Meta Quest browser).
2. Have a real cross kart driver try each surface and adjust the estimated grip values.
3. Watch new drivers take the seven lessons and adjust the pass and gold marks.
4. Compare candidates side by side; progress is now saved for each driver on one computer.
5. Run the full-lap bot test on the real track again after the grip update.
