import { lookup } from './ground.js'

// Three parallel strips feed two braids wound in opposite directions.
// Coordinates are local to the strip throughout each over/under crossing.
export const LENGTH = 4750
export const TARGET = 70
export const FRIENDS = 8
export const CHECKPOINTS = [140, 385, 549, 1334, 1530, 1772, 1995, 2180, 2912, 3120, 3357, 3570, 4130, 4644]
export const FORKS = [
  { start: 660, end: 1320 },
  { start: 2340, end: 2900 },
]
// The gem trails turn inward before each opening in the parking spiral.
export const OPEN_ARCS = [3950, 4450]
export const SKYWAY = { paint: 2200, lip: 2214, landing: 2306 }
// Leave space to steer on the straights. Keep the high-load curves protected
// through the inversions and hairpin, with a recovery rail between the arcs.
export const RAILS = [
  [161, 557],
  [655, 1757],
  [1791, 2902],
  [2934, OPEN_ARCS[0]],
  [OPEN_ARCS[0] + 80, OPEN_ARCS[1]],
  [OPEN_ARCS[1] + 80, 4650],
]
export const railHeight = (s) => {
  const span = RAILS.find(([a, b]) => s >= a && s <= b)
  if (!span) return 0
  const t = Math.min(1, (s - span[0]) / 8, (span[1] - s) / 8)
  return t * t * (3 - 2 * t)
}
export const guarded = (s) => railHeight(s) > 0.3
export const BOOSTS = [
  [80, 102, 0, 9, 73],
  [180, 196, 0, 21.6, 81],
  [711, 733, -7.2, 6, 85],
  [726, 748, 0, 6, 91],
  [741, 763, 7.2, 6, 85],
  [1070, 1092, 7.2, 6, 85],
  [1080, 1102, 0, 6, 91],
  [1090, 1112, -7.2, 6, 85],
  [1560, 1576, 0, 21.6, 81],
  [1798, 1814, 0, 21.6, 81],
  // The booster triggers at the end of the arrow strip. Releasing it
  // at the lip keeps a checkpoint restart fast enough for the full gap.
  [SKYWAY.lip - 0.55, SKYWAY.lip, 0, 21.6, 72],
  [2372, 2394, 7.2, 6, 85],
  [2380, 2402, 0, 6, 91],
  [2388, 2410, -7.2, 6, 85],
  [2640, 2662, 7.2, 6, 85],
  [2650, 2672, 0, 6, 91],
  [2660, 2682, -7.2, 6, 85],
  [3154, 3170, 0, 21.6, 81],
  [3730, 3752, 0, 16, 82],
  [3940, 3960, -2, 14, 85],
  [4290, 4312, -2, 14, 85],
  [4650, 4672, 0, 12, 84],
].map(([start, end, x, width, speed]) => ({ start, end, x, width, speed }))
export function routeAt(s, x, previous = 0) {
  for (const { start, end } of FORKS)
    if (s >= start && s < end) return (s > start + 4 && previous) || (Math.abs(x) < 3.6 ? 2 : Math.sign(x))
  return 0
}
export const ROADS = []
function strip(id, start, end, x = 0, half = 10.8) {
  ROADS.push({
    id,
    start,
    end,
    surface: 'plastic',
    sample: () => ({ left: x - half, right: x + half, y: 0 }),
  })
}
let last = -20
FORKS.forEach(({ start, end }, i) => {
  if (i === 1) {
    strip('launch', last, SKYWAY.lip)
    strip('landing', SKYWAY.landing, start)
  } else strip('deck' + i, last, start)
  for (const [name, x] of [
    ['L', -7.2],
    ['C', 0],
    ['R', 7.2],
  ])
    strip(name + (i + 1), start, end, x, 3.6)
  last = end
})
strip('deck2', last, LENGTH + 28)
export const groundAt = lookup(ROADS)
export const OBSTACLES = [
  [135, 7.4, 6],
  [533, 6, 6],
  [861, 0, 7.2],
  [1016, -7.2, 7.2],
  [1195, 7.2, 7.2],
  [1440, 5, 7.2],
  [2065, -7.2, 6],
  [2470, 7.2, 7.2],
  [2765, 0, 7.2],
  [2775, -7.2, 7.2],
  [3040, 6.6, 7.2],
  // Leave 5.4 m for a clean pass on the bank, or break either stack.
  [3480, -8.1, 5.4],
  [3480, 5.4, 10.8, 'R'],
  [4680, 0, 21.6],
].map(([s, x, width, suffix = '']) => ({
  id: 'block' + s + suffix,
  type: 'wall',
  s,
  x,
  y: 0,
  width,
  height: 3.3,
}))
export const ITEMS = []
function item(id, type, s, x, y = 1.08) {
  ITEMS.push({ id, type, s, x, y })
}
function chain(row, x, start, end, count = 8, heights) {
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1),
      s = start + t * (end - start)
    item(row + '-' + i, 'gem', s, typeof x === 'function' ? x(t) : x, heights?.[i])
    Object.assign(ITEMS.at(-1), { row, index: i, count })
  }
}
chain('ignition', 0, 14, 65)
chain('accelerator', 0, 111, 160)
chain('orbit', (t) => 2.8 - 7.3 * t * t, 237, 304, 10)
chain('swerve', -8.3, 436, 493)
chain('switch', (t) => -5.8 - 1.6 * t, 696, 769, 10)
chain('twirl', -8.6, 839, 913, 10)
chain('zip', 0, 751, 829, 10)
// The racing strings trace the open strip beside each red brake pad.
chain('comet', (t) => 5.45 + 1.15 * (1 - t) ** 3, 802, 877, 10)
chain('infield', (t) => 7.6 + 1.35 * Math.sin((t * Math.PI) / 2), 939, 1020, 10)
chain('pocket', 0, 1010, 1096, 10)
chain('climb', 0, 1158, 1220, 8, [1.34, 2.4, 3.16, 3.5, 3.58, 4.24, 5.08, 5.78])
chain('pop', (t) => -5.6 - t, 1085, 1152, 10)
chain('hook', -8.3, 1392, 1447)
chain('crown', (t) => -8.6 + 6.6 * t, 1620, 1700, 10)
chain('twins', (t) => 8.1 - 0.7 * t, 1854, 1920, 10)
// Pickups follow the roller's free arc, which rises above the centreline
// as a large Bouba unloads on the ramp. Ease sideways into the right braid.
chain(
  'soar',
  (t) => -5.95 + 12.52 * (t - 0.073 * Math.sin(2 * Math.PI * t)),
  2220,
  2302,
  11,
  Array.from({ length: 11 }, (_, i) => 1.62 + i * 0.474),
)
// A lower string follows the shorter arc from a checkpoint restart.
chain('glide', (t) => 1.83 + 0.47 * t, 2232, 2289, 8, Array(8).fill(1.33))
chain('railway', 7.2, 2353, 2410)
chain('racer', 0, 2390, 2466, 10)
chain('train', (t) => -9 + 3.7 * t * t * (3 - 2 * t), 2463, 2530, 10)
chain('windup', 8.4, 2468, 2542, 10)
chain('cable', 0, 2550, 2620, 10)
chain('vault', 0, 2476, 2542, 14)
chain('vaultRise', 0, 2628, 2698, 15)
chain('vaultExit', 0, 2704, 2752, 11)
chain('curl', (t) => -6.1 - 2.6 * Math.sin(t * 2.35), 2557, 2630, 10)
chain('spring', 6.3, 2640, 2710, 10)
chain('drift', (t) => 0.3 - 9 * t, 2976, 3022, 10)
chain('lastOrbit', (t) => -5 + 10.5 * t, 3220, 3290, 10)
chain('keyhole', (t) => -2.7 + 8.6 * (1 - t) ** 1.64, 3398, 3476, 10)
chain('plunge', (t) => 2.3 - 1.1 * t, 3766, 3850, 10)
chain('spiral', (t) => -8.65 + 4.4 * t * t, 3888, 3960, 9)
chain('chase', (t) => 0.46 + 3.1 * Math.sin(t * 3.7) - 0.93 * t, 4010, 4115, 12)
chain('rim', -8.65, 4260, 4364, 12)
chain('inside', (t) => -8.3 + 4.38 * t * t, 4380, 4470, 10)
chain('exit', (t) => -0.6 - 7.5 * t ** 1.4, 4520, 4590)
chain('flag', (t) => -2.4 + 2.6 * t, 4696, 4745)
;[
  [178, 0],
  [314, -6.7],
  [925, -8.7],
  [1510, -7.6],
  [1900, 7.6],
  [2580, 8.5],
  [3260, 0],
  [4720, 0],
].forEach(([s, x], i) => item('friend' + i, 'friend', s, x))
item('rare', 'rare', 1224, 0, 6.17)
item('kiki', 'kiki', 1110, 0)
ITEMS.sort((a, b) => a.s - b.s)

