import test from 'node:test'
import assert from 'node:assert/strict'
import { Quaternion, Vector3 } from 'three/webgpu'
import { SoftBody } from '../src/soft-body.js'
import { DT as raceStep, PACE } from '../src/run.js'

const DT = raceStep * PACE
const zero = new Vector3()
const up = new Vector3(0, 1, 0)
const fresh = () => new SoftBody(zero, new Quaternion(), 1, zero, zero)

test('an off-centre impulse transfers linear and angular momentum to the nodes', () => {
  const body = fresh()
  const contact = new Vector3(0.7, -0.5, 0.1)
  const impulse = new Vector3(1, 4, 2)
  body.impulse(impulse.clone().normalize(), impulse.length(), contact)
  const angular = new Vector3(),
    linear = new Vector3()
  for (const { p, v } of body.nodes) {
    const momentum = v.clone().multiplyScalar(body.mass / body.nodes.length)
    linear.add(momentum)
    angular.add(p.clone().sub(body.center).cross(momentum))
  }
  assert.ok(linear.distanceTo(impulse) < 1e-8)
  assert.ok(angular.distanceTo(contact.clone().cross(impulse)) < 1e-8)
})

test('soft material compresses further than hard material and both recover in free flight', () => {
  const deflection = (hard) => {
    const body = fresh()
    body.impulse(up, 3, new Vector3(0, -0.8, 0))
    let peak = 0
    for (let i = 0; i < 4 / DT; i++) {
      body.drift(DT / 4, hard, 1)
      peak = Math.max(peak, 1 - body.basis.elements[4])
    }
    assert.ok(Math.abs(body.center.y - 3) < 1e-8)
    assert.ok(Math.abs(body.velocity.y - 3) < 1e-8)
    assert.ok(Math.abs(body.basis.determinant() - 1) < 1e-4)
    return peak
  }
  const hard = deflection(true)
  const soft = deflection(false)
  assert.ok(hard > 0 && soft > 2 * hard)
})

test('free-flight spin conserves angular momentum while the centre coasts', () => {
  const body = new SoftBody(zero, new Quaternion(), 1, new Vector3(3, 10, -24), new Vector3(-24, 0, -3))
  const momentum = () =>
    body.nodes
      .reduce(
        (sum, m) => sum.add(m.p.clone().sub(body.center).cross(m.v.clone().sub(body.velocity))),
        new Vector3(),
      )
      .multiplyScalar(body.mass / 6)
  const initial = momentum()
  for (let i = 0; i < 240; i++) body.drift(DT / 4, false, 1)
  assert.ok(initial.distanceTo(momentum()) < 1e-8)
  assert.ok(body.center.distanceTo(new Vector3(1.5, 5, -12)) < 1e-8)
  assert.ok(body.rotation.angleTo(new Quaternion()) > 0.1)
})
