import { springAt } from './launches.js'
import { brakeContact, updateToyRace } from './toy-race.js'
import { chaseHens } from './farm.js'
import { winter, bedroom, sky, farm } from './level.js'
import { LENGTH, CHECKPOINTS, ITEMS, OBSTACLES, ROADS, guarded, groundAt, routeAt, BOOSTS } from './course.js'

import { Vector3 } from 'three/webgpu'
import { world, frame, locate, LOOP, LOOPS } from './path.js'
import { SoftBody } from './soft-body.js'
// All contacts and inputs are evaluated on the same clock, including replays.
// Keep the elastic integration step and ballistic distances invariant.
// The course clock advances 132 ticks per second. Solver velocities are
// in metres per simulation second. Convert to race seconds at the HUD.
const SOLVER_DT = 1 / 120
export const PACE = 1.1
export const DT = SOLVER_DT / PACE
export const DASH_DURATION = 0.34
export const DASH_COOLDOWN = 1.15
export const HARD_DURATION = 4.2
export const RESPAWN_DURATION = 1.8
const COYOTE = 0.085
const GRAVITY = 28
const puck = OBSTACLES.find((o) => o.type === 'puck')
const button = OBSTACLES.find((o) => o.type === 'button')
const gate = OBSTACLES.find((o) => o.type === 'gate')

function initial() {
  return {
    s: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    speed: 48,
    load: 1,
    flatten: 0,
    flattenV: 0,
    gliding: false,
    glideTime: 0,
    physics: null,
    spin: [0, 0, 0, 1],
    body: null,
    contactTime: 0,
    radius: 0.82,
    grounded: true,
    surface: 'grass',
    roadId: groundAt(0, 0).id,
    route: 0,
    jumps: 0,
    coyote: 0,
    jumpBuffer: 0,
    launchY: 0,
    time: 0,
    attemptStart: 0,
    dash: 0,
    cooldown: 0,
    hard: 0,
    squeeze: 0,
    compression: 0,
    springV: 0,
    pad: null,
    takeoffTravel: 0,
    takeoffVelocity: 0,
    launched: false,
    gems: 0,
    friends: [],
    chickens: [],
    flock: {},
    rare: false,
    score: 0,
    toyRace: null,
    racePoints: 0,
    taken: new Set(),
    broken: new Set(),
    impacts: {},
    nextRailSound: 0,
    puck: { s: puck?.s ?? 0, x: puck?.x ?? 0, vx: 0, speed: 0, pressed: false },
    checkpoint: 0,
    falls: 0,
    respawn: 0,
    crash: null,
    done: false,
  }
}

// Snapshot only banked progress. Retries place the runner in the middle of
// the safe stretch, with no inherited steering, impulses or queued buttons.
function progress(r) {
  return {
    checkpoint: r.checkpoint,
    gems: r.gems,
    friends: [...r.friends],
    chickens: [...r.chickens],
    rare: r.rare,
    score: r.score,
    racePoints: r.racePoints,
    radius: r.radius,
    taken: new Set(r.taken),
    broken: new Set(r.broken),
    impacts: { ...r.impacts },
    puck: { ...r.puck },
  }
}

export function createRun(hasRare = false) {
  const r = initial()
  r.speed = 21
  if (hasRare) {
    r.rare = true
    r.score = 100
    r.taken.add('rare')
  }
  r.saved = progress(r)
  return r
}

function fail(r, events, reason, obstacle = null) {
  r.falls++
  r.respawn = RESPAWN_DURATION
  r.crash = { age: 0, reason, obstacle, impact: r.speed, origin: r.s, height: r.launchY }
  events.push({ type: 'fall', reason, obstacle })
}

