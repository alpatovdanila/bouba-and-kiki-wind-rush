import { winter, bedroom, farm, sky } from './level.js'
import { lakeProfile } from './winter-jump.js'
import { Vector3, Quaternion, Euler } from 'three/webgpu'

// Arc-length parametrisation of the *centreline*. s labels a cross-section,
// never a target position. Both the road mesh and contact queries use this table.
export const LOOP = { start: 1216, end: 1388, boost: 1208 }
export const LOOPS = bedroom
  ? [
      { boost: 180, start: 196, end: 368, hand: 1 },
      { boost: 1560, start: 1576, end: 1748, hand: -1 },
      { boost: 1798, start: 1814, end: 1986, hand: 1 },
      { boost: 3154, start: 3170, end: 3342, hand: -1 },
    ]
  : sky
    ? [LOOP]
    : []
const RAD = Math.PI / 180
const step = 0.125
const origin = -40
const clamp01 = (x) => Math.max(0, Math.min(1, x))
const smooth = (x) => clamp01(x) ** 2 * (3 - 2 * clamp01(x))
function ramp(s, from, to, span) {
  return smooth((s - from) / span) - smooth((s - to + span) / span)
}
// Heading is the integral of a smooth trapezoidal curvature profile.
// An arc beyond 270 degrees brings the road across its own approach.
const turns = farm
  ? [
      [120, 350, 55, 43, 27],
      [1160, 1470, 65, -97, -43],
      [2330, 2580, 54, 102, 47],
      [2605, 2800, 52, -9, -7],
      [3720, 3950, 60, -62, -36],
      [3955, 4170, 52, 55, 33],
    ]
  : bedroom
    ? [
        [395, 556, 40, 96, 55],
        [557, 649, 26, -32, -36],
        [1338, 1556, 53, 112, 54],
        [1992, 2206, 48, 94, 52],
        [2920, 3110, 45, 95, 54],
        [3370, 3516, 33, 91, 56],
        [3523, 3635, 29, -56, -46],
        [3640, 4640, 60, 810, 71],
      ]
    : winter
      ? [
          [80, 234, 49, 22, 48],
          [476, 736, 64, -76, -48],
          [2182, 2416, 58, 106, 55],
          [2832, 3034, 55, -66, -44],
          [3480, 3694, 54, -109, -56],
          [4180, 4580, 100, 16, 10],
          [4620, 5000, 100, -16, -10],
          [5170, 5370, 64, 43, 32],
        ]
      : [
          [462, 570, 32, 13, 26],
          [684, 926, 40, 278, 66],
          [1660, 1910, 48, -278, -74],
          [2104, 2276, 48, 71, 32],
        ]
// Angles in degrees at the end of each easement. The gap after the
// ski jump has a reference frame but no surface or support.
const pitchKeys = farm
  ? [
      [-40, -2],
      [36, -2],
      [122, -12],
      [244, -12],
      [386, 0],
      [1145, 0],
      [1240, 7],
      [1350, -5],
      [1480, 0],
      [2310, 0],
      [2410, -10],
      [2550, -10],
      [2640, 7],
      [2730, 7],
      [2840, 0],
      [3710, 0],
      [3800, -11],
      [3940, -11],
      [4040, 6],
      [4180, 0],
      [4390, 0],
    ]
  : bedroom
    ? [
        [-40, -4],
        [20, -4],
        [82, -27],
        [130, -27],
        [193, 0],
        [393, 0],
        [462, -7],
        [555, 0],
        [1320, 0],
        [1395, -12],
        [1480, -12],
        [1560, 0],
        [1986, 0],
        [2070, 6],
        [2170, 0],
        [2188, 0],
        [2207, 16.8],
        [2214, 16.8],
        [2306, -18],
        [2340, 0],
        [2900, 0],
        [2980, -15],
        [3040, -15],
        [3142, 0],
        [3370, 0],
        [3500, 7],
        [3640, 0],
        [3700, -3.25],
        [4580, -3.25],
        [4640, 0],
        [4830, 0],
      ]
    : winter
      ? [
          [-40, -3],
          [20, -3],
          [118, -40],
          [213, -40],
          [312, 18],
          [448, -27],
          [560, -9],
          [680, -20],
          [806, -11],
          [830, -10],
          [972, -29],
          [1090, -29],
          [1210, -15],
          [1340, -32],
          [1520, -32],
          [1680, -8],
          [1730, -8],
          [1836, -5],
          [2150, -5],
          [2275, -32],
          [2390, -32],
          [2550, 37],
          [2776, -36],
          [2860, -35],
          [2965, -17],
          [3090, 0],
          [3440, 0],
          [3540, -38],
          [3632, -38],
          [3742, -6],
          [4040, -6],
          [4210, -33],
          [4340, -33],
          [4490, -19],
          [4660, -34],
          [4850, -34],
          [4990, -25],
          [5150, -6],
          [5225, -22],
          [5335, -22],
          [5430, -4],
          [5520, 0],
          [5630, 52],
          [5860, -55],
          [5964, 0],
          [6120, 0],
        ]
      : [
          [-40, -4],
          [14, -4],
          [78, -55],
          [137, -55],
          [210, 14],
          [307, -36],
          [329, -36],
          [390, 0],
          [460, 0],
          [508, 10],
          [552, 0],
          [696, 0],
          [738, 18],
          [838, 10],
          [900, 0],
          [1130, 0],
          [1170, -19],
          [1216, 0],
          [1388, 0],
          [1421, 11],
          [1454, 0],
          [1670, 0],
          [1728, -17],
          [1867, -17],
          [1930, 0],
          [2118, 0],
          [2164, 18],
          [2210, 18],
          [2256, 0],
          [2320, 0],
          [2440, 65],
          [2622, -66.48],
          [2742, 0],
          [2950, 0],
        ]
