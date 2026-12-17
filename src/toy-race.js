// The two cars run fixed splits on their own lanes. Their clocks never
// depend on how quickly the player travels after the rolling start.
export const toyRaces = [
  {
    round: 1,
    side: 1,
    start: 766,
    end: 1110,
    goal: 4.57,
    second: 4.88,
    pads: [brakePad(842, 9.1), brakePad(996, 5.3)],
  },
  {
    round: 2,
    side: -1,
    start: 2440,
    end: 2710,
    goal: 3.24,
    second: 3.62,
    pads: [brakePad(2508, -9.1), brakePad(2610, -5.3)],
  },
]

function brakePad(start, x) {
  return { start, end: start + 18, x, width: 3.2 }
}

// Only the rolling contact under Bouba trips the plate. Check the full
// strip so drifting in from the side or landing partway across counts.
export function brakeContact(run, f, events) {
  const race = run.toyRace
  const { side, pads } = toyRaces[race.round - 1]
  if (run.route !== side) return
  for (const { start, end, x, width } of pads) {
    if (f.s < start || f.s > end || Math.abs(f.x - x) > width / 2 || race.brake?.start === start) continue
    const body = run.physics
    const speed = body.velocity.dot(f.forward)
    const loss = Math.min(0.39 * speed, speed - 26)
    if (loss <= 0) return
    body.impulse(f.forward, -body.mass * loss)
    race.brake = { start, time: run.time }
    events.push({ type: 'brake', start, loss })
  }
}

function station({ start, end, round }, time, split, car) {
  const u = time / split
  if (u > 1) return end + 33 * (1 - Math.exp(((1 - u) * (end - start)) / 33))
  const phase = u * Math.PI
  // Both toy motors pull ahead on the climb, then unwind as Bouba
  // catches up. The shorter return race has a faster second split.
  const attack = round === 1 ? 0.069 : 0.038
  const surge = attack * Math.sin(phase) + (car ? -0.007 : 0.011) * Math.sin(4 * phase)
  return start + (end - start) * (u + surge)
}

// Times are wall seconds, matching the HUD. Interpolate the crossings of
// both finish lines so the result does not depend on the simulation tick.
export function updateToyRace(run, events, dt) {
  let race = run.toyRace
  if (!race) {
    const round = toyRaces.find((r) => run.route === r.side && run.s >= r.start - 48 && run.s < r.start)
    if (!round) return
    const { start, end, goal } = round
    race = run.toyRace = {
      round: round.round,
      state: 'staging',
      place: 1,
      elapsed: 0,
      goal,
      remaining: end - start,
      previous: run.s,
      after: 0,
      opponents: [start, start],
    }
  }
  const spec = toyRaces[race.round - 1]
  const { start, end, goal, second } = spec
  const s = run.s
  const before = race.previous
  race.previous = s
  if (race.state === 'staging') {
    if (s < start) {
      // The cars ease out of their launchers and cross the stripe
      // alongside Bouba, regardless of speed entering the fork.
      race.opponents.fill(start - 10.8 * (1 - Math.exp((s - start) / 10.8)))
      return
    }
    race.state = 'racing'
    dt *= (s - start) / (s - before)
  }
  if (race.state === 'racing') {
    const crossed = s >= end
    race.elapsed += dt * (crossed ? (end - before) / (s - before) : 1)
    race.remaining = Math.max(0, end - s)
    if (crossed) {
      race.place = 1 + Number(race.elapsed > goal) + Number(race.elapsed > second)
      const points = race.place === 1 ? 25 : 0
      race.state = points ? 'won' : 'lost'
      run.racePoints += points
      run.score += points
      events.push({ type: 'race', place: race.place, points })
    }
  } else {
    race.after += dt
    if (race.after > 1.65) {
      run.toyRace = null
      return
    }
  }
  const time = race.elapsed + race.after
  race.opponents[0] = station(spec, time, goal, 0)
  race.opponents[1] = station(spec, time, second, 1)
  if (race.state === 'racing') race.place = 1 + Number(s < race.opponents[0]) + Number(s < race.opponents[1])
}
