import { lookup } from './ground.js'

// Frostpeak Express runs from the gondola station to the festival square.
export const LENGTH = 6000
export const TARGET = 70
export const FRIENDS = 9
export const CHECKPOINTS = [
  465, 764, 1180, 1630, 2202, 2452, 2810, 3000, 3504, 3672, 4150, 4540, 5020, 5180, 5472, 5570,
]
export const FORKS = [
  { start: 1830, end: 2180 },
  { start: 3060, end: 3460 },
  { start: 3740, end: 4050 },
]
export const RAILS = [
  [127, 209],
  [402, 739],
  [830, 927],
  [1610, 1730],
  [2100, 2157],
  [2180, 2415],
  [2728, 2776],
  [2846, 3012],
  [3092, 3148],
  [3472, 3698],
  [4050, 4160],
  [5020, 5150],
  [5192, 5350],
  [5560, 5630],
  [5820, 5954],
]
export const guarded = (s) => RAILS.some(([a, b]) => s >= a && s <= b)
export const BOOSTS = [
  { start: 250, end: 276, x: 0, width: 11 },
  { start: 1002, end: 1034, x: 16, width: 6, speed: 94 },
  { start: 1230, end: 1260, x: -20, width: 6, speed: 93 },
  { start: 1530, end: 1560, x: 12, width: 6, speed: 94 },
  { start: 4240, end: 4274, x: -18, width: 6, speed: 94 },
  { start: 4460, end: 4494, x: 5, width: 6, speed: 94 },
  { start: 4810, end: 4844, x: 18, width: 6, speed: 94 },
  { start: 4974, end: 5000, x: -12, width: 6, speed: 94 },
  { start: 1902, end: 1922, x: 5, width: 4 },
  { start: 2418, end: 2442, x: 0, width: 13 },
  { start: 174, end: 194, x: -3.8, width: 3 },
  { start: 3530, end: 3554, x: 4.7, width: 4 },
  { start: 3795, end: 3818, x: 5.6, width: 8.6, speed: 79 },
  { start: 5484, end: 5510, x: 0, width: 10 },
  { start: 5580, end: 5602, x: 0, width: 14 },
]
export function spread(s) {
  return Math.max(
    ...fields.map(([start, end]) => fade(s, start, start + 130) * (1 - fade(s, end - 130, end))),
  )
}
const fields = [
  [830, 1730],
  [4050, 5150],
]
const fade = (s, a, b) => {
  const t = Math.max(0, Math.min(1, (s - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
export function routeAt(s, x, previous = 0) {
  for (const { start, end } of FORKS)
    if (s >= start && s < end) return (s > start + 6 && previous) || (x > 0 ? 1 : -1)
  return 0
}
export const ROADS = []
function piste(start, end, surface = 'ice', half = 8) {
  ROADS.push({
    id: 'slope' + start,
    start,
    end,
    surface,
    sample(s) {
      // Flared catch aprons under the ski jumps.
      const scoop =
        start === 402 || start === 2728 || start === 5820
          ? 1 - fade(s, start, start + (start === 402 ? 38 : 88))
          : 0
      return { left: -half - scoop * 5, right: half + scoop * 5, y: -(start === 402 ? 5 : 3.4) * scoop }
    },
  })
}
function downhill(i) {
  const [start, end] = fields[i]
  ROADS.push({
    id: 'slope' + start,
    start,
    end,
    wide: true,
    surface: 'ice',
    sample(s) {
      const half = 8 + 24 * spread(s)
      return { left: -half, right: half, y: 0 }
    },
  })
}
function lane(index, side, ranges, options = {}) {
  const fork = FORKS[index]
  for (const [start, end, surface = 'ice'] of ranges) {
    ROADS.push({
      id: (side < 0 ? 'L' : 'R') + start,
      start,
      end,
      surface,
      ribbon: options.ribbon,
      // Protect the inside lip only on the two signed banked turns.
      innerGuard: index < 2,
      sample(s) {
        const open = fade(s, fork.start, fork.start + 62) * (1 - fade(s, fork.end - 62, fork.end))
        const x = side * (4 + 1.6 * open)
        const narrow = options.ribbon ? fade(s, 3780, 3830) * (1 - fade(s, 3940, 4000)) : 0
        const half = 4 + 0.39 * open - 2.6 * narrow + (options.lake ? 1.12 * open : 0)
        const y = options.gold
          ? 3.5 * fade(s, 3060, 3160) + 1.4 * fade(s, 3200, 3298.5) - 4.9 * fade(s, 3370, 3460)
          : 0
        const apron = options.lake && s >= 3960 ? 1 - fade(s, 3960, 4015) : 0
        return { left: x - half, right: x + half + 4 * apron, y: y - 3.6 * apron }
      },
    })
  }
}
piste(-20, 75, 'grass')
piste(75, 239)
piste(239, 312)
piste(402, 561)
piste(561, 758)
piste(758, 830, 'grass')
downhill(0)
piste(1730, 1830, 'grass')
lane(0, -1, [
  [1830, 1970, 'grass'],
  [1996, 2180],
])
lane(0, 1, [[1830, 2180]])
piste(2180, 2350)
piste(2350, 2460)
piste(2460, 2550)
piste(2728, 2880)
piste(2880, 3060)
lane(1, -1, [[3060, 3460]])
lane(
  1,
  1,
  [
    [3060, 3200, 'grass'],
    [3298.5, 3460, 'grass'],
  ],
  { gold: true },
)
piste(3460, 3630)
piste(3630, 3740)
lane(2, -1, [[3740, 4050, 'grass']], { ribbon: true })
lane(
  2,
  1,
  [
    [3740, 3830],
    [3960, 4050],
  ],
  { lake: true },
)
downhill(1)
piste(5150, 5360)
piste(5360, 5460)
piste(5460, 5630, 'grass')
piste(5820, 5964)
piste(5964, LENGTH + 28, 'grass')
export const groundAt = lookup(ROADS)

// A skilled skier can carve around all of the offset stacks. Solid rows
// across the piste require a dash. The red and green wrapping breaks apart.
// Both routes rejoin before the banked ravine. The right-hand gem trail
// leads into a hockey shot, with the checkpoint on the approach and the
// spring's turbo strip just beyond the full-width gate.
export const OBSTACLES = [
  { id: 'puck', type: 'puck', s: 2352, x: 3, y: 0, width: 2.4, height: 0.96 },
  { id: 'button', type: 'button', s: 2398, x: 3, y: 0, width: 3.2, height: 0.2 },
  { id: 'gate', type: 'gate', s: 2412, x: 0, y: 0, width: 16, height: 4.8 },
]
for (const [s, x, width = 6.4] of [
  [578, 4.7],
  [790, -4.7],
  [1787, 4.7],
  [2088, 5.6, 8.75],
  [2312, -4.7],
  [2878, 4.7],
  [2988, -4.7],
  [3354, -5.6, 8.75],
  [3562, -4.8],
  [3665, 5.35, 5],
  [5230, 5.35, 5],
  [5330, -4.7],
  [5425, 5.35, 5],
  [5538, 0, 16],
]) {
  OBSTACLES.push({
    id: 'parcel' + s,
    type: 'wall',
    s,
    x,
    y: groundAt(s, x).y,
    width,
    height: width > 8 ? 4.8 : 3.2,
  })
}

// Each pair leaves a clean slalom slot. The open ends allow wider turns
// onto the other gem trails. Space the rows beyond one dash cooldown.
// Distance, slot centre, clear width and the two outside edges.
const SLALOM = [
  [960, 12.5, 7.6, -7, 21.3],
  [1140, 4, 7.2, -12, 18],
  [1286, -17.25, 6.4, -32, -1],
  [1430, -6, 7.4, -17, 12],
  [1580, -10.5, 7.8, -25, 8],
  [4195, -14.6, 7.6, -25, 4],
  [4350, -18.75, 7.2, -32, -1],
  [4510, 11.5, 7.2, -6, 32],
  [4640, 18, 6.4, 1, 32],
  [4800, 11.5, 7.4, -6, 25],
  [4970, -9.8, 7.8, -24, 10],
]
for (const [s, x, gap, left, right] of SLALOM) {
  for (const [edge, slot, side] of [
    [left, x - gap / 2, 'L'],
    [right, x + gap / 2, 'R'],
  ]) {
    OBSTACLES.push({
      id: 'parcel' + s + side,
      type: 'wall',
      s,
      x: (edge + slot) / 2,
      y: 0,
      slalom: true,
      width: Math.abs(edge - slot),
      height: 3.6,
    })
  }
}
OBSTACLES.sort((a, b) => a.s - b.s)

export const ITEMS = []
function item(id, type, s, x, y = groundAt(s, x).y + 1.08) {
  ITEMS.push({ id, type, s, x, y })
}
function chain(row, x, start, end, count, y) {
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1),
      s = start + t * (end - start)
    item(row + '-' + i, 'gem', s, typeof x === 'function' ? x(t) : x, Array.isArray(y) ? y[i] : y)
    Object.assign(ITEMS.at(-1), { row, index: i, count })
  }
}
chain('station', 0, 10, 46, 6)
chain('chute', -3.8, 130, 176, 7)
chain('leap', 0, 321, 390, 9, [1.1, 1.24, 1.37, 1.5, 1.63, 1.74, 1.85, 1.95, 2.05])
chain('ridge', -5, 523, 578, 7)
chain('slalom', 4.6, 763, 804, 6)
chain('chicane', (t) => 6 + 9 * fade(t, 0, 1), 902, 990, 10)
chain('edges', -16, 964, 1030, 8)
chain('cut', (t) => 15 - 18.5 * t, 1060, 1200, 12)
chain('icefall', (t) => -9 - 10 * t, 1234, 1310, 9)
chain('bowl', (t) => -19 + 18 * t, 1350, 1460, 9)
chain('bank', 21, 1190, 1282, 9)
chain('gully', 12, 1510, 1600, 10)
chain('drift', (t) => -18 + 11 * t, 1532, 1640, 9)
chain('cabin', -3.1, 1894, 1936, 7)
chain('bridge', (t) => -4.8 - 1.2 * t, 1965, 2009, 7, [1.7, 2.64, 3.3, 3.56, 3.46, 2.98, 2.1])
chain('pine', 5.5, 1862, 1922, 12)
chain('forest', 5.5, 1930, 1984, 7)
chain('needles', 5.5, 1991, 2061, 14)
chain('ravine', 4.5, 2248, 2300, 8)
chain('thrust', 0, 2470, 2514, 7)
chain('flight', 0, 2560, 2628, 9, [1.21, 1.18, 1.15, 1.11, 1.07, 1.02, 0.96, 0.91, 0.84])
chain('soar', 0, 2669, 2715, 7, [0.52, 0.47, 0.41, 0.35, 0.3, 0.25, 0.2])
chain('frost', -4, 2820, 2870, 7)
chain('gold', 5.3, 3210, 3300, 10, [6.5, 7.25, 7, 7.6, 8.6, 8.92, 8.9, 8.45, 7.63, 6.4])
chain('glacier', -5.5, 3160, 3224, 9)
chain('powder', 4.5, 3500, 3556, 8)
chain('trestle', -5.6, 3830, 3880, 7)
chain('ski', 5.6, 3836, 3956, 25, 1.12)
chain('lake', 5.6, 3963, 4008, 8, [0.36, 0.26, 0.2, 0.16, 0.16, 0.29, 0.61, 0.98])
chain('creek', (t) => -7.5 - 9.5 * t, 4140, 4230, 9)
chain('shoulder', 17, 4170, 4280, 10)
chain('carve', (t) => -17.5 - 1.6 * t * t, 4280, 4350, 7)
chain('apron', (t) => 5 + 15 * t - 4 * t * t, 4470, 4560, 9)
chain('farEdge', -24, 4440, 4540, 9)
chain('cascade', (t) => 16.5 + 2.5 * t, 4590, 4660, 9)
chain('chase', (t) => 19 - 7 * t, 4740, 4810, 7)
chain('turnIn', (t) => 9 - 17 * t, 4825, 4955, 12)
chain('chuteEnd', (t) => -9 - 1.6 * t, 4982, 5090, 9)
chain('market', (t) => -4.7 * Math.cos(t * Math.PI), 5210, 5325, 12)
chain('lights', -4.7, 5404, 5440, 6)
chain('square', 0, 5480, 5520, 6)
// The ball's free flight dips slightly below the frame as it slows.
chain(
  'skyline',
  0,
  5642,
  5811,
  21,
  Array.from({ length: 21 }, (_, i) => 1.42 - 2.1 * fade(i, 8, 20)),
)
chain('home', 0, 5925, 5970, 7)
item('friend0', 'friend', 448, -0.85)
item('friend1', 'friend', 2036, -5.5)
item('friend2', 'friend', 2646, 0, 1.33)
item('friend3', 'friend', 2976, 4.5)
item('friend4', 'friend', 3145, -5.4)
item('friend5', 'friend', 3902, -5.6)
item('friend6', 'friend', 5575, 0)
item('friend7', 'friend', 1322, -20)
item('friend8', 'friend', 4674, 19)
item('rare', 'rare', 3342, 5.6, 6.1)
item('kiki', 'kiki', 813, 4.6)
ITEMS.sort((a, b) => a.s - b.s)

export function actionCue(r) {
  if (r.done || r.respawn) return ''
  const { s, x, jumps, grounded, coyote } = r
  if (
    !r.dash &&
    !r.cooldown &&
    // At slalom speeds the skier is often braking sideways when a gate
    // comes into view. A shorter projection avoids calling for a needless
    // dash while leaving more than 350 ms to react to a blocked line.
    OBSTACLES.some(
      (o) =>
        o.type === 'wall' &&
        s >= o.s - Math.max(32, r.speed * (o.slalom ? 0.41 : 0.53)) &&
        s < o.s &&
        Math.abs(o.x - x - (r.vx * (o.s - s)) / Math.max(1, r.speed)) < o.width / 2 + r.radius,
    )
  )
    return 'Dash!'
  if (!jumps && !r.jumpBuffer && x < 0 && s >= 1943 && s <= 1970) return 'Jump!'
  if (x > 0) {
    if ((grounded || coyote) && s >= 3187 && s < 3206) return 'Jump!'
    if (jumps === 1 && s >= 3222 && s < 3267) return 'Jump again!'
    if (jumps === 2 && !r.cooldown && s > 3222 && s < 3300) return 'Air dash!'
  }
  return ''
}
export function hint(r) {
  const cue = actionCue(r)
  if (cue || r.done || r.respawn) return cue
  const s = r.s
  if (s < 74) return 'Steer gently on the ice'
  if (s < 313) return 'Stay on the spring for takeoff'
  if (s > 470 && s < 815) return 'Carve around the presents or dash'
  if (s >= 830 && s < 1340) return 'Follow the left gem trail for a friend'
  if (s >= 1650 && s < 1860) return 'Cabin jump left   ·   Forest right'
  if (s >= 1874 && s < 1970 && r.x < 0) return 'Jump across the bridge'
  if (s >= 2180 && s < 2352) return 'Dash into the puck on the right'
  if (s > 2360 && s < 2550) return 'Line up for the big air friend'
  if (s > 3000 && s < 3080) return 'Friend left   ·   Golden gem right'
  if (s > 3080 && s < 3200 && r.x > 0) return 'Jump, jump again, then dash'
  if (s > 3665 && s < 3810) return 'Narrow bridge left   ·   Ski jump right'
  if (s >= 4050 && s < 4680) return 'Carve right for a friend'
  if (s > 5120 && s < 5460) return 'Slalom through the village'
  if (s > 5460 && s < 5538) return 'Dash through the final presents'
  if (s >= 5538 && s < 5630) return 'Stay on the spring for the final flight'
  return ''
}
