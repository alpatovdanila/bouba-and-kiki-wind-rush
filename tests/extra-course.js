import assert from 'node:assert/strict'
import test from 'node:test'
import { createRun, step, flybyScale, DT, stepCatch, CATCH_TIME } from '../src/run.js'
import { FORKS, CHECKPOINTS, LENGTH, FRIENDS, TARGET, ITEMS, actionCue, routeAt } from '../src/course.js'
import { bank, readProgress, completion } from '../src/progress.js'
import { bedroom, farm } from '../src/level.js'

// Replay digital controls with the same solver and delays as the game.
function drive(script, prompts) {
  const run = createRun(),
    path = [],
    keys = prompts ? script.filter(([, a]) => a === 'left' || a === 'right') : script
  let i = 0,
    axis = 0,
    end = 0,
    previous = '',
    next = 0,
    tap
  for (let tick = 0; !run.done && !run.falls && tick < 13200; tick++) {
    const input = {}
    while (keys[i]?.[0] <= run.s) {
      const [, action, duration] = keys[i++]
      if (duration) {
        axis = action === 'left' ? -1 : 1
        end = tick + duration
      } else input[action] = true
    }
    if (tick < end) input.axis = axis
    if (prompts) {
      const cue = actionCue(run)
      if (!tap && cue && cue !== previous) {
        tap = cue === 'Dash!' ? 'dash' : 'jump'
        next = tick + Math.round(0.25 / DT)
      }
      previous = cue
      if (tap && tick === next) {
        input[tap] = true
        tap = null
      }
    }
    if (run.s >= FORKS[path.length]?.start + 28) path.push(run.route)
    assert.equal(flybyScale(run), 1)
    step(run, input)
  }
  assert.ok(run.done, 's=' + run.s + ' x=' + run.x + ' ' + run.crash?.reason)
  assert.equal(run.falls, 0)
  assert.ok(run.score >= TARGET)
  return { run, path }
}

export function checkCourse(routes, holds) {
  const runs = new Map()
  function replay(keys, prompts) {
    const key = 2 * routes.findIndex(([, script]) => script === keys) + Number(prompts)
    if (!runs.has(key)) runs.set(key, drive(keys, prompts))
    return runs.get(key)
  }
  test('Every split has a friend path separate from any gold or chicken corral', () => {
    assert.equal(ITEMS.filter((i) => i.type === 'rare').length, 1)
    for (const { start, end } of FORKS) {
      const friends = ITEMS.filter((i) => i.type === 'friend' && i.s > start && i.s < end)
      const lanes = new Set(friends.map((i) => routeAt(i.s, i.x)))
      assert.equal(lanes.size, 1)
      for (const prize of ITEMS.filter((i) => (i.type === 'rare' || i.pen) && i.s > start && i.s < end)) {
        assert.ok(!lanes.has(routeAt(prize.s, prize.x)))
      }
    }
  })
  for (const [name, keys, expected] of routes) {
    for (const prompts of [false, true])
      test(name + (prompts ? ' with 250 ms prompt response' : ' with fixed taps'), () => {
        const { run, path } = replay(keys, prompts)
        assert.deepEqual(path, expected)
        assert.equal(run.rare, keys === routes[1][1])
        assert.equal(
          run.score,
          run.gems +
            50 * (run.friends.length + run.chickens.length) +
            100 * Number(run.rare) +
            run.racePoints,
        )
        if (keys === routes[0][1]) {
          assert.ok(run.friends.length === FRIENDS && run.gems >= TARGET)
        }
        if (bedroom && keys === routes[2][1]) assert.equal(run.racePoints, 50)
        if (farm && keys === routes[1][1]) {
          const flock = ITEMS.filter((i) => i.pen)
          assert.equal(flock.length, 26)
          for (const hen of flock) assert.ok(run.chickens.includes(hen.id), hen.id)
        }
        if (!prompts) {
          for (let i = 0; i < CATCH_TIME / DT; i++) stepCatch(run)
          assert.ok(run.caught && Math.abs(run.s - LENGTH - 11) < 0.1)
        }
      })
  }
  for (const prompts of [false, true])
    test('Both route rewards bank to 100% ' + (prompts ? 'with 250 ms responses' : 'with fixed taps'), () => {
      const [a, b] = routes.map(([, keys]) => replay(keys, prompts).run)
      for (const [first, second] of [
        [a, b],
        [b, a],
      ]) {
        const initial = bank(readProgress(), first)
        assert.ok(completion(initial) < 100)
        const completed = bank(initial, second)
        assert.equal(completion(completed), 100)
        assert.equal(completed.best, Math.max(a.score, b.score))
        assert.ok(completed.rare)
      }
    })
  test('Checkpoint allows all choices after a quarter-second reaction', () => {
    FORKS.forEach(({ start }, index) => {
      const checkpoint = CHECKPOINTS.filter((s) => s < start).at(-1)
      for (const [expected, ticks] of holds[index]) {
        const r = createRun()
        step(r)
        r.saved.checkpoint = r.checkpoint = checkpoint
        r.respawn = DT
        r.crash = { age: 0 }
        step(r)
        assert.equal(r.s, checkpoint)
        for (let i = 0; i < 660 && !r.falls && r.s < start + 22; i++) {
          const elapsed = i - 33
          step(r, {
            axis: elapsed >= 0 && elapsed < Math.abs(ticks) ? Math.sign(ticks) : 0,
            dash: (r.s >= 2748 && r.s < 2750) || (r.s >= 1430 && r.s < 1432),
          })
        }
        assert.ok(!r.falls && r.s >= start + 22 && r.time > 1)
        assert.equal(r.route, expected, 'at ' + start)
      }
    })
  })
}
