# Performance: old build vs. this one

Both builds were served the same way and driven by the same script, on the same machine, back to back.
Raw results are in `docs/perf/` (`measure-old.json`, `measure-new.json`, `test-report.json`).

## After the visual upgrade (24 December 2026)

The tables further down compare the first version of the site with the November rebuild. The December upgrade
(live sun and shadows, generated city, camera effects) spends part of that gain on the picture. Same laptop,
same script, Intel UHD integrated graphics, each profile run on its own:

| | Desktop 1440 × 900 (three runs) | Phone profile, 4× CPU throttle (one run) |
| --- | --- | --- |
| First usable view | 0.2 s, 347 KB | 0.3 s, 421 KB |
| 3D arrival interactive | 2.6 – 3.0 s, 4.1 MB | 3.6 s, 4.6 MB |
| Scrolling the arrival, avg / 95th / worst | 18 / 24 / 67 ms | 7.8 / 12 / 236 ms |
| Lift ride + first 3 s, avg / 95th / worst | 14 / 24 – 30 / 79 ms | 9 / 24 / 103 ms |
| Scrolling a floor, avg / 95th / worst | 15 – 17 / 19 / 79 ms | 7.8 / 12 / 48 ms |
| Total after arrival + one floor | 7.3 MB | 7.4 MB |

**One unexplained pause.** The first desktop run after a build recorded a single 18.9 s gap while walking the
arrival. Ten further walks on their own, five of them with every shader made unique so that no driver cache could help,
did not repeat it (worst gap while walking about 170 ms), and Windows logged no driver reset. The cause was not found.

## After the new interiors and opening (26 December 2026)

Same laptop and graphics (Intel UHD), 1440 × 900, one run on its own with `requestAnimationFrame` deltas:

| | Frames per second | 95th percentile | Worst frame |
| --- | --- | --- | --- |
| Opening flight over the city | 52 | 24 ms | 85 ms |
| Hover, descent, entrance | 49 – 72 | 18 – 24 ms | 42 ms |
| Lift rides | 83 – 87 | 24 ms | 61 ms |
| Floors, stop to stop | 67 – 73 | 18 ms | 30 ms |

- The city behind the gallery windows is photographed once into a cube map while the lift doors are closed: a floor
  is now 105 – 180 draw calls.
- Indoors and outdoors each remember their own sharpness, so a floor no longer inherits the city's lower one.
- Lobby fittings are not drawn while the camera is more than 120 m away.
- Shader checks used to stop the page until the graphics card had finished the new floor's light (279 ms on the way to
  Level 01). The engine now polls a fence between frames; the worst gap in ten rides is 85 ms.

## After the calmer scroll and steadier picture (26 December 2026, second build)

Thin, bright, distant detail (window lines, gold fins, lit rooms, road paint) used to be drawn sharper than the screen
could show, so it sparkled with every movement of the camera. Three things changed:

- Patterns drawn in code are averaged over the width of a pixel instead of being switched on or off.
- The camera pipeline gathers each picture over several frames (sub-pixel jitter, depth reprojection, colour clipping)
  and draws the scene at a lower resolution than the canvas. This replaces multisampling and the old sharpening pass.
- Phones, which have no camera pipeline, use the browser's own multisampling.

Share of pixels that jump from frame to frame (`gfx=1`, scripted camera, live version against this one, same places):

| | Before | After |
| --- | --- | --- |
| Tower from the side | 42 % | 14 % |
| Close to the tower | 47 % | 19 % |
| Waiting in front of the tower | 0.7 % | 0.4 % |

What is left while flying is mostly real movement.

Scrolling: one flick from the drone view to the entrance took 1.3 s at up to 519 m/s; it now takes 4.7 s at up to 49 m/s.
One push of the wheel or finger reaches the next stop and no further.

Speed, both builds on mains power one after the other, 1440 × 900, Intel UHD, `requestAnimationFrame` deltas:

| Frames per second | Before | After |
| --- | --- | --- |
| Opening flight | 44 – 53 | 62 – 64 |
| Hover, descent, entrance | 49 – 72 | 59 – 81 |
| Lift rides | 83 – 87 | 86 – 89 |
| Floors, stop to stop | 67 – 73 | 63 – 71 |

On battery the same laptop runs at roughly 40 – 60 in both builds.

**Pauses.** Among some twenty flights, one on battery stopped for 7.8 s and one of the older build for 1.2 s. In a third
walk no frames arrived for 4 s. A 1.3 s stop fell on the second the charger was plugged in. Nine traced flights (six of
this build, three of the older one) showed none, so the cause of the first three is still not known; both builds have it.

## Sharp when it stands still (27 December 2026)

The picture above was steady but soft: on integrated graphics the canvas had only 0.72 of the screen's pixels outdoors and
0.90 indoors, at all times, and the browser stretched it. Each visit also began at the lowest sharpness an earlier one had
settled on.

