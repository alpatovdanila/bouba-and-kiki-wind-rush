# Wind Rush desktop performance check

These measurements come from Chrome on this Windows machine. They cover default settings. A physical phone or tablet will need its own measurements.

## Four-course transitions at 4K

Run `npm run test:sequence` for the real-time keyboard replay in one Chrome tab. The script drives the same 132 Hz input path as the keyboard, preserves the real animation clock and uses the **Next** button after each result. The first run used the old results link. The test browser allows Chrome’s back/forward cache. Set `NVIDIA=1` for optional system-wide memory samples. Output goes to `review/sequence-current.json`. Set `WIDTH`, `HEIGHT` or `TAG` to change the viewport or report name.

Chrome on Windows, RTX 5070 Ti, WebGPU, 3840 × 2160 at native scale and 4× MSAA. The first three seconds begin on the first running frame, after loading and the title screen. All four courses finished in order without a fall. The last three columns describe the corrected run.

| Course | Opening FPS before | Opening FPS after | Full run FPS | Worst frame | Friends |
| --- | ---: | ---: | ---: | ---: | ---: |
| Sky Orchard | 153.7 | 158.3 | 156.6 | 31.1 ms | 7/7 |
| Frostpeak Express | 20.7 | 155.0 | 158.8 | 18.7 ms | 9/9 |
| Toybox Twist | 34.4 | 157.0 | 158.9 | 12.6 ms | 8/8 |
| Buttercup Acres | 27.8 | 159.0 | 157.7 | 18.8 ms | 8/8 |

The slowest original frame on Frostpeak was 919 ms. All 41,752 gameplay intervals in the corrected run were under 33.4 ms. No new WebGPU render or compute pipelines were observed after the loader on these routes. The browser reported 731 MiB of JavaScript heap at the end of the original farm run and 225 MiB after the change. Heap samples depend on garbage collection.

Background load changed substantially between the long runs. The first system GPU sample was 10,726 MiB before and 2,166 MiB after, so the FPS difference includes the change in headroom. A separate comparison started near 2.4 GiB both times. Set `OPENINGS=7` and `ORDER="orchard winter winter bedroom bedroom farm farm"` to replay the same openings with a reload after each transition. Under this lighter load, both versions opened smoothly. The original switched pages with the outgoing device still open and Chrome cached all three documents. Total machine GPU memory peaked at 10,232 MiB. The updated game closed the old device before each switch, cached none of the three sessions and peaked at 4,781 MiB. These are whole-system readings, including unrelated GPU work.

The loader warms materials at a smaller resolution before presenting the final full-size frame. Depth-only shadows keep the same map dimensions and use a single-channel auxiliary attachment on WebGPU. The bloom blur starts at up to 960 pixels on its longest side. The world still uses the configured resolution and antialiasing. Estimated live texture storage fell by about 151 MiB per course at 4K. The estimate uses texture dimensions, formats and sample counts, excluding driver overhead. Toybox shares remapped vertex attributes across its detail levels, saving another 29.9 MB of road geometry.

For the optional racing branches, run the same command with `RACE=clean` and then `RACE=straight`. Both runs use the same dash markers. The second keeps the steering inputs outside of the races and drives over all four brake pads. The scripts save a screenshot of each approach and check the penalty feedback and placements.

## Frame timing

Run `npm run test:frames` with `TRACE=1` to count new Three.js pipelines. Chrome used WebGPU with a 1280 × 720 viewport, a 1920 × 1080 drawing buffer and the live statistics panel enabled. The test starts as soon as the menu responds, holds a real-time clock for ten seconds of simulation and plays the first jump and crate dash.

| Opening replay | Frames | Frames/s | Median | 95th | 99th | Worst | New pipelines |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Before sharing the plush shader | 1,698 | 146.8 | 6.3 ms | 6.4 ms | 12.5 ms | 612.7 ms | 4 |
| With shared materials and warmup | 1,743 | 158.2 | 6.3 ms | 6.3 ms | 6.4 ms | 31.3 ms | 0 |

The original long pause coincided with four pipelines for the next friend at 573 m. Friend colours now use vertex data. The loader renders the materials used later on the track, the effects and the finish net. The animation clock interpolates the last two solved poses between physics steps. Two intervals exceeded 16.7 ms on the second run, both in the first 14 m. Timing varies with GPU load and driver caches. Changing graphics settings can require fresh pipeline compilation.

The five-second studio signature runs before the game import. The ready button appeared after about 11.2 seconds from navigation in the second test, including the intro. A manual skip starts loading immediately.

## Geometry

`npm run test:budget` drives a full keyboard replay per course and renders every 17th physics step. All four runs finished with zero falls. View counts include instancing and exclude shadow passes. Each row samples one path through the course. The sample rate is independent of the frame timing test.

| Course | Samples | Median triangles | 95th | Peak | Over 250k | Median view draws | Median shadow triangles |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Sky Orchard | 373 | 166,730 | 225,248 | 299,104 | 8 | 246 | 125,668 |
| Frostpeak Express | 601 | 132,733 | 186,618 | 216,040 | 0 | 283 | 88,212 |
| Toybox Twist | 545 | 90,044 | 132,528 | 149,904 | 0 | 195 | 45,130 |
| Buttercup Acres | 526 | 152,170 | 181,414 | 204,520 | 0 | 286 | 97,318 |

The eight over-budget samples cluster around the first crate wall at 495–553 m in Sky Orchard. Nearby boxes retain modelled detail while they break apart. Each wheat area uses at most three instanced draws for the camera, with contiguous rows uploaded to reusable buffers. The camera budget stayed within target in 2,037 of 2,045 samples.

## Delivery size

Measured in decimal MB. Source MP3s and Blender files stay in the local authoring folder. The published Git repository includes the encoded game audio, Blender generators and development meshes. Only the packed site goes to GitHub Pages.

| Asset | Original | Packed |
| --- | ---: | ---: |
| 14 Blender GLBs, including their materials | 24.378 MB | 5.843 MB |
| Four music tracks | 15.102 MB | 7.106 MB |
| Six original effects | 0.035 MB | 0.022 MB |
| All 27 effects including the six originals | | 0.220 MB |

The full static site occupies 14.75 MB, down from 18.46 MB in the previous build. Substituting plain GLBs, four source MP3s and the six original M4As for the packed assets gives a 41.10 MB comparison build. That comparison holds the other files constant and excludes the 21 additional effects. It is an estimate based on asset sizes. The player downloads only the effects and music needed for the selected level.

## Runtime checks

- **F3** toggles the live graph. Refreshing with `?stats=1` forces it on. The graph shows the most recent 120 frame intervals. Peak time and intervals over 33 ms are cumulative until a restart or statistics reset.
- **Graphics** controls render scale, antialiasing, draw distance and shadow maps. **Detail** controls geometry, plants, track detail, ambient occlusion and bloom.
- **Sound** uses a shared Web Audio context. `npm run test:effects` checks the decoded banks, gem signal, moving sources, race engines and pause. `npm run test:soundtrack` checks all four packed music tracks after building.