// The same deformable body stays live during the slow-motion wipeout. A
// locked obstacle is a solid plane. A missed ledge leaves only gravity.
function wipeout(r) {
  const b = r.physics
  if (!(b instanceof SoftBody)) SoftBody.restore(b)
  const c = r.crash
  c.age += DT
  const o = c.obstacle
  const dt = SOLVER_DT * 0.5 * (c.age < 0.42 ? 0.24 : 0.56)
  let f = locate(b.center, r.s, r.route)
  for (let i = 0; i < 2; i++) {
    b.impulse(up, -GRAVITY * b.mass * dt)
    b.impulse(b.velocity.clone(), -dt * b.mass * (o ? 1.24 : 0.12))
    b.drift(dt, r.hard > 0, r.radius)
    f = locate(b.center, f.s, r.route)
    if (c.lip && f.height > c.lip.y - 3.4) {
      const wall = frame(c.lip.s, r.route)
      const normal = wall.forward.negate()
      b.contact(normal, normal.dot(b.center.clone().sub(wall.center)), 0.065)
    }
    if (o) {
      const road = frame(o.s, r.route)
      const normal = road.forward.negate()
      const clearance = normal.dot(b.center.clone().sub(road.center)) - 0.44
      const impulse = b.contact(normal, clearance, 0.24)
      if (impulse > 0) b.impulse(road.up, impulse * 0.27)
      const floor = groundAt(f.s, f.x, r.route)
      if (floor) {
        const n = normalAt(f, floor)
        b.contact(n, (f.height - floor.y) * n.dot(f.up), 0.68)
      }
    }
  }
  f = locate(b.center, f.s, r.route)
  const floor = o && groundAt(f.s, f.x, r.route)
  r.grounded = !!floor && f.height - floor.y <= b.radius * 1.04
  readPose(r, b, f)
}

function approach(x, target, rate) {
  return x + Math.max(-rate * SOLVER_DT, Math.min(rate * SOLVER_DT, target - x))
}

const up = new Vector3(0, 1, 0)
const clamp = (x, limit) => Math.max(-limit, Math.min(x, limit))
const roadById = new Map(ROADS.map((o) => [o.id, o]))
function normalAt(f, floor) {
  const road = roadById.get(floor.id)
  const point = (s) => world(s, f.x, road.sample(s).y, f.side)
  return f.right
    .clone()
    .cross(point(f.s + 0.04).sub(point(f.s - 0.04)))
    .normalize()
}
function place(r) {
  const f = frame(r.s, r.route)
  const v = f.forward
    .clone()
    .multiplyScalar(r.speed)
    .addScaledVector(f.right, r.vx)
    .addScaledVector(f.up, r.vy)
  const spin = f.up.clone().cross(v).divideScalar(r.radius)
  return new SoftBody(world(r.s, r.x, r.y + r.radius, r.route), f.rot, r.radius, v, spin)
}

