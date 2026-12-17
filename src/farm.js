import { lookup } from './ground.js'

// Buttercup Acres. Each pair of paths flattens out around its own landmark.
export const LENGTH = 4320
export const TARGET = 70
export const FRIENDS = 8
export const CHECKPOINTS = [166, 297, 1155, 1390, 2310, 2582, 2749, 3716, 3920, 4164]
export const FORKS = [
  { start: 400, end: 1140 },
  { start: 1500, end: 2300 },
  { start: 2850, end: 3700 },
]
export const RAILS = [
  [122, 329],
  [391, 518],
  [562, 691],
  [870, 1030],
  [1072, 1305],
  [1380, 1610],
  [1633, 1770],
  [2040, 2210],
  [2290, 2580],
  [2680, 2840],
  [2840, 2999],
  [3007, 3080],
  [3432, 3540],
  [3600, 3710],
  [3760, 3928],
  [4000, 4170],
]
export const guarded = (s) => RAILS.some(([a, b]) => s >= a && s <= b)
export const BOOSTS = [
  [72, 90, 0, 9, 71],
  [539, 558, -5.5, 6, 74],
  [571, 590, 5.5, 6, 76],
  [940, 956, -5.5, 6, 76],
  [1158, 1178, 0, 10, 75],
  [1615, 1631, -5.5, 7, 76],
  [1810, 1830, 5.5, 7, 77],
  [2346, 2362, -2.5, 8, 78],
  [2590, 2606, 0, 54, 70],
  [2780, 2800, 0, 8, 73],
  [3106, 3128, -5.5, 8, 72],
  [3295, 3316, 5.5, 7, 81],
  [3784, 3806, 4, 8, 75],
  [4186, 4208, 0, 10, 75],
].map(([start, end, x, width, speed]) => ({ start, end, x, width, speed }))
export function routeAt(s, x, previous = 0) {
  for (const { start, end } of FORKS)
    if (s >= start && s < end) return (s > start + 6 && previous) || (x > 0 ? 1 : -1)
  return 0
}
const fade = (t) => ((t = Math.max(0, Math.min(1, t))), t * t * (3 - 2 * t))
// The decks curve up to a lip. Above the falling side the road no longer
// supports the ball, so speed, gravity and player input determine the flight.
export const RAMPS = [
  [42, 68, 101, 0, 1.9],
  [562, 594, 632, -1, 2.45],
  [608, 639, 683, 1, 2.95],
  [958, 988, 1026, -1, 2.5],
  [1005, 1036, 1072, 1, 2.3],
  [1610, 1642, 1684, 1, 2.4],
  [1674, 1712, 1752, -1, 3.55],
  [2120, 2152, 2194, 1, 2.2],
  [2609, 2644, 2739, 0, 6.35],
  [2972, 3008, 3055, 1, 3.25],
  [3265, 3292, 3334, 1, 2.2],
  [3450, 3484, 3526, -1, 2.8],
  [4089, 4120, 4157, 0, 2.35],
].map(([start, lip, end, side, height]) => ({ start, lip, end, side, height }))
function rampHeight(stand, s) {
  for (const { start, lip, end, height } of stand) {
    if (s < start || s > end) continue
    if (s <= lip) return height * ((s - start) / (lip - start)) ** 2
    return height * (1 - fade((s - lip) / (end - lip)))
  }
  return 0
}
// The fork opens onto one common downhill wheat field.
export const fieldHalfWidth = (s) => 10 + 22 * fade((s - 2300) / 130) * fade((2850 - s) / 170)
export const ROADS = []
function path(start, end, surface = 'soil', side = 0) {
  const stand = RAMPS.filter((r) => r.side === side && r.start <= end && r.end >= start)
  const fork = FORKS.find((o) => start >= o.start && end <= o.end)
  ROADS.push({
    id: (side < 0 ? 'L' : side ? 'R' : 'path') + start,
    start,
    end,
    surface,
    wide: start >= 2300 && end <= 2850,
    shadowHeight: surface === 'sticky' || surface === 'milk' ? 0.13 : 0.045,
    sample(s) {
      const y = rampHeight(stand, s)
      if (!side) {
        const half = fieldHalfWidth(s)
        return { left: -half, right: half, y }
      }
      const width = 10 + fade((s - fork.start) / 60) * fade((fork.end - s) / 60)
      return { left: side < 0 ? -width : 0, right: side < 0 ? 0 : width, y }
    },
  })
}
path(-20, 122)
path(122, 314, 'grass')
path(314, 400)
path(400, 693, 'soil', -1)
path(693, 849, 'wood', -1)
path(849, 1140, 'soil', -1)
path(400, 692, 'grass', 1)
path(692, 733, 'milk', 1)
path(733, 813, 'soil', 1)
path(813, 897, 'milk', 1)
path(897, 1140, 'grass', 1)
path(1140, 1260)
path(1260, 1324, 'milk')
path(1324, 1500)
path(1500, 1810, 'grass', -1)
path(1810, 1860, 'sticky', -1)
path(1860, 2300, 'grass', -1)
path(1500, 1850, 'soil', 1)
path(1850, 1900, 'sticky', 1)
path(1900, 2300, 'soil', 1)
path(2300, 2490)
path(2490, 2720, 'grass')
path(2720, 2850)
path(2850, 3100, 'grass', -1)
path(3100, 3220, 'wood', -1)
path(3251, 3400, 'wood', -1)
path(3400, 3700, 'grass', -1)
path(2850, 3700, 'soil', 1)
path(3700, 4010, 'grass')
path(4010, 4160)
path(4160, 4212, 'milk')
path(4212, LENGTH + 28)
export const groundAt = lookup(ROADS)

