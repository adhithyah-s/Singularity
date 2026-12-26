# SINGULARITY

**A universe you can hold, throw and collapse with your hands.**

**Release review** — [Setup, controls, benchmark results and verification](README.md). [Open the module roadmap](#8-module-roadmap).

Windows 11 · Local browser app · One or two hands · Mouse and keyboard backup · ₹0 additional software or service cost

**Review Modules 46 and 47** — Save your current run, open the ringed planet and press **/**. Search for **Lava World** or **Lava Fountains**. Right-drag to orbit Cinder. Press **[** for slow motion, **H** to hide controls, **Space** to pause and **R** to reset.

**Review Modules 44 and 45** — Open the ringed planet and press **/** to search for **[Planetary Nebula](docs/screenshots/planetary-nebula-1366.png)** or **[White Dwarf](docs/screenshots/white-dwarf-1366.png)**. Choose **Quality & files** to save your current run before switching. Right-drag to orbit, scroll to zoom and use **Space** to pause.

**Review Modules 42 and 43** — Save any edits and open the ringed planet at the upper left. Choose **Neutron Binary** for a stable orbit or **Kilonova** for a merger. Press **[** near 3 seconds to slow the approach, **Space** to pause, **H** to hide controls and **R** to reset. Press **Home** for names and orbit paths.

**Review Modules 40 and 41** — Save edits before changing scenes. Choose **Protostar** or **Stellar Jets** from the ringed planet at the upper left. Right-drag to orbit the young star, press **[** to slow time and **H** to hide controls. Press **Space** to resume if reduced motion starts the scene paused.

**Review Modules 38 and 39** — Save any edits, then open the ringed planet at the upper left and select **Polar Night** or **Storm Eye**. Press **R** to restart the opening shot. Right-drag to move around Vesper. Reduced motion disables lightning.

**Review Modules 36 and 37** — Choose **Comet Passage** or **Meteor Shower** from the ringed planet at the upper left. Press **Space** to play if the scene opens paused. Use **[** for slow motion and **H** to hide the controls.

**Review Modules 34 and 35** — Open the ringed planet at the upper left and choose **Twin Moons**. Watch Aster's shadow cross Vesper. Use the forecast menu to follow either moon and **R** to repeat the transit. For the rings, return to **First Light**, select **System view**, follow Pelagos and zoom in. Right-drag to inspect the illuminated side.

**Project status** — The Windows desktop app opens from the **Singularity** shortcut or `release\Desktop\Singularity.exe`. There is no local server to start for the desktop app. See [Module 30](#module-30) and the [live laptop checks](#live-laptop-checks) for verification.

For browser development, run `npm.cmd run dev` and open [First Light](http://localhost:5173/), [System view](http://localhost:5173/?view=system) or [System check](http://localhost:5173/diagnostics.html). Choose **Play demo** for the one-minute tour, or open the ringed planet at the upper left for the scene library. Camera access is opt-in. System check uses a generated frame. Use `npm.cmd ci --ignore-scripts` then `npm.cmd run assets` to restore a fresh copy.

**Review Event Horizon**

1. Open [System view with seed 42](http://localhost:5173/?view=system&seed=42). Pause with the clock control and press **R**. Move the pointer to a clear spot above and left of the Sun. Hold **B** until the ring closes after 650 ms. On touch screens, select **Black hole** and hold empty space. Release early or press **Esc** to cancel.
2. Leave orbit assist on and resume playback. The Sun and nearby planets fall toward the hole. The Sun leaves a gold trail. Select the **Black hole** label to follow the disk, press **[** for slow motion and **H** for an unobstructed view. Press **Home** for the overview.
3. For a direct capture, drag a planet or the Sun onto the shadow until **Capture by black hole** appears. Release and resume if paused. The Sun is draggable while a black hole exists. Rapid captures share a notice so you can see which bodies fell in.
4. Press **X** or **Remove hole** to remove the active hole and allow another. This keeps the surviving bodies and their current velocities. **R** restores the original system, including any swallowed bodies.

**10 · Black hole physics** — The hole starts at mass 720 in a system where the Sun has mass 100. It inherits the primary’s drift with zero relative launch speed. Orbit assist applies to planets and stars. A simplified drag model reduces the sideways speed of gravitationally bound bodies. It weakens with distance, vanishes at escape speed and applies equal and opposite impulses to massive pairs. This accelerates orbital decay for the sandbox. Fast grazing trajectories can still escape.

The capture radius starts at 1.38 units and grows with the square root of the hole’s mass. Each 1/120-second step checks the swept path of a body's center relative to the moving hole. A crossing transfers the incoming mass and momentum once. Forecasts use the same force and capture rules. Only one hole can exist at a time.

**11 · Accretion disk** — A tilted disk of hot gas flows faster near its inner edge. The approaching side appears brighter. The disk warms toward white and blue after capture, then returns to its usual color over six simulated seconds. The shadow stays black. Reduced motion lowers the heat pulse and slows the flowing texture.

**12 · Lensing and tidal debris** — The renderer reads the scene color and depth to bend distant light around the shadow and fold the far disk into upper and lower arcs. Foreground planets retain their silhouettes. An incoming planet stretches along the direction of pull. A curved stream follows up to 0.8 seconds of recent positions relative to the hole, then fades over 3.8 seconds. Direct drops use the incoming direction when no flight history exists. This is a scaled Newtonian simulation with an artistic capture boundary and screen-space lensing.

**Review stars and controls**

1. In [System view](http://localhost:5173/?view=system), choose **Star** or press **2**. Hold empty space well outside the planetary orbits. The readout shows mass in solar masses and estimated temperature in kelvin. Release early for a small red companion or hold for 1.5 seconds for a blue-white star. Press **1** to return to planets.
2. Release gently with orbit assist enabled to start a binary orbit. Select the new star's name to follow it, then press **Home** to return. Each body attracts every other free body. A massive companion can destabilize the original planets.
3. To see a stellar merger, pause with **Space**, drag the companion onto the Sun and release when **Impact with Sun** appears. Resume and watch for the expanding front and the spiral of cooling gas. The Sun retains its name and gains the companion's mass, momentum and volume. Press **R** to restore the initial scene.
4. To test planets around a moving star, zoom out and place two companions well away from the Sun. Drag the smaller one onto the larger one and resume. Select the surviving star's name, zoom out, press **1** and leave **Orbit assist** on. Hold briefly at two different distances from the star, releasing gently each time. The placement plane, trails and forecast follow the star. Right-drag to see the same orbits from above and edge-on. Press **Home** to see how the whole system moves. Nearby stars can still disturb these orbits or cause a collision.
5. **?** opens help. **H** hides or shows the interface. The eye button restores it on touch screens. **F** toggles fullscreen in supporting browsers. Pause, reset, camera movement and creation still work with controls hidden.

Stellar masses range from 0.22 to 2.4 times the reference Sun. Size and temperature use approximate power laws for visual variety. The forecast uses the same gravitational solver and contact surfaces as the live simulation. Planets respond visually to the Sun and the strongest additional light source. The cooling remnant and six-second gas plume are visual effects. The simulation does not model stellar evolution or fluid dynamics.

**Review collisions** — Open System view in the desktop app and click **Stage impact**. In the initial scene, Aster and Lyra collide after about two simulated seconds. At 1× speed or slower the camera follows Lyra automatically and coasts with the cloud before returning to the overview over 3.35 simulated seconds. Press **[** for slow motion or **Home** to pull back. Reduced motion skips the camera move and dims the flash. Press **Space** to freeze the debris or **R** to restore the original system.

Every pair of planets can shatter, including the original three and any planets you create. Drag one onto another until **Impact with** and the target name appear. Release to bring their surfaces into contact. If paused, resume to see the breakup. In free flight the visible spheres must touch in 3D. A planet passing in front of another at a different depth is a near miss.

The solver checks each pair throughout the drift portion of a 1/120-second tick. It resolves the earliest contact, then checks the remaining drift again. Held bodies are excluded until release. Stars absorb planets and merge with other stars, conserving mass, volume and linear momentum. The Sun retains its identity.

Planet contact always triggers fragmentation, even at low speed. Each pair produces 128 tumbling asteroids whose initial mass, combined display volume and linear momentum match the planets. The angle and energy of the impact shape the spray. Dust fades over ten simulated seconds. The asteroids keep moving under the gravity of stars and planets until they hit a body, the scene resets or the oldest fragments are displaced at the 3,072-rock limit. Gravity acts one way on the fragments. They do not attract each other, affect the remaining planets or occupy any of the 48 body slots.

**Create and launch in System view**

1. Hold the left mouse button on empty space. Formation begins after 180 ms and the planet reaches full mass after 1.5 seconds. The circle shows growth, the readout shows mass in simulation units and the gold forecast previews release. A short click leaves the system unchanged. Touch users can long-press empty space.
2. Release gently to place the planet. Orbit assist starts enabled and supplies a circular velocity relative to the moving star for speeds below 0.65 units/s. Other planets can perturb this orbit. Press **A** or select **Orbit assist** to turn it off. Without assist, releasing a stationary planet lets gravity pull it inward.
3. Drag the planet itself to move it. Selecting its name still tracks it. The input plane faces the camera and stays at the planet's original depth unless you aim directly at another planet. During the grab the other bodies keep orbiting without the held mass. Sweep and release for a throw. The last 120 ms of pointer motion set the release velocity, capped at 9 units/s. A fresh trail starts at the release position.
4. **Esc** cancels a hold or grab. The original position and velocity are preserved on cancellation. New planets need empty space to form. Existing planets can be dropped onto each other. The system accepts up to 48 bodies including the star. **R** removes added planets, restores the original system and clears history.
5. Use right-drag to rotate and the wheel to zoom. The Sun's halo shrinks and dims as magnification increases. On touch screens, a swipe on empty space rotates the camera and a pinch zooms.

New planets get a randomized surface pattern and palette. Colors change smoothly with distance from the Sun. Expect charcoal, brown and orange on inner orbits and lighter shades of cream, blue, mint and lavender farther out. Moving the camera does not change a planet's palette. A fixed seed reproduces the same sequence of planets. Cinder, Pelagos and Vesper keep their original appearances.

Planet creation and throwing work when paused. Resume to see motion and cooling. To try a solar impact, turn off orbit assist and release a new planet from rest near the Sun.

**Review trails and prediction** — In [System view](http://localhost:5173/?view=system), watch the colored trails grow for ten simulation seconds. Choose a planet from the **+4 s** menu to see its forecast while keeping the whole system in frame. Selecting a name beside a planet also follows it. **Home** restores the overview with Pelagos selected. **R** clears the trails and recomputes the forecast. Pause with the clock to compare planets at the same instant.

The solid glow records recent positions. The dashed gold path shows where the selected planet will travel if left undisturbed. Small gold points mark one-second intervals. The hollow ring marks the four-second endpoint. A red endpoint marks an earlier predicted contact, using the same visible radii as live collisions. The original faint orbital ellipses remain as orientation guides. The eclipse close-up stays free of these overlays.

The simulation records positions at 30 Hz in a fixed ten-second buffer. A copy of all four bodies runs the same 120 Hz leapfrog steps up to 4.1 seconds ahead. Each refresh includes an extra tenth of a second so the four-second endpoint keeps moving between refreshes. Both paths interpolate at the displayed time. Reset clears the saved positions and invalidates the forecast. The original stable system has no imminent impacts. A synthetic high-speed crossing tests that case.

**Review gravity** — Press **O** or use the view switch in the header. Select a planet’s name to follow it. Select it again or use **Home** to see the system. The fine curves show each planet’s current two-body orbital ellipse, recalculated as other bodies perturb it. They fade during tracking. The star moves around the system’s center of mass. All four bodies exert gravity on each other.

| Planet | Semimajor axis | Initial eccentricity | Approximate period at 1× | Display radius multiplier in System view |
| --- | ---: | ---: | ---: | ---: |
| Cinder | 7 | 0.115 | 11.6 s | 45× |
| Pelagos | 15 | 0 | 36.5 s | 32× |
| Vesper | 24 | 0.075 | 73.9 s | 19× |

These are scaled simulation units. The Sun has mass 100. Cinder, Pelagos and Vesper have masses 0.012, 0.03 and 0.24. Created planets scale in mass with the cube of their radius. The larger display radii keep the planets visible at system distances and determine surface contact. Eclipse view keeps a fixed composition relative to Pelagos and the star, sharing time and seed with System view.

**Review the eclipse** — Watch the ice continue across the foreground after the camera settles. Right-drag to orbit or scroll to zoom at any point. Touch supports dragging and pinch zoom. The arrow keys and +/− also work. Use **Home** or **Recenter** to restore the closing view, **Esc** to skip the opening and **Replay eclipse** to repeat only the camera path. Left-drag orbits in the eclipse close-up. Switch to System view for planet interaction.

**Time controls** — Use the bottom clock or **Space** to pause and resume the ice and plasma. Use **[** and **]** to choose 0.25×, 0.5×, 1× or 2×. **R** resets elapsed simulation time and initial conditions, restores 1× and preserves the current camera and pause state. **Home** affects only the camera. Reduced motion starts paused. The clock reads minutes, seconds and tenths of simulated time.

**Solar patterns** — Each normal reload draws a fresh random seed. Reset keeps the current seed. For a repeatable example, open [First Light with seed 42](http://localhost:5173/?seed=42). Use any whole number from 0 through 4294967295. Eruptions can cluster or leave quiet regions. They fade before their locations, heights and shapes change.

**Ring motion** — Ice fragments and dust follow circular paths at angular speeds proportional to radius raised to −1.5. Inner lanes pass outer ones. A fragment three planetary radii from the center takes 72 simulation seconds per orbit. These prescribed paths remain separate from the four massive bodies.

**Star scale** — The fictional star has 100 times the planet’s diameter. Their centers are 1,000 planetary radii apart. The camera pulls back from 4.4 to 21 planetary radii while narrowing the field of view. The nearby planet initially covers the star, then occupies less of the camera's angular view. The distant disk ends up about twice the planet’s apparent diameter and extends beyond the frame. This compressed distance keeps the eclipse readable. It does not model Earth's distance from the Sun.

**Simulation clock** — The world processes queued commands in order before stepping. Each tick advances 1/120 simulation second. The renderer samples the analytic paths between ticks. To bound work on slow devices, the clock advances at most eight ticks per rendered frame and drops excess whole ticks. It discards gaps longer than 250 ms. Hidden tabs and lost graphics contexts suspend the time source. The first frame back establishes a fresh time origin. Reset discards commands left over from the previous run.

**Local networking** — During testing, the MediaPipe SDK attempted to contact a Google logging endpoint. The test intercepted it. Keep the content security policy in `vite.config.ts` on the page and worker responses in development and preview. If another server serves the production files later, it must send the same headers. The built files alone do not set those headers.

## 1. The first minute

| Time | What you do | What you see and hear |
|---|---|---|
| 0–5 s | Open the local page | A camera glides just above a ring of ice. An eclipse ends, revealing a white-gold star and a crescent ocean planet. The rings resolve into individual fragments. Two choices appear, **Enable hands** and **Use mouse**. |
| 5–12 s | Choose hands, allow camera access and raise an open palm | A thin arc of dust follows your palm. A small guide asks for one pinch and release to calibrate. The camera image stays hidden unless you request a preview. |
| 12–22 s | Pinch empty space and hold | A point of light draws dust inward. A molten planet forms between your fingers, crust cools across its surface and a faint curve previews the launch. A rising tone follows its mass. |
| 22–32 s | Sweep sideways and release | The planet carries your motion into the system. Its forecast becomes a fading trail. A close pass lights the rim and bends the path. |
| 32–42 s | Open both hands and spread them | The system expands around the midpoint. Trails stretch, the camera eases back and the sound widens. Bring your hands together to compress it. |
| 42–52 s | Hold a fist over empty space | A warning ring closes. Background stars bend, the center goes black and a hot accretion disk folds into an arc above the shadow. Nearby bodies fall toward it. |
| 52–60 s | Throw a planet across the capture boundary | The planet stretches into a glowing stream, the disk brightens and a low pulse rolls past. Press **R** to return to the opening system. |

Timings describe a rehearsed demonstration after loading. Everything waits for your input. The opening camera gives you control immediately on interaction. A separate **Play demo** option replays the sequence using scripted simulation commands with the camera off.

**Creative priority** — The most important shot is a tiny planet silhouetted against the black hole's luminous disk while your hand steers its trajectory. Preserve that readable silhouette even on the lowest graphics preset.

## 2. What your laptop needs

| Item | Found on this machine | Action |
|---|---|---|
| OS and processor | Windows 11 Home Single Language, 64-bit, Intel Core i5-13450HX | Use PowerShell in the project folder. |
| Memory | 24 GB RAM | Enough to start. Keep physics and graphics buffers bounded. |
| Graphics | NVIDIA GeForce RTX 4050 Laptop GPU and Intel UHD Graphics | Start on Auto. Check which GPU the browser uses during the first benchmark. Plug into power for consistent measurements. |
| Webcam | Integrated Camera, Windows status OK | Required for hand control only. Permission, frame rate and accuracy still need a live test. |
| Browser | Chrome 159 and Edge 159 | Start with Chrome, verify Edge too. Check WebGL 2 at runtime. |
| Node.js / npm | 24.14.0 / 11.9.0 | Already installed. Meets the [Vite Node requirement](https://vite.dev/guide/). Use `npm.cmd` in PowerShell. |
| Git | 2.55.0.windows.5 | Available for local history. No remote or account needed. |
| Disk and internet | Free disk space unmeasured | Reserve about 2 GB for dependencies, caches, builds and test output. Initial downloads require internet. Keep recordings separate. |

**No additional system installation is planned on this laptop.** On another Windows machine, install [Node.js 24 LTS with npm](https://nodejs.org/en/download), a current Chrome or Edge browser and optionally [Git](https://git-scm.com/downloads/win). An editor is optional. WebGL 2, Web Audio, Web Workers and WebAssembly come from the browser. No Python environment, CUDA toolkit, Blender, Unity, paid assets, API key, database, cloud GPU or hosting subscription is required.

**Where ChatGPT fits** — ChatGPT/Codex helps write and debug the code. The running installation uses local mathematics, shaders, synthesized audio and a downloaded hand-tracking model. There are no model API calls, accounts or per-frame fees. The goal is to run with internet disconnected after setup, while the local server is running.

## 3. Installation and first launch

### 3.1 Check the project directory

Open PowerShell in the cloned Singularity project folder. Run the following commands from that folder.

```powershell
Get-Location
Get-ChildItem -Force
node --version
npm.cmd --version
git --version
Get-PSDrive -Name C
```

If you use OneDrive, keep the source available locally. If sync causes locked files or excessive activity, use a local development copy outside OneDrive and keep the source and lockfile backed up. Git ignore rules do not control OneDrive.

### 3.2 Bootstrap once, during implementation

Use this section only while the project has no package manifest. Create files directly in this directory so the existing plan survives and there is no second nested project. Run each step in order and stop on an error.

```powershell
npm.cmd init -y
npm.cmd pkg set name=singularity type=module
npm.cmd pkg set private=true --json
npm.cmd install --save-exact three@0.187.0 '@mediapipe/tasks-vision@1.5.0'
npm.cmd install --save-dev --save-exact vite@8.4.4 typescript@7.1.2 '@types/three@0.187.0' '@types/node@24.19.5' vitest@5.1.2 '@playwright/test@1.66.1'
npm.cmd pkg set 'scripts.dev=vite --host localhost --port 5173 --strictPort' 'scripts.typecheck=tsc --noEmit' 'scripts.build=npm run typecheck && vite build'
npm.cmd pkg set 'scripts.preview=vite preview --host localhost --port 4173 --strictPort' 'scripts.test=vitest run' 'scripts.e2e=playwright test'
npm.cmd ls --depth=0
```

These are proposed pins based on registry metadata at planning time. Validate with a clean install and build before treating the combination as tested. Keep `package.json` and `package-lock.json` together. If a pin cannot be resolved, check the registry and select a published compatible release, matching the Three.js and type package minor versions. Record the change here and regenerate the lockfile.

| Package group | Purpose |
|---|---|
| [Three.js](https://threejs.org/docs/pages/WebGLRenderer.html) and its types | WebGL 2 scene, cameras, GPU geometry, shaders and post-processing via included addons |
| [MediaPipe Tasks Vision](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js) | On-device 21-point landmarks for up to two hands. Our code interprets the gestures. |
| Vite, TypeScript and Node types | Local server, typed modules, worker bundling, production build and tooling |
| Vitest and [Playwright](https://playwright.dev/docs/browsers) | Physics and gesture tests, then end-to-end browser checks using installed Chrome and Edge channels |

### 3.3 Put every tracking asset on this machine

The npm package contains runtime files. The trained hand model is a separate download. Stage it once from the [versioned Google model file](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task). Copy the complete matching WASM folder from the installed package to avoid mixing versions.

```powershell
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force -Path 'public/models','public/mediapipe/wasm' | Out-Null
$url = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
$model = 'public/models/hand_landmarker.task'
if (-not (Test-Path -LiteralPath $model)) {
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile "$model.part"
    if ((Get-Item -LiteralPath "$model.part").Length -ne 7819105) {
        throw 'Unexpected model length. Check the download before continuing.'
    }
    Move-Item -LiteralPath "$model.part" -Destination $model
}
Get-FileHash -LiteralPath $model -Algorithm SHA256
Copy-Item -Path 'node_modules/@mediapipe/tasks-vision/wasm/*' -Destination 'public/mediapipe/wasm' -Recurse -Force
Get-ChildItem -LiteralPath 'public/mediapipe/wasm'
```

The length check uses Google's reported content length and only catches obvious transfer errors. Verify a successful model load and inference, then record the known-good SHA-256, source URL, SDK version and asset licenses in the project. Automate staging and verification in `scripts/prepare-assets.mjs` as `npm run assets`. Reuse verified local files offline. Stop on a checksum mismatch. Check redistribution terms before sharing any packaged model.

At runtime, load `/mediapipe/wasm` via `FilesetResolver.forVisionTasks` and `/models/hand_landmarker.task` via `modelAssetPath`. Confirm that production responses contain the requested binary files, including the WASM MIME type. No runtime CDN, third-party fonts or outbound analytics.

### 3.4 Run after the application files exist

The dependency commands alone do not create a page. Milestone 0 supplies `index.html`, `src/main.ts`, strict `tsconfig.json`, asset preparation and test configuration. On a fresh copy with those files and a lockfile, use the following instead of repeating bootstrap.

```powershell
npm.cmd ci
npm.cmd run assets
npm.cmd run dev
```

Open [localhost:5173](http://localhost:5173) and choose **Use mouse** first. Stop the server with **Ctrl+C**. On later launches with dependencies and assets in place, only `npm.cmd run dev` is needed. [npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci/) replaces the local dependency tree, so reserve it for clean installs.

For the release check, stop the dev server and run each command after the previous one passes.

```powershell
npm.cmd run test
npm.cmd run build
npm.cmd run e2e
npm.cmd run preview
```

Configure Playwright to start and stop its own production preview on port 4173, using `chrome` and `msedge` projects. Keep Vitest focused on `tests/unit`. The last command starts a manual preview at [localhost:4173](http://localhost:4173). Serve the generated `dist/` over HTTP. Double-clicking the HTML can break module, worker and model loading.

## 4. How you control the universe

The default scene, **First Light**, contains one star, three planets at different orbital phases and a tilted debris belt. Open a small scene picker for **Binary Dawn** (two stars spiraling toward a collision) or **Event Horizon** (a luminous disk with an incoming planet). Each scene has a known seed, initial camera and reset point. A free sandbox lets you start empty.

| Intention | Hand input | Mouse or keyboard | Feedback |
|---|---|---|---|
| Aim | Move an open palm | Move pointer | Dust cursor and a highlight on the nearest selectable body |
| Make a planet | Pinch empty space, hold up to 1.5 s to grow it | Hold left button on empty space | A glowing core condenses, a ring displays mass |
| Move a body | Pinch a highlighted planet | Left-drag that planet | Follow a soft tether, see a predicted path |
| Launch | Sweep and release | Drag and release | Preserve filtered release velocity. A slow release near a star suggests a circular orbit when assist is on. |
| Make a black hole | Hold a fist over empty space for 650 ms | Hold **B** at pointer for 650 ms | A contraction ring shows progress. Reopen or release early to cancel. |
| Expand or compress | Hold two open palms, then vary separation | Hold **Shift** and scroll | A scale readout shows the actual system radius change |
| Orbit / zoom camera | Use the on-screen camera controls or mouse | Right-drag / scroll | Camera movement leaves the simulation unchanged |
| Create a star | Choose **Star** in the creation toolbar, then pinch | **1** for planet, **2** for star, then left-drag | A hotter preview and a larger exclusion zone |
| Manage the session | Use the bottom controls | **Space** pause, **[** / **]** time scale, **R** reset, **Esc** cancel | Always show paused state and armed gestures |
| Presentation | Use the corner controls | **H** hide HUD, **F** fullscreen, **M** mute, **P** save PNG, **?** help | Keep a small camera-off control accessible whenever capture is active |

**Gesture rules to tune with a real hand**

1. Request video only after **Enable hands**, initially 640 × 480 at an ideal 30 fps. Use [localhost or HTTPS and the browser permission prompt](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia). Never request microphone access. Show the fraction of the last 12 frames with an unambiguous tracked hand and an optional mirrored calibration preview.
2. In MediaPipe video mode, use two hands and send each new frame once with an increasing timestamp. Match identities by nearest recent wrist and palm position, using handedness as a hint. Cancel ambiguous ownership when hands cross.
3. Normalize thumb-tip to index-tip distance (4 to 8) by palm width (5 to 17) in pixel coordinates. Start a pinch below 0.28 for 80 ms and release above 0.42 for 60 ms. Adjust from calibration. Require a curled-finger check for a fist and extended fingers for a spread. A closed fist can also bring fingertips together, so suppress new pinches during fist detection.
4. Mirror horizontal input once, account for the camera crop and smooth the cursor with a speed-sensitive filter. Raycast through the screen point onto a camera-facing plane through the selected body or the system center. Keep the plane fixed while dragging. Estimate launch velocity over the last 120 ms of valid motion before release, cap extreme speeds and ignore stale samples.
5. A held object owns the interaction until release or cancel. When idle, two stable open hands for 250 ms take priority over single-hand actions. A fist fires once and needs an open hand to rearm. After a mode change, require a neutral pose before spawning. Limit the first release to one active black hole, with an explicit reset or removal control.
6. On lost tracking, freeze the gesture immediately. Allow 200 ms to reacquire the same hand. Otherwise discard an unfinished creation or restore the grabbed body's saved state without applying a throw. Stop the camera on disable, page exit or hidden tab, close pending frames and require a deliberate restart. Mouse mode stays available at all times.

## 5. Simulation design

**Two kinds of matter** — Give every star, planet and black hole position, velocity, radius, mass and a stable ID. Simulate them on the CPU with pairwise gravity. Give the GPU the visually dense dust, gas, ice and debris. Dust responds to the major bodies and never changes their orbits. This keeps a million visible particles from becoming a trillion pair calculations.

- **Units and integration.** Use scaled units with G = 1, a seeded random generator and fixed 1/120 simulation-second ticks. Accumulate frame time, cap at eight ticks per rendered frame, discard long tab gaps and interpolate snapshots. Use kick–drift–kick leapfrog with softened gravity. Start with softening 0.05 world units and test close flybys. For a pair, acceleration on i is `G * m_j * (x_j - x_i) / (r² + ε²)^(3/2)`. Apply both sides of each pair once.
- **Orbits.** Start the reference star at mass 100, radius 1.5. For a light planet at radius 10 the tangential speed is about 3.16 units/s. Add the star's velocity. Use the same force law in the forecast, preview the next four simulation seconds, refresh at 10 Hz and mark a predicted collision. Show when orbit assist will modify a slow launch. Let the user disable it.
- **Manipulation.** Exclude a held body from dynamic pair forces and collision resolution until release. Reject overlapping spawn positions. During two-palm scaling, pause integration, snapshot initial positions about the chosen pivot and apply a clamped scale of 0.5–3× relative to initial separation. Scale relative velocities by 1/√scale, preserve drift, and stop compression before overlap. Resume from the transformed state and clear old trails. This is an intentional physical edit.
- **Impacts.** Check swept paths for crossings between ticks. Shatter planet pairs into dust and orbiting rock. Resolve star impacts as mergers at the center of mass. Conserve mass and momentum at contact. Use impact energy to drive heat, sparks and an expanding shell. Stellar mergers produce a bright remnant and a longer gas plume. Count each contact once.
- **Capture.** Crossing the black hole's defined capture radius transfers mass and momentum once. Animate a curved ribbon along recent positions while the disk heats and cools. Matter outside the radius can escape. The physics uses Newtonian gravity with an artistic capture rule. The lensing shader approximates light bending. This is an interactive artwork, not a general relativity solver.
- **Galaxy formation.** In the galaxy preset, seed dust in several inclined annuli with orbital velocities, density variations and a passing secondary mass. Let differential rotation and tidal disturbance pull arms and bridges from the disk. Use tracer particles to visualize the flow. Full self-gravitating galactic evolution is outside this model.
- **Replay.** Save the seed, scene version, per-tick commands and initial state locally. Record resolved world-space parameters so a replay needs no webcam. Reset clears queued actions, trails, audio voices and GPU state. Compare body trajectories within tolerance on replay. Cosmetic noise may vary by GPU.

## 6. Visual and sound direction

**Composition.** Use deep midnight blue shadows, white-gold stellar cores, rust-orange plasma and occasional icy cyan reflected light. Keep substantial dark space. Frame the central star off-axis with near fragments crossing in front, mid-distance worlds and a softly luminous distant spiral. Fade the name after input. Keep controls on the edges, with one contextual instruction under the cursor. Hide diagnostic numbers until requested.

| Layer | Implementation | Check by eye |
|---|---|---|
| Distant space | Generate a seeded star catalog with varied size, brightness and temperature. Cache a ridged-noise nebula on a low-resolution sky texture. | No obvious repeating tiles or uniform white noise. Camera rotation reveals direction. |
| Stars | Animated surface convection, limb darkening, edge prominences, exposed corona and selective bloom | A bright core retains a textured outer edge. Its glow never turns the whole frame gray. |
| Planets | Noise-based continents, ocean reflections, moving cloud shell, night terminator, atmospheric rim, angled rings with shadows | A crescent still reads as a sphere. Ring fragments pass behind the planet correctly. |
| Black hole | Render background color and depth first. Distort only samples behind the hole. Shade a tilted disk with moving temperature bands, a brighter approaching side and secondary arc. Composite the shadow and preserve foreground depth. | A passing foreground planet stays intact. The horizon remains black and the disk is visible above and below it. |
| Dust and trails | GPU point sprites with per-particle age and temperature. Use two alternating floating-point position/velocity buffers where supported. Batch short history ribbons for major bodies. | Trails curve with motion, fade cleanly and never connect across reset. |
| Impacts | Expand a thin shell, throw hot fragments outward and delay the bloom peak a fraction of a second | Rocky fragments remain visible through thinning dust. Stellar mergers leave a glowing star. |
| Final image | Linear lighting, half-resolution bloom, controlled exposure and one tone-map/output conversion. Composite sharp HTML controls separately. | No clipped HUD, double gamma correction or shimmering edges at 1080p. |

**Sound.** Start Web Audio only on user action. Synthesize a quiet harmonic bed, a rising creation tone, a short stereo sweep for flybys and a filtered bass pulse for capture. Map pitch to mass logarithmically. Pool voices, cap simultaneous impacts and limit the master output. Include persistent mute, a volume slider and a reduced-motion mode that removes shake, strong flashes and automatic camera travel.

**Capture.** Export a clean PNG from the rendered canvas on demand. For a later video option, test canvas capture and supported MediaRecorder formats before showing **Record**. Mix only application audio, omit webcam imagery and HUD, save locally and display elapsed time. A video encoder must never block normal play.

## 7. Code structure and frame budget

```text
SINGULARITY/
  plan.md, README.md, THIRD_PARTY.md
  package.json, package-lock.json, tsconfig.json, index.html
  vite.config.ts, playwright.config.ts
  scripts/prepare-assets.mjs
  public/models/                 Trained hand model
  public/mediapipe/wasm/         Matching runtime binaries and loaders
  src/
    main.ts                      Boot, capability checks and shutdown
    core/                        Clock, command queue, seed, snapshots and replay
    simulation/                  Gravity, collisions, prediction and scene presets
    input/                       Camera, gesture state machine and pointer mapping
    workers/vision.worker.ts     Landmark inference
    render/                      Scene, camera, body meshes, particles and passes
    render/shaders/              Disk, lens, atmosphere, particles and sky
    audio/                       Synth voices, mixer and event mapping
    ui/                          Controls, calibration, help, accessibility and stats
    capture/                     Screenshots and optional video
  tests/unit/                    Deterministic physics and input fixtures
  tests/e2e/                     Browser interactions and visual checks
  dist/                          Generated production build
```

**Data flow**

1. Capture at most one video frame in flight. Transfer an ImageBitmap to a dedicated worker, run synchronous `detectForVideo` there and close the bitmap in a finally block. Prefer CPU inference to leave graphics capacity free. Test the installed runtime's worker loader before relying on it. If unavailable, try a throttled main-thread path at 12–15 Hz, then offer mouse mode if it stalls rendering.
2. Convert filtered landmarks, pointer events or replay data into the same typed commands, including `BeginGrab`, `MoveGrab`, `Release`, `Cancel`, `SpawnHole`, `ScaleSystem` and `Reset`. Apply only at tick boundaries. Process control commands even while physics is paused. Keep the DOM out of simulation code.
3. Step massive bodies, emit collision events, upload a short list of dominant attractors and advance visual particles. Render an interpolated scene, lens pass, bloom, final output and lightweight UI. Feed the same events to audio. Reuse vectors, geometry and render targets.
4. On resize, recreate only size-dependent targets. On graphics context loss, pause, preserve the CPU snapshot and offer recovery. On teardown, dispose of all GPU resources, listeners, tracks, workers and active audio nodes.

### Quality targets to measure on the RTX 4050

| Preset | Dynamic dust | Massive bodies | Internal render scale at 1080p | Effects |
|---|---:|---:|---:|---|
| Eco | 16,384 | 24 | 0.65–0.8× | Analytic dust paths, simple disk, atmospheric rims |
| Balanced | 65,536 | 48 | 0.8–1.0× | GPU dust, half-resolution bloom, lensing |
| High | 262,144 | 96 | 0.8–1.0× | Longer trails, extra disk detail, denser debris |
| Cinematic experiment | 1,048,576 | 128 | 0.8–1.0× | Full dust field, higher disk sample count, enhanced gas |

Start on Balanced at a maximum internal size of 1920 × 1080. Cap pixel ratio on high-DPI displays. Target 60 fps (16.7 ms per frame), 24–30 tracking updates per second and median camera-frame-to-rendered-response time under 100 ms. Measure software latency from frame availability and report it separately from true camera-to-display latency. These are goals. The machine's sustained results are unknown.

**Automatic quality.** Measure a rolling two-second frame-time window. Above 20 ms for two windows, lower internal resolution, then bloom and lens samples, then dust count. Below 14 ms for ten seconds, restore one step if there is headroom. Add a cooldown to prevent oscillation. Leave the physical state and current bodies intact on preset changes. Body limits govern new creations. Keep Cinematic opt-in. If float render targets fail a startup write/read test, use analytic dust. If WebGL 2 is absent, show a diagnostic with browser recovery steps.

**Benchmark.** Warm shaders for 10 seconds. Replay the same 60-second flyby, collision and capture sequence three times per preset, then repeat Balanced with tracking active. Record GPU, resolution, preset, actual particle count, median and 95th-percentile frame time, inference time, lost tracks and draw calls. Run once with auto quality disabled to reveal the real limit. Publish measured results in the README. Choose the default from those measurements.

## 8. Module roadmap

Work from the top down. Each row is one reviewable change. The groups organize the roadmap, and the individual module numbers determine execution order. Sections 1–7 describe the finished experience. Use the current row to decide what to build today.

### How each module works

1. Start the first unchecked core module when requested. Read its acceptance check and identify the existing behavior to preserve.
2. Build only that module, including its tests. Keep the last working experience accessible. Use a fixture or a small test scene when later features would otherwise be needed.
3. Run the relevant checks, `npm.cmd run test` and `npm.cmd run build`. For browser changes, run `npm.cmd run e2e` and inspect the result. Keep the synthetic environment check available without opening the camera.
4. Mark the row `[x]` only after its acceptance check passes. Record the result in the checkpoint log, update the next module at the top and describe how to try it. Leave the row open if blocked and record the exact missing check.
5. Stop for review. “Continue” starts the next open module. If the user requests a revision, finish that revision before advancing. A group is never an instruction to build all its rows at once.

### A. From system check to a living solar system

| Done | Module | Work for this module | How we know it works |
|---|---|---|---|
| [x] | 00 · Environment | Local packages, model, worker, WebGL probe and automated tests | Chrome and Edge render a sphere and process a synthetic frame with camera off. |
| [x] | 01 · First Light | Give the existing system check its own route. Build a full-window 3D opening composition with a seeded sky, warm star, crescent planet and a thin ring of ice. | Reload twice to see the same arrangement. The silhouette and star stay legible at 1366 × 768 and 1920 × 1080. Diagnostics still pass. |
| [x] | 02 · Camera and eclipse | Add the opening glide, right-drag orbit, wheel zoom, recenter and reduced-motion alternative. | The star emerges from behind the planet. Manual input interrupts the glide without a jump. Reduced motion opens on a still view. |
| [x] | 03 · Simulation clock | Separate the world state from rendering. Add fixed ticks, a command queue, seed, pause, time scale and reset. | A test body moving at fixed velocity reaches the same point at 30, 60 and 144 Hz. Resuming after a hidden tab causes no jump. |
| [x] | 04 · Gravity and orbits | Implement softened gravity and leapfrog integration. Initialize one star and three orbiting planets. | Pass the ten-orbit energy test in section 9. Reset restores every body to its original position and velocity. |
| [x] | 05 · Trails and prediction | Draw fading orbit histories and predict the selected planet's next four simulation seconds using the same force law. | Without intervention, the planet follows its forecast within the tested integration tolerance. Reset removes all old trails. |

### B. A playable universe with the mouse

| Done | Module | Work for this module | How we know it works |
|---|---|---|---|
| [x] | 06 · Planet creation | Map screen positions into the world. Hold left-click on empty space to grow a planet and release to place it. | One hold creates one planet. Overlap and body limits are enforced. Escape leaves the body count unchanged. |
| [x] | 07 · Grab and throw | Pick a planet, drag it on a fixed plane, preview the release and add an optional orbit assist. | A fast sweep launches the planet. A slow assisted release produces an orbit. Cancel restores the saved state. |
| [x] | 08 · Collisions | Detect fast crossings and shatter both planets into dust and tumbling asteroids. | Each impact produces one debris field that inherits both planets’ mass and momentum at launch. A near miss produces no impact. |
| [x] | 09 · Stars and controls | Add the star creation tool, star mergers, compact on-screen controls, keyboard shortcuts and help. | Create a second star and merge it with the first. Pause, reset and hide the controls without losing input. |

### C. Event Horizon

| Done | Module | Work for this module | How we know it works |
|---|---|---|---|
| [x] | 10 · Black hole physics | Hold B over empty space to charge a single black hole. Add capture, mass transfer, removal and rearming. | Releasing early cancels. One body crossing the boundary is absorbed once, while a sufficiently fast grazing body escapes. |
| [x] | 11 · Accretion disk | Shade a tilted, flowing disk with a dark center, asymmetric brightness and a temperature response to capture. | A capture visibly heats the disk, which cools back to its baseline. The center stays dark. |
| [x] | 12 · Lensing and tidal debris | Warp distant stars and the far disk, preserve foreground objects and stretch captured matter into a curved stream. | A scripted transit shows the foreground planet intact, the background bent and the captured stream fading cleanly. |

### D. Hands take over

| Done | Module | Work for this module | How we know it works |
|---|---|---|---|
| [x] | 13 · Camera lifecycle | Add explicit enable, video-only capture, camera status, disable and failure recovery. | No prompt at startup. Denial leaves mouse controls usable. Disable and page hiding stop all capture tracks. |
| [x] | 14 · Live landmarks | Feed the worker one frame at a time, track hands consistently, mirror once and add an optional local preview. | A real palm guides a cursor in the expected direction. Slow inference drops stale frames. External requests remain blocked. |
| [x] | 15 · Pinch and throw | Calibrate pinch distance, filter motion and map pinch, grab, launch and tracking loss onto the existing mouse commands. | Complete three create-and-throw cycles without double spawns. Covering the camera during a grab cancels without launching. |
| [x] | 16 · Fist and capture | Add fist classification, a 650 ms progress ring, cancellation, gesture priority and neutral-pose rearming. | A short fist does nothing. A sustained fist creates one black hole. Pinching a planet never arms a hole. |
| [x] | 17 · Two-hand expansion | Scale the actual system about the hand midpoint, compensate velocities, guard against overlap and provide Shift-scroll parity. | Doubling separation scales relative distances, normal zoom leaves them alone, and crossing or losing hands stops the edit safely. |

### E. The first complete performance

| Done | Module | Work for this module | How we know it works |
|---|---|---|---|
| [x] | 18 · Sound | Synthesize the ambient bed, creation pitch, flyby motion, impact and capture cues. Add mute and level limits. | Audio waits for user input. Mute persists, repeated impacts stay controlled and reset clears old voices. |
| [x] | 19 · Cinematic lighting | Add procedural surfaces, cloud layers, stellar convection, restrained bloom and a single final color conversion. | Compare the eclipse and capture shots before and after. The crescent edge, disk texture and controls remain readable. |
| [x] | 20 · Guided demonstration | Build input hints and a camera-free scripted run of the first minute using the same commands as live controls. Add fullscreen and clean PNG capture. | Play the whole sequence without permissions, interrupt it and reset. A saved frame excludes the interface and camera preview. |

### F. More worlds and more detail

| Done | Module | Work for this module | How we know it works |
|---|---|---|---|
| [x] | 21 · Scene library | Add the scene picker, repeatable First Light, Binary Dawn, Event Horizon and a blank sandbox. | Switch and reset each scene twice. Initial states repeat, and no prior trails, sounds or pending actions survive. |
| [x] | 22 · GPU dust | Add alternating GPU simulation buffers, dominant attractors and an analytic fallback. Start at the Balanced particle count. | Dust bends around moving bodies without changing their massive-body trajectories. Forced fallback renders a usable scene. |
| [x] | 23 · Galaxy encounter | Seed rotating annuli and a passing secondary mass. Add the encounter as a selectable preset. | The same seed produces a recognizably repeatable tidal bridge. Reset restores the original disks. |
| [x] | 24 · Save and replay | Export versioned seeds, snapshots and resolved commands. Validate imports and replay them locally. | A fresh page reproduces the saved major events and final body states within tolerance. Invalid data leaves the current scene intact. No images or landmarks are saved. |

### G. Performance and release

| Done | Module | Work for this module | How we know it works |
|---|---|---|---|
| [x] | 25 · Quality presets | Implement Eco, Balanced, High and the opt-in million-particle experiment. Add frame-time and inference diagnostics. | Switching presets preserves the simulation. Record actual counts, GPU and timings, including any unsupported tier. |
| [x] | 26 · Adaptive quality | Run the benchmark in section 7, tune automatic scaling and select a measured laptop default. | Run the same sequence with and without tracking. Report median and p95 frame times, response latency and any missed targets. Verify no rapid quality switching. |
| [ ] | 27 · Reliability and privacy | Test camera errors, graphics recovery, offline launch, accessibility, cleanup, long sessions and the full gesture matrix. | Complete section 9's live and automated tests. Record real results, fix regressions and leave unresolved checks visible. |
| [x] | 28 · Release package | Verify a clean installation, production output, local launch instructions, controls, benchmark report, screenshots and licenses. | A clean copy passes the build and browser tests. The production preview works with external networking disconnected and the expected policy headers. |

### H. Local video recording

| Done | Module | Work for this module | How we know it works |
|---|---|---|---|
| [x] | 29 · Video recording | Add local canvas recording and an application-only sound mix where supported. | A playable clip contains the rendered scene and application audio only. Unsupported browsers retain PNG capture. Measure recording overhead. |
| [x] | 30 · Windows desktop app | Bundle the simulation, scenes, model and workers in an x64 executable with a desktop shortcut. | Open from the extracted ZIP without a web server or Node. Verify rendering and local inference, close and reopen successfully and check the shortcut target. |
| [x] | 31 · Planetary destruction | Split each planet into curved crust plates with exposed molten faces, directional ejecta and cooling debris. | Check the shared edges, mass, volume, momentum, contact timing, camera, pause, reset and replay. |
| [x] | 32 · Supernovas and neutron stars | Trigger mass loss, expanding ejecta and a persistent pulsing core. | Verify gravity, side-by-side stars, capture, pause, reset and replay. |
| [x] | 33 · Procedural planetary surfaces and atmospheres | Give the original and newly created planets distinct terrain, weather and illuminated outer atmospheres. | Inspect the day and night sides, compare spin and pause, reset the scene and reload a different seed in the same slot. |
| [x] | 34 · Detailed rings and shadows | Share one ice profile between the opening and System view. Cast shadows in both directions. | Check the gaps, the ring shadow on the clouds and the planet shadow on the ice from both faces of the ring. |
| [x] | 35 · Orbiting moons and eclipses | Add Twin Moons, gravitationally bound satellites, moving eclipse shadows and planet-relative paths. | Check repeated eclipses over 300 simulated seconds, switch targets, reset and replay. |
| [x] | 36 · Comets with twin tails | Follow Aster on a close pass with blue ion filaments and a curved dust fan. | Verify three passages, tail direction and heating. Inspect the approach from the tracking camera. |
| [x] | 37 · Meteor showers and atmospheric entry | Add a repeatable shower, glowing wakes and fragmenting fireballs above Pelagos. | Check entry angles, burnout altitude, far-side occlusion and repeatability. |
| [x] | 38 · Polar Night | Add moving curtains of light above both magnetic poles. | Check rotation, night-side visibility, limb occlusion, pause and graphics recovery. |
| [x] | 39 · Storm Eye | Add a cyclone, wind shear and lightning in Vesper’s cloud deck. | Check discharge timing, reduced motion, replay and graphics recovery. |
| [x] | 40 · Protostar and accretion disk | Model a flared disk with differential rotation, inward drift and hot accretion streams. | Check radial drift, orbital speed, a planet in orbit, camera angles, replay and recovery. |
| [x] | 41 · Twin stellar jets | Launch two polar outflows with luminous knots and curved shock fronts. | Inspect both lobes from opposite sides, check reduced motion, switch scenes and trigger a supernova. |
| [x] | 42 · Binary neutron stars | Add two orbiting pulsars, magnetic arcs, sweeping beams and spiral winds. | Check stable separation, pause, replay and reset. |
| [x] | 43 · Kilonova merger | Model a shrinking orbit, detect contact and launch expanding ejecta. | Compare prediction with contact at three display rates and check an escape trajectory. |
| [x] | 44 · Planetary nebula | Three moving shells around a bright core. | Orbit the camera and check pause and reset. |
| [x] | 45 · White dwarf | Glowing debris with faster inner orbits. | Check motion, Eco and recovery. |
| [x] | 46 · Volcanic lava world | Track a rotating rocky planet with glowing fissures, molten pools and a thin atmosphere. | Check the orbit at three display rates, replay, day and night, and context recovery. |
| [x] | 47 · Eruptions and lava fountains | Launch cooling droplets from four rotating vents. | Check launch, apex, landing, quality changes, pause, reset and recovery. |

### Checkpoint log

| Module | Evidence | Remaining limits |
|---|---|---|
| 00 | Existing setup passed the asset test, TypeScript build and browser checks in Chrome and Edge. The worker processed a blank synthetic frame. | Live camera accuracy and sustained GPU speed are unmeasured. |
| 01 | Asset test, production build and four browser tests passed. Chrome and Edge matched desktop screenshots across two reloads at 1366 × 768 and 1920 × 1080. Visually reviewed both sizes and 390 × 844. The separate diagnostics page still passes. | This is a still composition. The atmosphere and flare are tuned to the fixed view. Reproject them for a moving camera in 02. Vite warns about the shared Three.js bundle size. |
| 02 | Revised star scale, continuous orbits and solar activity. Production build, 5 unit tests and 10 Chrome/Edge checks passed. Verified that the star and belt stay active with a stationary camera and both pause and resume. Reviewed the eclipse on desktop and emulated mobile. | No physical phone or sustained laptop GPU benchmark. Ring paths and plasma effects are analytic. |
| 03 | Randomized the plasma events, then added a separate fixed-step simulation clock. The constant-velocity fixture and ordered commands reached identical results at tick 480 for 30, 60 and 144 Hz. Simulated tab hiding and verified no time jump. Checked clock layouts from 320 to 1366 px wide. | The step cap can slow simulation below 15 fps at 1× or 30 fps at 2×. Three.js still exceeds the Vite chunk warning threshold. |
| 03 motion review | Smoothed camera rotation and zoom. Cached procedural textures, skipped hidden background pixels and adapted the 3D resolution to frame time. Kept all 4,800 orbiting fragments and their orbital speeds. Production build, 14 unit tests and 14 Chrome/Edge checks passed. | The scene can look softer when the renderer reduces resolution. Controls stay at screen resolution. |
| 04 | Added mutual gravity, kick–drift–kick leapfrog and interpolation between fixed ticks. Peak relative energy drift was 1.21 × 10⁻¹¹ over ten reference periods. Checked the four-body system over 1,000 simulated seconds. Positions and velocities matched across 30, 60 and 144 Hz after reset. Production build and 18 unit tests passed. All 18 Chrome/Edge checks passed across the suite and a targeted rerun after excluding keyboard focus from the reset comparison. | The orbit guides approximate each planet’s instantaneous ellipse. Display sizes are exaggerated. The eclipse remains a composed local view. The existing Three.js chunk warning remains. |
| 05 | Production build, 22 unit tests and 20 Chrome/Edge checks passed. All three forecasts matched live fractional frames to within 10⁻¹² world units per coordinate. Verified the four-second whole-tick endpoint exactly, plus cache refresh, history wrap, swept contact, paused selection and reset. Reviewed 1366 × 768 and 390 × 844 layouts. | Prediction assumes no new interventions. Actual collision response belongs to Module 08. The shared Three.js bundle still triggers a size warning. |

**Module 06 and 07 checks**

The production build passed along with 29 unit tests and 26 browser checks across Chrome and Edge. Verified bounded growth, one planet per hold, placement clearance, the 48-body limit, a draft's four-second forecast, reset, isolation of held planets, cancellation, assisted and unassisted releases, and capped sweep velocities. Reviewed the Sun at 1×, about 2× and 3.2× zoom. Tested long-press creation and dragging in a 390 × 844 emulated Chrome viewport. Physical touch hardware remains untested.

Headless Chrome on Intel UHD graphics, production build, seed 42, 1920 × 1080 drawing buffer. Each phase ran for 3.5 seconds with the original planets and up to one additional planet. The measurements describe animation frame callbacks. Performance at the 48-body limit remains unmeasured.

| Phase | Average fps | 95th percentile frame interval |
| --- | ---: | ---: |
| System overview | 128.8 | 9.1 ms |
| Planet formation | 119.7 | 15.6 ms |
| Moving a planet with live prediction | 86.2 | 17.0 ms |
| Right-drag camera | 132.5 | 8.9 ms |
| Follow Pelagos | 126.7 | 9.2 ms |

**Motion measurements for Module 03**

Headless Chrome on Intel UHD graphics, 1920 × 1080 viewport, production build, seed 42. Each sample covers 3.5 seconds of animation frame callbacks. The original scene rendered at 1920 × 1080. The updated renderer settled at 1280 × 720. These short samples measure responsiveness during review. Sustained performance still needs the longer benchmark in section 7.

| Scene | Original average fps | Updated average fps | Updated 95th percentile frame interval |
| --- | ---: | ---: | ---: |
| Eclipse reveal | 6.9 | 58.6 | 27.8 ms |
| Orbit with fixed camera | 6.0 | 59.9 | 28.1 ms |
| Scripted right-drag | 6.5 | 62.9 | 27.9 ms |

**Motion measurements for Module 04**

Short production samples under the same Chrome setup as Module 03. System view averaged 95.0 fps during orbit, 89.2 fps while dragging and 96.1 fps while following Pelagos. The 95th percentile frame interval was 20.9–21.0 ms. The drawing buffer rose from 1600 × 900 to 1920 × 1080. Eclipse view averaged 51.9 fps during reveal, 59.5 fps for steady ice motion and 67.3 fps during drag, with a final buffer of 1131 × 636. Each view keeps its own adaptive resolution budget.

**Motion measurements for Module 05**

In headless Chrome on Intel UHD graphics, seed 42, waited until the full ten-second history was visible. Each five-second sample averaged 144.0 animation callbacks per second. The 95th percentile frame interval was 7.2 ms for the overview and 7.1 ms for both right-drag and following Pelagos. The drawing buffer reached 1920 × 1080. The samples describe this local run and do not establish sustained performance or display latency.

**Module 08 performance**

The production build, 36 unit tests and 32 Chrome and Edge checks passed. After the final palette shuffle, the build, unit tests and 12 browser checks for editing and collisions passed again. Verified all pairings of three original and two created planets, six simultaneous gentle impacts, fast crossings, near misses, mass and momentum conservation, volume addition, held-body isolation, forecast timing, solar infall, tracking transfer, pause and reset. Reviewed eight created worlds together and tested direct drops with both original and created planets. The shared Three.js bundle still triggers Vite's size warning.

We measured 2.5-second windows around a staged collision and its replay in headless Chrome on Intel UHD graphics at 1920 × 1080 with seed 42. The first collision averaged 110.4 animation callbacks per second and the replay averaged 113.7. The 95th percentile interval was 14 ms in both samples. The longest intervals were 27.6 and 20.8 ms. These are short local samples for a single pair.

**Module 09 performance and verification**

The production build and 39 unit tests passed. All 36 browser checks passed across runs. The first Chrome phone check timed out because the diagnostics link was hidden. After restoring the link and optimizing the glow and plume, all 18 affected Chrome and Edge checks passed. We also inspected star formation, camera tracking, a merger and the 390 × 844 layout. The shared Three.js bundle still triggers Vite's size warning.

In headless Chrome on Intel UHD graphics at 1920 × 1080 with seed 42, three-second samples averaged 102.4 animation callbacks per second with two stars and 91.8 during a merger. The 95th percentile intervals were 14.1 and 20.6 ms. These short measurements cover one added companion. More bodies increase the cost of gravity and prediction.

**Planet fragmentation revision**

The production build, 43 unit tests and 36 Chrome and Edge checks passed. Verified both planets disappear on contact, the initial fragments inherit their combined momentum, the clock controls their motion, and the asteroids remain after the dust fades. Checked the follow camera and the 390 × 844 phone layout. Vite still flags the shared Three.js bundle size.

At 1920 × 1080 in headless Chrome on Intel UHD graphics with seed 42, two 2.5-second samples around a staged breakup averaged 143.6 animation callbacks per second in the overview and 81.6 while following the impact. The 95th percentile intervals were 7.1 ms and 21.0 ms respectively. These samples cover one pair of planets.

**Event Horizon verification**

The production build, 47 unit tests and all 42 Chrome and Edge checks passed. Coverage includes swept capture, grazing escape, mass and momentum transfer, early release, removal, rearming and creating a new star after losing the Sun. A scripted five-position foreground transit compared the silhouette pixel by pixel. The background star shifted, the foreground silhouette stayed intact and the cooled frame matched the baseline. Reviewed the close-up, the curved wake and the 390 × 844 phone layout. Vite still reports a size warning for the shared Three.js bundle.

In headless Chrome on Intel UHD graphics with seed 42, a three-second sample during a close-up capture averaged 131.8 animation callbacks per second. The 95th percentile interval was 13.9 ms. The viewport was 1920 × 1080 and the adaptive drawing buffer finished at 1600 × 900. This short local measurement covers a single viewpoint.

**Black hole infall revision**

The production build, 50 unit tests and 46 Chrome and Edge checks passed. With Orbit assist left on, the browser tests verified automatic solar and planetary infall and direct dragging of the Sun into the hole. The solver tests cover a fast escape, an assisted planet spiraling inward, conserved linear momentum and agreement between forecast and capture time.

In a local sweep of 287 valid placements at three orbital phases, every run captured the Sun within 20 simulated seconds. Of 861 original planets, 824 entered the hole directly, 33 merged with stars, two shattered in a collision and two were still outside at the cutoff. In the 1280 × 720 seed 42 preview, placing the hole at pixel (390, 290) immediately after a paused reset captured Cinder at 1.4 s, the Sun at 2.4 s, Vesper at 2.7 s and Pelagos at 6.7 s. These times depend on placement and initial velocities.

### Review — modules 13–15

In System view, choose **Enable hands** and allow video. Use **Preview** to check framing. Hold up an open hand, select **Calibrate**, slowly touch thumb to index and open again. Aim with their midpoint. Pinch empty space and hold until the mass appears. Sweep and open to throw. An outlined cursor marks a grabbable body. Cover the camera during a grab to verify cancellation after 200 ms. Choose **Camera off** to stop. Returning from a hidden tab requires enabling hands again.

The local CPU worker runs one frame at a time. The browser tests use simulated video for the worker and scripted landmarks for gestures. Verify responsiveness, jitter and hand crossings on your physical webcam in normal room lighting.

### Review — modules 16–18

1. **Fist and capture.** Enable hands in System view and show an open palm. Close a fist over empty space for 650 ms. Watch the ring close. Open early, move away or press **Esc** to cancel. Keep the fist closed after removing a hole with **X** to confirm it cannot trigger again until you reopen. A pinch retains control of a held planet.
2. **Two-hand expansion.** Hold two open palms apart for 250 ms, then spread or bring them together. Physical distances change about the initial midpoint while time is held. Lower a hand to keep the new distances. Crossing hands or losing a palm stops scaling. Use **Esc** during the edit to undo. **Shift-scroll** scales about the pointer, with a short pause ending each gesture. Plain scrolling zooms. Each edit is limited to 0.5×–3×, with a tighter lower limit near contact. Relative speeds adjust by the inverse square root of scale and the center of mass retains its drift.
3. **Sound** — Click the speaker or press **M**, then adjust the slider. Listen for quiet stereo chords that change slowly over 64 seconds, a rising tone as you form a body and a soft chime on release. Headphones make the stereo flybys easier to hear.
   - Choose **Stage impact** to hear a planet collision. The pair appears silently. At contact the bass swells over roughly a tenth of a second, then fades with the higher tones over 3.6 seconds. Stellar mergers sound deeper and last 4.4 seconds. Black hole captures reach the lowest pitch and last 4.8 seconds.
   - The mixer groups hits within 95 milliseconds, limits overlapping impacts to four and fades out active effects on reset while the chords continue. Mute and volume persist when browser storage is available. Playback requires an interaction after loading. Sound runs locally without camera or microphone access.

**Modules 19–21 checkpoint**

The production build and all 63 unit tests passed. The 1,000-second gravity check needed a longer test timeout under load. Chrome replayed a full minute without camera requests, stopped mid-formation and captured identical paused PNGs with and without a simulated preview overlay. Two passes through the library compared clean frames after each switch and reset. The new encounters reached the same contact tick at 30 and 120 Hz. Compared the eclipse and disk before and after lighting changes and checked the controls at 390 × 844. The full hardware benchmark remains in the performance phase.

The 18 targeted production checks passed across Chrome and Edge. A follow-up pass checked all four depth texels that contribute to a lensed color sample and prepared the tidal stream shader before first capture. In a short headless Chrome run at 1280 × 720 with seed 42, Event Horizon averaged 89 animation callbacks per second with a 20.9 ms 95th percentile interval. The longest interval was 48.2 ms, down from 194.4 ms in the initial sample. Binary Dawn averaged 143 callbacks per second with a 7.2 ms 95th percentile interval. These are roughly three-second local samples with webcam input off.

### Review — modules 19–21

1. **Cinematic lighting** — Open [the eclipse](http://localhost:5173/?scene=first-light&seed=42). Watch the fine cells turn over on the Sun. Right-drag until the ocean catches the light. Two cloud layers drift across the rotating continents. The optical pass mixes bright regions in linear space at half resolution, rolls off highlights and applies one output conversion to the WebGL frame. It uses half-float targets on supported hardware and falls back to byte targets otherwise. The HUD stays separate.
2. **Guided demonstration** — **Play demo** replaces the current system with First Light and stops any existing webcam stream. The 60-second tour uses the same editor, expansion, gravity, capture and time controls as live play. Watch the planet form, follow the throw, stretch the orbits and see the last throw at quarter speed. **Esc**, **Stop demo** or interacting with the sky hands control back to you. At the end the demo resets the system. Reduced motion skips the camera sweeps. Sound stays opt-in.
3. **Presentation** — **F** toggles fullscreen when available. **P** or the camera icon saves a PNG of the next rendered frame at the current drawing-buffer resolution. It includes simulated trails and predictions. It excludes labels, controls, the hand cursor, the webcam image and tour captions. **H** toggles the interface.
4. **Scene library** — Select the ringed planet at the top left. Choosing a scene starts fresh and clears old edits, trails, impact effects and sound cues. **R** restarts the selected scene. **Home** recenters the camera. A normal launch keeps the randomized solar pattern. The scene URL remembers the sky seed so a reload repeats the view.

| Scene | What to try |
|---|---|
| [First Light](http://localhost:5173/?scene=first-light) | Watch the eclipse, then use System view to follow Pelagos. |
| [Binary Dawn](http://localhost:5173/?scene=binary-dawn) | Watch Sirius and Vega sweep past their common center of mass toward contact. Select the surviving star to follow it. |
| [Event Horizon](http://localhost:5173/?scene=event-horizon) | Watch Lyra fall toward the disk. Use **[** to slow the approach. |
| [Sandbox](http://localhost:5173/?scene=sandbox) | Press **2**, hold empty space to form a star, then use **1** to place planets around it. |

### Review — modules 22–24

1. **GPU dust** — In [System view](http://localhost:5173/?view=system&seed=42), look between the inner orbits. The dust follows up to six dominant attractors with a 1/60-second drift–kick–drift step and fractional motion between steps. Position and velocity alternate between two pairs of float textures. The 65,536 particles contribute no mass. Both attachments must pass a write/read check. The [forced fallback](http://localhost:5173/?scene=galaxy&dust=analytic) draws 16,384 particles along approximate analytic paths. The canvas reports the active path and count in its data attributes.
2. **Galaxy Encounter** — Open the ringed planet at the top left and choose [Galaxy Encounter](http://localhost:5173/?scene=galaxy). The two nuclei pass each other in inclined rotating disks. Look for a tidal bridge around 4–6 seconds and an outward sweep of material at 8–12 seconds. Press **R** to restore both disks, **H** to hide controls or **P** for a clean PNG. With reduced motion, press **Space** to start. The stars attract the tracers, which do not attract each other.
3. **Save and replay** — In the scene picker choose **Save run** to download a local JSON file. Use **Replay file** on a fresh page to watch the same run from the start. The app verifies the file in a separate worker before replacing the current scene. The simulation pauses at the saved tick. Press **Space** to continue, or choose **Take over** during playback to start making your own changes. **R** starts a new run and clears its recorded history.
4. **File contents** — Version 1 stores a scene identifier and version, simulation and sky seeds, initial and final body snapshots, resolved actions with their simulation ticks, and contact times and body IDs. Playback uses simulation time. Wall-clock pauses, camera movements, audio, images, webcam data and hand landmarks are omitted. GPU dust is regenerated and can vary across devices. The local verifier limits files to 4 MiB, one simulated hour and 20,000 actions. It rejects unrecognized fields, unsupported versions, mismatched contacts and differences above 0.0001 in final position or velocity.

**Modules 22–24 checkpoint**

The production build and 67 unit tests passed. An edited system reproduced the same contacts and final bodies at 30, 60 and 144 Hz. Chrome and Edge verified changing GPU velocities, repeatable opening and six-second galaxy frames, identical massive-body snapshots on the GPU and analytic paths, a fresh-page replay of a staged collision and rejection of a modified file without changing the sandbox. A local 1280 × 720 headless Chrome sample of Galaxy Encounter averaged 144 animation callbacks per second with a 7.2 ms 95th percentile interval over roughly six seconds of GPU dust. This was a short test with the webcam off.

### Review — modules 25–29

The [Windows build](release/Singularity-Windows.zip) runs locally with Node 24. Extract the ZIP and run **Start Singularity.cmd**. The [README](README.md) includes controls, clean setup instructions, [benchmark data](docs/benchmark.json) and links to the bundled notices. Chrome and Edge both started the extracted build with external requests blocked. Each rendered Event Horizon, saved a PNG, checked the response headers and ran the hand detector on generated input before and after a reload.

The [sample tour](release/Singularity-Tour.webm) was recorded through the built-in V shortcut with the camera disabled. Playback verified 1280 × 720 video and 59.88 seconds of application audio. It is a separate download from the ZIP.

| Module | Evidence | Remaining limits |
|---|---|---|
| 25 | Chrome switched through all four presets on a paused galaxy, including 1,048,576 tracers. A replay with 50 bodies survives the Eco creation limit. | Cinematic is experimental. Changing a preset rebuilds cosmetic dust. |
| 26 | The 17-minute production run included 22 resets, 12 fixed-quality passes without tracking and four with synthetic video driving the real detector. Balanced without tracking reached 20.6–20.8 ms p95. The original automatic run with tracking measured 28.1 ms. The [revised run](docs/auto.json) reached 21.3 ms in a 1080p viewport with 65,536 particles. Resolution changes were at least eight seconds apart. | The detector saw generated blank frames. The median time from video callback to draw submission was 63.3 ms, with 100.3 ms p95. Physical motion latency and tracking loss with real hands remain unmeasured. |
| 27 | Chrome and Edge passed the local reload, generated camera shutdown, missing model, keyboard controls and 20-reset resource checks. A forced graphics reset revealed stale handles. Releasing them before restoration brought back the paused galaxy with no GL errors. Camera startup now allows 45 seconds for a cold model load. | Physical two-hand accuracy and the browser's real camera indicator remain unverified. Synthetic input covered crossing, loss and reacquisition, one minute of short fist gestures and five sustained activations. |
| 28 | A clean installation from the project cache, verified model, production build and 71 unit tests passed. All 96 browser checks passed across Chrome and Edge. The interrupted Edge tour passed on rerun. Reviewed ten fixed-clock [screenshots](docs/screenshots) at both target sizes. | Vite flags the shared Three.js chunk at about 554 kB before compression. |
| 29 | Chrome and Edge decoded a real canvas recording with audible app sound and verified that controls and camera overlays were excluded. Both passed silent recording, manual download retry, track cleanup and PNG fallback. At 1080p, p95 intervals were 21.0 ms without recording and 21.1–21.2 ms with it. | [Two recording passes](docs/recording.json) averaged about 14% fewer animation callbacks. Video is limited to two minutes with one completed clip retained in memory until replaced, dismissed or the page closes. |

### Module 30

The packaged app passed two consecutive launches from a fresh extraction using the same test profile with Node removed from the process search path. Both launches verified First Light, camera-off gesture controls, WebGL, the hand detector on a generated frame and Event Horizon. Neither triggered a permission request. The desktop shortcut target was verified. The original preview was left running to preserve the current scene.

Build with `npm.cmd run desktop` from a prepared project. The x64 C# host uses the installed WebView2 runtime. It loads a compressed copy of the Vite production files from the executable. The application handles requests for the embedded origin in memory, including the hand model, WASM and module workers. It applies the same content and permissions policies as the browser release. Other navigation and new windows are blocked. The app uses a separate local profile. Camera access requires user interaction and permission.

The build reads a pinned Microsoft WebView2 SDK from the project cache or downloads it from NuGet on first use. It verifies the archive checksum before extraction. The executable and three runtime libraries travel together in `release\Singularity-Desktop-x64.zip`. This local build is unsigned. Use `npm.cmd run check-desktop` to compare the extracted files and test two launches with Node removed from the child process search path. The desktop shortcut points to the stable project copy in `release\Desktop`. Run `.\scripts\desktop-shortcut.ps1` to create it again if missing.

### Module 31

Open the [slow-motion recording](release/Singularity-Impact.webm) or compare the [1366 × 768](docs/screenshots/collision-1366.png) and [1920 × 1080](docs/screenshots/collision-1920.png) views. The clip uses the built-in recorder with simulation audio. Its 14.46-second soundtrack decoded successfully, and the 1202 × 675 video played through. The app chose that drawing resolution in a 1366 × 768 window. Animation callback intervals during this recording measured 7 ms at the median and 27.8 ms at p95. This is one short run with video encoding active.

Verification passed the production build, all 78 unit tests and 18 targeted Chrome and Edge checks for collisions, lifecycle and saved simulations. Both desktop relaunches and both browser package checks passed. Run `node scripts/impact-clip.mjs --verify` to check a saved preview without recording a new one.

Each planet supplies 64 irregular sections cut from a shared spherical surface. The mass, volume and center of each initial cloud match its source. The impact normal and tangential motion steer the spray. A correction removes net drift before scaling fragment speeds to the reduced-mass energy. The sandbox enforces breakup at any speed. Its root-mean-square expansion speed has a 0.34 floor and 4.5 ceiling in simulation units. The heat and fragmentation are visual approximations.

The brightest fractures start near contact. Larger fragments retain heat longer as dark crust forms over glowing seams. One instanced draw renders the solid fragments from all collisions, with a second draw for their dust. A tilted shock and incandescent droplets mark the contact. The simulation clock drives the effect, including pause and replay. The close-up is automatic only for **Stage impact** at normal or slower playback without reduced motion. Manual collisions preserve the current camera choice.

### Module 32 · Supernovas and neutron stars

In System view, **N** or **Supernova** collapses the selected star, falling back to the first star when a planet is selected. The action is manual and works on the original Sun and created or merged stars. The simulation records the target ID and tick for replay. A compact remnant cannot explode again. A planet can accrete onto it and a black hole can capture it.

The core keeps its incoming velocity and 38% of its mass. The expanding shell coasts with the original velocity, representing the remaining momentum. Its filaments, particles and heat are cosmetic. The integrator and forecasts immediately use the reduced central mass. The shell fades over twelve simulated seconds. Blue polar beams remain with the core. Reduced motion dims the burst and stops beam rotation. These are scaled sandbox choices, not a stellar evolution calculation.

### Module 33 · Procedural planetary surfaces and atmospheres

Open **System view**, click a planet's name and zoom in. Right-drag around the planet to follow the line between day and night. **Space** pauses spin and weather together. **R** restores the starting surface orientation and **Home** returns to the overview.

- **Cinder** has dark basalt, raised ash fields and fissures that glow after sunset.
- **Pelagos** shares one ocean and cloud model across both views. Shallows follow the coasts, mountains carry snow and two moving cloud layers cast shadows. Look along the polar night for auroras.
- **Vesper** has three oval storms, cloud bands at different latitudes and a blue atmosphere.
- Created planets use the scene seed and body ID to choose terrain, spin, and volcanic, cloudy or banded weather. Temperature colors and frost respond smoothly to the nearest star.

The renderer bakes one 2048 × 1024 climate texture and reuses it across planets. Shading suggests relief without moving the collision boundary. A transparent outer shell follows the stretched planet and fades out at small screen sizes. The weather and air are visual models. They add no drag or changes to gravity, and require no downloads or new dependencies.

To reproduce the close-ups, build the project and run `npm run screenshots -- --planets-only`. The browser test compares a crop inside each tracked planet during motion, pause and reset.

### Module 34 · Detailed rings and shadows

Pelagos uses a shared radial texture with 4,096 samples. The main ice bands have narrow divisions and a thinner outer dust veil. The renderer filters fine detail as the camera pulls back. The opening view retains the individually orbiting fragments.

The planet blocks incoming light on the far side of the rings. A second calculation follows light rays from the clouds to the equatorial plane and reads the same ice density. The apparent size of the star softens both shadows. This is a visual approximation. The rings do not add mass or collision surfaces.

The profile test checks repeatability, gap depth and clear edges. Inspected the opening eclipse and the [sunlit planet](docs/screenshots/pelagos-1366.png) from above and [below the rings](docs/screenshots/ring-shadow-1366.png).

### Module 35 · Orbiting moons and eclipses

Open **Twin Moons** from the scene library or use `?scene=twin-moons`. The scene starts with Aster crossing the light from the star. Choose **Aster** or **Lyra** in the forecast menu for a close-up. Choose **Vesper** to follow the whole family. Press **[** to slow the simulation or **Space** to freeze it.

This preset has a larger, more massive Vesper than First Light. The gas giant and its satellites start 38 simulation units from the star, with moon separations of 1.72 and 3.13 from the giant. The solver integrates all four bodies together. Edits, captures and collisions can disturb those orbits. While following the family, the path display subtracts Vesper's drift so that the moons trace their local orbits.

Planet surfaces in System view can receive shadows from up to two intervening worlds at once. The shader estimates the visible fraction of the primary star's disk from each point. The moons use crater relief and airless shading. The cascade of partial and total eclipses follows the live body positions. Additional light from companion stars remains independent.

The five-minute simulation test checks repeated transits, eclipses and separation. The reset and replay tests cover the new preset. The browser check follows both moons, resets to the initial view and checks label overlap in the overview. To regenerate [the opening transit](docs/screenshots/twin-moons-1366.png), [the orbit trails](docs/screenshots/moon-orbits-1366.png) and the ring close-up, build the app and run `npm run screenshots -- --moons-only`.

### Module 36 · Comets with twin tails

**[Comet Passage](docs/screenshots/comet-passage-1366.png)** starts on the inbound leg. Aster and the star follow the standard solver about their shared centre of mass. The nucleus can collide and respond to other bodies. The close-up hides its orbit lines. Press **Home** to see the orbital history and prediction, or **R** to restore the tracking shot.

Blue filaments stream away from the primary star. The gold fan bends against the transverse part of Aster's velocity relative to that star. Brightness follows an approximation of incident light. One graphics pass draws the coma and both tails with 26,000 particles, halved at the lowest detail level. The visual particles do not take mass away from the nucleus. The orbit test covers 70 simulated seconds, including at least three close approaches near 4.2 units and a far point near 17 units.

### Module 37 · Meteor showers and atmospheric entry

**[Meteor Shower](docs/screenshots/meteor-shower-1366.png)** opens above Pelagos. A seeded stream of 152 entry paths approaches from a common direction. The geometric entry model slows the luminous heads, splits the brighter ones and fades the wakes before the next arrival. Reduced motion dims the fireballs. The planet blocks meteors behind it. These are atmospheric light effects and leave the surface and gravity unchanged.

Both scenes use simulation time. The scene library resets the running system when switching presets. Save any edits first. No new dependencies or permissions are required. To reproduce the previews, build the app and run `npm run screenshots -- --sky-only`.

### Module 38 · Polar Night

**[Polar Night](docs/screenshots/polar-night-1920.png)** opens above the night side of Vesper. Two folded sheets of light surround each magnetic pole. The poles tilt away from the spin axis. The four sheets share a single draw call and use the planet's depth buffer, so the far side disappears behind the clouds. The light tapers off in daylight and when the planet becomes too small to resolve. Reduced motion dims the curtains and slows the waves.

### Module 39 · Storm Eye

**[Storm Eye](docs/screenshots/storm-eye-1920.png)** gives Vesper a warm atmosphere, a large cyclone and three smaller vortices. A moving cloud field curls around the eye. A single lightning cell at a time brightens, branches and fades, staying anchored to the rotating planet. Some strikes occur out of sight on the far side. Reduced motion disables every discharge.

Both scenes start Vesper and its star in a circular orbit around their shared centre of mass. The weather is a visual approximation and has no effect on gravity. The ambient asteroid belt is omitted in these two scenes. Press **Home** to see the orbit and prediction or **Space** to pause the weather and orbital motion together. No new dependencies, services or camera access are needed.

After building, run `npm.cmd run screenshots -- --weather-only` to reproduce the four previews. Run `npm.cmd test` for orbit, replay and discharge checks and `npm.cmd run e2e -- skyEvents.spec.ts scenes.spec.ts planetSurfaces.spec.ts` for the targeted browser checks.

The production build passed 90 unit tests and 16 targeted Chrome and Edge checks. The desktop ZIP opened twice without Node, and both browsers passed the offline package check. In 3.5-second headless Chrome samples at 1366 × 768 with adaptive resolution off, Polar Night measured 6.9 ms median and 7.1 ms p95 between animation callbacks. Storm Eye measured 7.0 ms median and 13.7 ms p95. These intervals measure browser scheduling and do not guarantee displayed frame rates. Both silent preview videos decoded through the end. Module 27’s live webcam checks remain open.

### Module 40 · Protostar and accretion disk

**[Protostar](docs/screenshots/protostar-1920.png)** opens above the disk. The young star occupies one slot and uses the existing gravity, merger, capture and supernova rules. The two preset views use the same seed. In portrait view the camera rolls to fit the long axis of the disk.

The disk spans 1.68 to 11.6 stellar radii. The gas texture winds faster near the star, with overlapping time intervals to prevent excessive stretching. Dust follows an analytic inward spiral. In units of stellar radius R and time √(R³/GM), the angular rate is r⁻³ᐟ² and the inward speed is 0.042/√r. The grains fade at both boundaries. Hot streams follow curved dipole field lines from the disk toward the star.

### Module 41 · Twin stellar jets

**[Stellar Jets](docs/screenshots/stellar-jets-1920.png)** opens closer to the disk plane. Two outflows travel along its shared axis. Bright knots follow the pulse at launch, surrounded by a rotating outer layer. Moving shock fronts broaden as they travel into the surrounding gas. The star hides material behind it. A supernova removes the disk and jets, then the camera eases toward the remnant. Press **R** to restart.

Both effects use simulation time, including fractional physics ticks. The disk uses 36,000 particle samples and the jets reuse the same buffer for a second draw. Eco halves the sample count. Reduced motion slows the flow and dims the particles. These are scaled visual models. Gas neither adds mass to the star nor pushes planets. The regular asteroid belt is omitted in these views. No new installs, permissions or network services are needed.

Run `npm.cmd run build`, `npm.cmd test`, then `npm.cmd run e2e -- skyEvents.spec.ts scenes.spec.ts supernova.spec.ts` to check the build, orbital model and scene behaviour. To reproduce the four stills, run `npm.cmd run screenshots -- --birth-only`.

The build and 93 unit tests passed. Chrome and Edge passed 20 targeted checks, followed by four successful repeat checks after the camera adjustments. The browser package passed in both browsers and the extracted Windows desktop ZIP opened twice without Node. Both 1366 × 768 silent previews decoded through the end. The camera checks covered the edge of the disk, the opposite side, the pole, a 390 × 844 portrait view and a triggered supernova.

In 3.5-second headless Chrome runs at 1366 × 768 with adaptive resolution off, the median and 95th-percentile animation callback intervals were 6.9 and 7.3 ms for Protostar and 7.2 and 14.2 ms for Stellar Jets. These short runs measure browser scheduling. Displayed frame rates vary with the hardware and workload.

### Module 42 · Binary neutron stars

**[Neutron Binary](docs/screenshots/neutron-binary-1920.png)** starts Sirius and Vega 5.6 simulation units apart in a circular orbit around their shared centre of mass. Their sandbox masses are 39 and 33. The pair uses the standard gravity solver. Plasma follows a frame built from their relative positions and velocities. Right-drag to inspect the stars from above or below the orbit. The close view hides labels and paths until you pull back.

### Module 43 · Kilonova merger

**[Kilonova](docs/screenshots/kilonova-1920.png)** starts at a separation of 3.4. Only this starting pair receives a scaled drag term while bound. Its strength grows with inverse separation to the fourth power and is capped near contact. Each impulse conserves linear momentum. The same solver handles predictions, fractional frames, replay and collisions. Moving one star can change or prevent the merger.

Without edits the stars meet at about 3.86 simulation seconds. Contact between two neutron stars triggers the kilonova effect in any scene. The collision plane sets the orientation of two hot tidal arms, a blue polar wind and a spray of glowing particles. The visible ejecta fade within six seconds. The combined mass remains in a compact remnant. The accelerated inspiral and ejecta are visual approximations. The sandbox does not solve relativistic gravity, nuclear reactions or radiation transport.

Both presets use simulation time and omit the background asteroid belt. The wind and burst reuse a 48,000-particle buffer, halved on Eco. Reduced motion starts paused, dims the effects and disables the automatic pullback. No new dependencies or permissions are needed.

Run `npm.cmd run build`, `npm.cmd test` and `npm.cmd run e2e -- skyEvents.spec.ts scenes.spec.ts supernova.spec.ts` to reproduce the checks. Run `npm.cmd run screenshots -- --compact-only` to regenerate the previews at both resolutions.

**Modules 42 and 43 verification** — The circular binary stayed stable for 60 simulated seconds. With the default Kilonova setup, predicted and observed contact agreed at about 3.86 simulated seconds at 30, 60 and 144 Hz. An escape trajectory prevented the burst. Paused Kilonova frames matched pixel for pixel after graphics recovery in Chrome and Edge. In short headless Chrome runs at 1366 × 768 with adaptive quality off, both scenes recorded a median frame interval of 7 ms and a 95th percentile of 14 ms. Device performance will vary.

### Modules 44 and 45 · Planetary Nebula and White Dwarf

Select either scene from the ringed planet menu. Right-drag to orbit and press H to hide controls. The nebula uses three translucent rippled shells. The debris disk animates 48,000 fragments at local circular orbital rates, halved in count on Eco. Both are visual effects around a gravitating star. Individual grains do not collide.

The nebula creates its turbulence texture the first time it is needed. The renderer reuses the texture across all three shells and samples smaller filtered versions when the camera pulls back. The core's halo now responds to zoom relative to the initial tracking shot. On narrow screens the two disk scenes tilt in opposite directions to keep their outer edges visible.

**Camera-free verification** — All 99 unit tests passed. The first full browser pass completed 132 of 134 checks. The Chrome pinch simulation and black-hole capture each passed twice on isolated reruns and again with `--last-failed`, keeping the original assertions. The eight focused Chrome and Edge checks include two additional tests for repeated switching and saved-run replay. Both browsers completed 20 changes between the remnant presets with stable geometry and texture counts after warmup, reproduced the same saved simulation data, and passed pause, reset, Eco, search, supernova and WebGL recovery checks. The desktop ZIP opened twice with Node absent from the test path and both scenes rendered without permissions. The extracted browser ZIP passed offline checks in Chrome and Edge, including both remnant scenes and the generated-frame worker check. Across these runs, all 136 browser cases passed. The two physical checks for Module 27 remain deferred.

**Endurance** — `node scripts/remnant-endurance.mjs` advanced each preset by one simulated hour in Chrome at 2×, using 54,000 fixed display steps and 432,000 physics ticks per scene. The 320 × 180 drawing buffer was sampled once per simulated minute. Each sample changed, graphics error counts stayed at zero and the clock reached 3600 seconds before a successful reset. The nebula retained 14 geometries and eight textures with ten draw calls. The dwarf retained 14 geometries and seven textures with eight draw calls. This check measures simulation continuity and resource counts. See the separate full HD measurements for frame timing.

**Preview films** — Run `node scripts/remnant-film.mjs` after a production build to make [Planetary Nebula](release/Singularity-Planetary-Nebula-60.webm) and [White Dwarf](release/Singularity-White-Dwarf-60.webm). The script advances the shipped renderer by two physics ticks per frame, follows a continuous camera arc, and saves a silent 12-second 1920 × 1080 WebM for each scene. Chrome decoded all 720 frames of each at 60 fps without drops in the verification run. Edge opened and sought through both clips. The live recorder remains available through **V** and the original capture checks use `node scripts/remnant-clips.mjs`.

**Performance** — In four-second Chrome camera sweeps at 1920 × 1080 with automatic scaling off, caching turbulence and widening the nebula framing reduced its 95th percentile callback interval from 55.6 ms to 16.1 ms. The [final eight-second measurements](README.md#planetary-nebula-and-white-dwarf) include both browsers, Eco and a separate adaptive close-up test. The slowest standard full HD result was 20.7 ms on Edge, within the 22 ms target.

### Module 46 · Volcanic lava world

[Lava World](docs/screenshots/lava-world-1920.png) starts Cinder and its star on a circular orbit about their common centre of mass. Cinder spins once every 15 simulated seconds. The renderer generates two scales of fractured terrain in spherical coordinates when the scene first needs them. Small filtered versions of that texture preserve the rifts at distance. The rock stays attached to the surface as the light moves across it. Magma remains visible on the night side.

### Module 47 · Eruptions and glowing lava fountains

[Lava Fountains](docs/screenshots/lava-fountains-1920.png) follows the same planet from farther away. Four vents emit seeded streams of droplets with different launch speeds and directions. The vertex shader solves the elliptical flight in the planet's gravity, including surface velocity at launch and rotation beneath the flight. It fades each droplet before reusing its slot. The calculation uses the magnified visible radius. The streams have no back reaction, atmospheric drag, heat transfer or interaction with other bodies. These are visual approximations.

Both presets share simulation time, ordinary gravity, camera controls and save files. Reduced motion starts paused and slows the spray. The active fountain field adds one draw call and uses 24,000 slots, halved on Eco. No extra packages or permissions are required.

**Verification for 46 and 47** — All 103 unit tests and six focused browser tests passed. Test coverage includes stable orbits at 30, 60 and 144 Hz, saved simulation validation, launch and landing geometry, rotating vent positions, Eco and reset in a phone viewport, pausing, and restoring a lost WebGL context. [Full HD camera sweeps](README.md#lava-world-and-lava-fountains) measured 14.0 to 14.2 ms at the 95th percentile. Frame timing depends on the GPU and other workloads.

**Release review for 46 and 47** — Four additional Chrome and Edge checks passed, including two rounds of scene switching and reset comparisons with both volcanic presets. Both scenes opened on two launches of the extracted desktop ZIP with Node removed from the test path, and in the browser ZIP with external requests blocked. No camera access was needed.

**Preview films** — [Lava World](release/Singularity-Lava-World-60.webm) and [Lava Fountains](release/Singularity-Lava-Fountains-60.webm) each contain 720 silent frames rendered at 1920 × 1080 and 60 fps. Chrome decoded both files without dropped frames. Edge opened and sought through them. Run `node scripts/remnant-film.mjs --lava` after building to recreate the clips.

## 9. Verification and definition of done

### Automated checks

- [x] Compare a circular two-body orbit with its initial energy over ten periods. Target under 1% relative drift with no interactions. Test equal and opposite impulses and coincident positions.
- [x] Test fast crossings and conservation of momentum after merges in the collisions module.
- [x] Run identical tick commands at simulated 30, 60 and 144 Hz render schedules. Compare positions at the same tick to within 0.0001 world units. Confirm reset and replay reproduce all major events.
- [x] Feed synthetic landmark traces for jitter, pinch, brief fist, long fist, crossed hands, occlusion, reacquisition and two-hand scale. Assert one action per gesture, capped launch speed and zero throws on loss.
- [x] Use Playwright on installed Chrome and Edge for pointer mode, denied permissions, missing model, pause, reset, help, resize and error recovery. Use generated input fixtures for camera-independent tests. Fail on uncaught exceptions and shader errors.
- [x] Compare fixed-tick screenshots of the eclipse, planet transit, foreground lensing, collision and capture at 1366 × 768 and 1920 × 1080. Inspect shadows, readable text, bloom clipping and control overlap manually as well.

### Live laptop checks

The second front-light run detected the hand in 54 of 54 steady samples, with 2.2 CSS px median motion. It detected no two-hand poses, registered no successful throws or fist actions and found no hand in the final 60 samples. The 95th percentile interval reached 1,018.1 ms. The old timer finished even when no gestures could be observed, so this is an incomplete physical check. The revised timer pauses when input is missing and excludes long gaps. It stops after 15 seconds without a hand. Additional unit tests cover this case and the one-update-per-second slowdown.

The final build passed 76 unit tests, 18 targeted Chrome and Edge hand checks and the browser ZIP checks in both browsers. Earlier checks also covered editing, cleanup and simulated two-hand scaling. The detector checks verify that delayed results cannot move the cursor or advance the exercise.

No room-light result or visual confirmation of the camera indicator was received. Both live runs need to be repeated with the revised controls. In the project folder, double-click **release → Desktop → Hand Check** for each lighting condition. Keep the window in front and the hand in frame until the last minute finishes. Confirm the camera indicator clears at the end of each run. For aggregate output in the source project, use `npm.cmd run check-hands` instead.

The [guided check](http://localhost:5173/?view=system&seed=42&check=hands) is available on the development server. The [instructions](README.md#guided-webcam-check) also cover the Windows build. The first live front-light attempt that received camera input returned 317 samples. All 52 steady-hand samples tracked, with 0.8 CSS px median movement. The median and p95 detector intervals were 105.2 and 147.9 ms. Callback-to-draw response measured 63.4 and 91.6 ms respectively. The session ended before the throws, fist trials and casual minute. The media track ended. That alone does not confirm the physical camera indicator.

The hand controls filter small cursor changes according to speed. Throws use the last closed-hand samples. Measured camera intervals sometimes exceeded the old 120 ms velocity cutoff. The timeout now follows the sample cadence between 120 and 200 ms, fading speed over the last 40 ms. Unit tests cover the observed 105.2 and 147.9 ms intervals, faster cameras and stalls. A rehearsal with generated poses at roughly 15 Hz exercised the two-hand scale change, 10 out of 10 throws and 5 out of 5 deliberate fist activations, with no accidental holes in the last minute. This rehearsal bypassed the vision model and cannot establish physical tracking accuracy.

- [ ] With permission, test both hands in front lighting and room lighting. Aim for at least 9 successful pinches and throws out of 10, 5 deliberate fist activations out of 5 and no accidental holes during one minute of casual movement. Record misses and recalibrate thresholds.
- [x] With generated video, verify a hidden tab and Camera off stop capture, no microphone is requested and camera frames and landmarks stay out of exports. Video tests decode the real file and verify the scene pixels, audible app mix and absence of page overlays.
- [ ] With permission, switch off the actual webcam and verify the browser capture indicator clears.
- [x] Run the production preview with external requests blocked and cache disabled. Verify all requests use localhost, including the worker, model, WASM and shaders. Repeat after a hard reload.
- [x] Target p95 frame time below 22 ms on Balanced at a 1080p viewport with the detector enabled on generated video. Run a 15-minute soak and 20 resets. Check for monotonically growing GPU resources, audio voices, queued frames and listeners. The timing retest used an adaptive drawing buffer from 1536 × 864 through 1920 × 1080. See the [measurements](README.md#measurements).
- [x] Follow the setup instructions from a clean copy. Confirm the README describes actual commands, controls, device results, limitations and third-party licenses. Keep dependencies, generated assets, captures and private recordings out of source history as appropriate.

### Troubleshooting

| Symptom | First check | Recovery |
|---|---|---|
| PowerShell blocks npm scripts | Check `node --version` and `npm.cmd --version` | Use the explicit `.cmd` commands above and reopen the terminal after installing Node. |
| Port already occupied | Read Vite's startup message | Stop the project's previous server or change the port consistently in scripts and tests. |
| Camera denied, blank or busy | Check browser site permissions, Windows Privacy & security → Camera, physical shutter and other video apps | Close competing camera apps, retry deliberately or continue with mouse. |
| Hand cursor jitters or jumps | Show the mirrored preview and check framing | Light hands from the front, move them apart, recalibrate and inspect inference timing. |
| Model or WASM fails | Check the Network panel for 404s or HTML responses and compare asset versions | Run the asset preparation script again, rebuild and verify the public paths in the preview. |
| Very low fps | Check `chrome://gpu` or `edge://gpu`, graphics acceleration and the active GPU | Try Eco. If running on Intel, use Windows Settings → System → Display → Graphics to choose the high-performance GPU for the browser, then restart it. |
| No sound | Check mute and browser playback state | Click the audio control to resume the audio context. |

## 10. Final deliverables

The completed project will include readable TypeScript and shader source, model preparation script, pinned dependency lockfile, local launch instructions, three composed scenes plus a blank sandbox, a camera-free demo, preset benchmarks, tests, screenshots and a production build. Keep this plan updated with measured limits and decisions.

Track progress in section 8. Each completed module gets a short entry in the checkpoint log.