// Input is an impulse budget. Its application point also sets the torque and
// the excitation of elastic modes. No input prescribes a trajectory or pose.
function kick(b, n, amount, offset = 0) {
  const q = n.clone().applyQuaternion(b.rotation.clone().invert()).multiplyScalar(offset)
  b.impulse(n, amount * b.mass, q)
}
function inputForces(r, b, f, input, events) {
  if (input.jump) r.jumpBuffer = 0.105
  if (r.jumpBuffer && !r.squeeze && !r.compression) {
    const first = r.grounded || r.coyote
    if (first || (r.jumps === 1 && r.y >= r.launchY - 0.18)) {
      const charge = 11.65
      // The second pulse arrests the fall. Firing too early wastes height.
      const support = clamp(-b.velocity.dot(f.up), 11.5)
      kick(b, f.up, charge + support, -0.135)
      r.jumps = first ? 1 : 2
      r.grounded = false
      r.coyote = r.jumpBuffer = 0
      events.push({ type: first ? 'jump' : 'double' })
    }
  }
  if (input.dash && !r.cooldown) {
    r.dash = DASH_DURATION
    r.cooldown = DASH_COOLDOWN
    // Aim a dash along the ramp on a convex crest. A long jump gets its
    // normal impulse from the lip, and keeps that velocity through flight.
    const direction = sky && f.s < 95 ? frame(Math.min(f.s + 76, 96)).forward : f.forward
    // Extra thrust in flight gives roughly two more metres over the
    // last half-second of a long jump without changing the landing slope.
    kick(b, direction, r.grounded ? 32 : 37, -0.14)
    events.push({ type: 'dash' })
  }
}
// Quadratic resistance acts along the actual tangent. Use lower losses
// through the loops, the banked slide and the loaded launch runways.
function resistance(s, grounded, loop, sticky, ice) {
  if (loop || (sky && s >= 2320 && s < 2440)) return 0.00055
  if (!grounded) return 0.00066
  if (farm) return sticky ? 0.0092 : ice ? 0.0046 : 0.00535
  if (bedroom) return s > 3640 && s < 4640 ? 0.0032 : 0.0041
  if (winter) {
    if ((s >= 239 && s < 312) || (s >= 2418 && s < 2550) || (s >= 5550 && s < 5630)) return 0.0007
    return ice ? 0.0046 : 0.00545
  }
  if (sticky) return s < 900 ? 0.0088 : 0.0148
  if (s >= 688 && s < 915) return 0.00325
  if (s >= 1665 && s < 1910) return 0.00225
  if (ice) return s > 1920 ? 0.004 : 0.0054
  return s > 535 ? 0.0065 : 0.007
}
function integrate(r, b, f, axis, dt) {
  const { velocity: v, mass } = b
  const loop = LOOPS.some(({ boost, end }) => f.s >= boost && f.s <= end)
  const sticky = r.surface === 'sticky',
    ice = r.surface === 'ice' || r.surface === 'milk'
  const drag = resistance(f.s, r.grounded, loop, sticky, ice)
  b.impulse(up, -GRAVITY * mass * dt)
  if (r.gliding) {
    const lift = Math.min(11, Math.max(0, -v.y) * 0.96)
    b.impulse(up, lift * mass * dt)
  }
  const speed = v.dot(f.forward)
  const motor = r.drive === false || !r.grounded || loop ? 0 : 19.2
  b.impulse(f.forward, (motor - drag * speed * Math.abs(speed)) * mass * dt)
  // Dry ground has a faster turn-in than a drifting slide. Damping resists
  // sideways motion without applying any force towards the centre of a lane.
  const width = roadById.get(r.roadId)?.wide
    ? Math.max(0, (roadById.get(r.roadId).sample(f.s).right - 8) / 24)
    : 0
  const steer = winter && ice ? 53 + width * 17 : ice ? 31 : sticky ? 84 : r.grounded ? 66 : 31
  const damping = winter && ice ? 3.65 - width * 0.72 : ice ? 2.45 : sticky ? 8.8 : r.grounded ? 5 : 1.75
  // A loaded tyre can pull harder into the bend. Project the cornering
  // demand onto the road and cap the force by measured contact pressure.
  // No input, no pull. Even at full lock the bank still pushes outwards.
  const curve = f.turn ? f.turn.dot(f.right) : f.curve * Math.cos(f.bank)
  const demand = Math.max(0, Math.sign(axis) * curve * speed ** 2)
  // On steep hairpins the normal load also resists rolling across
  // the grade. Lean into that resistance with the steering input.
  const steep = demand > 0 ? Math.max(0, Math.abs(f.bank) - 1.17) : 0
  const grip = r.grounded
    ? Math.min(
        demand * 0.82 + steep * Math.max(0, r.load - 2.5) * 315,
        Math.max(0, r.load) * GRAVITY * (ice ? 0.5 : 1.15),
      )
    : 0
  const coast = 1 - 0.42 * Math.min(1, Math.abs(f.bank) * 3) * (1 - Math.abs(axis))
  b.impulse(f.right, (axis * (steer / PACE + grip) - v.dot(f.right) * damping * coast) * mass * dt)
  // A soft skin skips between individual contact impulses. Wet drag
  // persists for the duration of contact, including those micro-bounces.
  if (ice && r.grounded) b.dampSpin(r.surface === 'milk' ? 15 : 11, dt)
  b.drift(dt, r.hard > 0, r.radius)
}

// A latch releases a preloaded plunger after a short downstroke. The plate
// carries its own inertia. Contact impulses act on it and the player in
// opposite directions, so an early jump can actually miss the launch.
function spring(r, b, n, gap, events, dt) {
  const mass = 2.3
  if (!r.pad) {
    r.pad = { released: false }
    r.springV = 3
  }
  if (r.compression >= 0.285 || r.springV < 0) r.pad.released = true
  const thrust = r.pad.released ? 209 : 0
  r.springV -= dt * (62 * r.compression + 1.2 * r.springV + thrust)
  r.compression = Math.max(-0.82, r.compression + dt * r.springV)
  const J = b.contact(n, gap + r.compression, 0.83, -r.springV)
  r.springV += J / mass
  if (r.compression <= -0.82) {
    r.compression = 0
    r.launched = true
    r.jumps = 1
    r.grounded = false
    r.coyote = r.springV = 0
    events.push({ type: 'bounce' })
  }
  return J
}