// The opening sits on the gem line. Both stacks can be broken independently.
function opening(s, center, width) {
  const left = center - width / 2,
    right = center + width / 2
  return [
    [s, (left - 10) / 2, left + 10],
    [s, (right + 10) / 2, 10 - right],
  ]
}
export const OBSTACLES = [
  [152, -6.8, 6.4],
  ...opening(206, -3.2, 5.3),
  [268, 0, 10],
  [479, -6, 9],
  [502, 5.5, 6],
  [757, -5.5, 11],
  [832, 2.8, 5.6],
  [902, 5.5, 6],
  [905, -5.5, 11],
  [1110, -5.3, 10.6],
  [1110, 5.3, 10.6],
  ...opening(1220, 1.8, 5.6),
  [1335, 6.6, 6.8],
  [1440, -6.5, 7],
  [1574, 5.5, 11],
  [1580, -5.5, 11],
  [1760, 5.5, 11],
  [1830, -8.2, 5.6],
  [1942, -5.5, 11],
  [2080, 5.5, 6],
  [2098, -5.5, 11],
  [2250, -5.3, 10.6],
  [2250, 5.3, 10.6],
  [2390, 6.5, 7],
  [2465, 0, 8],
  [2540, -6.5, 7],
  [2910, 5.5, 11],
  [3030, -5.5, 11],
  [3180, 5.5, 11],
  [3400, 5.5, 7],
  [3394, -5.5, 11],
  [3540, 5.5, 11],
  [3645, -5.3, 10.6],
  [3645, 5.3, 10.6],
  [3764, -6.5, 7],
  ...opening(3820, 1.05, 5.4),
  [3984, 6.8, 6.4],
  [4056, -6.5, 7],
  [4250, 0, 20],
].map(([s, x, width]) => {
  const fence = [
    152, 268, 479, 902, 905, 1574, 1760, 1942, 2250, 2465, 2540, 2910, 3180, 3540, 3764, 4056,
  ].includes(s)
  return {
    id: 'farm' + s + (x < 0 ? 'L' : 'R'),
    type: fence ? 'fence' : 'wall',
    s,
    x,
    y: 0,
    width,
    height: fence ? 1.15 : 3.2,
  }
})
export const ITEMS = []
function item(id, type, s, x, y = 1.08) {
  ITEMS.push({ id, type, s, x, y: y + (groundAt(s, x)?.y ?? 0) })
}
function chain(row, x, start, end, count = 8, heights) {
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1),
      s = start + t * (end - start)
    item(row + '-' + i, 'gem', s, typeof x === 'function' ? x(t) : x, heights?.[i])
    Object.assign(ITEMS.at(-1), { row, index: i, count })
  }
}
// Absolute heights sampled from free flight off each takeoff.
function flight(row, start, step, xs, heights) {
  heights.forEach((y, index) => {
    const x = Array.isArray(xs) ? xs[index] : xs
    ITEMS.push({
      id: row + '-' + index,
      type: 'gem',
      row,
      index,
      count: heights.length,
      s: start + index * step,
      x,
      y,
    })
  })
}
chain('hatch', 0, 30, 60, 6)
flight('takeoff', 68, 8, 0, [2.8, 3.4, 3.6, 3.6, 3.4, 3])
flight('hayloft', 594, 8, [-2, -2.1, -2.4, -2.7, -3.3, -4.1], [3.5, 4.3, 4.7, 4.3, 3.2, 1.6])
flight('cowbell', 639, 8, [3.2, 3.4, 3.6, 4, 4.3, 4.5], [3.9, 5.2, 5.8, 6, 5.8, 5])
flight('gables', 988, 8, -9.1, [3.6, 4.6, 4.8, 4.4, 3.1, 1.2])
flight('cream', 1036, 8, [9, 8.9, 8.7, 8.4, 7.9], [3.3, 4.1, 4, 3, 1.25])
flight('furrow', 1642, 8, [2, 2.1, 2.2, 2.4, 2.7, 3.2], [3.6, 4.3, 4.4, 3.6, 2.2, 1.2])
flight('canter', 1712, 8, [-6.5, -6.2, -5.8, -5.1, -4.4, -4], [4.5, 5.7, 6.2, 6.2, 5.6, 4.5])
flight('thistle', 2152, 7, [8.7, 8.5, 8.4, 8.3, 8.1, 8], [3.5, 4.1, 4.4, 4.2, 3.5, 2.4])
flight('scarecrow', 3008, 8, [2, 2, 2, 2.1, 2.5, 3], [4.3, 5.2, 5.5, 4.9, 3.6, 1.6])
flight('stalks', 3292, 8, 5.4, [3.2, 4, 4.4, 4.5, 4.3, 3.8])
flight('reeds', 3484, 7, [-5.1, -4.2, -3.6, -3.2, -3.1, -3.2], [4.2, 5, 5.4, 5.2, 4.6, 3.4])
flight('pitcher', 4120, 7, [3.2, 2.7, 2.4, 2.4, 2.3, 2.2, 1.9, 1.5], [3.7, 4.5, 4.8, 4.8, 4.5, 3.8, 3, 1.6])
chain('chicken', (t) => -1 - 3 * t, 164, 218)
chain('drive', -4.7, 496, 554)
chain('clover', (t) => 4.8 - t * 2.7, 485, 536)
chain('rafters', -5.5, 674, 729)
chain('dairy', 6.9, 711, 799, 10)
chain('milk', 6.9, 822, 873)
chain('hay', (t) => -5.4 - 2 * t * t, 897, 952)
chain('meadow', -8.6, 1031, 1083)
chain('gate', 1.8, 1180, 1244)
chain('jug', -2.8, 1290, 1350)
chain('paddock', (t) => -4.1 + t * 2.5, 1570, 1638)
chain('seed', (t) => 4.2 - 2 * t, 1594, 1633, 6)
chain('race', -8.1, 1778, 1838)
chain('tractor', 5.5, 1814, 1870)
chain('tyre', 5.5, 1956, 2017, 8, [4, 5.3, 5.8, 5.75, 4.9, 3.55, 1.8, 1.2])
chain('gallop', -8.9, 2050, 2110)
// Broad harvesting lines peel away from the packed-dirt centre.
for (const side of [-1, 1]) {
  chain('furrows' + side, (t) => side * (9 + 11 * t), 2400, 2510, 12)
  chain('seedheads' + side, (t) => side * (20 - 3 * t), 2560, 2636, 8)
  flight('highland' + side, 2644, 10, side * 17, [7.5, 10.7, 13, 14.7, 15.4, 15, 13.7])
}
flight(
  'soar',
  2644,
  10,
  [-1.3, -1.5, -1.7, -1.9, -2, -2.1, -2.25],
  [7.6, 10.9, 13.2, 14.9, 15.65, 15.5, 14.3],
)
chain('mill', (t) => 3.6 - 1.5 * t, 2350, 2420)
chain('bowl', (t) => 4.8 - 2.6 * t, 2530, 2590, 8, [2.4, 2.1, 1.6, 1.2, 1.1, 1.1, 1.1, 1.1])
chain('silo', (t) => 0.5 - 8 * t, 2760, 2820)
chain('bridge', (t) => -3.1 - 2.6 * t, 3090, 3160)
chain('pond', -5.5, 3214, 3262, 7, [1.6, 2.7, 3.3, 3.5, 3.3, 2.6, 1.7])
chain('wheat', (t) => 7.1 - 0.5 * t, 3171, 3208, 8, [2.4, 3.0, 3.3, 3.5, 3.3, 3, 2.4, 1.8])
chain('stream', -6.7, 3348, 3410)
chain('harvest', 8.9, 3470, 3540)
chain('sunflower', (t) => -3.3 + 5.4 * t, 3774, 3835)
chain('orchard', 7.3, 3947, 4010)
chain('splash', 0, 4178, 4220, 7)
chain('picnic', 0, 4280, 4314, 6)
;[
  [112, 0],
  [805, -5.5],
  [1360, 0],
  [1910, 5.5],
  [2600, 1.8],
  [3280, -5.5],
  [3850, 5],
  [4290, 0],
].forEach(([s, x], i) => item('friend' + i, 'friend', s, x))
item('rare', 'rare', 1989, -8.6, 6.15)
item('kiki', 'kiki', 844, 5.5)
// One hen per encounter. They award score independently of friend progress.
;[
  [13, 0],
  [133, 0],
  [285, -5],
  [655, -5.5],
  [1189, -0.85],
  [1274, -1],
  [1378, 1.35],
  [2438, 3],
  [3125, -5.5],
  [4068, 4],
  [4263, 0],
].forEach(([s, x], i) => item('chicken' + i, 'chicken', s, x, 0.8))
// Keep each flock on a level stretch with room to run before a jump or
// a crate. The leading hen and the trailing hen cross in opposite directions.
function flock(pen, start, spacing, centers) {
  for (const [member, x] of centers.entries()) {
    const index = ITEMS.filter((i) => i.type === 'chicken').length
    item('chicken' + index, 'chicken', start + member * spacing, x, 0.8)
    Object.assign(ITEMS.at(-1), { pen, member })
  }
}
flock('cow', 715, 23, [6.1, 4.7, 6.1, 5.5])
flock('garden', 3060, 10.5, [3.2, 4.7, 5.1, 6.6, 5.95])
flock('henhouse', 3115, 10, [7.8, 7.6, 7.5, 7.6, 8])
flock('orchard', 3215, 11, [7.6, 7.1, 7.1, 6.4, 8])
flock('windmill', 3356, 11, [7.45, 4.8, 6.1])
flock('paddock', 3414, 16, [6.15, 3.8, 6.45, 5.8])
ITEMS.sort((a, b) => a.s - b.s)

