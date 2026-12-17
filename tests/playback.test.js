import test from 'node:test'
import assert from 'node:assert/strict'
import { playback } from '../src/playback.js'
import { createRun, step } from '../src/run.js'

test('Interpolated display poses preserve the solved nodes, orientation and shape', () => {
  const r = createRun(),
    player = playback()
  step(r, {})
  const s = r.s,
    shape = r.body.deform.slice()
  player.capture(r)
  step(r, { axis: 1 })
  const current = r.s,
    after = r.body.deform.slice(),
    spin = r.spin.slice()
  const pose = player.sample(r, 0.5)
  assert.ok(Math.abs(pose.s - (s + current) * 0.5) < 1e-8)
  assert.ok(Math.abs(Math.hypot(...pose.spin) - 1) < 1e-6)
  for (let i = 0; i < 9; i++) assert.ok(Math.abs(pose.body.deform[i] - (shape[i] + after[i]) * 0.5) < 1e-8)
  assert.equal(r.s, current)
  assert.deepEqual(r.body.deform, after)
  assert.deepEqual(r.spin, spin)
})
test('Reset, collision, finish and checkpoint respawn cut display interpolation', () => {
  const r = createRun(),
    player = playback()
  player.capture(r)
  const next = createRun()
  assert.equal(player.sample(next, 0.5), next)
  r.crash = { age: 0 }
  assert.equal(player.sample(r, 0.1), r)
  r.crash = null
  r.done = true
  assert.equal(player.sample(r, 0.5), r)
  r.done = false
  r.attemptStart = 12
  assert.equal(player.sample(r, 0.9), r)
  player.capture(r)
  player.clear()
  assert.equal(player.sample(r, 0.5), r)
})
