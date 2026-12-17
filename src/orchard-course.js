import { lookup } from './ground.js'
// Course coordinates are metres down the trail (s), lateral metres (x),
// and height above the local grade (y). Obstacles use base y, pickups centre y.
export const LENGTH = 2900
export const TARGET = 70
export const FRIENDS = 7
export const CHECKPOINTS = [480, 872, 1390, 1840, 2310, 2686]
export const FORKS = [
  { start: 536, end: 832 },
  { start: 944, end: 1208 },
  { start: 1444, end: 1700 },
  { start: 1920, end: 2200 },
  { start: 2750, end: 2870 },
]
export const ROADS = []
export const BOOSTS = [
  { start: 724, end: 744, x: 4.1, width: 3.6 },
  { start: 1704, end: 1728, x: 3.65, width: 3.35 },
  { start: 1974, end: 1996, x: 5.35, width: 3.1 },
]

// Pick a ribbon as the two decks separate. Never reassign it in mid-air.
export function routeAt(s, x, previous = 0) {
  for (const { start, end } of FORKS) {
    if (s >= start && s < end) {
      const choice = x > (start === 2750 ? 2.1 : 0) ? 1 : -1
      return s < start + (start === 536 ? 15 : 7) ? choice : previous || choice
    }
  }
  return 0
}

