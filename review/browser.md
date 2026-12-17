# Earlier Wind Rush browser playtest for Sky Orchard

These historical measurements predate the expanded gem rows and updated graphics settings. See [the current timing report](timing.md) for scores and [the desktop performance report](performance.md) for frame times and geometry.

## Chrome runs with unassisted steering

Run `npm run test:reaction` from the project root with Chrome and the project dependencies installed. The script starts a private Vite server and runs left and right in fresh browser contexts. `npm run test:reaction -- --mixed` repeats the two routes through the ice switch. All four use the [keyboard holds](../tests/controls.js) at distance markers. No test moves Bouba directly or awards pickups.

| Route | Seconds | Gems | Friends | Golden gem | Score | Falls |
| --- | ---: | ---: | ---: | --- | ---: | ---: |
| Left | 50.52 | 118 | 4 | Yes | 418 | 0 |
| Right | 47.61 | 101 | 5 | No | 351 | 0 |
| Weave | 48.20 | 102 | 7 | No | 452 | 0 |
| Harvest | 47.98 | 107 | 7 | Yes | 557 | 0 |

Times are simulation seconds through the 2900 m finish. The opening flyby slows the action for about an extra second on the wall clock. Harvest collected all seven friends, the golden gem and more than the required 70 ordinary gems in one run.

### Real-time reactions

The left and right tests run on the browser clock. The script dispatches key events 250 ms after each bright prompt in `#advice.now`, except for a 190 ms delay at the golden takeoff. The measured intervals start when the HUD text changes, before the screen paints, and include timer and keyboard dispatch overhead.

| Action | Left | Right |
| --- | ---: | ---: |
| Opening jump | 257.6 ms | 262.0 ms |
| Orchard crate dash | 261.6 ms | 264.5 ms |
| Side crate dash | — | 259.0 ms |
| Golden takeoff | 193.3 ms | — |
| Second jump | 255.8 ms | — |
| Air dash | 270.7 ms | — |
| Short gap jump | — | 257.8 ms |
| Long takeoff | 253.0 ms | — |
| Long second jump | 264.1 ms | — |
| Final crate dash | 257.6 ms | 259.5 ms |

The left run took off at 1527.28 m and collected the golden gem. The [simulation sweeps](timing.md) measured a 197 ms successful window for this fixed three-action combo, ending 212 ms after the cue. On the open bend the script turned right at 2175 m. Omitting that turn in the simulation sent Bouba off the road at 2204 m.

The right run cleared both offset openings at 1110 and 1166 m without dashing. Only the mandatory walls and the side crates broke. The [simulation](timing.md) gave the player 1.48 seconds from the first slalom hint to contact and 1.05 seconds from the second hint. The release timing that threaded both openings spanned 159 ms. Separate collision tests verified that a dash after 250 ms could break each of the four stacks.

An earlier real-time run missed a friend and fell at 1477 m while the automation driver timed the key holds. The script now sends steering presses and releases inside the browser at the first animation frame crossing their distance and simulation tick markers. Rendering load can still change timing, and these scripted routes do not measure human success rates.

### Mixed routes

The mixed test sets frame timestamps to 132 Hz during play to isolate timing from browser jitter. Keyboard events follow each bright prompt by 33 simulation ticks, or 25 ticks for the golden gem. The game processes every key, update, contact and rendered frame.

Both routes start on the right, turn left at 965 m to hit the ice puck, and steer right again at 1027 m toward the friend. This optional switch-and-friend combination has a 144 ms release window. Weave then takes the short gap. Harvest jumps twice and air dashes to the golden gem. Both steer onto the narrow ribbon after the final landing.

With the same steering holds and a 25-tick golden takeoff delay, both simulated routes finished with seven friends at every ordinary delay from 26 through 39 ticks (197–295 ms). The regression tests in `npm test` repeat the 26, 33, 34 and 39 tick cases.

## Earlier persistence and performance checks

These figures predate the change to unassisted steering and the two slalom openings. Run `npm run test:browser` to repeat the checks. The script writes screenshots to `review/browser-*.png`.

