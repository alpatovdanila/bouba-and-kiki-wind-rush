import test from 'node:test'
import assert from 'node:assert/strict'
import { createRun, step, DT } from '../src/run.js'
import { CHECKPOINTS, FRIENDS, ITEMS, LENGTH, ROADS, groundAt } from '../src/course.js'

// Local physics fixtures start on the real road mesh and use the same fixed
// step as the player. The full keyboard routes live in tools/playtest.mjs.
function place(s, x) {
  const floor = groundAt(s, x)
  return Object.assign(createRun(), {
    s,
    x,
    speed: 48,
    y: floor.y,
    launchY: floor.y,
    roadId: floor.id,
    surface: floor.surface,
  })
}

function play(r, end, actions = [], steer = () => 0) {
  const events = []
  let i = 0
  for (let tick = 0; tick < 60 / DT && r.s < end && !r.done && !r.respawn; tick++) {
    const input = { axis: steer(r.s) }
    while (actions[i]?.[0] <= r.s + 1e-6) input[actions[i++][1]] = true
    events.push(...step(r, input))
  }
  return events.map((e) => e.type)
}

test('course is coherent, and the collectible is banked only once', () => {
  assert.equal(new Set(ITEMS.map((o) => o.id)).size, ITEMS.length)
  assert.equal(ITEMS.filter((o) => o.type === 'friend').length, FRIENDS)
  assert.equal(ITEMS.filter((o) => o.type === 'rare').length, 1)
  assert.equal(new Set(ROADS.map((o) => o.id)).size, ROADS.length)
  const replay = createRun(true)
  assert.equal(replay.score, 100)
  assert.ok(replay.rare && replay.taken.has('rare'))
})

test('the starting descent builds speed and carries Bouba across the opening drop', () => {
  const r = createRun()
  const initial = r.speed
  const start = play(r, 260)
  assert.ok(!r.grounded && r.speed > initial)
  const airborne = r.time
  const end = play(r, 395)
  assert.ok(end.includes('land') && r.time - airborne > 1)
  assert.ok(!r.falls && !start.includes('jump') && r.jumps === 0)
})

test('the starting ramp tolerates jumps, held glides and jump-dash attempts', () => {
  for (const marker of [138, 160, 185, 196, 205, 220, 239]) {
    const approach = createRun()
    play(approach, marker)
    for (const pattern of ['jump', 'dash', 'double', 'combo', 'hold']) {
      const r = structuredClone(approach)
      for (let t = 0; t < 8 / DT && r.s < 390 && !r.falls; t++) {
        step(r, {
          jump: (t === 0 && pattern !== 'dash') || (t === 68 && ['double', 'combo'].includes(pattern)),
          dash: (t === 0 && pattern === 'dash') || (t === 99 && pattern === 'combo'),
          held: pattern === 'hold',
        })
      }
      assert.ok(r.s >= 390 && !r.falls, pattern + ' failed after ' + marker + ' m')
    }
  }
})

test('holding jump slows the descent, then releasing it ends the glide', () => {
  const tap = place(420, 0)
  const hold = structuredClone(tap)
  for (let t = 0; t < 90; t++) {
    step(tap, { jump: t === 0 })
    step(hold, { jump: t === 0, held: true })
  }
  assert.ok(hold.gliding && !tap.gliding && hold.vy > tap.vy && hold.y > tap.y)
  step(hold)
  assert.equal(hold.gliding, false)
  assert.equal(hold.jumps, 1)
})

test('an unattended run falls, and a retry undoes all unbanked items', () => {
  const r = createRun(true)
  play(r, LENGTH)
  assert.equal(r.falls, 1)
  assert.ok(r.radius > 0.82)
  assert.equal(r.score, 150 + r.gems)
  while (r.respawn) step(r)
  assert.equal(r.score, 100)
  assert.equal(r.s, 0)
  assert.equal(r.radius, 0.82)
  assert.deepEqual([...r.taken], ['rare'])
  play(r, 520, [[420, 'jump']])
  assert.equal(r.crash?.obstacle?.id, 'orchardWall')
  assert.equal(r.checkpoint, CHECKPOINTS[0])
  while (r.respawn) step(r)
  assert.equal(r.score, 150 + r.gems)
  assert.equal(r.s, CHECKPOINTS[0])
  assert.deepEqual(r.friends, ['friend0'])
})

test('a missed jump keeps falling, a crate hit rebounds, and neither accepts controls', () => {
  const fall = place(420, 0)
  const wall = place(610, 5)
  play(fall, 480)
  play(wall, 680)
  assert.ok(fall.crash && !fall.crash.obstacle)
  assert.equal(wall.crash.obstacle.id, 'wall')
  const y = fall.y
  for (const r of [fall, wall]) {
    const snapshot = structuredClone(r)
    for (let i = 0; i < 0.6 / DT; i++) {
      step(r, { jump: true, dash: true, axis: 1 })
      step(snapshot)
    }
    assert.deepEqual(r, snapshot)
  }
  assert.ok(fall.y < y && fall.vy < 0)
  assert.ok(wall.speed < 0 && wall.s < wall.crash.origin && wall.y > wall.crash.height)
})

