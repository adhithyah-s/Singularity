# Singularity

A local gravity sandbox with an eclipse flyby, a binary merger, black hole capture and two colliding galaxies. Build a system with a mouse or move it with your hands. No account, subscription, cloud service or API key is needed.

[First Light](docs/screenshots/eclipse-1366.png) · [Planet transit](docs/screenshots/transit-1366.png) · [Event Horizon](docs/screenshots/lensing-1366.png) · [Capture](docs/screenshots/capture-1366.png) · [Collision](docs/screenshots/collision-1366.png)

## Play online

[Launch Singularity](https://singularity-orbits.vercel.app/) · [Lava Fountains](https://singularity-orbits.vercel.app/?scene=lava-fountains&seed=42) · [System check](https://singularity-orbits.vercel.app/diagnostics.html)

The hosted build runs in your browser. The system check uses a synthetic frame and leaves the camera off. Browser saves stay with the site where you created them.

## Open the Windows desktop app

In the project folder, open **release → Desktop → Singularity.exe**. If you have **Singularity-Desktop-x64.zip**, extract the whole archive first and leave the three DLLs beside the executable. The desktop app uses the installed Microsoft Edge WebView2 runtime to load the embedded simulation. It works without Node, a local server, an account or an internet connection. Save your system before closing the window.

The desktop build targets Windows x64 with .NET Framework 4.8, WebView2 Evergreen and WebGL 2. It is unsigned. The app profile lives under `%LOCALAPPDATA%\Singularity\WebView2`. Camera permission is optional. The microphone stays disabled.

To build from a prepared source tree, run `npm.cmd run desktop`. The build uses the Windows .NET Framework compiler and downloads the Microsoft WebView2 SDK into the project cache on first use. It verifies the archive checksum and tests both the scene and the detector before publishing. Run `.\scripts\desktop-shortcut.ps1` to create a shortcut to the project copy. A shortcut to a different app is preserved.

## Run the browser release

1. Extract the whole ZIP. Install **Node.js 24** if it is missing. A current Chrome or Edge with hardware acceleration and WebGL 2 is required. This build was prepared with Node 24.14.0 and npm 11.9.0.
2. Double-click **Start Singularity.cmd**. Leave the window open and visit [First Light](http://localhost:4173/) if a browser does not open automatically. You can also run `node scripts/serve.mjs` from the extracted folder. No npm install, model download or external connection is needed for this copy.
3. Choose **Play demo** for a minute-long tour with the camera off. Press **Esc** to take over. Open the ringed planet at the upper left to choose a scene, change quality, save a run or record a clip. Selecting a scene starts a new simulation.
4. Press **Ctrl+C** in the launcher to stop serving. If the port is busy, close the older preview or use `$env:PORT='4180'` in PowerShell before running the server, then open the printed address. Opening index.html directly skips the local server and its policies.

## Build from source

Open PowerShell in the project folder. Use the Node 24 installer that includes npm. Chrome and Edge must be installed to run the full browser suite. The GPU must support WebGL 2. A camera is optional.

```powershell
node --version
npm.cmd --version
npm.cmd ci --ignore-scripts --no-audit
npm.cmd run assets
npm.cmd run dev
```

Open [the development build](http://localhost:5173/) or [a repeatable System view](http://localhost:5173/?view=system&seed=42). The first install downloads the pinned packages. The asset step stages the local vision runtime and notices, downloads the hand model if missing, and verifies its size and SHA-256. A previously verified file in `public/models/hand_landmarker.task` can be reused offline. The project cache lives in `.npm-cache`. No global npm packages are required.

After stopping the development server, run the following from the same folder.

```powershell
npm.cmd run test -- --testTimeout=30000
npm.cmd run build
npm.cmd run e2e
npm.cmd run serve
```

The build first checks TypeScript. The browser suite starts and stops the Vite preview on port 4173 by itself. Leave that port free. The last command runs the same small server as the release. For the Vite preview instead, use `npm.cmd run preview`. Visit [System check](http://localhost:4173/diagnostics.html) for a WebGL frame and a sample worker inference using generated input. No camera permission is needed.

## Publish an updated browser build

The Vercel project uses manual deployments. After setting up the build dependencies and assets above, sign in to the Vercel CLI with access to the existing project. Run these commands in PowerShell from the project root.

```powershell
npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
$site = node scripts/stage-vercel.mjs
if ($LASTEXITCODE -ne 0 -or !$site) { throw 'Staging failed' }
vercel.cmd deploy $site --project singularity-orbits --scope zero-1719 --prod --yes
```

GitHub Actions checks pushes to `version2` and pull requests. It prepares the hand model before running the type check, unit tests, build and staging script. It does not deploy. The build puts the model and WASM loader in a directory named after a digest of their contents. Vercel can cache these files for a year while updates get a fresh URL. New captures from `npm.cmd run screenshots` use WebP. The existing PNG links still work.

The staging script creates a fresh folder under `.browser-check` with the browser files, license notices and Vercel headers. Only this folder goes to Vercel. Open the hosted system check after publishing to verify WebGL and the hand model.

## Try a shot

### Exploring planetary surfaces

For a [view below the rings](docs/screenshots/ring-shadow-1366.png), open **First Light**, select **Explore orbits** and select **Pelagos**. Zoom in and right-drag until the sunlit side faces you. Watch for dark bands on the clouds and the planet's shadow on the ice.

In the **Explore orbits** view, click a planet's name to follow it. Zoom in with the wheel or **+**, then right-drag to see the night side. **Space** pauses the clouds and rotation. **Home** returns to the system.

Look for glowing fissures on [Cinder](docs/screenshots/cinder-1366.png), turquoise shallows and polar lights on [Pelagos](docs/screenshots/pelagos-1366.png), and spiral storms on [Vesper](docs/screenshots/vesper-1366.png). Planets you create keep their terrain as they orbit. Their colors shift with distance from the nearest star.

### Supernova and neutron stars

In the **Explore orbits** view, click **Supernova** or press **N**. In First Light the default target is the Sun. Choose another star in the forecast list to target it instead. Hover over the control to confirm its name. The button reads **Neutron star** for a remnant. Press **[** to slow the expansion, **Space** to pause or **R** to reset.

This is a manual sandbox experiment. Every normal star is eligible, including the simulated Sun. A core retains 38% of its original mass and its velocity. The new gravity changes forecasts and can release orbiting worlds. The luminous shell represents the ejected mass visually. Its gas exerts no additional force. The rotating beams, size and timescale are illustrative.

Run `node scripts/impact-clip.mjs --nova` after building to record the scene with its own soundtrack.

### Find a scene

Use the thumbnail strip to browse scenes. Swipe or scroll across the strip, or focus a thumbnail and use the arrow keys. A two-second camera move brings each new scene into view. Select **Settings → Motion** to skip this movement. The controls fade after three seconds of inactivity and stay visible during keyboard use. **Share scene** copies a link to the starting scene and sky.

Choose **Explore** and press **/** to search by group, name or description. Use the arrow keys to move through the results and **Enter** to choose. A single match opens directly with **Enter** from the search box. Switching scenes starts fresh. Choose **Files → Save this universe** to keep your edits. **Copy universe link** encodes the run in a URL fragment. It restores the system at the saved tick after local verification. Links use the current site address. A localhost link requires the same app running at that address. Use a replay file when the compressed fragment exceeds 32,000 characters.

Under **Explore**, **Build your first system** guides you through a star, a planet, a throw and a black hole. **Three-planet challenge** counts 60 simulation seconds with three gravitationally bound planets. Editing restarts the timer. In System view, Tab to the sky, use the arrows to aim, Shift for finer steps and hold Enter to place or move a body. Open **?** for input-specific instructions and the current scene’s science note.

In **Settings**, use the Motion menu to follow the device preference or choose Reduced or Full. Reduced pauses a newly loaded system and softens flashes. The optional readout uses simulation units and estimates orbital period from the selected body and its strongest stellar attractor. Multi-body encounters can change that estimate. **System check** offers a short benchmark of its own test scene, a user-triggered camera check, a test tone and a copyable report.

- **[Lava World](docs/screenshots/lava-world-1366.png)** follows Cinder in a close orbit around a moving star. A day lasts 15 simulation seconds. Look for dark basalt plates, glowing rifts and shifting pools on the night side.
- **[Lava Fountains](docs/screenshots/lava-fountains-1366.png)** pulls back to show four erupting vents. Right-drag for a side view and press **[** to slow time. Droplets launch with the spin of the crust, cool and fall back. Eco draws 12,000 instead of 24,000. The droplets are visual tracers and add no mass. **R** repeats the opening shot. If reduced motion is on, **Space** starts playback.
- **[Planetary Nebula](docs/screenshots/planetary-nebula-1366.png)** surrounds a compact star with three rippled gas shells. Right-drag to orbit and see the cyan interior through the outer layers. The gas follows simulation time.
- **[White Dwarf](docs/screenshots/white-dwarf-1366.png)** has a warm inner ring and an icy outer belt. The inner fragments orbit faster. Try turning the disk edge-on, pressing **[** for slow motion and **H** to hide controls. The 48,000 luminous fragments are decorative. Eco draws 24,000. Add a planet to see its gravitational orbit.

### Other scenes

- **[Neutron Binary](docs/screenshots/neutron-binary-1366.png)** starts two pulsars in a stable orbit. Watch the cyan and violet beams sweep across the sky, then right-drag to look through the magnetic arches. Press **Home** to see the orbital paths.
- **[Kilonova](docs/screenshots/kilonova-1366.png)** starts a tighter pair that loses orbital energy. Without edits the stars merge after about 3.86 simulated seconds. Press **[** just before contact for slow motion, **Space** to pause, **H** to hide controls and **R** to restart. With reduced motion, press **Space** to start. The camera stays fixed in that mode.

- **[Protostar](docs/screenshots/protostar-1366.png)** opens above a young star. Watch grains spiral inward and follow the bright arcs across the gap to the surface. Right-drag to look down on the spiral arms or see the disk edge-on.
- **[Stellar Jets](docs/screenshots/stellar-jets-1366.png)** opens beside the same disk. Blue pulses stream away from both poles and fan out into violet and rose shock fronts. Press **[** to slow time, **H** to hide controls and **R** to repeat the opening. Use **Home** for the system view. The disk and jets are visual effects. The star interacts gravitationally with bodies you add.

- **[Polar Night](docs/screenshots/polar-night-1366.png)** follows Vesper’s magnetic poles. Right-drag across the horizon to see green and violet curtains rise above the clouds. The star washes out the lights on the day side.
- **[Storm Eye](docs/screenshots/storm-eye-1366.png)** follows a copper cyclone and branching lightning on Vesper. Press **[** for slow motion or **R** to repeat the first discharge. Reduced motion switches off lightning and softens the aurora in Polar Night.

- **[Comet Passage](docs/screenshots/comet-passage-1366.png)** follows Aster around the star. The blue ion tail points away from the light. Golden dust curves behind the comet. Press **Home** for the orbit and forecast.
- **[Meteor Shower](docs/screenshots/meteor-shower-1366.png)** follows Pelagos through a stream of meteors. Watch the brighter ones break into smaller streaks above the clouds. Press **[** to slow time, **Space** to pause, **R** to reset and **H** to hide controls.

- **[Twin Moons](docs/screenshots/twin-moons-1366.png)** opens as Aster casts a shadow across Vesper. Choose **Aster** or **Lyra** in the forecast menu to follow that moon. Choose **Vesper** to see [both orbits](docs/screenshots/moon-orbits-1366.png). Press **R** to return to the opening alignment.

- **First Light** opens with the eclipse. Select **Explore orbits** and choose **Stage impact**. At 1× speed or slower the camera follows Lyra and coasts with the wreckage. Press **[** to slow down, **Space** to pause or **Home** to pull back. Reduced motion keeps the overview. Turn on sound with **M**.
- **Binary Dawn** starts two stars on a collision course. After they merge, hold over clear space near the new star and release slowly with orbit assist on. The new planet inherits the moving star's velocity plus a sideways orbital velocity.
- **Event Horizon** follows a black hole as a small world crosses the gas disk and falls in. Press **[** to slow the pass or **R** to see it again.
- **Galaxy Encounter** follows two disks as their gravity stretches a bridge of dust. In **Sandbox**, create a star first. You can always return to the library.

## Controls

| Action | Input |
|---|---|
| Orbit, zoom, recenter | Right-drag or arrows, scroll or pinch or **− / +**, **Home** |
| Follow a body | Select its name. Select it again to release the camera. |
| Change view in First Light | **O** |
| Planet or star | **1** or **2**, then hold in empty space. Hold longer to grow. |
| Move, orbit or throw | Drag a body. Release gently for orbit assist, sweep to throw. Toggle assist with **A**. |
| Black hole | Hold **B** over empty space for 0.65 s or select the tool and hold. Release early to cancel. **X** removes it. |
| Expand or compress orbits | **Shift** + scroll or spread two open palms |
| Time | **Space** pauses or resumes. **[ / ]** changes speed. **R** resets the scene. |
| Presentation | **M** sound, **H** hide controls, **F** fullscreen, **?** help, **Esc** cancel |
| Downloads | **P** saves a clean PNG. **V** starts or ends a local video. |

Reduced motion starts paused, skips the opening glide and makes camera changes immediate. Dialogs support Tab and Escape. A visible outline marks keyboard focus. Mouse control remains available if hand tracking fails.

## Hands and privacy

The first load can take up to 45 seconds. Leaving the tab stops capture and releases the camera. Choose **Resume camera** to restart it when you return.

### Guided webcam check

Open the [development check](http://localhost:5173/?view=system&seed=42&check=hands) while the dev server is running, or the [Windows release check](http://localhost:4173/?view=system&seed=42&check=hands) after starting the extracted app. Use a fresh tab in Chrome or Edge. Each trial resets the practice system. The check takes about 2½ minutes once your hand is visible.

1. Face a light, open the camera shutter and press **Start camera check**. Choose **Allow this time** if prompted. Keep the page in front. Press **Esc** or **End check** to stop early.
2. Hold a single open palm in view, trace a slow circle, pinch once to calibrate and then spread both open palms. For each throw, start over empty space, pinch briefly, sweep sideways and open your fingers while moving. A gentle drop with orbit assist does not count as a throw.
3. Start each fist trial with an open palm. Make a fist for a second, then open it again. In the last minute keep a hand visible and move naturally without making a deliberate fist. Check the camera indicator goes out at the end. Repeat in ordinary room lighting.

The results show completed trials, detections and late samples. Steady motion measures the median distance between cursor targets in CSS pixels, including any actual hand movement. Response is the time from the browser video callback to submitting a scene frame. It excludes camera exposure and display latency. The app keeps the summary in the tab and saves no footage or landmarks.

From the source project after a build, `npm.cmd run check-hands` opens a separate Chrome window on port 4194. Complete the front-light check, verify the camera indicator clears and press **Start room light check** for a second pass. Each pass requires a click. Only aggregate results go to the terminal. A stopped pass can be retried. In the desktop app, `Singularity.exe --hands` starts a single practice session with the results displayed in the window.

### Using hands in the sandbox

Choose **Enable hands** and allow camera access only if desired. Show an open palm in front light. The cursor follows the midpoint between the index finger and thumb. Pinch to hold, then release to drop or throw. Select **Calibrate** and make one slow pinch and release if necessary. Hold a steady fist over empty space for 0.65 s to make a black hole. Open your hand to rearm. Hold two open palms still for a quarter second before changing their separation.

The video preview is optional. The local worker takes one frame at a time. Losing tracking cancels a pending throw after a short grace period. **Camera off**, a hidden page, a lost graphics context or starting the demo stops capture. Returning to the tab requires another activation. Microphone access is disabled by the server policy. The production server binds to loopback and restricts connections and workers to the same origin. Sound volume and mute preference are stored locally. The application does not persist webcam frames or hand landmarks.

Singularity keeps one **local autosave** of the last system you edited. It saves completed edits, then updates roughly every ten seconds while running, on pause and when you leave the tab. After reopening, choose **Restore last system** in the reminder or under **Settings → Files**. The app verifies the save locally and opens at the saved moment, paused. An untouched scene or demo leaves the previous save in place. A new edit can replace it. Clearing site data clears the local save. If storage is unavailable or you reach the replay limits, use a manual export while the system is still within those limits.

**Save this universe** exports JSON with scene seeds, simulation commands, contacts and a final snapshot. **Open a saved universe** verifies the run locally before replacing the current scene. The limits are one hour of simulation, 20,000 actions and 4 MiB. Very heavy files can exceed the 30-second verification timeout. Viewpoint, sound and hand data are excluded. **Take over** resumes live editing.

**Record video** captures only the WebGL canvas at up to 30 fps. Turn on sound before starting to include the app mix. The volume and mute controls still apply. If muted at the start, the clip stays silent. The recording stops on **V**, the visible Stop button, a hidden tab, a lost graphics context or two minutes. Wait for the download before closing the page. If the download is blocked, open **Files** and select **Download last clip**. Only the last completed video stays in memory, until you dismiss it, finish another recording or close the page. Short takes are preferable on constrained devices. The browser chooses WebM or MP4 from its supported encoders. PNG still works without a video encoder.

## Graphics and limits

| Preset | Tracers | Creation limit | Trail | Initial resolution at 1080p |
|---|---:|---:|---:|---:|
| Eco | 16,384 analytical | 24 | 10 s | 1536 × 864 |
| Balanced | 65,536 | 48 | 10 s | 1920 × 1080 |
| High | 262,144 | 96 | 15 s | 1920 × 1080 |
| Cinematic, experimental | 1,048,576 | 128 | 15 s | 1920 × 1080 |

The library reports actual particles, resolution, active bodies and recent frame times. Hover over the readings for the GPU. When tracking runs it also reports worker inference and software response time. A missing floating-point render target falls back to analytical dust. A manual preset change reseeds the decorative particles around the current hosts. The massive bodies, simulation clock, paths and replay commands survive. Lowering the cap can temporarily leave more bodies on screen than the new limit.

Automatic adjustment uses independent budgets for the eclipse and the system. Two consecutive two-second windows with an average above 20 ms or more than 5% of intervals over 22 ms lower quality a step. Ten seconds averaging below 14 ms with fewer than 3% late intervals restore a step. Changes have a four-second cooldown. Resolution drops first, followed by bloom and disk detail, then visible dust and finally particle update rate. Physics stays at 120 ticks per simulated second. At most eight ticks run per frame, so heavy scenes can advance more slowly than real time.

This is an illustrative simulation. Gravity is softened, body radii are exaggerated and the hole uses a capture threshold with extra drag. Dust follows up to six dominant masses. Debris and dust exert no pull of their own. The disk and lens are shader approximations. High body counts increase the cost of gravity and forecasts. The preset cap is a creation limit, not a measured performance guarantee.

## Measurements

The production build ran in headless Chrome on Intel UHD Graphics via Direct3D 11 at 1920 × 1080 with seed 42. Each condition warmed up for ten seconds with sound on. Each 60-second run followed Pelagos, staged an impact, turned the camera, created a black hole and returned to the overview. The [original measurement log](docs/benchmark.json) includes actual draw counts, frame times, changes and capture events. Its one error entry is the detector's informational CPU initialization message. The reporting script now classifies that message separately.

| Setting | Drawing buffer | Tracers | Median ms by run | p95 ms by run | p95 draws |
|---|---:|---:|---:|---:|---:|
| Eco | 1536 × 864 | 16,384 | 7 / 7 / 7 | 13.9 / 13.8 / 13.9 | 24 |
| Balanced | 1920 × 1080 | 65,536 | 13.8 / 7.1 / 7.1 | 20.8 / 20.6 / 20.7 | 24 |
| High | 1920 × 1080 | 262,144 | 13.9 / 13.9 / 13.9 | 20.9 / 20.9 / 22.3 | 25 |
| Cinematic | 1920 × 1080 | 1,048,576 | 34.9 / 34.8 / 48.5 | 62.5 / 69.3 / 69.7 | 26 |
| Balanced with detector | 1920 × 1080 | 65,536 | 13.5 / 13.2 / 7.1 | 48.5 / 34.8 / 34.6 | 25 / 25 / 24 |
| Balanced with detector and original auto | 1920 × 1080 → 1689 × 950 | 65,536 | 7.1 | 28.1 | 24 |
| Balanced with detector and revised auto | 1536 × 864 to 1920 × 1080 | 65,536 | 7.0 | **21.3** | 24 |

The first five settings used fixed quality. A p95 of 20.8 ms means 95% of the sampled animation callback intervals were at or below that duration. The longest single interval across the original runs was 513.9 ms, including resets. These are measurements on this laptop under local load. The measurements preceded an optimization to the particle startup buffers and a correction to the trail fade.

Balanced with automatic adjustment is the default. It met the 22 ms p95 target without tracking. High missed once. Cinematic stays opt-in. The original tracking runs missed the target. The controller first responded after 50 seconds. The revised version starts tracking at 80% on each axis and uses the late-frame thresholds above. One [60-second retest](docs/auto.json) met the target at 21.3 ms p95. It rendered 6,155 animation intervals in a 1080p viewport, with five resolution transitions separated by at least eight seconds. The largest interval was 117.7 ms. The result depends on load and includes time at lower internal resolutions.

The detector used a generated blank video at 640 × 480 and 30 fps. It ran locally on the CPU. The original logger used incorrect attribute names and missed detector timings. The retest collected 799 measurements. Detection took 48.7 ms at the median and 76.7 ms at p95. The time from video callback to frame submission was 63.3 ms at the median and 100.3 ms at p95. That includes the detector and excludes camera exposure and display latency. There were no hands to lose, so physical accuracy and loss rate remain unmeasured.

The same page ran for 17 minutes with 22 resets. At each run end, the renderer reported 21 geometries and 9 textures in Eco or 22 and 13 in GPU modes. There were 34 active sound sources at each checkpoint. These samples showed no continuing growth. A separate Chrome check repeated 20 resets with a delayed test worker and verified stable listener counts, a bounded render loop and one outstanding camera frame.

### Lava World and Lava Fountains

These are the 95th percentile animation callback intervals in milliseconds from eight-second camera sweeps on Intel UHD Graphics. Both browsers ran headless with the webcam off and automatic scaling disabled. Eco rendered at 1536 × 864 for a 1920 × 1080 viewport.

| Scene | Chrome 1366 × 768 | Edge 1366 × 768 | Chrome 1080p | Edge 1080p | Chrome Eco | Edge Eco |
|---|---:|---:|---:|---:|---:|---:|
| Lava World | 7.2 | 7.1 | 14.0 | 14.0 | 7.2 | 7.1 |
| Lava Fountains | 7.2 | 7.1 | 14.0 | 14.2 | 7.2 | 7.1 |

In the first Lava World sweep at 1366 × 768 each browser recorded two intervals longer than 33.34 ms. None of the other ten sweeps reached that threshold. [See the measured timings](docs/lava.json). The script names retain the earlier remnant presets for compatibility. Pass `--lava` to select the volcanic scenes.

### Planetary Nebula and White Dwarf

The table shows the 95th percentile of animation callback intervals in milliseconds. Each headless sweep lasted eight seconds on Intel UHD Graphics with the camera off. Automatic quality was disabled for these runs. The Eco preset used a 1536 × 864 drawing buffer at a full HD viewport. These measurements describe this laptop and workload. They do not guarantee a frame rate on other displays.

| Scene | Chrome 1366 × 768 | Edge 1366 × 768 | Chrome 1080p | Edge 1080p | Chrome Eco | Edge Eco |
|---|---:|---:|---:|---:|---:|---:|
| Planetary Nebula | 7.2 | 7.2 | 14.1 | 20.7 | 13.9 | 14.0 |
| White Dwarf | 7.2 | 7.2 | 14.1 | 14.0 | 7.2 | 7.1 |

With ten zoom steps and automatic quality enabled in Chrome, Planetary Nebula measured 21.0 ms at 1689 × 950. Three of 474 intervals exceeded 33.34 ms. White Dwarf measured 14.1 ms at 1920 × 1080 with no intervals above 33.34 ms. [Review the timing data](docs/remnants.json).

### Video export cost

The [recording measurements](docs/recording.json) used the same seeded System view in Chrome, with sound enabled and Balanced fixed at 1920 × 1080. Four ten-second runs alternated the load in the order off, on, on, off. All four median intervals were 7.0 ms.

| Recording | p95 frame intervals | Average animation callbacks per second |
|---|---:|---:|
| Off | 21.0 and 21.0 ms | 108.2 |
| On with sound | 21.2 and 21.1 ms | 93.3 |

The scene delivered about 14% fewer animation callbacks during recording. The exported video targets 30 fps. Both downloads started automatically, with 36 ms and 22 ms from stop to the local file link becoming available. These short samples measure one scene on this laptop.

## Reproduce the checks

After a production build, run `node scripts/impact-clip.mjs` to record a slow-motion collision with the sandbox's own audio into `release/Singularity-Impact.webm`. Run `npm.cmd run screenshots -- --impact-only` for the two fixed-time collision screenshots.

For a temporary WebView2 check without replacing the local release, run `npm.cmd run build` followed by `powershell.exe -NoProfile -File scripts/desktop.ps1 -VerifyOnly`. It checks the scene strip, local fonts and camera-off startup.

Run `npm.cmd run check-desktop` after `npm.cmd run desktop` to check the extracted desktop ZIP. Two consecutive launches exercise the same clean test profile with Node removed from the search path. Each launch checks the opening scene, the camera-off hand controls, a generated frame through the local worker and the black hole, planetary nebula, white dwarf and two volcanic scenes.

Build once, then run each command separately. Close other graphics-heavy applications for frame timing. The benchmark commands write local files under `.browser-check`. The main benchmarks use Chrome and loopback ports 4186–4188. The remnant benchmark runs on port 4195 in Chrome or Edge. Standard runs measure animation callbacks during eight-second camera sweeps with adaptive scaling disabled and the webcam off. Add `--zoom` to test the close view with automatic scaling after a nine-second warmup. The clip script uses the app recorder to save and decode two silent previews.

```powershell
npm.cmd run test:lava
npm.cmd run screenshots -- --lava-only
npm.cmd run benchmark:remnants -- --lava
npm.cmd run benchmark:remnants -- --lava --edge
node scripts/remnant-film.mjs --lava
node scripts/remnant-endurance.mjs --lava
npm.cmd run test:remnants
npm.cmd run screenshots -- --remnant-only
npm.cmd run benchmark:remnants
npm.cmd run benchmark:remnants -- --edge
npm.cmd run benchmark:remnants -- --zoom
node scripts/remnant-clips.mjs
npm.cmd run benchmark
npm.cmd run benchmark -- --auto
npm.cmd run recording-benchmark
npm.cmd run screenshots
Copy-Item .browser-check/results.json docs/benchmark.json
Copy-Item .browser-check/auto.json docs/auto.json
Copy-Item .browser-check/recording.json docs/recording.json
.\scripts\package.ps1
npm.cmd run check-release
```

The packaging script assembles `release/Singularity-Windows.zip` from the production build, loopback launcher, README, notices, screenshots and measured data. Review the figures above when replacing the measurement files. Scripts, browser binaries, dependency caches, personal videos and replay files are excluded from the ZIP except for the server, launcher and header policy. The ZIP is a playable build. Development commands require the source project.

The remnant test command checks these two scenes in Chrome and Edge. Each browser switches between them 20 times and checks geometry and texture counts after warmup. A saved simulation is replayed on a fresh page and the resulting data is compared with the original. The same tests cover search, Eco, supernova, pause, reset and restoration after graphics loss.

The earlier clean copy installed from the project cache, verified the local model and passed the production build and 71 unit tests. All 48 Chrome and 48 Edge checks passed across runs. One Edge tour test timed out during a long session interruption and passed on rerun. The checks include decoding video with audible app audio, silent capture, a blocked-download retry and PNG fallback.

The release check extracts the Windows ZIP into a fresh folder, starts its local server on port 4193 and checks both browsers. External requests are blocked. The check renders Event Horizon, Planetary Nebula, White Dwarf, Lava World and Lava Fountains, downloads a PNG, opens the guided check with the camera off and loads the detector twice with caching disabled. See plan.md in the source project for the verification record.

Physical two-hand accuracy, the real camera indicator and performance with visible hands need a consenting person at the laptop. Record ten pinch/throw attempts per lighting condition, five deliberate fist activations and one minute of casual movement. Targets are at least nine correct throws, five intended holes and no accidental holes. Repeat in room light and front light. Verify the browser camera icon clears on camera off and tab hiding. Synthetic checks cannot establish these results.

## Troubleshooting and credits

- If the app does not open, check the terminal for a port conflict, confirm the local URL and use System check. Enable WebGL 2 and hardware acceleration. If the device struggles, use Eco and leave automatic adjustment on.
- If tracking fails, check camera permissions, the shutter and whether another app is using it. On a source installation, rerun the asset and build commands if the model or WASM is missing.
- If audio is silent, press **M** and raise the app volume. A browser can require an interaction after reload.
- Three.js 0.187.0 uses the [MIT license](dist/licenses/three-MIT.txt). MediaPipe Tasks Vision 1.5.0 includes its [Apache 2.0 license](dist/licenses/mediapipe-LICENSE.txt) and [third-party notices](dist/licenses/mediapipe-NOTICE.txt). Run the asset and build steps to populate these paths in a source checkout.
- The [Google Hand Landmarker documentation](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker) links the [full float16 model card](https://huggingface.co/litert-community/MediaPipe-HandLandmarker-Full), which lists Apache 2.0. The asset script pins [Google's version 1 task bundle](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) at 7,819,105 bytes. Its SHA-256 is `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1`.