### Falling and retrying

`node review/browser-test.mjs retry` repeats just the failure checks. The starting ramp carried Bouba across the opening drop automatically. Missing the next jump displayed WHOOPS! and returned Bouba to the start with zero points. On the second attempt, holding Space started a glide and releasing the key ended it. Rolling into the orchard crates without dashing displayed BONK! and reversed Bouba's velocity. The iris closed and the run resumed at the 480 m checkpoint with 80 points. Both retries removed unbanked pickups and cleared temporary abilities. Restarting before finishing left the course record empty.

### Two finishes in the same browser

| Route | Time | Retries | Gems | Friends | Golden gem | Score | Saved completion |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| Left at every fork | 49.80 s | 0 | 108 | 4 | Collected | 408 | 71% |
| Right after reload | 47.09 s | 0 | 102 | 5 | Carried over | 452 | 100% |

Both runs opened the help screen, started with Space, paused mid-flight with Escape and resumed by clicking Resume. Position, time and score stayed fixed during pause. Practice hints started off. Turning them on after the first finish and reloading preserved both the setting and the course record.

The timer counts simulation seconds and stops at 2900 m before Bouba hits the catch net. The opening flyby slows the action for about one extra second on the wall clock.

Both routes dashed through the two full-width crate walls and collected a friend in midair during the final flight. The left route squeezed under the low gate, slid the puck onto the switch, crossed the high gap with a jump, second jump and dash, then double jumped for the uphill friend. Bouba hit the net at the finish and four friends separated, worth 200 points. Restarting and reloading the page preserved the golden gem and its 100 points.

The right route picked up Kiki, dashed through the side crates, bounced across the high ledge, jumped the shorter gap and took the narrow ribbon after the final landing. A short left turn brought Bouba to the last friend at 2885 m. Five friends separated at the finish. Three were new, bringing the saved collection to seven. After another reload the help menu still showed 100%, best 452, seven friends, one gold and the full 70 ordinary gems required for completion.

Both runs took the boost at 1208 m and stayed on the road through the loop at 1216–1388 m. The camera inverted, with the vertical component of its up vector reaching −0.980 on the left run and −0.980 on the right. Sampled forward speeds through the loop ranged from 48.49 to 77.64 m/s.

### Performance and limits

Chrome selected WebGPU at 1440 × 850. The two successive finishes averaged 150.9 and 134.8 animation callbacks per second. The 95th-percentile intervals were 12.4 and 12.5 ms respectively. Across 34 keyboard actions the first animation callback showing a change in simulation state arrived 4.6–18.9 ms after the browser keyboard event. These timings exclude hardware input and display latency.

The longest interval was 106.3 ms on the first run and 174.9 ms on the second. Screenshots were taken during play. These measurements reflect the load on this machine. Other GPUs, phones and tablets may perform differently.

Earlier browser attempts missed the ice puck or the airborne friend while screenshots were taken during steering holds. The script now captures those areas outside the key holds. The automated checks use real timers, so system load can affect results.

### Profiling the opening flight

Run `node review/perf.mjs` to profile the first ten simulation seconds without taking screenshots. Set `TRACE=1` to log new Three.js render pipelines after the game becomes ready. The script starts as soon as the game accepts input. These two runs completed the descent, opening flight, first jump and crate dash on WebGPU without falling.

| Chrome viewport | Drawing buffer | Mean callbacks/s | Median | 95th percentile | Maximum |
| --- | --- | ---: | ---: | ---: | ---: |
| 1440 × 810 | 2160 × 1215 | 155.7 | 6.3 ms | 6.4 ms | 31.3 ms |
| 1920 × 1080 | 2880 × 1620 | 54.1 | 18.7 ms | 25.0 ms | 25.2 ms |

The first run had three intervals over 16.7 ms, including one of 25 ms during takeoff. The second had 509 such intervals. Neither run created a new render pipeline during play. These figures reflect a single pass per window size on the development machine. Other activity on the GPU can affect the measurements.