// Tabulate only a camera/route frame in the empty sky. The independently
// integrated body can pass above, below, or off to either side of this arc.
function flight(start, end, speed, pitch) {
  const arc = []
  let vx = speed * Math.cos(pitch * RAD),
    vy = speed * Math.sin(pitch * RAD)
  for (let i = start; i <= end; i += step) {
    const v = Math.hypot(vx, vy)
    arc.push(Math.atan2(vy, vx))
    const dt = step / v
    vy -= (28 + 0.00066 * vy * v) * dt
    vx -= 0.00066 * vx * v * dt
  }
  const point = pitchKeys.find(([s]) => s === end)
  point[1] = arc.at(-1) / RAD
  return { start, end, arc }
}
const flights = bedroom
  ? [flight(2214, 2306, 69, 16.8)]
  : farm
    ? []
    : winter
      ? [flight(312, 448, 71, 18), flight(2550, 2776, 74, 37), flight(5630, 5860, 76, 52)]
      : [flight(2440, 2622, 68, 65)]
function grade(s) {
  for (const { start, end, arc } of flights)
    if (s >= start && s < end) return arc[Math.round((s - start) / step)]
  for (let i = 1; i < pitchKeys.length; i++) {
    const [a, p] = pitchKeys[i - 1],
      [b, q] = pitchKeys[i]
    if (s <= b) {
      const t = (s - a) / (b - a)
      // A near-parabolic arc for the camera's free-flight reference.
      return RAD * (p + (q - p) * (a === 210 ? t : smooth(t)))
    }
  }
  return 0
}
const loopAt = (s) => LOOPS.find((loop) => s >= loop.start && s <= loop.end)
function angles(s, heading) {
  let bank = 0,
    pitch = 0,
    slip = 0,
    curvature = 0
  for (const [a, b, d, angle, cant] of turns) {
    const ease = ramp(s, a, b, d)
    bank += cant * RAD * ease
    curvature += (angle * RAD * ease) / (b - a - d)
  }
  pitch = grade(s)
  // Half a sine wave of lateral velocity separates the entrance and exit.
  // Tilting the tangent within the ribbon keeps it unit length even at the apex.
  const loop = loopAt(s)
  if (loop) {
    const u = (s - loop.start) / (loop.end - loop.start)
    pitch = Math.PI * 2 * u
    slip = (loop.hand ?? 1) * Math.asin(0.5 * Math.sin(Math.PI * u) ** 2)
  }
  return { heading, bank, pitch, slip, curvature }
}
const samples = []
const q = new Quaternion()
const pos = new Vector3()
let heading = 0
for (let s = origin; s <= (farm ? 4500 : bedroom ? 4850 : winter ? 6100 : 3000); s += step) {
  const { bank, pitch, slip, curvature } = angles(s, heading)
  const rot = new Quaternion().setFromEuler(new Euler(pitch, -heading, -bank, 'YXZ'))
  if (slip) rot.multiply(q.setFromAxisAngle(new Vector3(0, 1, 0), -slip))
  const fwd = new Vector3(0, 0, -1).applyQuaternion(rot)
  if (samples.length) {
    pos.addScaledVector(samples.at(-1).forward, step / 2).addScaledVector(fwd, step / 2)
  }
  samples.push({ center: pos.clone(), rot, forward: fwd, bank, pitch, heading, curvature })
  heading += curvature * step
}
// Offsets are measured in the horizontal plane of the ridge. Each route
// has its own tangent, tilt, metric and projection. Only the station labels
// are shared, so the outside track actually takes longer to travel.
const arms = farm
  ? [
      [-1, 400, 655, 880, 1140, 69, 4],
      [1, 400, 669, 875, 1140, 74, -4],
      [-1, 1500, 1770, 2030, 2300, 84, 7],
      [1, 1500, 1750, 2010, 2300, 62, -4],
      [-1, 2850, 3140, 3430, 3700, 90, -7],
      [1, 2850, 3125, 3425, 3700, 83, 4],
    ]
  : bedroom
    ? [
        [660, 1320],
        [2340, 2900],
      ].flatMap(([a, d]) => [-1, 1].map((side) => [side, a, a + 115, d - 115, d, 10, 0]))
    : winter
      ? [
          [-1, 1830, 1957, 2034, 2180, 22, 10],
          [1, 1830, 1990, 2020, 2180, 25, -20],
          [-1, 3060, 3226, 3280, 3460, 36, -24],
          [1, 3060, 3184, 3330, 3460, 15, 7],
          [-1, 3740, 3865, 3925, 4050, 15, 7],
          [1, 3740, 3816, 3980, 4050, 3.2, 0],
        ]
      : [
          // side, departure, end of bend, start of return, join, excursion, climb
          [-1, 551, 629, 633, 715, 10, -3],
          [1, 551, 629, 633, 715, 10, 4],
          [-1, 944, 1047, 1091, 1207, 17, -10],
          [1, 944, 1006, 1097, 1207, 9, 6],
          [1, 1446, 1552, 1560, 1666, 21, -11],
          [1, 1920, 2047, 2062, 2196, 26, -14],
          [-1, 2752, 2810, 2810, 2869, 5, -2],
        ]