function solve(r, b, f, events, dt) {
  const floor = groundAt(f.s, f.x, r.route)
  // Leaving the pad early ends the coupled contact, even during its return stroke.
  if (r.pad && floor?.surface !== 'soft') {
    r.compression = r.springV = 0
    r.pad = null
  }
  let touching = false,
    force = 0
  if (floor && f.height > floor.y + (r.grounded ? -0.02 : 0.5 * b.radius)) {
    const n = normalAt(f, floor)
    const gap = f.height - floor.y
    const pad =
      floor.surface === 'soft' && !r.launched && (r.compression || (gap < r.radius * 1.22 && !r.jumps))
    const sliding = floor.surface === 'ice' || floor.surface === 'milk'
    const mu = r.squeeze ? 0.025 : sliding ? 0.022 : floor.surface === 'sticky' ? 2.4 : 1.15
    const impact = -b.velocity.dot(n)
    const applied = pad
      ? spring(r, b, n, gap, events, dt)
      : b.contact(n, gap * n.dot(f.up) + r.flatten, mu, -r.flattenV)
    if (f.s < springAt(f.s, r.route)?.lip) {
      r.takeoffVelocity += applied / 2.5
    }
    force = applied / (dt * b.mass)
    touching = pad ? !r.launched : applied > 0 && impact > -4
    if (touching) {
      if (!r.grounded && r.contactTime > 0.2) events.push({ type: 'land', impact })
      r.grounded = true
      r.coyote = r.jumps = r.contactTime = 0
      r.normal = [0, n.dot(f.up), -n.dot(f.forward)]
      r.roadId = floor.id
      r.surface = floor.surface
      r.launchY = floor.y
    }
    // A soft funnel compresses against a descending ceiling. Its contact
    // normal has a backward component, so squeezing costs momentum.
    if (sky && f.x < 0 && f.s > 652 && f.s < 682) {
      const ceiling = 1.14 + Math.max(0, 671.6 - f.s) * 0.18 + Math.max(0, f.s - 672.5) * 0.24
      const down = f.up.clone().negate()
      if (f.s < 671.6) down.addScaledVector(f.forward, -0.18).normalize()
      b.contact(down, (ceiling - gap) * 0.985, 0)
    }
    if (guarded(f.s) && gap < 2.1) {
      for (const sign of [-1, 1]) {
        const edge = sign < 0 ? floor.left : floor.right
        const road = roadById.get(floor.id)
        if (!road.innerGuard && Math.abs(edge) < 1.5 && floor.right - floor.left < 9) continue
        const n = f.right.clone().multiplyScalar(-sign)
        if (road.wide) {
          const slope = (road.sample(f.s + 0.2).right - road.sample(f.s - 0.2).right) / 0.4
          n.addScaledVector(f.forward, slope).normalize()
        }
        const sideImpulse = b.contact(
          n,
          (f.x - edge) * n.dot(f.right),
          sky && f.s >= 1665 && f.s <= 1910 ? 0.012 : 0.045,
        )
        if (sideImpulse > b.mass * 0.61 && r.time >= (r.nextRailSound ?? 0)) {
          events.push({ type: 'rail', side: sign, impact: sideImpulse / b.mass })
          r.nextRailSound = r.time + 0.245
        }
      }
    }
  }
  // A compliant contact patch stores and returns energy. Its compression
  // changes the collision support on the next substep as well as the skin.
  const omega = r.hard ? 60 : 25
  const coefficient = r.hard ? 0.22 : 1.25
  r.load += (force / GRAVITY - r.load) * (1 - Math.exp(-dt * 21))
  r.flattenV += dt * (coefficient * force - 2 * 0.59 * omega * r.flattenV - omega ** 2 * r.flatten)
  r.flatten += dt * r.flattenV
  const bound = (r.hard ? 0.05 : 0.39) * b.radius
  if (r.flatten > bound || r.flatten < -0.14 * b.radius) {
    r.flatten = Math.max(-0.14 * b.radius, Math.min(bound, r.flatten))
    r.flattenV = 0
  }
  if (!touching) {
    r.contactTime += dt
    // Rolling over small surface ripples should not reset the jump count.
    if (r.grounded && (!floor || r.contactTime > 0.036)) {
      r.coyote = COYOTE
      r.grounded = false
      r.surface = 'air'
      r.roadId = null
    }
  }
}
function move(r, input, events) {
  r.route = routeAt(r.s, r.x, r.route)
  const b = (r.physics ??= place(r))
  if (!(b instanceof SoftBody)) SoftBody.restore(b)
  let f = locate(b.center, r.s, r.route)
  inputForces(r, b, f, input, events)
  const axis = clamp(input.axis || 0, 1)
  r.glideTime = input.held && !r.grounded ? r.glideTime + SOLVER_DT : 0
  r.gliding = r.glideTime > 0.15 && b.velocity.y < 0
  for (let i = 0; i < 4; i++) {
    const prev = f.s
    // Net displacement is excited by the actual normal impulse on its bed.
    r.takeoffVelocity -= ((260 * r.takeoffTravel + 9 * r.takeoffVelocity) * SOLVER_DT) / 4
    r.takeoffTravel += (r.takeoffVelocity * SOLVER_DT) / 4
    integrate(r, b, f, axis, SOLVER_DT / 4)
    f = locate(b.center, f.s, r.route)
    solve(r, b, f, events, SOLVER_DT / 4)
    if (bedroom && r.grounded && r.toyRace?.state === 'racing') brakeContact(r, f, events)
    const ramp = springAt(prev, r.route)
    if (ramp?.speed && prev < ramp.lip && f.s >= ramp.lip && (r.grounded || r.coyote)) {
      // A forward angled kicker catches the roller at the lip. Resolve its
      // closing speed against the finite moving mass of a spring plunger.
      const closing = ramp.speed - b.velocity.dot(f.forward)
      if (winter || closing > 0) kick(b, f.forward, closing * (winter ? 0.98 : 0.9), -0.04)
      r.takeoffVelocity -= 3.8
      events.push({ type: 'bounce' })
    }
    for (const strip of BOOSTS) {
      if (
        prev < strip.start &&
        f.s >= strip.start &&
        Math.abs(f.x - strip.x) < strip.width / 2 &&
        (r.grounded || r.coyote)
      ) {
        const push = Math.max(0, (strip.speed ?? 77) - b.velocity.dot(f.forward))
        if (push > 0) kick(b, f.forward, push * 0.92, -0.06)
        events.push({ type: 'turbo' })
      }
    }
    if (sky && prev < 2320 && f.s >= 2320 && r.grounded) {
      kick(b, f.forward, Math.min(28, Math.max(0, 73 - b.velocity.dot(f.forward))), -0.065)
      events.push({ type: 'turbo' })
    }
    if (sky && prev < LOOP.boost && f.s >= LOOP.boost && r.grounded) {
      kick(b, f.forward, Math.min(39, Math.max(0, 78 - b.velocity.dot(f.forward))), -0.065)
      events.push({ type: 'turbo' })
    }
  }
  f = locate(b.center, f.s, r.route)
  readPose(r, b, f)
  if (!r.grounded) {
    // A short jump can hit the front of the next island below the lip.
    // The top can catch a shallow overlap. A lower hit strikes the front face.
    const next = groundAt(r.s + b.radius, r.x, r.route)
    const edge = next && roadById.get(next.id).start
    if (next && edge > r.s && f.height < next.y + 0.5 * b.radius && f.height > next.y - 3.35) {
      fail(r, events, 'Missed the landing')
      r.crash.lip = { s: edge, y: next.y }
      return
    }
  }
  const landing = r.s > springAt(r.s, r.route)?.lip
  if (r.y < (landing ? -10 : -3) || r.speed < -2 || !Number.isFinite(r.s))
    fail(r, events, 'Missed the landing')
}
function readPose(r, b, f) {
  r.s = f.s
  r.x = f.x
  r.speed = b.velocity.dot(f.forward)
  r.vx = b.velocity.dot(f.right)
  r.vy = b.velocity.dot(f.up)
  r.y = r.grounded ? r.launchY - r.compression : f.height - b.radius
  b.pose(r, f)
  // The compressed patch displaces volume into the equator. In free
  // flight the spring keeps its momentum and oscillates back to rest.
  const height = Math.max(0.56, 1 - r.flatten / b.radius)
  const spread = 1 / Math.sqrt(height)
  for (let i = 0; i < 9; i++) r.body.deform[i] *= i >= 3 && i < 6 ? height : spread
  if (r.grounded) r.body.normal = r.normal
}

