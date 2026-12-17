// Repeatable keyboard runs, using only the public course and the game's own step.
// Route markers are converted to simulation ticks once, then held fixed.
import { strict as assert } from 'node:assert'
import { writeFileSync } from 'node:fs'
import { LENGTH, FRIENDS, TARGET, CHECKPOINTS, ITEMS, hint } from '../src/course.js'
import { createRun, DT, PACE, step } from '../src/run.js'
import { LOOP } from '../src/path.js'
import { routes } from '../tests/controls.js'

const ms = (ticks) => Math.round(ticks * DT * 1000)
const ticks = (seconds) => Math.round(seconds / DT)

function keys(actions, tick) {
  const input = { axis: 0, jump: false, dash: false }
  for (const { at, key, hold } of actions) {
    if (tick < at || tick >= at + hold) continue
    if (key === 'left' || key === 'right') input.axis += key === 'left' ? -1 : 1
    else input[key] = true
  }
  return input
}

function play(script, { saved = false, trace = false } = {}) {
  const run = createRun(saved)
  const actions = [],
    events = [],
    cues = [],
    history = []
  let lastHint = ''
  for (let tick = 0; tick < ticks(90) && !run.done; tick++) {
    const text = hint(run)
    if (text && text !== lastHint) cues.push({ text, tick, s: run.s })
    lastHint = text
    while (script[actions.length]?.[0] <= run.s + 1e-6) {
      const [s, key, hold = 1, name] = script[actions.length]
      actions.push({ at: tick, key, hold, name, s })
    }
    if (trace) history.push(structuredClone(run))
    for (const ev of step(run, keys(actions, tick))) {
      events.push({
        type: ev.type,
        reason: ev.reason,
        item: ev.item?.id,
        s: +run.s.toFixed(2),
        x: +run.x.toFixed(2),
        tick,
      })
    }
    if (run.falls) break
  }
  return { run, events, actions, cues, history }
}

// Begin each variation just before the earliest altered key. The snapshot is a
// deep copy of a real run at that tick, including its pickup and checkpoint sets.
function vary(base, names, to, goal, release = false) {
  const range = ticks(1)
  const changes = base.actions.filter((a) => names.includes(a.name))
  assert.equal(changes.length, names.length, names.join(', '))
  const at = changes[0].at + (release ? changes[0].hold : 0)
  const first = Math.max(0, at - range - 1)
  function passes(delta) {
    if (release && changes.some((a) => a.hold + delta < 1)) return false
    const inputs = base.actions.map((a) => {
      if (!changes.includes(a)) return a
      return release ? { ...a, hold: a.hold + delta } : { ...a, at: a.at + delta }
    })
    const state = structuredClone(base.history[first])
    for (let i = first; state.s < to && !state.done && i < first + ticks(12); i++) {
      step(state, keys(inputs, i))
      if (state.falls) return false
    }
    return (state.s >= to || state.done) && goal(state)
  }
  const spans = []
  for (let d = -range; d <= range; d++) {
    if (!passes(d)) continue
    if (spans.at(-1)?.[1] === d - 1) spans.at(-1)[1] = d
    else spans.push([d, d])
  }
  const [lo, hi] = spans.find(([a, b]) => a <= 0 && b >= 0) ?? [0, -1]
  return {
    at,
    lo,
    hi,
    spans,
    width: ms(hi - lo + 1),
    clipped: lo === -range || hi === range,
    omitted: passes(Infinity),
  }
}

if (process.argv.includes('--inspect')) {
  for (const [name, script] of Object.entries(routes)) {
    const { run, events, actions, cues } = play(script)
    console.log(name, run.s, run.x, run.friends, run.gems, run.rare, run.score)
    console.table(events.filter((e) => !['gem'].includes(e.type)))
    console.table(actions)
    console.table(cues)
  }
  process.exit()
}

