# Wind Rush playtest

Run `npm run playtest` to repeat these keyboard simulations. Use `npm run playtest -- --inspect` for the event log.

## Routes

In Sky Orchard, right and left choose the same side at every split. Weave alternates sides, starting on the right. Harvest takes Kiki's route, then turns left three times and finishes on the narrow right ribbon. It earns 100% in a single run by collecting all seven friends, the golden gem and at least 70 ordinary gems. Race takes the first four right turns and the wide finish. All routes start with an empty collection and use [scripted key presses](../tests/controls.js).

Route | Seconds | Mean progress (m/s) | Gems | Friends | Golden gem | Score | Jumps | Second jumps | Dashes | Falls
--- | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: | ---: | ---:
right | 47.62 | 60.90 | 142 | friend0, friend1, friend5, friend6, friend2 | no | 392 | 2 | 0 | 3 | 0
left | 50.51 | 57.42 | 143 | friend0, friend3, friend4, friend5 | yes | 443 | 3 | 2 | 3 | 0
weave | 48.14 | 60.25 | 116 | friend0, friend1, friend3, friend4, friend5, friend6, friend2 | no | 466 | 3 | 1 | 3 | 0
harvest | 47.95 | 60.48 | 107 | friend0, friend1, friend3, friend4, friend5, friend6, friend2 | yes | 557 | 3 | 2 | 4 | 0
race | 46.23 | 62.73 | 148 | friend0, friend1, friend5 | no | 298 | 2 | 0 | 6 | 0

Together the first four runs reached every pickup, including all 219 ordinary gems. Times use the simulation clock. The camera slows the opening flyby between 210 and 285 m, adding about one second of real time before the first timed jump.

## Racing line

The race run dashes at 1580 m during the short jump and again at 2640 and 2800 m. It takes all three optional boost strips and finishes 4.28 s ahead of the all-left route. The banked section runs from 1670 to 1910 m.

Route | Optional strips (m) | Estimated travel (m) | Mean speed | Peak speed | Bank entry | Bank mean | Bank exit
--- | --- | ---: | ---: | ---: | ---: | ---: | ---:
right | 724, 1704, 1974 | 2919.2 | 61.30 | 96.75 | 56.45 | 72.94 | 88.02
left | — | 2918.2 | 57.78 | 92.94 | 73.85 | 70.86 | 88.33
weave | 724, 1704 | 2910.9 | 60.47 | 96.75 | 57.25 | 78.02 | 94.09
harvest | 724 | 2901.1 | 60.51 | 96.75 | 74.67 | 72.22 | 89.95
race | 724, 1704, 1974 | 2918.2 | 63.13 | 120.64 | 70.82 | 75.37 | 88.57

Speeds here use the magnitude of the 3D velocity in m/s. Travel estimates integrate speed at 132 Hz, including jumps and lateral motion. Mean progress in the route table divides the shared 2900 m course distance by elapsed time.

## Descent and steering

The left route rolled down the starting hill without pressing jump. Bouba left the track at 210.2 m with a forward speed of 62.4 m/s. The next landing was at 327.0 m after 1.87 s in the air. Distances follow the track centreline.

At the first fork the player held left for 303 ms. Bouba travelled a further 1.90 m sideways during the first 250 ms after release. With this approach speed, skipping that turn misses the entire row of gems before the tunnel. Both tunnel timing checks require collecting at least one of those gems.

## Loop

The 2900 m course has a boost at 1208 m and a vertical loop from 1216 to 1388 m. Each reading comes from the first simulation step at or beyond that section.

Route | Entry speed (m/s) | Inverted speed (m/s) | Exit speed (m/s) | Loop time (s)
--- | ---: | ---: | ---: | ---:
right | 78.16 | 52.79 | 63.25 | 2.77
left | 77.83 | 39.17 | 48.12 | 3.44
weave | 77.37 | 38.49 | 50.53 | 3.45
harvest | 77.37 | 38.49 | 50.53 | 3.45
race | 78.16 | 52.79 | 63.25 | 2.77

## Spring slalom

The right landing lane has paired crate stacks at 1110 and 1166 m. The openings shift 2.14 m to the right. Both the right and racing routes fit through without dashing. The release sweep for the spring landing ends at 1104 m. Continuing the same sweep to 1208 m tests both openings and contact on the loop approach. The optional precision line has a 159 ms release window. A dash breaks either side of either wall.

## Final flight and ribbon

The left route took off automatically at 2440.2 m at 76.2 m/s, collected a friend near the apex and landed at 2653.1 m. The flight lasted 4.38 simulation seconds.

The right route adds a left steering correction before the ramp. Both summit checks require the airborne friend and all 16 gems across the two rows on either side of the apex.

On the right route, holding D at 2687 m for 848 ms guided Bouba onto the narrow ribbon. The release window was 174 ms for the ribbon friend. On the full-collection harvest line the window was 182 ms to collect both that friend and the one on the run-out. The level remains finishable on the wide left lane.

## Flight alignment

Each row lists the route that collected every gem in that row. The largest vertical offset compares the centre of Bouba to the gem's nominal height at the first simulation step at or beyond its distance marker.