const hens = ITEMS.filter((item) => item.type === 'chicken')
// The startle time belongs to this attempt. Forward motion leaves
// room before the next hurdle. The gallop stays on the hen's own road.
export function chaseHens(run) {
  for (const item of hens) {
    if (item.s - run.s > 82) break
    if (run.s - item.s > 22 || run.taken.has(item.id)) continue
    const hen = (run.flock[item.id] ??= { ...item, start: run.time })
    const t = run.time - hen.start
    const i = Number(item.id.slice(7))
    if (item.pen) {
      const direction = item.member % 2 === 0 ? 1 : -1
      const frequency = 3.62 + 0.25 * (i % 4)
      const width = Math.min(1.81, item.x - 0.92, 10.08 - item.x)
      const speed = 4.2 + 0.22 * (i % 5)
      const phase = t * frequency
      hen.s = item.s + Math.min(8, t * speed)
      hen.x = item.x + direction * width * Math.sin(phase)
      hen.y = 0.8 + 0.112 * Math.abs(Math.sin(t * 10 + i))
      hen.yaw = Math.atan2(speed, direction * width * frequency * Math.cos(phase))
      hen.stride = t * 21 + i
      continue
    }
    const sign = i % 2 === 0 ? 1 : -1
    const speed = 3.45 + 0.48 * (i % 3)
    const width = routeAt(item.s, item.x) ? 2.7 : i === 0 ? 1.8 : 3.1
    const frequency = 3.35 + 0.19 * (i % 4)
    const phase = t * frequency
    hen.s = item.s + Math.min(8, t * speed)
    hen.x = item.x + sign * width * Math.sin(phase)
    hen.y = 0.8 + 0.115 * Math.abs(Math.sin(t * 9.5))
    hen.yaw = Math.atan2(speed, sign * width * frequency * Math.cos(phase))
    hen.stride = t * 19
  }
}