// Contact resets the jump count. The six-mass shell may already be on its
// next small rebound at the sampling point, even after landing cleanly.
const landed = (r) => r.jumps === 0 && r.y > -0.5
const found = (id) => (r) => r.friends.includes(id)
const broken = (id) => (r) => r.broken.has(id)
const canopy = (r) => [...r.taken].some((id) => id.startsWith('canopy-'))
const summit = (r) =>
  r.friends.includes('friend5') &&
  ITEMS.filter((item) => item.row === 'summit' || item.row === 'diveHome').every((item) =>
    r.taken.has(item.id),
  )
const ribbonPair = (r) => r.friends.includes('friend6') && r.friends.includes('friend2')
const gold = (r) => r.rare
const checks = [
  ['right', 'Opening jump', ['opening'], 480, landed],
  ['right', 'Dash through orchard crates', ['orchardWall'], 518, broken('orchardWall')],
  ['right', 'Turn toward Kiki', ['turn'], 608, (r) => r.hard > 0],
  ['right', 'Release for the side-crate friend', ['turn'], 744, found('friend1'), true],
  [
    'right',
    'Release for Kiki and friend',
    ['turn'],
    744,
    (r) => r.taken.has('kiki') && found('friend1')(r),
    true,
  ],
  ['right', 'Dash through side crates', ['crates'], 744, found('friend1')],
  ['left', 'Turn toward the tunnel gems', ['turn'], 744, canopy],
  ['left', 'Release for tunnel gems', ['turn'], 744, canopy, true],
  ['weave', 'Line up the ice puck', ['ice'], 1200, found('friend3')],
  ['weave', 'Release for ice shot and friend', ['ice'], 1200, found('friend3'), true],
  ['right', 'Steer onto the spring', ['pad'], 1016, (r) => r.x > 2],
  ['right', 'Release on the spring approach', ['pad'], 1100, (r) => r.x > 1 && r.y > 2.6, true],
  ['right', 'Release after the spring launch', ['padCorrection'], 1104, (r) => r.grounded, true],
  ['right', 'Release through both slalom openings', ['padCorrection'], 1208, (r) => r.grounded, true],
  ['right', 'Turn from loop to easy gap', ['shortTurn'], 1652, (r) => r.x > 0 && landed(r)],
  ['right', 'Right gap jump', ['short'], 1624, landed],
  ['left', 'Golden gem takeoff, fixed combo', ['takeoff', 'boost', 'second'], 1696, gold],
  ['left', 'Golden gem second jump', ['second'], 1696, gold],
  ['left', 'Golden gem dash', ['boost'], 1696, gold],
  ['left', 'Turn uphill toward the long jump', ['longTurn'], 2020, (r) => r.x < 0],
  ['left', 'Long jump, fixed combo', ['long', 'longSecond'], 2152, found('friend4')],
  ['left', 'Long second jump', ['longSecond'], 2152, found('friend4')],
  ['left', 'Steer through the open bend', ['home'], 2316, broken('finishWall')],
  ['left', 'Release after the open bend', ['home'], 2316, broken('finishWall'), true],
  ['left', 'Dash through crates before the final flight', ['finishWall'], 2275, broken('finishWall')],
  ['right', 'Line up for summit gems and friend', ['summit'], 2650, summit],
  ['right', 'Release for summit gems and friend', ['summit'], 2650, summit, true],
  ['right', 'Turn onto the narrow ribbon', ['ribbon'], LENGTH, found('friend6')],
  ['right', 'Release for the ribbon friend', ['ribbon'], LENGTH, found('friend6'), true],
  ['harvest', 'Release for both final friends', ['ribbon'], LENGTH, ribbonPair, true],
]

function measure(games) {
  return checks.map(([route, label, names, to, goal, release]) => {
    const game = games[route]
    const result = vary(game, names, to, goal, release)
    const { at, hi, width, clipped, omitted } = result
    // Measure both key-down and key-up from the prompt that began the move.
    const start = game.actions.find((a) => names.includes(a.name)).at
    const cue = game.cues.filter((c) => c.tick <= start).at(-1)
    const lead = cue ? ms(at + hi - cue.tick) : null
    return { label, cue: cue?.text, tested: cue ? ms(at - cue.tick) : null, lead, width, clipped, omitted }
  })
}