- While the camera moves, the canvas is a fixed amount of work (1.2 million pixels outdoors, 1.85 indoors), whatever the window.
- Once it rests for 0.18 s, the canvas gets every pixel of the screen (up to 2.4 million). The frames gathered so far are
  carried over, so the picture comes into focus instead of flashing. Rooms are also drawn, not only shown, at full size.
- If resting frames stay above 41 ms the canvas gives way in steps, and comes back once the machine has time again.
- The 2D models (`web/src/js/stage.js`) used to drop to 80 % for the rest of the visit after one slow second. They now stay
  at one point per pixel unless frames take longer than 38 ms, and return to full sharpness within seconds.

Measured at 1920 × 1200, Intel UHD, with other heavy programs running on the laptop:

| | Canvas at rest | Resting | Moving |
| --- | --- | --- | --- |
| Street, in front of the tower | 1920 × 1200 (was 1382 × 864) | 29 – 33 fps | 45 – 47 fps |
| Mechanical floor, pumps | 1920 × 1200 (was 1728 × 1080) | 31 – 32 fps | 42 – 44 fps |

On the same laptop's RTX 5060 the street runs at 160 – 165 fps in both cases, at the highest quality.

Points that jump from frame to frame at rest, both canvas sizes taking turns in one page: tower glass 0.34 % at the moving
size and 0.41 % at full size; pump room 1.4 – 1.7 % and 1.5 – 1.9 % (the impeller turns there).

The three sizes a visit uses are kept and reused. A first version made new buffers at every stop, and the lift to About FAST
then froze for up to 0.5 s on integrated graphics. Longest frame of ten rides, both builds in turns: 164 ms now (three runs),
236 ms before (four runs). A fourth run of this build did not finish. When that was reproduced, the browser window was
hidden: a hidden page is not drawn, and both builds carry on about a second after it is shown again.

## Conditions

| | |
| --- | --- |
| Machine | Windows 11 laptop, Intel Core i7-14650HX, Chrome (installed, headed) |
| GPU used by Chrome | Intel UHD integrated graphics (ANGLE / Direct3D 11) — not the discrete card |
| Server | `tools/serve.mjs`: static files with gzip from `127.0.0.1`, same base path as GitHub Pages (`/Fast-3d/`), HTTP cache disabled |
| Old build | `main` at `a4da304`, built with its own `npm run build` |
| New build | this branch, `npm run build` |
| Desktop profile | 1440 × 900, device pixel ratio 1, mouse wheel |
| Phone profile | 390 × 844, device pixel ratio 3, touch input, Android user agent, **DevTools 4× CPU throttle** |
| Script | `tools/measure.mjs`: load, walk the arrival with real wheel / touch input, take the lift to Electrical, walk that floor. Frame times come from `requestAnimationFrame` deltas. |

There is no network delay in this setup, so load times are dominated by parsing, decoding and shader
compilation. On a real connection the difference in download size (below) adds to the gap.

## Loading

| | Old | New |
| --- | --- | --- |
| Download before anything is usable | 11,514 KB, 141 requests | **263 KB** (headline, services, contact, language) |
| Time to first usable view, desktop | 11.5 s (loader covers the page) | **0.07 s** |
| Time to first usable view, phone profile | 47.7 s | **0.6 – 0.8 s** |
| Download until the 3D arrival is interactive | 11,514 KB | **3,295 KB**, 36 requests |
| Time until the 3D arrival is interactive, desktop | 11.5 s | **1.1 s** |
| Time until the 3D arrival is interactive, phone profile | 47.7 s | **2.3 – 3.2 s** (three runs) |
| Total after arrival + one floor | 11,514 KB | 5,570 KB |
| JavaScript (gzip) | 524 KB | 42 KB interface + 178 KB 3D engine, loaded separately |

"First usable view" means the visitor can read what FAST does and reach any service, the contact sheet,
Arabic, or the quick overview. In the old build that was only possible once the loader finished. On the
live GitHub Pages site the old build took roughly 28 – 30 s behind its loader on this machine.

The shared floor shell and skyline are downloaded once, on the first lift ride. After that each floor
adds only its own exhibit model (0.2 – 0.6 MB), fetched when chosen and pre-fetched for the next floor
while the visitor is standing still.

## Frame pacing — desktop

Frame times in milliseconds (16.7 ms = 60 frames per second).

| | Old: avg / 95th / worst | New: avg / 95th / worst |
| --- | --- | --- |
| Scrolling the arrival | 27.2 / 33.5 / **217**, 101 frames over 33 ms | **16.7 / 16.9 / 18**, none over 33 ms |
| Lift ride + first 3 s on the floor | 19.3 / 17.1 / **483** | **16.7 / 17.0 / 33** |
| Scrolling the floor | 16.7 / 16.9 / 18 | 16.7 / 16.9 / 18 |

Across ten consecutive lift rides in the end-to-end test, each ride took 2.38 – 2.42 s and the worst
frame gap was 150 ms (first visit to Level 01, where the certificate walls are drawn); the others were
17 – 50 ms.

## Frame pacing — phone profile (4× CPU throttle)