const forks = [[], []]
const lake = winter && lakeProfile(step)
const smooth5 = (t) => ((t = clamp01(t)), t * t * t * (10 + t * (6 * t - 15)))
for (const [side, a, b, c, d, reach, rise] of arms) {
  const first = (a - origin) / step,
    last = (d - origin) / step
  const offsets = []
  const lane = side * (bedroom ? 7.2 : farm ? 5 : sky && a >= 2750 ? 2.45 : 5)
  for (let i = first; i <= last; i++) {
    const s = i * step + origin
    const base = samples[i]
    const p = new Vector3()
    const offset = smooth5((s - a) / (b - a)) * smooth5((d - s) / (d - c))
    const height = smooth5((s - a) / (b + 5 - a)) * smooth5((d - s) / (d - c + 5))
    p.x += side * reach * Math.cos(base.heading) * offset
    p.z += side * reach * Math.sin(base.heading) * offset
    p.y += rise * height
    if (winter && side > 0 && a === 3740) p.y += lake(s)
    if (bedroom) {
      // A plait around the express lane. Ease into the helix so all three
      // centre lines have the same tangent and grade where the rails meet.
      const t = (s - a) / (d - a)
      const theta = (a === 660 ? 1 : -1) * (2 * Math.PI * t - Math.sin(2 * Math.PI * t) * 0.78)
      const radius = 7.2 + reach * offset
      const x = side * radius * Math.cos(theta) - lane
      // The race lanes keep the crossover in plan, riding over the
      // centre and its other braid with room for two parallel car tracks.
      const race = side === (a === 660 ? 1 : -1)
      const elevation = race ? 60 * Math.sin(Math.PI * t) ** 2 : side * radius * Math.sin(theta)
      p.set(x * Math.cos(base.heading), elevation, x * Math.sin(base.heading))
    }
    offsets[i] = p
  }
  const route = forks[side > 0 ? 1 : 0]
  for (let i = first + 1; i < last; i++) {
    const base = samples[i],
      s = i * step + origin
    const tangent = offsets[i + 1]
      .clone()
      .sub(offsets[i - 1])
      .multiplyScalar(0.5 / step)
      .add(base.forward)
    const scale = tangent.length()
    const forward = tangent.normalize()
    const yaw = Math.atan2(forward.x, -forward.z)
    const pitch = Math.asin(forward.y)
    const sideAxis = new Vector3(Math.cos(yaw), 0, Math.sin(yaw))
    const vert = sideAxis.clone().cross(forward)
    // Average curvature over the wheelbase of a bank transition. A sudden
    // change in cross slope at a crest acts like a ramp under the outer edge.
    const spacing = 120
    const accel = offsets[Math.min(last, i + spacing)]
      .clone()
      .add(offsets[Math.max(first, i - spacing)])
      .addScaledVector(offsets[i], -2)
      .multiplyScalar(1 / (step * spacing * scale) ** 2)
    const blend = smooth((s - a) / 20) * smooth((d - s) / 20)
    const turn = accel.dot(sideAxis)
    const cant = Math.atan2(1820 * turn, Math.max(23, 28 * vert.y + 1820 * accel.dot(vert)))
    const bank =
      base.bank +
      Math.max(-0.62, Math.min(0.62, cant)) *
        blend *
        (a === 3740 && side > 0 ? 0.68 : a === 944 ? 0.46 : a === 551 ? 0.84 : 0.5)
    const rot = new Quaternion().setFromEuler(new Euler(pitch, -yaw, -bank, 'YXZ'))
    const center = base.center
      .clone()
      .add(offsets[i])
      .add(new Vector3(lane, 0, 0).applyQuaternion(base.rot))
      .sub(new Vector3(lane, 0, 0).applyQuaternion(rot))
    route[i] = {
      center,
      rot,
      forward,
      bank,
      pitch,
      heading: yaw,
      curvature: turn + base.curvature,
      scale,
      lane,
    }
  }
}
function at(i, side) {
  return (side && !(bedroom && side === 2) && forks[side > 0 ? 1 : 0][i]) || samples[i]
}
const sampleIndex = (s) => Math.max(0, Math.min(samples.length - 1.00001, (s - origin) / step))
const defaultSide = (x) => (bedroom ? (Math.abs(x) < 3.6 ? 2 : Math.sign(x)) : x)