function slidePuck(r, events) {
  const p = r.puck
  if (p.pressed) return
  if (!p.speed) {
    const dx = p.x - r.x
    const gap = Math.hypot(p.s - r.s, dx)
    if (gap > r.radius + puck.width / 2 || r.y > puck.height || r.y < -0.5 || r.s > p.s) return
    p.speed = r.speed * 1.58
    p.vx = p.speed * 0.02 * dx + r.vx * 0.3
    kick(r.physics, frame(r.s, r.route).forward, -p.speed * 0.09, 0.36)
    events.push({ type: 'kick' })
  }
  p.speed = approach(p.speed, 0, 1.6)
  p.vx = approach(p.vx, 0, 0.15)
  p.s += p.speed * SOLVER_DT
  p.x += p.vx * SOLVER_DT
  // Edge bumpers on the ice lane absorb some of a glancing strike.
  if (Math.abs(p.x - puck.x) > 2.5) {
    p.x = puck.x + Math.sign(p.x - puck.x) * 2.5
    p.vx *= -0.55
  }
  if (Math.hypot(p.s - button.s, p.x - button.x) < button.width / 2 + puck.width * 0.4) {
    p.pressed = true
    // The recess catches the puck as it crosses the switch lip.
    p.s = button.s
    p.x = button.x
    p.vx = p.speed = 0
    events.push({ type: 'button' })
  } else if (p.s > gate.s - 5) {
    p.s = gate.s - 5
    p.speed = p.vx = 0
  }
}

