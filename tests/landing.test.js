import test from 'node:test'
import assert from 'node:assert/strict'
import { CATCH_TIME, DT, createRun, step, stepCatch } from '../src/run.js'
import { LENGTH, groundAt } from '../src/course.js'
import { routes, steer } from './controls.js'

for (const x of [-5, 5]) {
  for (const speed of [22, 52, 84]) {
    test(`catcher stops a finish at x=${x} and ${speed} m/s`, () => {
      // Cross the line in one normal tick to initialize the rolling body.
      const r = Object.assign(createRun(), { s: LENGTH - 0.08, x, speed })
      step(r)
      assert.ok(r.done)
      const finishTime = r.time
      const pocket = LENGTH + 11
      let hits = 0,
        depth = 0,
        recoiled = false
      for (let tick = 0; tick < Math.round(CATCH_TIME / DT); tick++) {
        if (stepCatch(r)) {
          hits++
          assert.ok(r.s >= pocket, 'impact fired before reaching the net')
        }
        depth = Math.max(depth, r.s - pocket)
        if (hits && r.speed < 0) recoiled = true
        assert.ok(groundAt(r.s, r.x), 'escaped the finish island')
      }
      assert.equal(hits, 1)
      assert.ok(depth > 0.5 && depth <= 6 && recoiled, `net travel ${depth} m`)
      assert.ok(r.grounded && Math.hypot(r.s - pocket, r.x) < 0.1)
      assert.ok(r.physics.velocity.length() < 0.5, 'still moving at the start of scoring')
      assert.equal(r.time, finishTime)
    })
  }
}

// Keep the mass, spin and deformation from the actual harvest line. Record
// the reference button ticks beyond 1500 m so each replay can vary only timing.
function harvestApproach() {
  const run = createRun()
  const axis = steer('harvest')
  const taps = routes.harvest.filter(([, key]) => key === 'jump' || key === 'dash')
  const times = {}
  let approach,
    start,
    next = 0
  for (let tick = 0; tick < 60 / DT && !run.falls; tick++) {
    if (!approach && run.s >= 1500) {
      approach = structuredClone(run)
      start = tick
    }
    const input = { axis: axis(run.s) }
    while (taps[next]?.[0] <= run.s + 1e-6) {
      const [, key, , name] = taps[next++]
      input[key] = true
      if (approach) times[name] = tick - start
    }
    if (times.boost !== undefined) break
    step(run, input)
  }
  assert.ok(approach?.grounded && approach.x < 0 && approach.friends.length >= 3)
  assert.ok(times.takeoff < times.second && times.second < times.boost)
  return { approach, times }
}

test('gold jump landings absorb the ledge overlap without launching Bouba again', (t) => {
  const { approach, times } = harvestApproach()
  let landed = 0,
    atLip = 0
  for (let shift = -20; shift <= 4; shift++) {
    const r = structuredClone(approach)
    const label = `shift ${shift} ticks`
    let contact = false
    for (let tick = 0; tick < 5 / DT && r.s < 1646 && !r.falls; tick++) {
      const events = step(r, {
        jump: tick === times.takeoff + shift || tick === times.second + shift,
        dash: tick === times.boost + shift,
      })
      if (!contact && events.some((e) => e.type === 'land')) {
        assert.ok(r.s >= 1612, label)
        contact = true
        landed++
        if (r.s < 1613) atLip++
      }
      if (contact) {
        // The soft shell can briefly lose contact. Track the physical centre
        // above the platform rather than requiring continuous grounded flags.
        const floor = groundAt(r.s, r.x)
        assert.ok(floor, label)
        const rise = r.y + r.body.lift - r.radius - floor.y
        assert.ok(r.vy < 5 && rise < 0.25, `${label}: rose ${rise} m at ${r.vy} m/s`)
      }
    }
    if (contact) assert.ok(!r.falls && r.s >= 1646 && r.rare, label)
    else assert.ok(shift !== 0 && r.falls, `${label}: expected a landing or a missed ledge`)
  }
  assert.ok(atLip > 0 && landed > atLip, 'sample both lip and clear-deck contacts')
  t.diagnostic(`${landed} landings, ${atLip} within a metre of the lip`)
})