export function actionCue(r) {
  if (r.done || r.respawn) return ''
  const { s, x, jumps } = r
  if (
    r.toyRace?.state === 'racing' &&
    !r.cooldown &&
    ((s >= 780 && s < 830) || (s >= 898 && s < 946) || (s >= 2430 && s < 2480) || (s >= 2544 && s < 2596))
  )
    return 'Dash!'
  if (
    !r.dash &&
    !r.cooldown &&
    OBSTACLES.some(
      (o) =>
        (!r.route || routeAt(o.s, o.x) === r.route) &&
        s >= o.s - Math.max(32, r.speed * 0.53) &&
        s < o.s &&
        Math.abs(o.x - x - (r.vx * (o.s - s)) / Math.max(1, r.speed)) < o.width / 2 + r.radius,
    )
  )
    return 'Dash!'
  if (r.route === 2 && s >= 1132 && s < 1220 && !r.rare)
    return !jumps ? 'Jump!' : jumps === 1 && s >= 1176 ? 'Jump again!' : ''
  return ''
}
export function hint(r) {
  const cue = actionCue(r)
  if (cue || r.done || r.respawn) return cue
  const s = r.s
  if (r.toyRace?.state === 'staging') return 'Dodge the red brake pads!'
  if (r.toyRace?.state === 'racing') return 'Beat both cars for 25 points'
  if (s < 125) return 'Hit the boost for the loop'
  if (s > 520 && s < 668) return 'Friend left • Gold middle • Race right'
  if (s > 750 && s < 1016) return 'Dash through the toy blocks'
  if (s > 1096 && s < 1140 && r.route === 2) return 'Double jump for gold'
  if (s > 1460 && s < 1576) return 'Double loop ahead'
  if (s > 2080 && s < 2346) return 'Race left • Gems middle • Friend right'
  if (s > 4590 && s < 4680) return 'Dash through the last wall'
  return ''
}
