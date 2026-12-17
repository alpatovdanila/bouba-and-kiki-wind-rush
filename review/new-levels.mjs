// node review/new-levels.mjs [--write]
// Each course is selected once, when the physics modules are imported.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import * as controls from '../tests/extra-controls.js'

const course = process.argv[2]
if (course === 'farm' || course === 'bedroom') {
  process.env.WIND_RUSH_LEVEL = course
  process.stdout.write(JSON.stringify(await measure()))
} else {
  const results = ['bedroom', 'farm'].map((id) =>
    JSON.parse(execFileSync(process.execPath, [process.argv[1], id], { encoding: 'utf8' })),
  )
  const report = format(results)
  if (process.argv.includes('--write')) writeFileSync(new URL('./new-levels.md', import.meta.url), report)
  process.stdout.write(report)
}

async function measure() {
  const { createRun, step, DT, flybyScale, PACE } = await import('../src/run.js')
  const { actionCue, ITEMS, FRIENDS, TARGET, FORKS, LENGTH } = await import('../src/course.js')
  const { completion, bank, readProgress } = await import('../src/progress.js')
  const { levelName, farm } = await import('../src/level.js')
  const ms = (ticks) => Math.round(1000 * ticks * DT)
  const hz = Math.round(1 / DT)
  const reaction = Math.round(0.25 / DT)
  assert.equal(ms(reaction), 250)
  const plans = farm ? ['barn', 'pasture'] : ['twist', 'express', 'reverse']

  function drive(plan, prompts = false, omit = -1) {
    const r = createRun()
    const script = controls[plan].filter(([s, , hold]) => s !== omit && (!prompts || hold))
    const inputs = [],
      path = [],
      flights = [],
      markers = new Map(),
      actions = {},
      cues = [],
      positions = []
    let active,
      axis = 0,
      end = 0,
      index = 0,
      previous = '',
      pending,
      count = 0
    for (let tick = 0; !r.done && !r.falls && tick < 120 * hz; tick++) {
      assert.equal(flybyScale(r), 1)
      const input = {}
      while (script[index]?.[0] <= r.s) {
        const [s, key, hold] = script[index++]
        markers.set(s, { tick, key, hold })
        if (hold) {
          axis = key === 'right' ? 1 : -1
          end = tick + hold
          count++
        } else input[key] = true
      }
      if (tick < end) input.axis = axis
      const cue = actionCue(r)
      if (cue && cue !== previous && !pending) {
        const key = cue === 'Dash!' ? 'dash' : 'jump'
        cues.push({ tick, key })
        if (prompts) pending = { key, tick: tick + reaction }
      }
      previous = cue
      if (pending?.tick === tick) {
        input[pending.key] = true
        pending = null
      }
      if (r.s >= FORKS[path.length]?.start + 28) path.push({ 1: 'R', '-1': 'L', 2: 'C' }[r.route])
      positions.push({ s: r.s, speed: r.speed * PACE })
      inputs.push(input)
      for (const event of step(r, input)) actions[event.type] = (actions[event.type] || 0) + 1
      if (!r.grounded) {
        active ??= { start: r.s, tick, peak: r.y }
        active.peak = Math.max(active.peak, r.y)
      } else if (active) {
        flights.push({ ...active, end: r.s, duration: (tick - active.tick) * DT })
        active = null
      }
    }
    if (omit < 0) {
      assert.ok(r.done && !r.falls && r.score >= TARGET, plan + ' stopped at ' + r.s)
      assert.equal(
        r.score,
        r.gems + 50 * (r.friends.length + r.chickens.length) + 100 * Number(r.rare) + r.racePoints,
      )
    }
    const percent = completion(bank(readProgress(), r))
    const trial = [
      levelName,
      plan,
      prompts ? '250 ms' : 'Markers',
      path.join(' → '),
      r.time.toFixed(2),
      r.gems,
      r.friends.length + '/' + FRIENDS,
      r.chickens.length,
      r.racePoints,
      r.rare ? 'Yes' : 'No',
      r.score,
      percent + '%',
      count,
      (actions.jump || 0) + ' + ' + (actions.double || 0),
      actions.dash || 0,
    ]
    return { r, trial, plan, markers, cues, flights, inputs, positions }
  }
  const rows = []
  const normal = [],
    delayed = []
  for (const name of plans) {
    for (const prompts of [false, true]) {
      const attempt = drive(name, prompts)
      ;(prompts ? delayed : normal).push(attempt)
      rows.push(attempt.trial)
    }
  }
  for (const [friends, prize] of [normal, delayed]) {
    assert.equal(friends.r.friends.length, FRIENDS)
    assert.ok(!friends.r.rare && prize.r.rare)
    for (const [first, second] of [
      [friends, prize],
      [prize, friends],
    ]) {
      const progress = bank(readProgress(), first.r)
      assert.ok(completion(progress) < 100)
      assert.equal(completion(bank(progress, second.r)), 100)
    }
  }
  const [base, special] = normal

  // Keep the entire previously recorded key stream unchanged outside the
  // selected action. Restore one prefix per challenge instead of repeatedly
  // simulating the first few thousand ticks.
  const windows = []
  function sweep(label, marker, stop, goal, kind = 'press', attempt = base) {
    const marks = [marker].flat()
    const keys = marks.map((s) => attempt.markers.get(s))
    assert.ok(keys.every(Boolean), 'No matching marker for ' + label)
    const { tick, key, hold } = keys[0]
    const release = kind === 'release'
    const reference = release ? tick + hold : tick
    const min = release ? tick + 1 : Math.max(0, reference - 2 * hz)
    const prefix = createRun()
    for (let i = 0; i < min; i++) step(prefix, attempt.inputs[i])
    const events = keys.map((k) => k.tick)
    function passes(delta) {
      const r = structuredClone(prefix)
      for (let i = min; i < attempt.inputs.length + 2 * hz && !r.done && !r.falls && r.s < stop; i++) {
        const input = { ...attempt.inputs[i] }
        if (hold) {
          if (i >= tick && i < tick + hold) input.axis = 0
          if (i >= tick + (release ? 0 : delta) && i < tick + hold + delta)
            input.axis = key === 'right' ? 1 : -1
        } else {
          if (events.includes(i)) input[key] = false
          if (events.includes(i - delta)) input[key] = true
        }
        step(r, input)
      }
      return !r.falls && r.s >= stop && goal(r)
    }
    assert.ok(passes(0), label + ' baseline')
    let lo = 0,
      hi = 0
    while (reference + lo > min && passes(lo - 1)) lo--
    while (hi < 2 * hz && passes(hi + 1)) hi++
    assert.ok(hi < 2 * hz && reference + lo > min, 'Widen the sweep for ' + label)
    const cue = hold ? null : attempt.cues.findLast((c) => c.tick <= tick && c.key === key)
    const range = release ? hold + lo + '–' + (hold + hi) + ' held' : lo + '…+' + hi
    windows.push([
      attempt.plan,
      label,
      marks.join(' + '),
      range,
      ms(1 + hi - lo) + ' ms',
      cue ? ms(tick + hi - cue.tick) + ' ms' : '—',
    ])
  }
  const all = (...rows) => {
    const gems = ITEMS.filter((i) => i.type === 'gem' && rows.includes(i.row))
    assert.ok(rows.every((row) => gems.some((i) => i.row === row)))
    return (r) => gems.every((i) => r.taken.has(i.id))
  }
  const gold = (r) => r.rare
  const pass = () => true
  const misses = []
  function skip(label, marker) {
    const { r } = drive(plans[0], false, marker)
    assert.equal(r.falls, 1, label + ' should fail without input')
    misses.push(label + ' at ' + r.s.toFixed(2) + ' m')
  }
  let helix
  if (farm) {
    sweep('Tractor fence, jump', 1744.9, 1800, pass)
    sweep('Horse lane gold, paired jumps', [1925.67, 1958.34], 2030, gold, 'press', special)
    sweep('Horse lane gold, second jump', 1958.34, 2030, gold, 'press', special)
    const tyre = all('tyre')
    sweep('Tractor lane, all eight tyre gems', [1925.6, 1952.8], 2030, tyre)
    sweep('Pond, jump and friend', 3205.7, 3290, (r) => r.friends.includes('friend5'))
    const pond = all('pond')
    sweep('Pond, friend and all seven gems', 3205.7, 3290, (r) => r.friends.includes('friend5') && pond(r))
    sweep('Wheat, release right for seven soaring gems', 2370, 2710, all('soar'), 'release')
    const flock = ITEMS.filter((i) => i.pen && i.pen !== 'cow')
    assert.equal(flock.length, 22)
    sweep(
      'Corral, release right for all 22 hens',
      3204,
      3480,
      (r) => flock.every((i) => r.taken.has(i.id)),
      'release',
      special,
    )
    sweep('Final farm crates, dash', 4229.4, LENGTH, (r) => r.done)
    skip('Tractor fence', 1744.9)
    skip('Pond gap', 3205.7)
  } else {
    sweep('Toybox gold, paired jumps', [1156, 1196], 1280, gold, 'press', special)
    sweep('Toybox gold, second jump', 1196, 1280, gold, 'press', special)
    const approach = controls.twist.find(([s, key]) => s > 2110 && s < 2210 && key === 'right')[0]
    sweep('Crossover, press right for all 11 gems', approach, 2315, all('soar'))
    sweep('First open spiral, steer right', 3910, 4118, pass)
    const spiral = all('spiral')
    const chase = ITEMS.filter((i) => i.row === 'chase')
    sweep(
      'First spiral, all nine gems and at least ten chase gems',
      3910,
      4118,
      (r) => spiral(r) && chase.filter((i) => r.taken.has(i.id)).length >= 10,
    )
    sweep('Second open spiral, steer right', 4410, 4599, pass)
    sweep('Second spiral, all ten inside gems', 4410, 4530, all('inside'))
    sweep('Final toy blocks, dash', 4667, LENGTH, (r) => r.done)
    skip('First open spiral', 3910)
    skip('Second open spiral', 4410)
    const speeds = base.positions.filter((p) => p.s >= 3640 && p.s < 4640).map((p) => p.speed)
    helix = [(speeds.length * DT).toFixed(2), Math.min(...speeds).toFixed(2), Math.max(...speeds).toFixed(2)]
  }
  const marks = farm
    ? [
        ['Hayloft', 594],
        ['Horse lane gold', 1925, special],
        ['Wheat launch', 2644],
        ['Pond jump', 3205],
        ['Corral hurdle', 3165, special],
        ['Final rise', 4120],
      ]
    : [
        ['Toybox gold', 1156, special],
        ['Crossover', 2213],
        ['Last loop approach', 2920],
      ]
  const flights = marks.map(([name, near, attempt = base]) => {
    const f = attempt.flights
      .filter((f) => Math.abs(f.start - near) < 5 && f.duration > 0.2)
      .sort((a, b) => b.duration - a.duration)[0]
    assert.ok(f, 'Flight missing for ' + name)
    return [
      attempt.plan,
      name,
      f.start.toFixed(1),
      f.end.toFixed(1),
      (f.end - f.start).toFixed(1),
      f.duration.toFixed(3),
      f.peak.toFixed(2),
    ]
  })
  return { rows, windows, misses, flights, helix, hz, reaction, target: TARGET }
}