// A lower version of the high road let the player jump sideways straight from
// the easy route to the prize. Retest a grid of no-dash crossovers.
function checkShortcut(game) {
  const start = game.history.find((r) => r.s >= 1544)
  let attempts = 0
  for (let delay = 0; delay < 166; delay += 2) {
    for (let second = 30; second < 98; second += 4) {
      const state = structuredClone(start)
      for (let t = -delay; state.s < 1668 && !state.falls && t < ticks(8); t++) {
        step(state, { axis: t >= 0 && t < 140 ? -1 : 0, jump: t === 0 || t === second })
      }
      assert.ok(state.s >= 1668 || state.falls, 'Crossover stalled')
      assert.equal(state.rare, false, `Shortcut at +${delay}, second jump +${second}`)
      attempts++
    }
  }
  return attempts
}

function report(games, timings, attempts) {
  const { history } = games.left
  const mid = history.findIndex((r) => r.s >= 265)
  let first = mid,
    last = mid
  while (first > 0 && !history[first - 1].grounded) first--
  while (last < history.length && !history[last].grounded) last++
  const takeoff = history[first],
    landing = history[last]
  assert.ok(landing && landing.s - takeoff.s > 50, 'Starting flight too short')
  const launch = history.find((r) => r.s >= 2440)
  const apex = history.find((r) => r.s >= 2531)
  const touchdown = history.find((r) => r.s > 2531 && r.grounded)
  assert.ok(launch && apex && touchdown && !apex.grounded)
  assert.ok(touchdown.friends.includes('friend5'))
  const ribbon = games.right.actions.find((a) => a.name === 'ribbon')
  const release = timings.find((t) => t.label === 'Release for the ribbon friend')
  const pair = timings.find((t) => t.label === 'Release for both final friends')
  const firstTurn = games.left.actions.find((a) => a.name === 'turn')
  const released = firstTurn.at + firstTurn.hold
  const drift = Math.abs(history[released + ticks(0.25)].x - history[released].x)
  const rows = Object.entries(games).map(([name, { run, events }]) => {
    const count = (type) => events.filter((e) => e.type === type).length
    return [
      name,
      run.time.toFixed(2),
      (LENGTH / run.time).toFixed(2),
      run.gems,
      run.friends.join(', '),
      run.rare ? 'yes' : 'no',
      run.score,
      count('jump'),
      count('double'),
      count('dash'),
      run.falls,
    ].join(' | ')
  })
  const measured = timings.map((t) =>
    [
      t.label,
      t.cue ?? '—',
      t.tested ?? '—',
      t.lead ?? '—',
      (t.clipped ? '≥' : '') + t.width,
      t.omitted ? 'yes' : 'no',
    ].join(' | '),
  )
  const bank = Object.entries(games).map(([name, { history, events }]) => {
    const speeds = history.map(({ physics, speed }) => {
      if (!physics) return speed * PACE // Initial tick before the body is constructed.
      const { x, y, z } = physics.velocity
      return Math.hypot(x, y, z) * PACE
    })
    const entry = history.findIndex((r) => r.s >= 1670)
    const exit = history.findIndex((r) => r.s >= 1910)
    const mean = (a) => a.reduce((sum, v) => sum + v, 0) / a.length
    const strips = [724, 1704, 1974].filter((s) =>
      events.some((e) => e.type === 'turbo' && Math.abs(e.s - s) < 2),
    )
    return [
      name,
      strips.join(', ') || '—',
      (mean(speeds) * history.length * DT).toFixed(1),
      mean(speeds).toFixed(2),
      Math.max(...speeds).toFixed(2),
      speeds[entry].toFixed(2),
      mean(speeds.slice(entry, exit)).toFixed(2),
      speeds[exit].toFixed(2),
    ].join(' | ')
  })
  const loops = Object.entries(games).map(([name, { history }]) => {
    const entry = history.find((r) => r.s >= LOOP.start)
    const crest = history.find((r) => r.s >= (LOOP.start + LOOP.end) / 2)
    const exit = history.find((r) => r.s >= LOOP.end)
    assert.ok(entry && crest && exit)
    return [
      name,
      (entry.speed * PACE).toFixed(2),
      (crest.speed * PACE).toFixed(2),
      (exit.speed * PACE).toFixed(2),
      (exit.time - entry.time).toFixed(2),
    ].join(' | ')
  })
  const flights = [
    ['dive', 'left'],
    ['launch', 'left'],
    ['hop', 'left'],
    ['bounce', 'right'],
    ['gold', 'left'],
    ['skip', 'right'],
    ['final', 'left'],
    ['summit', 'right'],
    ['diveHome', 'right'],
  ].map(([name, route]) => {
    const { run, history } = games[route]
    const items = ITEMS.filter((item) => item.row === name)
    const count = items.filter((item) => run.taken.has(item.id)).length
    assert.ok(count && count === items.length, 'Incomplete jump row ' + name)
    const offsets = items.map((item) => {
      const state = history.find((r) => r.s >= item.s)
      return Math.abs(state.y + state.radius - item.y)
    })
    return [
      name,
      route,
      items[0].s + '–' + items.at(-1).s,
      count + '/' + items.length,
      Math.max(...offsets).toFixed(2),
    ].join(' | ')
  })
  const action = (name) => games.left.actions.find((a) => a.name === name).at
  return `# Wind Rush playtest

Run \`npm run playtest\` to repeat these keyboard simulations. Use \`npm run playtest -- --inspect\` for the event log.

## Routes

In Sky Orchard, right and left choose the same side at every split. Weave alternates sides, starting on the right. Harvest takes Kiki's route, then turns left three times and finishes on the narrow right ribbon. It earns 100% in a single run by collecting all seven friends, the golden gem and at least ${TARGET} ordinary gems. Race takes the first four right turns and the wide finish. All routes start with an empty collection and use [scripted key presses](../tests/controls.js).

Route | Seconds | Mean progress (m/s) | Gems | Friends | Golden gem | Score | Jumps | Second jumps | Dashes | Falls
--- | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: | ---: | ---:
${rows.join('\n')}

Together the first four runs reached every pickup, including all ${ITEMS.filter((item) => item.type === 'gem').length} ordinary gems. Times use the simulation clock. The camera slows the opening flyby between 210 and 285 m, adding about one second of real time before the first timed jump.

## Racing line

The race run dashes at 1580 m during the short jump and again at 2640 and 2800 m. It takes all three optional boost strips and finishes ${(games.left.run.time - games.race.run.time).toFixed(2)} s ahead of the all-left route. The banked section runs from 1670 to 1910 m.

Route | Optional strips (m) | Estimated travel (m) | Mean speed | Peak speed | Bank entry | Bank mean | Bank exit
--- | --- | ---: | ---: | ---: | ---: | ---: | ---:
${bank.join('\n')}

Speeds here use the magnitude of the 3D velocity in m/s. Travel estimates integrate speed at ${Math.round(1 / DT)} Hz, including jumps and lateral motion. Mean progress in the route table divides the shared ${LENGTH} m course distance by elapsed time.

## Descent and steering

The left route rolled down the starting hill without pressing jump. Bouba left the track at ${takeoff.s.toFixed(1)} m with a forward speed of ${(takeoff.speed * PACE).toFixed(1)} m/s. The next landing was at ${landing.s.toFixed(1)} m after ${(landing.time - takeoff.time).toFixed(2)} s in the air. Distances follow the track centreline.

At the first fork the player held left for ${ms(firstTurn.hold)} ms. Bouba travelled a further ${drift.toFixed(2)} m sideways during the first 250 ms after release. With this approach speed, skipping that turn misses the entire row of gems before the tunnel. Both tunnel timing checks require collecting at least one of those gems.

## Loop

The ${LENGTH} m course has a boost at ${LOOP.boost} m and a vertical loop from ${LOOP.start} to ${LOOP.end} m. Each reading comes from the first simulation step at or beyond that section.

Route | Entry speed (m/s) | Inverted speed (m/s) | Exit speed (m/s) | Loop time (s)
--- | ---: | ---: | ---: | ---:
${loops.join('\n')}

## Spring slalom

The right landing lane has paired crate stacks at 1110 and 1166 m. The openings shift 2.14 m to the right. Both the right and racing routes fit through without dashing. The release sweep for the spring landing ends at 1104 m. Continuing the same sweep to 1208 m tests both openings and contact on the loop approach. The optional precision line has a ${timings.find((t) => t.label === 'Release through both slalom openings').width} ms release window. A dash breaks either side of either wall.

## Final flight and ribbon

The left route took off automatically at ${launch.s.toFixed(1)} m at ${(launch.speed * PACE).toFixed(1)} m/s, collected a friend near the apex and landed at ${touchdown.s.toFixed(1)} m. The flight lasted ${(touchdown.time - launch.time).toFixed(2)} simulation seconds.

The right route adds a left steering correction before the ramp. Both summit checks require the airborne friend and all 16 gems across the two rows on either side of the apex.

On the right route, holding D at ${ribbon.s} m for ${ms(ribbon.hold)} ms guided Bouba onto the narrow ribbon. The release window was ${release.width} ms for the ribbon friend. On the full-collection harvest line the window was ${pair.width} ms to collect both that friend and the one on the run-out. The level remains finishable on the wide left lane.

## Flight alignment

Each row lists the route that collected every gem in that row. The largest vertical offset compares the centre of Bouba to the gem's nominal height at the first simulation step at or beyond its distance marker.

Gem row | Route | Distance (m) | Collected | Largest vertical offset (m)
--- | --- | ---: | ---: | ---:
${flights.join('\n')}

## Timing

Each sweep moves a key press by one simulation tick at a time (${(DT * 1000).toFixed(2)} ms). A fixed combo moves all of its presses together. Release tests vary the duration of a steering hold. Unrelated key timings stay fixed, including any later steering corrections. Success requires clearing the local challenge or claiming the indicated reward without falling.

Challenge | Practice cue | Tested delay (ms) | Latest press after cue (ms) | Successful width (ms) | Pass if omitted?
--- | --- | ---: | ---: | ---: | ---
${measured.join('\n')}

The cue interval measures time available to react, from the first simulation tick with that hint to the latest successful input. The width counts consecutive successful ticks around the tested line, including inputs before a cue if the move permits it. A lower bound means a sweep reached its ±1 s limit. On release tests, omission means holding the key continuously. These measurements exclude display and input latency. They test scripted runs and do not estimate human success rates.

The golden gap leaves ${timings.find((t) => t.label.startsWith('Golden gem takeoff')).lead} ms to react to the bright takeoff prompt. With steering assistance off, the tightest optional release is the ice shot. The player has ${timings.find((t) => t.label === 'Line up the ice puck').lead} ms to begin the turn after the cue, then a ${timings.find((t) => t.label === 'Release for ice shot and friend').width} ms window to release while aiming for both the switch and its friend. The spring route bypasses this shot. Completing both summit rows and steering onto the narrow ribbon also demand precise releases.

## Failure and replay checks

The idle run clears the first flight automatically, then falls at the opening jump. Missing the crate dash rewinds to the first checkpoint and discards unbanked pickups. The previously earned golden gem adds 100 to the right route without revisiting its platform.

An earlier version let the player double jump from the easy road straight to the golden gem without dashing. After raising the landing and checking collection height, zero of ${attempts} tested crossover timings collected it. The tested line presses jump near the lip, jumps again ${ms(action('second') - action('takeoff'))} ms later and dashes ${ms(action('boost') - action('second'))} ms after that.
`
}

