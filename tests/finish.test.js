import test from 'node:test'
import assert from 'node:assert/strict'
import { Quaternion, Vector3 } from 'three/webgpu'
import { routes, steer } from './controls.js'
import { Membrane } from '../src/bouba.js'
import { actionCue, TARGET } from '../src/course.js'
import { LOOP } from '../src/path.js'
import { DT, createRun, step } from '../src/run.js'
import { readProgress, bank, completion } from '../src/progress.js'

test('rotating membrane respects the contact plane, rebounds and recovers its resting volume', () => {
  const shell = new Membrane()
  const spin = new Quaternion()
  const axis = new Vector3(1, 0, 0)
  const up = new Vector3(0, 1, 0)
  const volume = () => shell.radius.reduce((sum, d) => sum + d ** 3, 0) / shell.radius.length
  for (let i = 0; i < 24; i++) {
    spin.setFromAxisAngle(axis, (Math.PI * i) / 12)
    shell.update(DT * 2, false, spin, up, 0.76)
    const material = shell.geo.attributes.position
    let lowest = Infinity
    for (let j = 0; j < material.count; j++) {
      const p = new Vector3().fromBufferAttribute(material, j).applyQuaternion(spin)
      lowest = Math.min(lowest, p.y)
    }
    assert.ok(Math.abs(lowest + 0.76) < 0.001)
  }
  assert.ok(Math.min(...shell.radius) < 0.8)
  shell.impact(6.6)
  for (let i = 0; i < 9; i++) shell.integrate(DT, false, Infinity)
  assert.ok(shell.squeeze > 0.25)
  for (let i = 0; i < 110; i++) shell.integrate(DT, false, Infinity)
  assert.ok(Math.abs(shell.squeeze) < 0.015)
  assert.ok(Math.abs(volume() - 1) < 0.025)
  assert.ok(Math.min(...shell.radius) > 0.95)
  for (let i = 0; i < 90; i++) shell.integrate(DT, true, Infinity)
  assert.ok(Math.max(...shell.radius) > 1.1)
  assert.ok(Math.abs(volume() - 1) < 0.09)
})

function react(route, { hasGold = false, stop = Infinity, delayTicks = Math.round(0.25 / DT) } = {}) {
  const r = createRun(hasGold)
  let cue = ''
  let next = ''
  let delay = 0
  const axis = steer(route)
  const loopSpeeds = []
  while (!r.falls && !r.done && r.time < 90 && r.s < stop) {
    const text = actionCue(r)
    if (text && cue !== text) {
      next = text
      const gold = text === 'Jump!' && r.s > 1500 && r.s < 1530 && r.x < 0
      delay = gold ? Math.round(0.19 / DT) : delayTicks
    }
    cue = text
    const action = delay-- === 0 ? next : ''
    if (r.s >= LOOP.start && r.s <= LOOP.end) {
      assert.ok(r.grounded && r.speed > 0, 'Lost contact in the vertical loop')
      loopSpeeds.push(r.speed)
    }
    step(r, {
      axis: axis(r.s),
      jump: action.startsWith('Jump'),
      dash: /dash/i.test(action),
    })
  }
  assert.ok(r.done || r.s >= stop, `Stopped at ${r.s.toFixed(1)} m, x = ${r.x.toFixed(2)}`)
  assert.ok(loopSpeeds.length > 0 && Math.max(...loopSpeeds) - Math.min(...loopSpeeds) > 1)
  assert.equal(r.falls, 0)
  return r
}

test('following prompts near 250 ms and 190 ms at gold earns 100% in two finishes', () => {
  const left = react('left')
  assert.equal(left.rare, true)
  assert.deepEqual(left.friends, ['friend0', 'friend3', 'friend4', 'friend5'])
  assert.equal(left.score, left.gems + 300)
  const one = bank(readProgress(), left)
  assert.equal(completion(one), 71)
  const right = react('right', { hasGold: one.rare })
  assert.deepEqual(right.friends, ['friend0', 'friend1', 'friend5', 'friend6', 'friend2'])
  assert.equal(right.score, right.gems + 350)
  const two = bank(one, right)
  assert.equal(two.friends.length, 7)
  assert.equal(completion(two), 100)
  assert.equal(two.best, Math.max(left.score, right.score))
  assert.equal(completion({ ...two, gems: TARGET - 1 }), 99)
  assert.ok(completion({ ...two, rare: false, gems: 10000 }) < 100)
})

// One extra tick on ordinary cues used to make Bouba miss the switch.
// Keep all steering holds and the golden takeoff delay fixed.
const ordinary = Math.round(0.25 / DT)
for (const delayTicks of [Math.round(0.2 / DT), ordinary, ordinary + 1, Math.round(0.292 / DT)]) {
  test(`both mixed routes press the switch and rescue seven friends at ${delayTicks} ticks per cue`, () => {
    for (const route of ['weave', 'harvest']) {
      const r = react(route, { delayTicks })
      assert.equal(r.puck.pressed, true)
      assert.deepEqual(r.friends, [
        'friend0',
        'friend1',
        'friend3',
        'friend4',
        'friend5',
        'friend6',
        'friend2',
      ])
      assert.equal(r.rare, route === 'harvest')
      assert.equal(r.score, r.gems + (r.rare ? 450 : 350))
      if (route === 'harvest') assert.equal(completion(bank(readProgress(), r)), 100)
    }
  })
}

test('after the rail ends at 2148 m, the uphill route needs a right turn', () => {
  const bent = react('left', { stop: 2148 })
  const straight = structuredClone(bent)
  const at = bent.time
  for (let i = 0; i < 3 / DT && bent.s < 2238; i++) {
    step(bent, { axis: bent.s >= 2175 ? 1 : 0 })
    if (!straight.falls) step(straight)
  }
  assert.ok(bent.s >= 2238 && !bent.falls)
  assert.ok(straight.falls && straight.s < 2238 && straight.x < -6)
  assert.ok(straight.time - at > 0.25)
})

test('the racing line takes all three optional strips and clears the course faster', () => {
  const normal = react('right')
  const r = createRun()
  const axis = steer('race')
  const taps = routes.race.filter(([, key]) => key === 'jump' || key === 'dash')
  const boosts = []
  while (!r.done && !r.falls && r.time < normal.time) {
    const input = { axis: axis(r.s) }
    if (taps[0]?.[0] <= r.s) input[taps.shift()[1]] = true
    for (const event of step(r, input)) if (event.type === 'turbo') boosts.push(r.s)
  }
  assert.ok(r.done && !r.falls && r.time < normal.time)
  assert.ok(r.gems >= TARGET)
  for (const s of [724, 1704, 1974]) {
    assert.ok(
      boosts.some((at) => Math.abs(at - s) < 2),
      `Missed the boost at ${s} m`,
    )
  }
})

test('incomplete and under-target runs do not unlock progress', () => {
  const empty = readProgress()
  const run = createRun()
  run.gems = run.score = TARGET
  assert.equal(bank(empty, run), empty)
  run.done = true
  run.score = run.gems = TARGET - 1
  assert.equal(bank(empty, run), empty)
  run.gems = run.score = TARGET
  assert.equal(bank(empty, run).clears, 1)
})
