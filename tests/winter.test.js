import assert from 'node:assert/strict'
import test from 'node:test'
import { summit, golden, lakeside, winterRoute } from './winter-controls.js'
process.env.WIND_RUSH_LEVEL = 'winter'
const { createRun, step, flybyScale, DT, PACE, stepCatch, CATCH_TIME } = await import('../src/run.js')
const { ITEMS, ROADS, FORKS, CHECKPOINTS, LENGTH, FRIENDS, OBSTACLES, groundAt, actionCue } =
  await import('../src/course.js')
const { frame } = await import('../src/path.js')
const { completion, bank, readProgress } = await import('../src/progress.js')

function ride(script, turns, delay = 0) {
  const r = createRun()
  let route = '',
    lakeLaunch,
    lakeLanding,
    height = 0
  let i = 0,
    axis = 0,
    remaining = 0,
    queued = '',
    due = 0,
    previous = '',
    tick = 0
  const keys = delay ? script.filter(([, k]) => k === 'left' || k === 'right') : script
  const events = []
  while (!r.falls && !r.done && r.time < 100) {
    const input = {}
    while (keys[i]?.[0] <= r.s) {
      const [, key, ticks] = keys[i++]
      if (ticks) {
        axis = key === 'right' ? 1 : -1
        remaining = ticks
      } else input[key] = true
    }
    if (remaining > 0) {
      input.axis = axis
      remaining--
    }
    if (delay) {
      const cue = actionCue(r)
      if (cue && !queued && cue !== previous) {
        queued = cue.includes('ash') ? 'dash' : 'jump'
        due = tick + Math.round((r.s > 3150 && r.s < 3310 ? 0.19 : delay) / DT)
      }
      previous = cue
      if (queued && tick === due) {
        input[queued] = true
        queued = ''
      }
    }
    assert.equal(flybyScale(r), 1)
    for (const e of step(r, input)) {
      events.push(e.type)
      if (e.type === 'bounce' && r.s >= 3830 && r.s < 3832)
        lakeLaunch = { time: r.time, y: r.physics.center.y }
      if (e.type === 'land' && lakeLaunch && !lakeLanding) lakeLanding = { time: r.time, s: r.s }
    }
    if (lakeLaunch && !lakeLanding) height = Math.max(height, r.physics.center.y - lakeLaunch.y)
    if (r.s > FORKS[route.length]?.start + 10) route += r.route === -1 ? 'L' : r.route === 1 ? 'R' : '?'
    tick++
  }
  assert.ok(r.done, 'Failed at ' + r.s + ' m, ' + r.crash?.reason)
  assert.equal(r.falls, 0)
  assert.equal(route, turns)
  assert.equal(events.filter((x) => x === 'bounce').length, turns[2] === 'R' ? 4 : 3)
  if (turns[2] === 'R') {
    assert.ok(lakeLaunch && lakeLanding && lakeLanding.time - lakeLaunch.time > 2.4 && height > 30)
    assert.ok(lakeLanding.s >= 3960 && lakeLanding.s <= 4015)
  } else assert.equal(lakeLaunch, undefined)
  assert.deepEqual(
    events.filter((x) => x === 'kick' || x === 'button'),
    ['kick', 'button'],
  )
  return r
}
function allGems(r, names) {
  for (const name of names) {
    const row = ITEMS.filter((item) => item.row === name)
    assert.ok(row.length > 0 && row.every((item) => r.taken.has(item.id)), name)
  }
}
function retryAt(cp) {
  const r = createRun()
  step(r)
  r.saved.checkpoint = r.checkpoint = cp
  r.respawn = DT
  r.crash = { age: 0 }
  step(r)
  assert.equal(r.s, cp)
  assert.ok(groundAt(cp, 0))
  return r
}
test('Frostpeak has two broad descents and only one friend-bearing side of each fork', () => {
  assert.equal(LENGTH, 6000)
  assert.ok(frame(0).center.y - frame(LENGTH).center.y > 1500)
  const fields = ROADS.filter((r) => r.wide)
  assert.deepEqual(
    fields.map((r) => r.end - r.start),
    [900, 1100],
  )
  for (const f of fields) {
    const m = f.sample((f.start + f.end) / 2)
    assert.equal(m.right - m.left, 64)
    assert.ok(ITEMS.some((i) => i.type === 'friend' && i.s >= f.start && i.s < f.end))
  }
  for (const { start, end } of FORKS) {
    const sides = new Set(
      ITEMS.filter((i) => i.type === 'friend' && i.s >= start && i.s < end).map((i) => Math.sign(i.x)),
    )
    assert.equal(sides.size, 1)
    for (const item of ITEMS.filter((i) => i.type === 'rare' && i.s >= start && i.s < end))
      assert.ok(!sides.has(Math.sign(item.x)))
  }
})
test('Frostpeak banks all nine friends and the golden gap on separate runs, then settles into the net', () => {
  const r = ride(summit, 'LLL')
  assert.equal(r.friends.length, FRIENDS)
  assert.ok(!r.rare)
  allGems(r, [
    'leap',
    'cut',
    'icefall',
    'bridge',
    'flight',
    'soar',
    'glacier',
    'trestle',
    'creek',
    'apron',
    'cascade',
    'chase',
    'turnIn',
    'skyline',
    'home',
  ])
  const rare = ride(golden, 'LRL')
  assert.ok(rare.rare && !rare.friends.includes('friend4'))
  assert.equal(rare.friends.length, FRIENDS - 1)
  allGems(rare, ['gold', 'bridge', 'trestle', 'flight', 'soar', 'skyline'])
  for (const [first, second] of [
    [r, rare],
    [rare, r],
  ]) {
    const saved = bank(readProgress(), first)
    assert.ok(completion(saved) < 100)
    assert.equal(completion(bank(saved, second)), 100)
  }
  for (let tick = 0; tick < CATCH_TIME / DT; tick++) stepCatch(r)
  assert.ok(r.caught && Math.abs(r.s - LENGTH - 11) < 0.1)
})
test('Forest, glacier and lake ski jump bonus lines are clearable without manual jumps', () => {
  assert.ok(lakeside.every(([, action]) => action !== 'jump'))
  const r = ride(lakeside, 'RLR')
  allGems(r, ['pine', 'forest', 'needles', 'ravine', 'glacier', 'ski', 'lake', 'skyline', 'home'])
  assert.ok(!r.rare)
})
test('All eight fork combinations allow 250 ms on ordinary actions and 190 ms at the gold gap', () => {
  for (const turns of ['LLL', 'LLR', 'LRL', 'LRR', 'RLL', 'RLR', 'RRL', 'RRR']) {
    for (const delay of [0, 0.25]) {
      const r = ride(winterRoute(turns), turns, delay)
      const branches = ['friend1', 'friend4', 'friend5']
      branches.forEach((id, i) => assert.equal(r.friends.includes(id), turns[i] === 'L', turns))
      assert.equal(r.rare, turns[1] === 'R')
      if (turns === 'LLL') assert.equal(r.friends.length, FRIENDS)
      allGems(r, [
        ...(turns[0] === 'L' ? ['bridge'] : ['pine', 'forest', 'needles', 'ravine']),
        turns[1] === 'L' ? 'glacier' : 'gold',
        ...(turns[2] === 'L' ? ['trestle'] : ['ski', 'lake']),
        'skyline',
      ])
    }
  }
})
test('Jumping over the puck leaves the gate locked even during an air dash, then a straight shot opens it', () => {
  const puck = OBSTACLES.find((o) => o.type === 'puck')
  const button = OBSTACLES.find((o) => o.type === 'button')
  const gate = OBSTACLES.find((o) => o.type === 'gate')
  const cp = CHECKPOINTS.filter((s) => s < puck.s).at(-1)
  const r = retryAt(cp)
  for (const skip of [true, false]) {
    const start = r.time
    const moves = skip
      ? [
          [2330, 'jump'],
          [2392, 'jump'],
          [2398, 'dash'],
        ]
      : []
    const events = []
    while (!r.respawn && r.s < gate.s + 8 && r.time - start < 6) {
      const elapsed = r.time - start
      const input = { axis: elapsed >= 0.25 && elapsed < 0.98 ? 1 : 0 }
      if (moves[0]?.[0] <= r.s) input[moves.shift()[1]] = true
      if (r.s > 2314) assert.equal(actionCue(r), '')
      for (const e of step(r, input)) if (e.type === 'kick' || e.type === 'button') events.push(e.type)
    }
    if (skip) {
      assert.equal(r.crash?.obstacle, gate)
      assert.ok(!r.grounded && r.dash)
      assert.deepEqual(events, [])
      while (r.respawn) step(r)
      assert.equal(r.s, cp)
      assert.ok(!r.puck.pressed && r.puck.s === puck.s)
    } else {
      assert.ok(r.s > gate.s && !r.respawn)
      assert.deepEqual(events, ['kick', 'button'])
      assert.ok(r.puck.pressed && r.puck.s === button.s && r.puck.x === button.x)
    }
  }
})
test('The village kicker launches a three-second flight over the ravine from a checkpoint restart', () => {
  const r = retryAt(CHECKPOINTS.at(-1))
  let launch,
    land,
    peak = 0
  while (!r.done && !r.falls && r.time < 14) {
    for (const e of step(r)) {
      if (e.type === 'bounce') launch = { y: r.physics.center.y, time: r.time }
      if (e.type === 'land' && launch && !land) land = { s: r.s, time: r.time }
    }
    if (launch) peak = Math.max(peak, r.physics.center.y - launch.y)
  }
  assert.ok(r.done && !r.falls)
  assert.ok(launch && land && land.time - launch.time > 3.4 && peak > 55)
  assert.ok(land.s >= 5820 && land.s < 5908)
  allGems(r, ['skyline', 'home'])
})
test('Both turns are available after a checkpoint retry and a quarter second reaction', () => {
  assert.equal(PACE, 1.1)
  for (const { start } of FORKS)
    for (const axis of [-1, 1]) {
      const cp = CHECKPOINTS.filter((s) => s < start).at(-1)
      const r = retryAt(cp)
      const began = r.time
      while (!r.falls && r.s < start + 1 && r.time - began < 5) {
        const elapsed = r.time - began
        step(r, { axis: elapsed >= 0.25 && elapsed < 0.79 ? axis : 0, dash: r.s >= 1768 && r.s < 1775 })
      }
      assert.ok(!r.falls && r.route === axis, 'fork ' + start + ' side ' + axis)
      assert.ok(r.time - began > 1)
    }
})