const games = Object.fromEntries(
  Object.entries(routes).map(([name, script]) => [name, play(script, { trace: true })]),
)
for (const [name, { run, events }] of Object.entries(games)) {
  assert.ok(run.done && run.s >= LENGTH, `${name} failed: ${JSON.stringify(events.at(-1))}`)
  assert.equal(run.score, run.gems + run.friends.length * 50 + Number(run.rare) * 100)
  console.log(
    name,
    run.time.toFixed(2),
    'seconds',
    run.gems,
    'gems',
    run.friends,
    run.rare ? 'gold' : '',
    run.score,
    'points',
  )
}
const union = new Set(Object.values(games).flatMap((game) => game.run.friends))
assert.equal(union.size, FRIENDS)
const collected = new Set(
  ['right', 'left', 'weave', 'harvest'].flatMap((route) => [...games[route].run.taken]),
)
assert.deepEqual(
  ITEMS.filter((item) => !collected.has(item.id)).map((item) => item.id),
  [],
)
assert.ok(games.left.run.rare)
assert.equal(games.harvest.run.friends.length, FRIENDS)
assert.ok(games.harvest.run.rare && games.harvest.run.gems >= TARGET)
assert.ok(games.race.run.time < games.right.run.time && games.race.run.gems >= TARGET)
for (const route of ['right', 'race']) {
  assert.ok(![...games[route].run.broken].some((id) => id.startsWith('orchardSlalom')))
}
for (const s of [724, 1704, 1974]) {
  for (const route of ['right', 'race']) {
    assert.ok(games[route].events.some((e) => e.type === 'turbo' && Math.abs(e.s - s) < 2))
  }
}
assert.ok(Math.max(...Object.values(games).map((game) => game.run.gems)) >= TARGET)
assert.equal(play(routes.right, { saved: true }).run.score, games.right.run.score + 100)
const driftLine = play(routes.left.filter((a) => a[3] !== 'turn')).run
assert.ok(!canopy(driftLine))
assert.ok(play([]).run.falls > 0, 'No-input run never fell')
const miss = play(routes.right.filter((a) => a[3] !== 'crates')).run
assert.equal(miss.falls, 1)
assert.equal(miss.checkpoint, CHECKPOINTS[0])
while (miss.respawn) step(miss)
assert.equal(miss.s, CHECKPOINTS[0])
assert.equal(miss.score, miss.saved.score)
assert.deepEqual(miss.taken, miss.saved.taken)
const attempts = checkShortcut(games.right)
const timings = measure(games)
console.table(timings)
// Optional precision goals include *every* gem in both summit rows or an
// extra friend behind a switch. Their release precision is separate from
// the time available to react to a cue. All ordinary inputs retain 250 ms.
const precisionReleases = new Map([
  ['Release for Kiki and friend', 190],
  ['Release for ice shot and friend', 140],
  ['Release through both slalom openings', 150],
  ['Release for summit gems and friend', 180],
  ['Release for both final friends', 180],
  ['Release for the ribbon friend', 170],
])
for (const timing of timings) {
  const { label, width, lead, omitted } = timing
  const gold = label.startsWith('Golden gem takeoff')
  // The golden takeoff allows approximately 200 ms, including the two
  // extra simulation steps available at the slower approach speed.
  assert.ok(gold ? lead >= 190 && lead <= 200 + ms(2) : lead >= 250, label)
  assert.ok(width >= (gold ? 190 : (precisionReleases.get(label) ?? 250)), label)
  assert.equal(omitted, false, label)
}
if (process.argv.includes('--write')) {
  writeFileSync(new URL('../review/timing.md', import.meta.url), report(games, timings, attempts))
}