Gem row | Route | Distance (m) | Collected | Largest vertical offset (m)
--- | --- | ---: | ---: | ---:
dive | left | 70–130 | 7/7 | 0.19
launch | left | 216–304 | 10/10 | 0.14
hop | left | 427–463 | 7/7 | 0.31
bounce | right | 1028–1064 | 7/7 | 0.19
gold | left | 1533–1603 | 11/11 | 0.27
skip | right | 1561–1591 | 6/6 | 0.38
final | left | 2040–2088 | 9/9 | 0.39
summit | right | 2460–2518 | 8/8 | 0.19
diveHome | right | 2544–2606 | 8/8 | 0.87

## Timing

Each sweep moves a key press by one simulation tick at a time (7.58 ms). A fixed combo moves all of its presses together. Release tests vary the duration of a steering hold. Unrelated key timings stay fixed, including any later steering corrections. Success requires clearing the local challenge or claiming the indicated reward without falling.

Challenge | Practice cue | Tested delay (ms) | Latest press after cue (ms) | Successful width (ms) | Pass if omitted?
--- | --- | ---: | ---: | ---: | ---
Opening jump | Jump! | 227 | 402 | 553 | no
Dash through orchard crates | Dash! | 242 | 500 | 432 | no
Turn toward Kiki | Squeeze left   ·   Kiki on the right | 235 | 583 | 553 | no
Release for the side-crate friend | Squeeze left   ·   Kiki on the right | 879 | 962 | 295 | no
Release for Kiki and friend | Squeeze left   ·   Kiki on the right | 879 | 962 | 265 | no
Dash through side crates | Dash! | 227 | 553 | 485 | no
Turn toward the tunnel gems | Squeeze left   ·   Kiki on the right | 470 | 636 | ≥1174 | no
Release for tunnel gems | Squeeze left   ·   Kiki on the right | 773 | 970 | 303 | no
Line up the ice puck | Dash the puck onto the switch | 386 | 477 | 758 | no
Release for ice shot and friend | Dash the puck onto the switch | 712 | 750 | 144 | no
Steer onto the spring | Ice on the left   ·   Bounce right | 629 | 1091 | ≥1470 | no
Release on the spring approach | Ice on the left   ·   Bounce right | 1129 | 1311 | 250 | no
Release after the spring launch | Roll onto the spring pad | 1947 | 2053 | 500 | no
Release through both slalom openings | Roll onto the spring pad | 1947 | 1992 | 159 | no
Turn from loop to easy gap | Golden gem left   ·   Easy jump right | 356 | 1136 | 1250 | no
Right gap jump | Jump! | 242 | 417 | 326 | no
Golden gem takeoff, fixed combo | Jump! | 189 | 212 | 197 | no
Golden gem second jump | Jump again! | 250 | 386 | 303 | no
Golden gem dash | Air dash! | 227 | 455 | 1205 | no
Turn uphill toward the long jump | Double jump left   ·   Ice on the right | 773 | 1227 | 992 | no
Long jump, fixed combo | Jump! | 205 | 364 | 470 | no
Long second jump | Jump again! | 205 | 492 | 583 | no
Steer through the open bend | Steer right through the turn | 659 | 894 | 508 | no
Release after the open bend | Steer right through the turn | 1280 | 1727 | 576 | no
Dash through crates before the final flight | Dash! | 235 | 568 | 485 | no
Line up for summit gems and friend | Line up with the gems for the sky jump | 985 | 1424 | 470 | no
Release for summit gems and friend | Line up with the gems for the sky jump | 1371 | 1530 | 189 | no
Turn onto the narrow ribbon | Narrow path right   ·   Find a friend | 303 | 568 | 1008 | no
Release for the ribbon friend | Narrow path right   ·   Find a friend | 1152 | 1189 | 174 | no
Release for both final friends | Narrow path right   ·   Find a friend | 879 | 962 | 182 | no

The cue interval measures time available to react, from the first simulation tick with that hint to the latest successful input. The width counts consecutive successful ticks around the tested line, including inputs before a cue if the move permits it. A lower bound means a sweep reached its ±1 s limit. On release tests, omission means holding the key continuously. These measurements exclude display and input latency. They test scripted runs and do not estimate human success rates.

The golden gap leaves 212 ms to react to the bright takeoff prompt. With steering assistance off, the tightest optional release is the ice shot. The player has 477 ms to begin the turn after the cue, then a 144 ms window to release while aiming for both the switch and its friend. The spring route bypasses this shot. Completing both summit rows and steering onto the narrow ribbon also demand precise releases.

## Failure and replay checks

The idle run clears the first flight automatically, then falls at the opening jump. Missing the crate dash rewinds to the first checkpoint and discards unbanked pickups. The previously earned golden gem adds 100 to the right route without revisiting its platform.

An earlier version let the player double jump from the easy road straight to the golden gem without dashing. After raising the landing and checking collection height, zero of 1411 tested crossover timings collected it. The tested line presses jump near the lip, jumps again 621 ms later and dashes 235 ms after that.