export function frame(s, side = 0) {
  const u = sampleIndex(s)
  const i = Math.floor(u),
    t = u - i
  const a = at(i, side),
    b = at(i + 1, side)
  const rot = a.rot.clone().slerp(b.rot, t)
  return {
    center: a.center.clone().lerp(b.center, t),
    rot,
    forward: new Vector3(0, 0, -1).applyQuaternion(rot),
    right: new Vector3(1, 0, 0).applyQuaternion(rot),
    up: new Vector3(0, 1, 0).applyQuaternion(rot),
    yaw: a.heading,
    bank: a.bank,
    pitch: a.pitch,
    curve: a.curvature,
    scale: a.scale ?? 1,
    lane: a.lane ?? 0,
    turn: a.lane
      ? b.forward
          .clone()
          .sub(a.forward)
          .multiplyScalar(1 / (step * a.scale))
      : null,
  }
}
export const yaw = (s) => frame(s).yaw
export function world(s, x = 0, y = 0, side = defaultSide(x)) {
  const f = frame(s, side)
  return f.center.addScaledVector(f.right, x).addScaledVector(f.up, y)
}
// Particles only need a position. Rotate their local offset directly,
// avoiding a complete frame and three basis vectors for every flake.
const sampleRotation = new Quaternion()
const sampleOffset = new Vector3()
export function worldInto(target, s, x = 0, y = 0, side = defaultSide(x)) {
  const u = sampleIndex(s)
  const i = Math.floor(u),
    t = u - i
  const a = at(i, side),
    b = at(i + 1, side)
  sampleRotation.slerpQuaternions(a.rot, b.rot, t)
  sampleOffset.set(x, y, 0).applyQuaternion(sampleRotation)
  return target.lerpVectors(a.center, b.center, t).add(sampleOffset)
}
export function landscape(s, x = 0, y = 0, side = 0) {
  const { center, yaw } = frame(s, side)
  center.x += x * Math.cos(yaw)
  center.y += y
  center.z += x * Math.sin(yaw)
  return center
}
// Find the local normal plane through a world point. Start on the previous
// span so a second deck crossing overhead cannot steal the contact.
export function locate(p, previous, side) {
  if (side === undefined) {
    const basis = frame(previous)
    const x = p.clone().sub(basis.center).dot(basis.right)
    side = bedroom
      ? Math.abs(x) < 3.6
        ? 2
        : Math.sign(x)
      : sky && previous >= 2745 && previous < 2870
        ? x > 2.1
          ? 1
          : -1
        : Math.sign(x)
  }
  let s = previous
  let f, d
  for (let n = 0; n < 9; n++) {
    f = frame(s, side)
    d = p.clone().sub(f.center)
    const error = d.dot(f.forward)
    if (Math.abs(error) < 0.00005 || n === 8) break
    const loop = loopAt(s)
    const curvature = loop
      ? (d.dot(f.up) * Math.PI * 2) / (loop.end - loop.start)
      : f.curve * (d.x * Math.cos(f.yaw) + d.z * Math.sin(f.yaw))
    s += Math.max(-2, Math.min(2, error / Math.max(0.5, f.scale * (1 - curvature + f.curve * f.lane))))
  }
  return { ...f, side, s, x: d.dot(f.right), height: d.dot(f.up) }
}