function obstacles(r, previousS, events) {
  if (puck && r.s > puck.s - 40 && r.s < gate.s + 8) slidePuck(r, events)
  for (const o of OBSTACLES) {
    if (Math.abs(o.s - r.s) > 4) continue
    const side = routeAt(o.s, o.x)
    if (r.route && side && side !== r.route) continue
    const hit = o.s - (o.type === 'squeeze' ? 2 : r.radius + 0.36)
    if (
      previousS >= hit ||
      r.s < hit ||
      (!(winter && o.type === 'gate') && Math.abs(o.x - r.x) > o.width / 2 + r.radius)
    )
      continue
    if (o.type === 'fence' && r.y < o.height) return fail(r, events, 'Jump over the fence', o)
    if (o.type === 'wall') {
      if (r.broken.has(o.id) || r.y > o.y + o.height) continue
      if (!r.dash)
        return fail(
          r,
          events,
          bedroom
            ? 'Dash through the toy blocks'
            : winter
              ? 'Dash through the presents'
              : 'Dash through the crates',
          o,
        )
      const loss = r.speed * (o.width > 8 ? 0.3 : 0.2)
      kick(r.physics, frame(r.s, r.route).forward, -loss, 0.36)
      r.broken.add(o.id)
      r.impacts[o.id] = { time: r.time, x: r.x - o.x, impulse: loss * r.physics.mass }
      events.push({ type: 'break', obstacle: o, impulse: loss * r.physics.mass })
    }
    if (o.type === 'squeeze') {
      r.squeeze = 0.27
      events.push({ type: 'squeeze' })
    }
    if (o.type === 'gate' && !r.puck.pressed)
      return fail(r, events, 'Hit the puck straight onto the switch', o)
  }
}

function collect(r, events) {
  if (farm) chaseHens(r)
  // Sorted by spawn station. Only hens can travel beyond the stationary
  // pickup window, so keep testing their live positions while in pursuit.
  let lo = 0,
    hi = ITEMS.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (ITEMS[mid].s < r.s - (farm ? 40 : 2.5)) lo = mid + 1
    else hi = mid
  }
  for (let i = lo; i < ITEMS.length; i++) {
    const spawn = ITEMS[i]
    if (spawn.s - r.s > 2.5) break
    const item = r.flock[spawn.id] ?? spawn
    const dz = item.s - r.s
    if (Math.abs(dz) > 2.5 || r.taken.has(item.id)) continue
    const side = routeAt(item.s, item.x)
    if (r.route && side && r.route !== side) continue
    const reach = r.radius + (item.type === 'gem' ? 0.55 : 0.89)
    const distance = Math.hypot(dz, item.x - r.x, item.y - r.y - r.body.lift)
    // Keep head-on contact in sync with the roll. At closest approach
    // allow a little extra reach beside or above a friend, even at speed.
    const besideFriend = item.type === 'friend' && Math.abs(dz) <= 0.5 && distance <= reach + 0.55
    if (distance > reach && !besideFriend) continue
    if (item.type !== 'gem' && r.y < (groundAt(item.s, item.x)?.y ?? -Infinity) - 0.08) continue
    r.taken.add(item.id)
    events.push({ type: item.type, item })
    if (item.type === 'gem') {
      r.gems++
      r.score++
    } else if (item.type === 'kiki') {
      r.hard = HARD_DURATION
    } else if (item.type === 'friend') {
      r.friends.push(item.id)
      r.radius = 0.82 * Math.cbrt(1 + r.friends.length * 0.6)
      r.score += 50
    } else if (item.type === 'chicken') {
      r.chickens.push(item.id)
      r.score += 50
    } else if (item.type === 'rare') {
      r.rare = true
      r.score += 100
    }
  }
}

