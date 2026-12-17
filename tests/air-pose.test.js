import assert from 'node:assert/strict'
import test from 'node:test'
import { Object3D, Quaternion, Vector3 } from 'three/webgpu'

process.env.WIND_RUSH_LEVEL = 'orchard'
const { airPose } = await import('../src/air-pose.js')
const { DT, createRun, step } = await import('../src/run.js')
const { frame, world } = await import('../src/path.js')

function setup() {
  const face = new Object3D(),
    root = new Object3D(),
    camera = new Object3D()
  face.rotation.x = -0.285
  const animation = airPose(face)
  const visible = new Quaternion()
  function draw(run, dt) {
    const road = frame(run.s)
    root.position.copy(world(run.s, run.x, run.y + run.radius))
    root.quaternion.copy(road.rot)
    camera.position.copy(root.position).add(new Vector3(1, 5, 11).applyQuaternion(road.rot))
    camera.quaternion.copy(road.rot)
    const spin = run.spin.slice()
    visible.fromArray(spin)
    const smile = animation.update(dt, run, visible, root, camera)
    assert.deepEqual(run.spin, spin)
    return smile
  }
  function view() {
    return root.quaternion.clone().multiply(visible).multiply(face.quaternion)
  }
  function checkCamera() {
    const forward = new Vector3(0, 0, 1).applyQuaternion(view())
    const eye = camera.position.clone().sub(root.position)
    assert.ok(forward.angleTo(eye) < 0.04)
    const up = new Vector3(0, 1, 0)
      .applyQuaternion(view())
      .applyQuaternion(camera.quaternion.clone().invert())
    assert.ok(Math.abs(up.x) < 0.28 && up.y > 0)
  }
  return { draw, visible, checkCamera }
}

test('The launch smile looks into the chase camera and ordinary hops keep the solver rotation', () => {
  const run = createRun(),
    { draw, visible, checkCamera } = setup()
  let jumped = false,
    views = 0,
    short = 0
  for (let tick = 0; tick < 2000 && run.s < 467; tick++) {
    const jump = !jumped && run.s >= 421.2
    step(run, { jump })
    jumped ||= jump
    if (tick % 2) continue
    const smile = draw(run, DT * 2)
    if (run.s > 235 && run.s < 250) {
      assert.equal(smile, 1)
      checkCamera()
      views++
    }
    if (run.s > 280 || run.grounded) {
      assert.equal(smile, 0)
      assert.deepEqual(visible.toArray(), run.spin)
      if (jumped && !run.grounded) short++
    }
  }
  assert.ok(views > 10 && short > 10)
  assert.equal(run.falls, 0)
})

test('A high double jump eases into a smile and returns to a moving spin before touchdown', () => {
  for (const fps of [30, 60, 120]) {
    const { draw, visible, checkCamera } = setup()
    const run = { ...createRun(), s: 400, grounded: false, jumps: 2, vy: 9, y: 3.4, contactTime: 0.4 }
    for (let i = 0; i < fps; i++) {
      run.spin = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), (-49 * i) / fps).toArray()
      run.contactTime += 1 / fps
      if (i / fps >= 0.65) {
        run.vy = -11
        run.y = 2.4
      }
      const smile = draw(run, 1 / fps)
      if (i === 0) assert.equal(smile, 0)
      if (i / fps > 0.3 && i / fps < 0.65) {
        assert.equal(smile, 1)
        checkCamera()
      }
      if (i / fps > 0.87) {
        assert.equal(smile, 0)
        assert.deepEqual(visible.toArray(), run.spin)
      }
    }
  }
})

test('In flight the original arc blink replaces both eyes briefly after a second', async () => {
  const { face } = await import('../src/bouba.js')
  const { root, pose } = face(new Object3D(), false, true)
  const [left, arc, , right, other] = root.children
  for (const [seconds, closed] of [
    [0.6, false],
    [1, false],
    [1.08, true],
    [1.18, false],
  ]) {
    pose(seconds, 0, false, false, 1, seconds)
    for (const eye of [left, right]) assert.equal(eye.visible, !closed)
    for (const lid of [arc, other]) assert.equal(lid.visible, closed)
  }
})