test('both forms can pass the tunnel and dash through each set of crates', () => {
  const r = place(560, 4.2)
  let turn = 40
  const events = play(r, 832, [[656, 'dash']], (s) => Number(s >= 780 && turn-- > 0))
  assert.ok(events.includes('kiki') && events.includes('break') && events.includes('soften'))
  assert.ok(r.broken.has('wall') && r.friends.includes('friend1'))
  assert.equal(r.falls, 0)
  assert.ok(play(place(560, 5), 680).includes('fall'))
  for (const hard of [0, 3]) {
    for (const [id, s, x] of [
      ['orchardWall', 510, 0],
      ['wall', 672, 5],
      ['finishWall', 2260, 0],
    ]) {
      const approach = () => Object.assign(place(s - 30, x), { hard })
      const pass = approach()
      assert.ok(play(pass, s + 5, [[s - 17, 'dash']]).includes('break'))
      assert.ok(pass.broken.has(id))
      const missed = approach()
      assert.ok(play(missed, s + 5).includes('fall'))
      assert.equal(missed.crash.obstacle.id, id)
    }
    const tunnel = Object.assign(place(608, -5), { hard })
    assert.ok(play(tunnel, 680).includes('squeeze'))
    assert.equal(tunnel.falls, 0)
  }
})

test('the spring slalom has two clear openings and a 250 ms dash can break either side', () => {
  const through = place(1085, 3.8)
  play(through, 1172)
  assert.ok(!through.falls && through.s >= 1172 && through.broken.size === 0)
  for (const [s, x, suffix] of [
    [1085, 1.5, '1L'],
    [1085, 6.1, '1R'],
    [1148, 3, '2L'],
    [1148, 8, '2R'],
  ]) {
    const id = 'orchardSlalom' + suffix
    const to = s === 1085 ? 1116 : 1172
    const miss = place(s, x)
    play(miss, to)
    assert.equal(miss.crash?.obstacle?.id, id)
    const dash = place(s, x)
    for (let tick = 0; tick < Math.round(0.25 / DT); tick++) step(dash)
    step(dash, { dash: true })
    play(dash, to)
    assert.ok(!dash.falls && dash.s >= to && dash.broken.has(id))
  }
})

test('the puck opens the gate, then a short turn across the ice reaches the friend', () => {
  const r = place(976, -4.8)
  let turn = 61
  const events = play(r, 1200, [], (s) => Number(s >= 1060 && turn-- > 0))
  assert.ok(events.indexOf('kick') >= 0 && events.indexOf('button') > events.indexOf('kick'))
  assert.ok(events.includes('friend'))
  assert.equal(r.falls, 0)
  assert.ok(play(place(976, -2.6), 1200).includes('fall'))
})

test('sticky ground slows a roll, ice retains momentum and the pad compresses then launches', () => {
  // Use matched opposite impulses to subtract the road's own lateral drift.
  const coast = (s) => {
    const left = Object.assign(place(s, -5), { vx: -5 })
    const right = Object.assign(place(s, -5), { vx: 5 })
    for (let i = 0; i < 6; i++) {
      step(left)
      step(right)
    }
    return { speed: (left.speed + right.speed) / 2, retained: (right.vx - left.vx) / 2 }
  }
  const sticky = coast(720)
  const ice = coast(1000)
  assert.ok(sticky.speed < ice.speed && ice.retained > sticky.retained)
  const pad = place(1012, 5)
  step(pad)
  assert.ok(pad.compression > 0 && pad.y < 0)
  const events = play(pad, 1112)
  assert.ok(events.includes('bounce') && events.includes('land'))
  assert.ok(pad.grounded && pad.y === 3)
})

test('dashing off the moving pad clears its compression and allows the next jump', () => {
  const fast = place(1010, 5)
  const events = play(fast, 1120, [[1010, 'dash']])
  assert.ok(events.includes('land') && !fast.falls)
  assert.equal(fast.compression, 0)
  assert.equal(fast.springV, 0)
  assert.ok(step(fast, { jump: true }).some((event) => event.type === 'jump'))
})

test('the golden gem needs all three actions and a precise takeoff', () => {
  const combo = [
    [1526.6, 'jump'],
    [1559.6, 'jump'],
    [1572, 'dash'],
  ]
  assert.ok(play(place(1508, -5), 1672, combo).includes('rare'))
  for (let i = 0; i < combo.length; i++) {
    assert.ok(
      play(
        place(1508, -5),
        1672,
        combo.filter((_, n) => n !== i),
      ).includes('fall'),
    )
  }
  for (const offset of [-9.6, 9.6]) {
    const shifted = combo.map(([s, key]) => [s + offset, key])
    assert.ok(play(place(1508, -5), 1672, shifted).includes('fall'))
  }
})

test('gravity accelerates a coasting downhill roll, and a climb takes momentum away', () => {
  const coast = (s) => {
    const run = Object.assign(place(s, 0), { drive: false, speed: 14 })
    for (let i = 0; i < 0.5 / DT; i++) step(run)
    return run.speed
  }
  assert.ok(coast(85) > 14)
  assert.ok(coast(500) < 14)
})

test('a low-speed roll stalls on the loop, while a boosted one stays in contact', () => {
  const slow = Object.assign(place(1218, 0), { speed: 15 })
  assert.ok(play(slow, 1302).includes('fall'))
  assert.ok(slow.speed < 0 && slow.s < 1302)
  const fast = place(1206, -1.5)
  assert.ok(play(fast, 1220).includes('turbo'))
  const entry = fast.speed
  assert.ok(entry > 48)
  play(fast, 1302)
  assert.ok(fast.grounded && fast.speed > 0 && fast.speed < entry)
  play(fast, 1388)
  assert.ok(fast.grounded && !fast.falls)
})

test('finish fires once and stops physics', () => {
  const r = place(LENGTH - 1, 0)
  assert.deepEqual(play(r, LENGTH + 2), ['finish'])
  assert.ok(r.done)
  const t = r.time
  assert.deepEqual(step(r, { jump: true }), [])
  assert.equal(r.time, t)
})
