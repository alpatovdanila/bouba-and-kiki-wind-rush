import assert from 'node:assert/strict'
import test from 'node:test'
import { reverse, express, twist } from './extra-controls.js'
import { toyRaces, updateToyRace } from '../src/toy-race.js'

process.env.WIND_RUSH_LEVEL = 'bedroom'
const { createRun, step, DT } = await import('../src/run.js')

test('Rivals wait on the racing fork and run fixed splits independently of Bouba', () => {
  for (const { start, end, side, goal, second } of toyRaces) {
    for (const route of [2, -side]) {
      const r = { route }
      for (let s = start - 60; s < end; s++) updateToyRace(Object.assign(r, { s }), [], DT)
      assert.equal(r.toyRace, undefined)
    }
    const r = { route: side, s: start - 0.7, score: 0, racePoints: 0 }
    const events = []
    updateToyRace(r, events, DT)
    assert.equal(r.toyRace.state, 'staging')
    r.s = start
    updateToyRace(r, events, DT)
    assert.deepEqual(r.toyRace.opponents, [start, start])
    let previous = [start, start]
    for (let i = 0; i < Math.floor(goal / DT); i++) {
      updateToyRace(r, events, DT)
      assert.ok(r.toyRace.opponents.every((value, j) => value > previous[j] && value <= end))
      previous = [...r.toyRace.opponents]
    }
    updateToyRace(r, events, goal - r.toyRace.elapsed)
    assert.equal(r.toyRace.opponents[0], end)
    updateToyRace(r, events, second - goal)
    assert.equal(r.toyRace.opponents[1], end)
    assert.equal(events.length, 0)
    r.s = end
    updateToyRace(r, events, DT)
    assert.equal(r.toyRace.state, 'lost')
    for (let i = 0; i < 225; i++) updateToyRace(r, events, DT)
    assert.deepEqual(events, [{ type: 'race', place: 3, points: 0 }])
    assert.equal(r.toyRace, null)
  }
})

function play(commands) {
  const r = createRun(),
    results = [],
    times = [],
    brakes = []
  let i = 0,
    axis = 0,
    end = 0
  for (let tick = 0; tick < 6500 && !r.falls && r.s < 2920; tick++) {
    const input = {}
    while (commands[i]?.[0] <= r.s) {
      const [, action, duration] = commands[i++]
      if (duration) {
        axis = action === 'left' ? -1 : 1
        end = tick + duration
      } else input[action] = true
    }
    if (tick < end) input.axis = axis
    for (const event of step(r, input)) {
      if (event.type === 'race') {
        results.push(event.place)
        times.push(r.toyRace.elapsed)
      }
      if (event.type === 'brake') brakes.push(event)
    }
  }
  return { r, results, times, brakes }
}

test('The race gem lines avoid all four pads. The same dashes without steering lose both races', () => {
  const clean = play(reverse)
  const straight = play(
    reverse.filter(([s, , hold]) => !hold || !toyRaces.some(({ start, end }) => s >= start && s < end)),
  )
  assert.equal(clean.r.falls + straight.r.falls, 0)
  assert.deepEqual(clean.brakes, [])
  assert.deepEqual(clean.results, [1, 1])
  assert.equal(clean.r.racePoints, 50)
  for (const row of ['comet', 'infield', 'train', 'curl'])
    for (let i = 0; i < 10; i++) assert.ok(clean.r.taken.has(row + '-' + i))
  assert.deepEqual(
    straight.brakes.map((b) => b.start),
    toyRaces.flatMap((r) => r.pads.map((p) => p.start)),
  )
  assert.ok(straight.brakes.every((b) => b.loss > 15))
  assert.equal(straight.r.racePoints, 0)
  for (const [i, race] of toyRaces.entries()) {
    assert.ok(straight.times[i] > race.goal)
    assert.ok(straight.times[i] > clean.times[i] + 0.3)
  }
})

test('Pads stay on their racing strand and leave room for a full-size roller', () => {
  for (const script of [twist, express]) {
    const { r, brakes } = play(script)
    assert.ok(!r.falls && r.s >= 2920)
    assert.deepEqual(brakes, [])
  }
  for (const { side, start, end, pads } of toyRaces) {
    for (const pad of pads) {
      const offset = Math.abs(pad.x - 7.2 * side)
      assert.ok(offset + pad.width / 2 <= 3.6)
      assert.ok(3.6 + offset - pad.width / 2 > 2 * 1.5)
      assert.ok(pad.start > start && pad.end < end)
    }
  }
})

test('A grounded crossing brakes once per pad, but a jump over it preserves momentum', () => {
  for (const { start, side, pads } of toyRaces) {
    for (const pad of pads) {
      const speeds = []
      for (const jump of [false, true]) {
        const r = Object.assign(createRun(), { route: side, s: start - 1, x: pad.x, speed: 64 })
        updateToyRace(r, [], DT)
        // Put both starts at the lip. Starting several metres upstream
        // can launch the roller on the convex braid before it reaches us.
        r.s = pad.start - 1.5
        updateToyRace(r, [], DT)
        const brakes = []
        for (let tick = 0; tick < 160 && r.s < pad.end + 2; tick++)
          for (const event of step(r, { jump: jump && tick === 0 }))
            if (event.type === 'brake') brakes.push(event.start)
        assert.ok(!r.falls && r.s > pad.end)
        assert.deepEqual(brakes, jump ? [] : [pad.start])
        speeds.push(r.speed)
      }
      assert.ok(speeds[1] > speeds[0] + 10)
    }
  }
})

test('A wipeout before banking a win clears the race state and bonus on retry', () => {
  const { r, results } = play(reverse.filter(([s]) => s < 1110))
  assert.deepEqual(results, [1])
  assert.equal(r.falls, 1)
  assert.equal(r.racePoints, 25)
  for (let i = 0; i < 300 && r.respawn; i++) step(r)
  assert.equal(r.s, 549)
  assert.equal(r.racePoints, 0)
  assert.equal(r.toyRace, null)
})

test('An early dash wins the first race. The faster rematch rewards a second dash', () => {
  for (const [dashes, places] of [
    [0, [3, 3]],
    [1, [1, 2]],
    [2, [1, 1]],
  ]) {
    const skip = [
      [800, 2450],
      [925, 2565],
    ]
      .slice(dashes)
      .flat()
    const { r, results } = play(reverse.filter(([s]) => !skip.includes(s)))
    assert.deepEqual(results, places)
    assert.equal(r.falls, 0)
    assert.equal(r.saved.racePoints, 25 * dashes)
    assert.equal(r.score, r.gems + 50 * r.friends.length + r.racePoints)
    r.crash = { age: 0 }
    r.respawn = DT
    step(r)
    assert.equal(r.racePoints, 25 * dashes)
    assert.equal(r.toyRace, null)
  }
})