export function step(r, input = {}) {
  const events = []
  if (r.done) return events
  r.time += DT
  if (r.respawn) {
    wipeout(r)
    r.respawn = approach(r.respawn, 0, 1 / PACE)
    if (!r.respawn) {
      const { time, falls, checkpoint, saved } = r
      Object.assign(r, initial(), progress(saved), {
        time,
        falls,
        attemptStart: time,
        s: checkpoint,
        speed: checkpoint ? 48 : 21,
        roadId: groundAt(checkpoint, 0).id,
      })
      events.push({ type: 'respawn' })
    }
    return events
  }

  for (const key of ['dash', 'cooldown', 'hard', 'squeeze', 'coyote', 'jumpBuffer']) {
    const before = r[key]
    r[key] = approach(before, 0, 1)
    if (key === 'hard' && before && !r[key]) events.push({ type: 'soften' })
  }
  const previousS = r.s
  move(r, input, events)
  if (!r.respawn) obstacles(r, previousS, events)
  if (r.respawn) return events
  collect(r, events)
  if (bedroom) updateToyRace(r, events, DT)
  for (const s of CHECKPOINTS) {
    if (previousS < s && r.s >= s && groundAt(r.s, r.x) && r.y >= -0.15) {
      r.checkpoint = s
      r.saved = progress(r)
      events.push({ type: 'checkpoint', s })
    }
  }
  if (r.s >= LENGTH && r.y > -0.5) {
    r.done = true
    events.push({ type: 'finish' })
  }
  return events
}

export const CATCH_TIME = 1.65
// The race timer stops at the finish line. The same six masses continue
// rolling into the pocket. Its spring absorbs momentum, then returns it.
export function stepCatch(r) {
  const b = r.physics
  if (!r.done || !b) return
  const dt = SOLVER_DT / 4
  let f = locate(b.center, r.s, r.route)
  let hit = false
  for (let i = 0; i < 4; i++) {
    const depth = f.s - (LENGTH + 11)
    if (!r.caught && depth >= 0) {
      r.caught = true
      hit = true
    }
    b.impulse(up, -GRAVITY * b.mass * dt)
    if (r.caught) {
      const vx = b.velocity.dot(f.right)
      const speed = b.velocity.dot(f.forward)
      kick(b, f.forward, -(76 * depth + 10.2 * speed) * dt, 0.18)
      kick(b, f.right, -(48 * f.x + 11 * vx) * dt, 0.09)
      // The deep pile brakes rolling as well as sliding. Damp the velocity
      // relative to the centre without removing its linear momentum.
      const factor = 1 - Math.exp(-7 * dt)
      for (const node of b.nodes) node.v.lerp(b.velocity, factor)
    } else {
      kick(b, f.forward, -0.002 * b.velocity.dot(f.forward) ** 2 * dt)
      kick(b, f.right, -(20 * f.x + 7 * b.velocity.dot(f.right)) * dt)
    }
    b.drift(dt, false, r.radius)
    f = locate(b.center, f.s, r.route)
    solve(r, b, f, [], dt)
  }
  readPose(r, b, f)
  return hit
}

// Ease wall-clock time, preserving the fixed physics tick and plane path.
export function flybyScale(r) {
  if (!sky) return 1
  const start = 210,
    end = 285
  if (r.s < start || r.s > end || r.respawn) return 1
  const w = Math.min(1, (r.s - start) / 19, (end - r.s) / 24)
  return 1 - 0.55 * w * w * (3 - 2 * w)
}