function ease(s, a, b) {
  const t = Math.max(0, Math.min(1, (s - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

function main(start, end) {
  ROADS.push({
    id: 'trail' + start,
    start,
    end,
    surface: 'grass',
    sample(s) {
      // Flare the straights, meeting the narrower banked guard rails
      // and the entrances to the split lanes continuously.
      const narrow = ease(s, 498, 518) * (1 - ease(s, 2274, 2294))
      const w = 6.6 - 0.6 * narrow
      return { left: -w, right: w, y: 0 }
    },
  })
}

// Each fork starts as two touching half-width paths, opens into two islands
// and merges exactly along the centre seam. Gaps are missing patches.
function branch(index, side, height, segments) {
  const { start, end } = FORKS[index]
  function sample(s) {
    const split = ease(s, start, start + 40) * (1 - ease(s, end - 40, end))
    const x = side * (3 + 2 * split)
    const shelf = index === 3 && side === -1 ? ease(s, 1956, 1995) * (1 - ease(s, 2128, 2168)) : 0
    const half = 3 + ((side === 1 && index >= 2) || index === 1 ? 1.18 : 0.35) * split - 0.94 * shelf
    return { left: x - half + 0.94 * shelf, right: x + half + 0.94 * shelf, y: height(s) }
  }
  for (const [a, b, surface = 'grass'] of segments) {
    ROADS.push({ id: (side < 0 ? 'L' : 'R') + a, start: a, end: b, surface, sample })
  }
}

main(-20, 78)
main(78, 141)
main(141, 210)
// The receiving slope flares and dips beneath the nominal flight arc, so
// early takeoffs can still catch it and pump into the following valley.
ROADS.push({
  id: 'scoop',
  start: 268,
  end: 385,
  surface: 'grass',
  sample(s) {
    const reach = 1 - ease(s, 268, 318)
    return { left: -6.6 - 4 * reach, right: 6.6 + 4 * reach, y: -8 * reach }
  },
})
main(385, 428)
main(448, 536)
branch(0, -1, () => 0, [
  [536, 708],
  [708, 768, 'sticky'],
  [768, 832],
])
branch(0, 1, (s) => 2.8 * (ease(s, 588, 654) - ease(s, 724, 824)), [[536, 832]])
main(832, 944)
branch(1, -1, () => 0, [
  [944, 976],
  [976, 1192, 'ice'],
  [1192, 1208],
])
branch(1, 1, (s) => 3 * (ease(s, 1028, 1060) - ease(s, 1136, 1208)), [
  [944, 1012],
  [1012, 1028, 'soft'],
  [1060, 1208],
])
main(1208, 1216)
main(1216, 1388)
main(1388, 1444)
// Landing sits above the apex of a double jump from the low road. The rise
// across the gap itself is only 1.6m, so the intended approach stays viable.
const HIGH = 3.8
branch(
  2,
  -1,
  (s) => HIGH * ease(s, 1444, 1510) + 1.6 * ease(s, 1524, 1610) - (HIGH + 1.6) * ease(s, 1646, 1700),
  [
    [1444, 1524],
    [1612, 1700],
  ],
)
branch(2, 1, () => 0, [
  [1444, 1564],
  [1584, 1700],
])
main(1700, 1920)
branch(3, -1, (s) => 1.8 * (ease(s, 1952, 2012) + ease(s, 2040, 2092)) - 3.6 * ease(s, 2132, 2200), [
  [1920, 1956],
  [1956, 2004, 'sticky'],
  [2004, 2040],
  [2092, 2200],
])
branch(3, 1, () => 0, [
  [1920, 1964],
  [1964, 2136, 'ice'],
  [2136, 2200],
])
main(2200, 2320)
main(2320, 2440)
ROADS.push({
  id: 'runout',
  start: 2622,
  end: 2742,
  surface: 'grass',
  sample(s) {
    const lip = 1 - ease(s, 2622, 2678)
    return { left: -6.6 - 2 * lip, right: 6.6 + 2 * lip, y: -5 * lip }
  },
})
main(2742, 2750)
// A rail-free ribbon branches off above the last straight. The safe
// lane stays broad and flat so taking this optional risk is deliberate.
for (const right of [false, true])
  ROADS.push({
    id: right ? 'R2750' : 'L2750',
    start: 2750,
    end: 2870,
    surface: 'grass',
    sample(s) {
      const t = ease(s, 2750, 2785) * (1 - ease(s, 2835, 2870))
      return right
        ? { left: 2.1 + 2.25 * t, right: 6.6 + 0.55 * t, y: 1.75 * t }
        : { left: -6.6, right: 2.1 - 0.85 * t, y: 0 }
    },
  })
main(2870, LENGTH + 28)

export const groundAt = lookup(ROADS)

export const OBSTACLES = []
function obstacle(type, s, x, width, height, id = type) {
  OBSTACLES.push({ id, type, s, x, width, height, y: groundAt(s, x).y })
}
obstacle('wall', 510, 0, 13.2, 4.8, 'orchardWall')
obstacle('squeeze', 672, -5, 6.7, 3.6)
obstacle('wall', 672, 5, 6.7, 4.8)
obstacle('puck', 1032, -5, 1.7, 0.83)
obstacle('button', 1108, -5, 2.8, 0.2)
obstacle('gate', 1132, -5, 6.7, 4.8)
// The landing road curves out from under the spring. Follow that arc
// through two offset openings, or dash through a stack to correct a miss.
function slalom(s, opening, gap, index) {
  const { left, right } = groundAt(s, opening)
  for (const [a, b, side] of [
    [left, opening - gap / 2, 'L'],
    [opening + gap / 2, right, 'R'],
  ]) {
    obstacle('wall', s, (a + b) / 2, b - a, 3.2, 'orchardSlalom' + index + side)
    OBSTACLES.at(-1).opening = opening
  }
}
slalom(1110, 4, 4.36, 1)
slalom(1166, 6.14, 4.3, 2)
obstacle('wall', 2260, 0, 12, 4.8, 'finishWall')

export const ITEMS = []
function item(id, type, s, x, y = groundAt(s, x).y + 1.08) {
  ITEMS.push({ id, type, s, x, y })
}

// Gems are laid out in short lines. Airborne rows are sampled along successful flights.
function row(id, x, start, end, count, y) {
  for (let i = 0; i < count; i++) {
    const s = start + ((end - start) * i) / (count - 1)
    item(id + '-' + i, 'gem', s, Array.isArray(x) ? x[i] : x, Array.isArray(y) ? y[i] : y)
    Object.assign(ITEMS.at(-1), { row: id, index: i, count })
  }
}
row('grove', 0, 8, 36, 6)
row('dive', 0, 70, 130, 7, [3.0, 4.0, 4.7, 4.8, 4.3, 3.4, 2.1])
row('launch', 0, 216, 304, 10, [1, 1.05, 1.12, 1.08, 0.96, 0.85, 0.77, 0.77, 0.96, 1.13])
row('hop', 0, 427, 463, 7, [1.72, 2.63, 3.17, 3.4, 3.33, 2.92, 2.16])
row('canopy', -5.3, 590, 630, 6)
// The non-friend routes carry dense scoring lines through the squeeze,
// two slalom openings, low jump, bank and finish run-out.
row(
  'nectar',
  [
    -5.34, -5.57, -5.98, -6.45, -6.72, -6.47, -5.85, -5.08, -4.43, -4.08, -3.93, -3.86, -3.84, -3.85, -3.9,
    -4,
  ],
  684,
  772,
  16,
)
row('ridge', 5.3, 590, 630, 6)
row('bank', -4.1, 862, 904, 6)
row('shot', -5, 1042, 1077, 6)
row('bounce', [5.8, 5.7, 5.3, 4.7, 4, 3.4, 2.9], 1028, 1064, 7, [3.1, 4.5, 5.6, 6.3, 6.55, 6.3, 5.65])
row(
  'thread',
  Array.from({ length: 16 }, (_, i) => 4 + 2.14 * ease(i, 5, 14)),
  1090,
  1170,
  16,
)
row('inversion', 0.65, 1250, 1300, 6)
row('gold', -4.85, 1533, 1603, 11, [6.2, 7, 7.3, 7, 6.7, 8, 8.6, 8.8, 8.8, 8.6, 8.1])
row('skip', [4.55, 4.8, 5.15, 5.65, 6.15, 6.75], 1561, 1591, 6, [1.8, 2.65, 3, 2.7, 1.9, 1.15])
row(
  'orchardRush',
  [7.06, 7.18, 7.15, 7, 6.81, 6.48, 6.03, 5.48, 4.76, 4.07, 3.44, 2.95, 2.63, 2.5],
  1600,
  1677,
  14,
)
row('spiral', 4.6, 1740, 1785, 6)
row('final', -5.2, 2040, 2088, 9, [4.2, 5.1, 5.5, 5.55, 5.6, 6.65, 7.4, 7.7, 7.65])
row('skate', [4.5, 4.6, 4.75, 4.9, 5.15, 5.4, 5.8], 2036, 2084, 7)
row(
  'iceFlow',
  Array.from({ length: 15 }, (_, i) => 5.55 - 0.9 * Math.sin((i * Math.PI) / 14)),
  1944,
  2024,
  15,
)
row('home', [-0.5, -1.2, -2, -2.95, -3.8, -4.4, -4.65], 2250, 2292, 7)
item('friend0', 'friend', 372, 0)
item('kiki', 'kiki', 576, 4.85)
item('friend1', 'friend', 692, 4.05)
item('friend2', 'friend', 2885, 3.35)
item('friend3', 'friend', 1176, -5.9)
item('rare', 'rare', 1644, -5, HIGH + 3)
item('friend4', 'friend', 2128, -5)
item('friend5', 'friend', 2531, 0, 2.95)
item('friend6', 'friend', 2810, 5.75)
row('lift', [-3, -2.7, -2.4, -2.1, -1.8, -1.5], 2380, 2420, 6)
row('summit', 0, 2460, 2518, 8, [1.45, 1.5, 1.65, 1.75, 1.93, 2.1, 2.36, 2.69])
row('diveHome', 0, 2544, 2606, 8, [2.97, 2.8, 2.6, 2.4, 2.22, 2.12, 2, 1.84])
row('silk', 5.75, 2776, 2802, 5)
row('victory', -2, 2770, 2865, 18)
ITEMS.sort((a, b) => a.s - b.s)

export function hint(run) {
  const { s, x, puck, rare, grounded, jumps } = run
  if (run.done || run.respawn) return ''
  const prompt = actionCue(run)
  if (prompt) return prompt
  if (s < 76) return 'Steer to follow the gems'
  if (s >= 106 && s < 211) return 'Auto launch   ·   Just keep rolling!'
  if (s >= 211 && s < 307) return 'Follow the gems'
  if (s > 308 && s < 358) return 'Roll into a friend to grow'
  if (s > 368 && s < 428 && grounded) return 'Jump across the gap'
  if ((s > 450 && s < 510 && !run.dash) || (s > 2195 && s < 2260)) return 'Dash through the crates'
  if (s >= 480 && s < 564) return 'Squeeze left   ·   Kiki on the right'
  if (s > 564 && s < 672) {
    return x < 0 ? 'Roll through the low tunnel' : 'Dash through the crates!'
  }
  if (s > 692 && s < 760 && x < 0) return 'Dash through the sticky patch'
  if (s > 860 && s < 946) return 'Ice on the left   ·   Bounce right'
  if (s >= 946 && s < 1032 && x < 0) return 'Dash the puck onto the switch'
  if (s >= 946 && s < 1012 && x >= 0) return 'Roll onto the spring pad'
  if (s > 1030 && s < 1110 && x > 0) return 'Aim left of centre between the crates'
  if (s >= 1110 && s < 1166 && x > 0) return 'Follow the opening to the right'
  if (s >= 1032 && s < 1124 && x < 0 && puck.pressed) return 'Gate open!'
  if (s > 1152 && s < 1216) return 'Roll over the red boost strip'
  if (s > 1388 && s < 1464)
    return rare ? 'High road left   ·   Easy jump right' : 'Golden gem left   ·   Easy jump right'
  if (s > 1464 && s < 1612 && x < 0) {
    if (jumps === 1) return 'Jump again as you fall, then dash'
    if (jumps === 2) return run.cooldown ? '' : 'Air dash!'
    return 'Jump at the edge, jump again, dash'
  }
  if (s > 1500 && s < 1564 && x >= 0 && grounded) return 'Jump across the gap'
  if (s > 1740 && s < 1936) return 'Double jump left   ·   Ice on the right'
  if (s > 2140 && s < 2210 && x < 0) return 'Steer right through the turn'
  if (s > 1968 && s < 2072 && x < 0)
    return jumps === 1 ? 'Wait for the second jump' : jumps ? '' : 'Jump twice to reach your friend'
  if (s > 2665 && s < 2760) return 'Narrow path right   ·   Find a friend'
  if (s > 2310 && s < 2440) return 'Line up with the gems for the sky jump'
  return ''
}

// Each action has an advance route hint and a short, brighter execution cue.
// The golden takeoff deliberately allows less reaction time than ordinary ones.
export function actionCue(run) {
  const { s, x, grounded, jumps, dash } = run
  if (run.done || run.respawn) return ''
  if (grounded && s >= 406.65 && s <= 428) return 'Jump!'
  if (
    !dash &&
    !run.cooldown &&
    OBSTACLES.some(
      (o) =>
        o.type === 'wall' &&
        o.opening == null &&
        s >= o.s - (o.id === 'wall' ? 33.4 : 31.4) &&
        s < o.s &&
        Math.abs(x - o.x) < o.width / 2 + run.radius,
    )
  )
    return 'Dash!'
  if (grounded && x >= 0 && s >= 1542.6 && s <= 1564) return 'Jump!'
  if (x >= 0) return ''
  if ((grounded || run.coyote) && s >= 1516.5 && s <= 1528.4) return 'Jump!'
  if (jumps === 1 && s >= 1546.4 && s <= 1568) return 'Jump again!'
  if (jumps === 2 && !run.cooldown && s > 1544 && s < 1612) return 'Air dash!'
  if (grounded && s >= 2022.8 && s <= 2040) return 'Jump!'
  if (jumps === 1 && s >= 2050.8 && s < 2076) return 'Jump again!'
  return ''
}
export const RAILS = [
  [630, 919],
  [1184, 1402],
  [1656, 1910],
  [2104, 2148],
]
export const guarded = (s) => RAILS.some(([a, b]) => s >= a && s <= b)