function format(results) {
  const { hz, reaction, helix, target } = results[0]
  function table(fields, key) {
    return [
      fields.join(' | '),
      fields.map(() => '---').join(' | '),
      ...results.flatMap((r) => r[key]).map((row) => row.join(' | ')),
    ].join('\n')
  }
  return (
    [
      '# Toybox Twist and Buttercup Acres',
      'Run `node review/new-levels.mjs` to print the report or add `--write` to regenerate this file. The script replays [keyboard inputs](../tests/extra-controls.js) from empty saves using the game’s ' +
        hz +
        ' Hz solver.',
      '## Full runs',
      'All ten runs finished without falling. In the 250 ms runs, a new practice prompt schedules a jump or dash ' +
        reaction +
        ' ticks later. Duplicate prompts are ignored while a tap is pending. The same distance markers control steering in both modes. L, C and R denote the fork choices in order.',
      table(
        [
          'Course',
          'Script',
          'Input',
          'Forks',
          'Seconds',
          'Gems',
          'Friends',
          'Hens',
          'Race points',
          'Gold',
          'Score',
          'Progress',
          'Steers',
          'Jumps + doubles',
          'Dashes',
        ],
        'rows',
      ),
      'A gem gives 1 point, each friend and hen gives 50, gold gives 100, and a race win gives 25. Full completion requires ' +
        target +
        ' ordinary gems in one run, all friends and gold. Hens and races add points independently. The 100% checks passed in both orders with marker and prompt inputs. Pair twist with express, and barn with pasture.',
      '## Air time',
      'These samples use the marker runs. Flight begins on the first ungrounded tick and ends when contact resumes. The probe selects the longest flight over 0.2 s beginning within 5 m of each expected launch. Travel uses distance along the course. Peak is the height of Bouba’s feet above the course reference, including any raised deck.',
      table(
        ['Script', 'Flight', 'Takeoff (m)', 'Landing (m)', 'Travel (m)', 'Seconds', 'Peak (m)'],
        'flights',
      ),
      '## Timing windows',
      'Each trial shifts one press, a pair of jumps together, or a steering release in the recorded marker run. All other inputs stay on their recorded ticks. Offset zero is the scripted press. Release rows give the total hold in ticks. Each window counts every consecutive successful tick around the scripted input up to the first failure on either side.',
      table(['Script', 'Local objective', 'Marker (m)', 'Ticks', 'Width', 'Last press after cue'], 'windows'),
      'The last press is measured from the first practice cue for that action. For paired jumps the deadline applies to the first jump. These are local input windows. They exclude screen, device and human latency. A narrow window rewards precise execution even when there is time to anticipate a move.',
      '## Failure checks',
      'Omitting the corresponding input caused a fall on each marker run. The first impacts or falls occurred at the following locations.',
      results
        .flatMap((r) => r.misses)
        .map((s) => '- ' + s)
        .join('\n'),
      'The 3640–4640 m Toybox spiral took ' +
        helix[0] +
        ' seconds. Forward speed ranged from ' +
        helix[1] +
        ' to ' +
        helix[2] +
        ' m/s.',
    ].join('\n\n') + '\n'
  )
}
