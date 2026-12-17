# Bouba & Kiki • Wind Rush

[Play Wind Rush on GitHub Pages](https://alpatovdanila.github.io/bouba-and-kiki-wind-rush/)

Roll a soft Bouba through four courses in Three.js. Pick a level on the start screen. Each fork shows what you can find on each path. In Toybox Twist, look for the stickers on the road.

## Play locally

Use Node.js 24 and run `npm ci` in a fresh checkout. Open the game over HTTP in a hardware-accelerated browser. Three.js uses WebGPU where available and falls back to WebGL 2.

| Command | Use |
| --- | --- |
| `npm run dev:playtest` | [Play on port 5188](http://localhost:5188/). Vite leaves a run undisturbed during edits. Refresh to load changes. |
| `npm run dev` | [Develop on port 5187](http://localhost:5187/) with hot updates. |
| `npm run build` | Build the packed, static site in `dist/`. |
| `npm run preview` | Serve the last build. Open the URL Vite prints. |

Saves and settings stay in this browser on this origin. Changing the port gives you a separate record.

## First run

Sky Orchard introduces steering, jumping and dashing, friends, the first manual gap, fork signs and the crate wall. Each spotlight eases time to a stop in a quarter of a second. Press **Space** or tap **Continue** to resume. Press again to jump when the road ends. The final tip saves `wind-rush.onboarding.v1` in local storage. Clearing that one key and reloading replays the introduction without changing scores.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Skip the intro | Esc, Space or Enter | Tap the screen |
| Start | Space, Enter or ↑ | Let's roll! |
| Steer | Hold ← or →, A or D | Hold the arrows |
| Jump | Space or ↑ | Tap ↑ |
| Double jump | Press jump again in flight | Tap ↑ again |
| Glide | Hold jump as you fall | Hold ↑ |
| Dash on the ground or in flight | Shift or X | Lightning bolt |
| Pause or resume | Esc or P | Pause button |
| Continue after the finish | Space or Enter | Next and the course name |
| Return to start | R | Back to start on the results screen |
| Edit lighting | G | Gear → Light & color |
| Toggle frame statistics | F3 | Gear → Graphics → Performance stats |

On the results screen, **Next** continues to the next course. Buttercup Acres wraps back to Sky Orchard. **Race again** immediately starts the same course. **Back to start** reopens course selection. Switching courses replaces the game’s current browser history entry and releases the previous scene, audio context and GPU device.

Bouba drives forward automatically. **You steer every turn.** Enter bends early and ease off before the exit, especially on ice or spilled milk. Short rails protect some turns. Open edges still carry a fall risk.

Roll onto red spring beds for automatic launches. Arrow strips boost speed. Dash through crates, presents and toy blocks when the lightning bar is charged. Eating Kiki stiffens Bouba for about four seconds. A crash restores the last checkpoint's pickups and score. Enable **Practice hints** in Help or Pause for route advice and timed jump and dash cues.

## Routes and gold

| Course | Length | Friends | Golden gem |
| --- | ---: | ---: | --- |
| [01 Sky Orchard](http://localhost:5188/) | 2,900 m | 7 | Third fork left, 1,644 m. Jump at the lip, jump again on descent and air dash. |
| [02 Frostpeak Express](http://localhost:5188/?level=winter) | 6,000 m | 9 | Second fork right, 3,342 m. Double jump and air dash across the gap. |
| [03 Toybox Twist](http://localhost:5188/?level=bedroom) | 4,750 m | 8 | First braid centre, 1,224 m. Double jump above the centre strip. |
| [04 Buttercup Acres](http://localhost:5188/?level=farm) | 4,320 m | 8 | Second fork left, 1,989 m. Double jump alongside the horses. |

- **Sky Orchard** — Jump at 428 m. Take the right path past Kiki for a friend, then go left and knock the puck onto the switch for another. After the gold fork, double jump for the uphill friend on the left. Line up with the airborne friend at the final spring and take the narrow right ribbon.
- **Frostpeak Express** — Aim left on the first wide slope and right on the second for friends. Steer between gift walls or dash through. All three left forks have friends. The right forks offer forest gems, gold and a ski jump across the lake. **The puck gate is mandatory.** Hit the puck right of centre at 2,352 m straight onto the switch. Stay on the spring at 5,630 m for the last flight.
- **Toybox Twist** — The first braid offers a friend left, gold centre and a race right. The second offers a race left, gems centre and a friend right. Follow the checkered flags to race two toy cars. Follow the gem trails around the staggered red brake pads. A hit drains forward speed. Carry boosts through four loops, then descend the 2¼-turn parking spiral.
- **Buttercup Acres** — For friends, go left through the barn, right alongside the tractor and left over the broken pond bridge. Chicken signs lead to flocks by the cow and in the wheat corral. Jump fences, use the ramps and watch for sticky mud.

## Score and completion

Finish with **70 points** to clear a course. Each ordinary gem earns 1, each friend or hen 50, gold 100 and each Toybox race win 25. Friends merge into Bouba and increase its size. The finish net catches Bouba before the friends and hens pop back out.

For **100%**, collect every friend and gold across clears, plus at least 70 ordinary gems in one clear. Frostpeak, Toybox and Buttercup put gold and a friend on different branches, so plan for two runs. Once you clear with gold, future runs on that course start with it and its 100 points. Hen and race bonuses improve the score only. [Progress](src/progress.js) tracks best score separately.

## Graphics and performance

Open the gear to freeze the scene while tuning it.

- **Graphics** controls render scale, 4× MSAA, draw distance and shadow resolution. Start with a lower render scale if frames are slow. The panel reports the actual buffer size, capped at 16 megapixels and 8,192 pixels per side.
- **Detail** adjusts scenery, plants and track independently from Light through Ultra. Higher settings keep more geometry visible farther away. Occlusion quality and bloom can be reduced or disabled.
- **Light & color** offers a different default for each course. Adjust sun, sky, shadows, fog and grading. **My look** stores one custom profile per course. **See original** toggles a comparison.

Use **F3** or [`?stats=1`](http://localhost:5188/?stats=1) for FPS, frame times, draw calls and separate view and shadow triangle counts. The replay budget targets at most 250,000 view triangles in at least 95% of sampled frames on default settings. High and Ultra can exceed it.

## Assets and credits

- The Blender 5.2 generators live in [art/](art/). For example, `blender -b --factory-startup -P art/orchard.py` overwrites that kit's Blender file and GLB. Development loads plain `public/*.glb`. [The build packer](tools/pack-models.mjs) chooses gzip alone or meshopt with gzip per vertex stream, verifies lossless decoding and writes `dist/*.glb.gz`. Deploy the full `dist/` folder.
- Both builds use Opus audio. The music uses 80 kbps variable bitrate stereo Opus. The speaker button mutes music and sound effects together for the current browser tab. A new course loads only its own effects and the common player sounds. The [four WebM tracks](src/media/) retain the source MP3 names (`sky_theme`, `winter_theme`, `child_room_theme`, `farm_theme`). Effects live in [public/audio/](public/audio/) as `.ogg` files. [Sound effect credits](public/licenses/sound-effects.txt) ship at `/licenses/sound-effects.txt`.
- The build uses the checked-in encoded files. Regenerating them requires the local `*_theme.mp3` masters and `art/sfx/` source recordings, which are excluded from Git. To regenerate audio, use [`npm run pack:audio`](tools/pack-audio.mjs) with FFmpeg on PATH or set `FFMPEG`. Pass `-- themes` or `-- effects` for one group. Set `PIXABAY_SFX` to the local source folder to rebuild the licensed cuts.
- Additional licenses cover [Three.js](public/licenses/three.txt), [meshoptimizer](public/licenses/meshoptimizer.txt), [Fredoka](public/licenses/fredoka.txt) and [Lilita One](public/licenses/lilita-one.txt).

## Verification

Run the browser checks with Chrome installed. Development and playtest servers expose `__run()`, `__mode()`, `__view` and `await __preview(s, x, y)` in DevTools. Distances are in metres, with positive x to the right. Press R to exit a preview. The packed build omits these hooks.

| Command | Coverage |
| --- | --- |
| `npm test` | Physics, forks, rewards, races, checkpoints, completion, timing and model packing |
| `npm run playtest -- --write` | Regenerate the Sky Orchard route and timing report |
| `npm run test:stress` | Randomized steering, jumps and impacts |
| `npm run test:reaction` | Scripted responses after 250 ms, or 190 ms at Sky Orchard's gold takeoff |
| `npm run test:browser`, `npm run test:touch` | Keyboard, touch, retries and saved progress |
| `npm run test:graphics`, `npm run test:playtest-mode` | Renderer settings, lighting and uninterrupted play during edits |
| `npm run test:budget` | Sample all four replays. Append `-- orchard`, `-- winter`, `-- bedroom` or `-- farm` to isolate one. |
| `npm run test:onboarding` | Fresh Sky Orchard profile, five tutorial pauses, sound levels, jump, wall, replay and reload. Set `TOUCH=1` for portrait touch. |
| `npm run test:sequence` | Drive all four courses on a real-time clock through the Next buttons in one Chrome tab. Record frame intervals, heap samples, WebGPU allocations and device cleanup. See [settings and results](review/performance.md). |
| `npm run test:frames` | Measure real animation frame intervals on the opening course. See [desktop results](review/performance.md). |
| `npm run test:effects` | Check all 27 sound samples, moving sources, race engines and pause |
| `node review/new-levels.mjs` | Replay Toybox and Buttercup branches and measure input windows |
| `node tools/look.mjs start 104 1644,-5` | Capture art review poses with a local development server |
| `node review/production.mjs`, `npm run test:soundtrack` | After building, check the packed game and audio playback |
