import assert from 'node:assert/strict'
import test from 'node:test'
import { BufferGeometry, Color } from 'three/webgpu'
import { twist, express, reverse } from './extra-controls.js'
process.env.WIND_RUSH_LEVEL = 'bedroom'
const { checkCourse } = await import('./extra-course.js')
const { frame, world, LOOPS } = await import('../src/path.js')
const { CHECKPOINTS, FORKS, ITEMS, OBSTACLES, actionCue } = await import('../src/course.js')
const { OPEN_ARCS, RAILS, SKYWAY, groundAt, guarded, railHeight } = await import('../src/toybox.js')
const { createRun, step, DT } = await import('../src/run.js')
const { laneSigns } = await import('../src/friend-lanes.js')
const { compactBoard } = await import('../src/bedroom-track.js')
const { grid, vec } = await import('../src/forms.js')
checkCourse(
  [
    ['Friend path', twist, [-1, 1]],
    ['Centre pair', express, [2, 2]],
    ['Reverse weave', reverse, [1, -1]],
  ],
  [
    [
      [-1, -110],
      [2, -50],
      [1, 0],
    ],
    [
      [-1, -65],
      [2, -23],
      [1, 33],
    ],
  ],
)
test('All board details share compact streams and retain every indexed vertex and shadow bound', () => {
  const source = grid(5, 3, (u, v) => [vec(u, u * v, v), new Color(u, v, 1 - u)])
  source.setAttribute('uv1', source.attributes.uv.clone())
  source.computeBoundingBox()
  const indices = [
    [6, 8, 12, 12, 8, 14, 8, 10, 14, 14, 10, 16],
    [6, 10, 12, 12, 10, 16],
    [1, 4, 19, 19, 4, 22],
  ]
  const levels = indices.map((list) => {
    const geo = new BufferGeometry().setIndex(list)
    for (const [name, attr] of Object.entries(source.attributes)) geo.setAttribute(name, attr)
    return geo
  })
  compactBoard(levels)
  const used = new Set(indices.flat()).size
  for (const [k, geo] of levels.entries()) {
    assert.ok(geo.boundingBox.equals(source.boundingBox))
    assert.equal(geo.index.count, indices[k].length)
    for (const [name, attr] of Object.entries(geo.attributes)) {
      assert.equal(attr, levels[0].attributes[name])
      assert.equal(attr.count, used)
      const original = source.attributes[name]
      for (const [i, old] of indices[k].entries()) {
        const vertex = geo.index.getX(i)
        for (let j = 0; j < attr.itemSize; j++) {
          assert.equal(attr.getComponent(vertex, j), original.getComponent(old, j))
        }
      }
    }
  }
})
test('Each friend has one advance portrait, with the braid turns marked before committing', () => {
  assert.equal(laneSigns.length, 8)
  assert.equal(new Set(laneSigns.map(({ s }) => s)).size, laneSigns.length)
  for (const { s, friend } of laneSigns) {
    const split = FORKS.find(({ start, end }) => friend.s > start && friend.s < end)
    assert.ok((split?.start ?? friend.s) - s >= 40)
  }
  assert.ok(laneSigns.some(({ s }) => frame(s).up.y < -0.95))
})
test('Both edges of the open straight allow a fall and a clean checkpoint restart', () => {
  assert.ok(RAILS[0][0] >= 150)
  for (const axis of [-1, 1]) {
    const r = createRun()
    for (let tick = 0; tick < 500 && !r.falls; tick++)
      step(r, { axis: tick < Math.round(0.25 / DT) ? 0 : axis })
    assert.equal(r.falls, 1)
    assert.ok(r.s < RAILS[0][0] && axis * r.x > 10.8)
    assert.equal(guarded(r.s), false)
    assert.equal(r.checkpoint, 0)
    for (let i = 0; i < 500 && r.respawn; i++) step(r)
    assert.equal(r.respawn, 0)
    assert.equal(r.s, 0)
    assert.equal(r.x, 0)
  }
})
test('Rails taper on the straights and protect loops, hairpins and spiral recovery zones', () => {
  for (const [a, b] of RAILS) {
    assert.equal(railHeight(a), 0)
    assert.equal(railHeight(b), 0)
    assert.equal(railHeight(a + 4), 0.5)
    assert.equal(railHeight(b - 4), 0.5)
  }
  for (const { start, end } of LOOPS) for (let s = start; s <= end; s++) assert.equal(railHeight(s), 1)
  for (const s of [1320, 1370, 1420, 2190, 2950, 3550, 4200]) assert.ok(guarded(s))
})
function restartBefore(start, count) {
  const checkpoint = CHECKPOINTS.filter((s) => s < start).at(-1)
  const r = createRun()
  step(r)
  r.saved.checkpoint = r.checkpoint = checkpoint
  r.saved.friends = Array.from({ length: count }, (_, j) => 'friend' + j)
  r.saved.radius = 0.82 * Math.cbrt(1 + count * 0.6)
  r.respawn = DT
  r.crash = { age: 0 }
  step(r)
  return r
}
test('The jump before the second braid launches through the gem arc and lands after a restart', () => {
  const { lip, landing } = SKYWAY
  const gems = ITEMS.filter((item) => item.row === 'soar' || item.row === 'glide')
  assert.equal(gems.length, 19)
  for (const { s, x } of gems) assert.equal(groundAt(s, x), null)
  assert.ok(frame(lip).forward.y > 0.25 && frame(landing).forward.y < -0.25)
  for (const count of [0, 5]) {
    const r = restartBefore(lip, count)
    let height = -Infinity,
      airtime = 0,
      landed = false
    for (let i = 0; i < 470 && !r.falls && r.s < FORKS[1].start; i++) {
      step(r)
      if (r.s > lip && r.s < landing) {
        assert.ok(!r.grounded)
        height = Math.max(height, r.physics.center.y)
        airtime += DT
      }
      if (r.s >= landing && r.grounded) landed = true
    }
    assert.ok(airtime > 1.1 && height > world(lip).y + 6)
    assert.ok(landed && !r.falls)
    assert.ok(gems.some((item) => r.taken.has(item.id)))
  }
})
test('The offset opening allows a clean pass or a 250 ms dash through one stack', () => {
  const pair = OBSTACLES.filter((o) => o.s === 3480)
  assert.equal(pair.length, 2)
  assert.notEqual(pair[0].id, pair[1].id)
  for (const count of [0, 7])
    for (const mode of ['coast', 'steer', 'dash']) {
      const r = restartBefore(pair[0].s, count)
      const delay = Math.round(0.25 / DT)
      let dashAt
      for (let i = 0; i < 750 && !r.falls && r.s < 3570; i++) {
        if (mode === 'dash' && !dashAt && actionCue(r) === 'Dash!') dashAt = i + delay
        step(r, { axis: mode === 'steer' && i >= delay && i < delay + 45 ? 1 : 0, dash: i === dashAt })
      }
      if (mode === 'coast') {
        assert.equal(r.falls, 1)
        assert.ok(pair.includes(r.crash.obstacle))
      } else {
        assert.equal(r.falls, 0)
        assert.ok(r.s >= 3570)
        assert.equal(r.broken.size, mode === 'dash' ? 1 : 0)
      }
    }
})
test('Each open spiral arc needs steering and allows a 250 ms response after a checkpoint restart', () => {
  for (const [i, start] of OPEN_ARCS.entries()) {
    const cue = ITEMS.find((item) => item.row === ['spiral', 'inside'][i])
    const checkpoint = CHECKPOINTS.filter((s) => s < start).at(-1)
    for (const count of [0, 7]) {
      const r = restartBefore(start, count)
      for (let tick = 0; tick < 1600 && !r.falls && r.s < start + 125; tick++) step(r)
      assert.equal(r.falls, 1)
      assert.ok(r.s >= start && !guarded(r.s))
      for (let tick = 0; tick < 500 && r.respawn; tick++) step(r)
      assert.equal(r.s, checkpoint)
      const hold = [206, 160][i]
      let elapsed = -Math.round(0.25 / DT)
      for (let tick = 0; tick < 1600 && !r.respawn && r.s < start + 125; tick++) {
        if (r.s >= cue.s) elapsed++
        step(r, { axis: elapsed > 0 && elapsed <= hold ? 1 : 0 })
      }
      assert.equal(r.falls, 1)
      assert.ok(r.s >= start + 125 && guarded(r.s))
    }
  }
})
test('Four inversions, two three-way braids, and a descending 810-degree spiral', () => {
  assert.equal(LOOPS.length, 4)
  for (const { start, end } of LOOPS) assert.ok(frame((start + end) / 2).up.y < -0.999)
  for (const { start, end } of FORKS) {
    const s = (start + end) / 2
    assert.ok(world(s, -7.2).sub(world(s, 7.2)).dot(frame(s).right) > 30)
    for (let i = start; i <= end; i++) {
      const left = world(i, -7.2),
        right = world(i, 7.2),
        middle = world(i)
      assert.ok(left.distanceTo(middle) > 7 && right.distanceTo(middle) > 7)
    }
  }
  const a = frame(3640),
    b = frame(4640)
  assert.ok(a.center.y - b.center.y > 50)
  assert.ok(Math.abs(((b.yaw - a.yaw) * 180) / Math.PI - 810) < 0.1)
})