export function actionCue(r) {
  if (r.done || r.respawn) return ''
  const { s, x, jumps } = r
  for (const o of OBSTACLES) {
    const side = routeAt(o.s, o.x)
    if (r.route && side && r.route !== side) continue
    const time = (o.s - s) / Math.max(1, r.speed)
    if (time < 0 || time > 0.55) continue
    // A gate across a whole branch is unavoidable even when a curved
    // approach makes the current sideways velocity point past one post.
    const fullWidth = side ? o.width >= 10.5 : o.width >= 20
    if (!fullWidth && Math.abs(o.x - x - r.vx * time) > o.width / 2 + r.radius) continue
    if (o.type === 'fence') return !jumps ? 'Jump!' : ''
    if (!r.cooldown && !r.dash) return 'Dash!'
  }
  if (r.route === -1 && s >= 3188 && s <= 3220 && !jumps) return 'Jump!'
  if (s >= 1910 && s < 1978 && (r.route === 1 || !r.rare))
    return !jumps ? 'Jump!' : jumps === 1 && s >= 1937 ? 'Jump again!' : ''
  return ''
}
export function hint(r) {
  const cue = actionCue(r)
  if (cue || r.done || r.respawn) return cue
  const s = r.s
  if (s < 100) return 'Jump fences and dash through crates'
  if (s > 277 && s < 410) return 'Barn left   ·   Cow and hens right'
  if (s > 628 && s < 730 && r.x < 0) return 'Dash through the barn'
  if (s > 1180 && s < 1300) return 'Slippery milk ahead'
  if (s > 1350 && s < 1510) return 'Gold left   ·   Tractor and friend right'
  if (s > 1844 && s < 1910) return r.route === 1 ? 'Double jump for the gem arc' : 'Double jump for gold'
  if (s > 2700 && s < 2860) return 'Pond jump left   ·   Chicken corral right'
  if (s > 3020 && s < 3160 && r.route === 1) return 'Gather the hens   ·   50 each'
  if (s > 3100 && s < 3190 && r.route === -1) return 'Jump across the pond'
  if (s > 4170 && s < 4250) return 'Dash through the last crates'
  return ''
}
