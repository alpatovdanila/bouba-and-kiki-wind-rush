# Toybox Twist and Buttercup Acres

Run `node review/new-levels.mjs` to print the report or add `--write` to regenerate this file. The script replays [keyboard inputs](../tests/extra-controls.js) from empty saves using the game’s 132 Hz solver.

## Full runs

All ten runs finished without falling. In the 250 ms runs, a new practice prompt schedules a jump or dash 33 ticks later. Duplicate prompts are ignored while a tap is pending. The same distance markers control steering in both modes. L, C and R denote the fork choices in order.

Course | Script | Input | Forks | Seconds | Gems | Friends | Hens | Race points | Gold | Score | Progress | Steers | Jumps + doubles | Dashes
--- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | ---
Toybox Twist | twist | Markers | L → R | 70.07 | 212 | 8/8 | 0 | 0 | No | 612 | 82% | 10 | 0 + 0 | 4
Toybox Twist | twist | 250 ms | L → R | 69.96 | 212 | 8/8 | 0 | 0 | No | 612 | 82% | 10 | 0 + 0 | 4
Toybox Twist | express | Markers | C → C | 70.22 | 176 | 2/8 | 0 | 0 | Yes | 376 | 47% | 6 | 1 + 1 | 4
Toybox Twist | express | 250 ms | C → C | 69.58 | 190 | 3/8 | 0 | 0 | Yes | 440 | 56% | 6 | 1 + 1 | 4
Toybox Twist | reverse | Markers | R → L | 68.64 | 146 | 5/8 | 0 | 50 | No | 446 | 56% | 9 | 0 + 0 | 8
Toybox Twist | reverse | 250 ms | R → L | 69.00 | 141 | 5/8 | 0 | 50 | No | 441 | 56% | 9 | 0 + 0 | 8
Buttercup Acres | barn | Markers | L → R → L | 67.64 | 157 | 8/8 | 3 | 0 | No | 707 | 82% | 10 | 9 + 1 | 10
Buttercup Acres | barn | 250 ms | L → R → L | 67.64 | 157 | 8/8 | 3 | 0 | No | 707 | 82% | 10 | 9 + 1 | 10
Buttercup Acres | pasture | Markers | R → L → R | 68.23 | 132 | 2/8 | 28 | 0 | Yes | 1732 | 47% | 9 | 7 + 1 | 13
Buttercup Acres | pasture | 250 ms | R → L → R | 68.23 | 132 | 2/8 | 28 | 0 | Yes | 1732 | 47% | 9 | 7 + 1 | 13

A gem gives 1 point, each friend and hen gives 50, gold gives 100, and a race win gives 25. Full completion requires 70 ordinary gems in one run, all friends and gold. Hens and races add points independently. The 100% checks passed in both orders with marker and prompt inputs. Pair twist with express, and barn with pasture.

## Air time

These samples use the marker runs. Flight begins on the first ungrounded tick and ends when contact resumes. The probe selects the longest flight over 0.2 s beginning within 5 m of each expected launch. Travel uses distance along the course. Peak is the height of Bouba’s feet above the course reference, including any raised deck.

Script | Flight | Takeoff (m) | Landing (m) | Travel (m) | Seconds | Peak (m)
--- | --- | --- | --- | --- | --- | ---
express | Toybox gold | 1157.1 | 1272.9 | 115.7 | 1.356 | 4.78
twist | Crossover | 2214.5 | 2337.2 | 122.7 | 1.705 | 5.56
twist | Last loop approach | 2920.3 | 2971.9 | 51.7 | 0.659 | 3.40
barn | Hayloft | 595.9 | 636.4 | 40.5 | 0.674 | 3.70
pasture | Horse lane gold | 1926.3 | 2015.2 | 88.9 | 1.386 | 4.59
barn | Wheat launch | 2646.0 | 2743.5 | 97.5 | 1.621 | 14.90
barn | Pond jump | 3206.3 | 3258.1 | 51.8 | 0.750 | 2.42
pasture | Corral hurdle | 3166.0 | 3210.7 | 44.7 | 0.750 | 2.43
barn | Final rise | 4121.8 | 4173.9 | 52.1 | 0.795 | 3.59

## Timing windows

Each trial shifts one press, a pair of jumps together, or a steering release in the recorded marker run. All other inputs stay on their recorded ticks. Offset zero is the scripted press. Release rows give the total hold in ticks. Each window counts every consecutive successful tick around the scripted input up to the first failure on either side.

Script | Local objective | Marker (m) | Ticks | Width | Last press after cue
--- | --- | --- | --- | --- | ---
express | Toybox gold, paired jumps | 1156 + 1196 | -46…+31 | 591 ms | 508 ms
express | Toybox gold, second jump | 1196 | -36…+19 | 424 ms | 371 ms
twist | Crossover, press right for all 11 gems | 2170 | -14…+21 | 273 ms | —
twist | First open spiral, steer right | 3910 | -157…+100 | 1955 ms | —
twist | First spiral, all nine gems and at least ten chase gems | 3910 | 0…+13 | 106 ms | —
twist | Second open spiral, steer right | 4410 | -81…+101 | 1386 ms | —
twist | Second spiral, all ten inside gems | 4410 | -43…+13 | 432 ms | —
twist | Final toy blocks, dash | 4667 | -35…+16 | 394 ms | 432 ms
barn | Tractor fence, jump | 1744.9 | -54…+16 | 538 ms | 371 ms
pasture | Horse lane gold, paired jumps | 1925.67 + 1958.34 | -21…+16 | 288 ms | 371 ms
pasture | Horse lane gold, second jump | 1958.34 | -25…+22 | 364 ms | 417 ms
barn | Tractor lane, all eight tyre gems | 1925.6 + 1952.8 | -13…+20 | 258 ms | 402 ms
barn | Pond, jump and friend | 3205.7 | -19…+36 | 424 ms | 523 ms
barn | Pond, friend and all seven gems | 3205.7 | -13…+36 | 379 ms | 523 ms
barn | Wheat, release right for seven soaring gems | 2370 | 287–307 held | 159 ms | —
pasture | Corral, release right for all 22 hens | 3204 | 16–33 held | 136 ms | —
barn | Final farm crates, dash | 4229.4 | -22…+39 | 470 ms | 545 ms

The last press is measured from the first practice cue for that action. For paired jumps the deadline applies to the first jump. These are local input windows. They exclude screen, device and human latency. A narrow window rewards precise execution even when there is time to anticipate a move.

## Failure checks

Omitting the corresponding input caused a fall on each marker run. The first impacts or falls occurred at the following locations.

- First open spiral at 3990.30 m
- Second open spiral at 4489.36 m
- Tractor fence at 1758.66 m
- Pond gap at 3248.36 m

The 3640–4640 m Toybox spiral took 12.97 seconds. Forward speed ranged from 62.15 to 92.40 m/s.