| | Old: avg / 95th / worst | New: avg / 95th / worst (range over three runs) |
| --- | --- | --- |
| Scrolling the arrival | 54.9 / 166 / **1,850** | 24 – 34 / 67 – 100 / 150 – 267 |
| Lift ride + first 3 s on the floor | 54.3 / 117 / **1,067** | 27 – 33 / 83 – 117 / 233 – 283 |
| Scrolling the floor | 46.2 / 150 / 383 | 31 – 32 / 100 / 167 – 200 |
| Canvas actually rendered | 331 × 717 | 624 × 1,350 (3.5× the pixels) |
| Lift: choose floor → doors open on a ready scene | 2.6 s | 1.9 – 2.0 s covered, 2.6 – 2.8 s in total |

Read these as a stress test rather than as a phone. Chrome's CPU throttle slows the WebGL command
stream far more than a real phone does (a frame that costs 1.5 ms unthrottled cost about 44 ms
throttled). Without the throttle, the same 390 × 844 emulation held 60 frames per second. The new build
is roughly twice as smooth as the old one under the same handicap while drawing 3.5× the pixels, but it
is not 60 fps there, and I did not have a physical phone to settle what a mid-range handset really does.

## What made the difference

- **Lighting is baked.** Blender (Cycles) renders light and shadow into lightmaps and vertex colours; the
  browser runs no lights and no shadow maps.
- **One scene at a time.** The arrival is 1.4 MB of geometry; each floor loads on demand instead of
  everything sitting behind one loader.
- **The interface does not wait for 3D.** The 42 KB interface paints first, with a poster image, then
  hands over to the 3D view.
- **Floor changes reveal a ready scene.** While the lift doors are closed the next floor is loaded,
  its shaders are compiled off the main thread and one hidden frame is drawn, so the doors open on a
  scene that is already warm. The next floor is also warmed in the background once the visitor has
  stood still for about a second.
- **Scroll is a spring, not a page.** Input moves a virtual position along a camera rail with fixed
  stops, so pacing is the same on a wheel, trackpad, touch screen and keyboard, and the 8,100 px
  (arrival) and 27,000 px (Electrical) scroll distances of the old build are gone.
- **Adaptive resolution.** The engine lowers the pixel ratio when frames run long, checks whether that
  helped, and if it did not (the device is CPU-bound) drops pedestrians instead; where no camera pipeline
  fills the pixels in (phones) it also gives them back. If the device still struggles, the visitor is offered the quick overview.

### Tried and dropped

Merging static meshes that share a material at load time (fewer draw calls) was measured and removed:
on the throttled profile it changed frame times by a few percent either way, but doing the merge on the
main thread stretched the first lift ride from 2.7 s to 5.4 s.

## Functional test

`npm test` drives the production build through its real controls: **57 checks, all passing** on the
26 December build. Parts can run side by side (`node tools/test.mjs walk`, `film`, `rides`, `roof`, `lite`, `phone`).
It covers the opening flight and its skip button, the hands-free tour with a stand-in voice, part names, the street-to-reception walk, the lift selector, keyboard control, the About
viewer, the services menu, contact, Arabic and right-to-left layout, ten consecutive lift rides,
changing floor mid-ride, reversing mid-move, the rooftop ending (automatic drone pull-out and the
return to the roof), reduced motion, no-WebGL fallback, and the phone layout with swipe input.
Screenshots from the run are written to `artifacts/test/`.

## Before and after

| | |
| --- | --- |
| Arrival | ![](media/compare-arrival.jpg) |
| Reception | ![](media/compare-reception.jpg) |
| Level 02 Electrical | ![](media/compare-electrical.jpg) |
| Rooftop cooling tower | ![](media/compare-roof.jpg) |
| Phone | ![](media/compare-phone.jpg) |

## Reproducing

```bash
# old build: check out main in a second folder, build it there with BASE_PATH=/Fast-3d/
node tools/serve.mjs ../baseline/Fast-3d 4174 /Fast-3d/
# new build
BASE_PATH=/Fast-3d/ npm run site           # PowerShell: $env:BASE_PATH='/Fast-3d/'; npm run site
node tools/serve.mjs _site 4173 /Fast-3d/
node tools/measure.mjs                     # --only old|new, --profile desktop|mobile
npm test
node tools/compare-shots.mjs               # before / after images into docs/media
```

In Git Bash on Windows, prefix the build with `MSYS2_ENV_CONV_EXCL=BASE_PATH` so the shell does not
rewrite the base path.

## Not verified

- **A physical phone or tablet.** All phone results are Chrome emulation on a laptop with an integrated
  GPU. Touch input, layout, Arabic and the lift were exercised that way; thermal behaviour, Safari on
  iOS and low-memory Android devices were not.
- **Safari and Firefox.** Only Chrome was run.
- **A slow network.** Download sizes are measured; times on 4G were not.
- **Sound.** Off by default. The order and timing of the guide's lines were tested with a silent stand-in; the voice
  itself, which depends on the visitor's browser, was not listened to and judged.
- **The guide's motion in real time.** Walking, pointing and the idle and talk loops were judged mostly
  from stills and frame sequences; the talk loop has a visible seam where it repeats.
