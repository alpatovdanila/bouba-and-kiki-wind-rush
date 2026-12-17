import test from 'node:test'
import assert from 'node:assert/strict'
import { LENGTH } from '../src/course.js'
import { LOOP, frame, locate, world } from '../src/path.js'

test('the loop climbs, inverts, descends and returns to a level exit', () => {
  const at = (turn) => frame(LOOP.start + turn * (LOOP.end - LOOP.start))
  assert.ok(at(0).up.y > 0.99)
  assert.ok(at(0.25).forward.y > 0.9)
  assert.ok(at(0.5).up.y < -0.99)
  assert.ok(at(0.5).center.y - at(0).center.y > 20)
  assert.ok(at(0.75).forward.y < -0.9)
  assert.ok(at(1).up.y > 0.99)
  assert.ok(at(1).center.distanceTo(at(0).center) > 12, 'Entry and exit overlap')
})

test('contact projection stays on the correct road through banking and inversion', () => {
  for (let s = 0; s <= LENGTH; s += 0.5) {
    const f = frame(s)
    assert.ok(Math.abs(f.up.dot(f.forward)) < 1e-6)
    assert.ok(Math.abs(f.center.distanceTo(frame(s + 0.5).center) - 0.5) < 0.001)
    // Predict the new contact from the previous step at up to 72 m/s.
    for (const x of [-5, 5]) {
      for (const y of [0, 1, 4]) {
        const hit = locate(world(s, x, y), s - 0.6)
        const error = Math.hypot(hit.s - s, hit.x - x, hit.height - y)
        assert.ok(error < 0.001, `Projection error at ${s} m = ${error} m`)
      }
    }
  }
})

test('both banked turns cross another deck with vertical clearance', () => {
  for (const [a, b] of [
    [666.75, 940.5],
    [1649, 1922.5],
  ]) {
    const lower = world(a)
    const upper = world(b)
    assert.ok(Math.hypot(upper.x - lower.x, upper.z - lower.z) < 1)
    assert.ok(Math.abs(upper.y - lower.y) > 30)
    assert.ok(Math.abs(frame((a + b) / 2).bank) > Math.PI / 6)
  }
})
