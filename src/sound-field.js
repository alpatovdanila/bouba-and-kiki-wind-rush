import { bedroom, farm, winter } from './level.js'

// Positions come from the already animated props. Keep one nearest source
// per kind, even when a whole flock or several trains are visible.
function emitter() {
  return { distance: Infinity, pan: 0, inside: false, next: 0 }
}

export function soundField(camera, audio) {
  const sources = farm
    ? {
        tractor: emitter(),
        Cow: emitter(),
        Dog: emitter(),
        Pony: emitter(),
        Hen: emitter(),
        birds: emitter(),
      }
    : bedroom
      ? { train: emitter(), motor: emitter(), red: emitter(), blue: emitter() }
      : { flyby: emitter() }
  const slots = Object.values(sources)
  const hear = (id, p) => {
    const source = sources[id]
    const distance = p.distanceTo(camera.position)
    if (distance >= source.distance) return
    const right = camera.matrixWorld.elements
    const lateral =
      (p.x - camera.position.x) * right[0] +
      (p.y - camera.position.y) * right[1] +
      (p.z - camera.position.z) * right[2]
    source.distance = distance
    source.pan = Math.max(-0.88, Math.min(0.88, lateral / Math.max(9, distance * 0.79)))
  }
  function call(source, range, sample, gain, rate, cooldown = Infinity) {
    const near = source.distance < range
    if (near && (!source.inside || audio.context.currentTime >= source.next)) {
      audio.sample(sample, gain, rate, source.pan)
      source.next = audio.context.currentTime + cooldown
    }
    source.inside = near
  }
  function engine(source, channel, clip, range, volume, pitch) {
    const t = Math.max(0, 1 - source.distance / range)
    audio.loop(channel, clip, volume * t * t * (3 - 2 * t), pitch, source.pan)
  }
  return {
    begin(active) {
      camera.userData.hear = active ? hear : undefined
      if (active) for (const slot of slots) slot.distance = Infinity
    },
    reset() {
      for (const slot of slots) slot.inside = false
    },
    mix(run, speed, rate) {
      if (farm) {
        call(sources.Cow, 70, 'cow', 0.22, 0.96)
        call(sources.Dog, 49, 'dog', 0.26, 1.08, 1.24)
        call(sources.Pony, 58, 'horse', 0.25, 1.04, 2.1)
        call(sources.Hen, 44, 'squawk', 0.115, 1.05, 1.37)
        call(sources.birds, 68, 'birds', 0.52, 1.13)
        engine(sources.tractor, 'tractor', 'tractor', 96, 0.39, 1 + 0.044 * Math.sin(run.time * 4.1))
        const wheat = run.s >= 2300 && run.s < 2850 && run.y - run.launchY < 1.55
        audio.loop('wheat', 'grass', wheat ? 0.28 * speed : 0, 0.68 + 0.56 * speed)
      } else if (bedroom) {
        engine(sources.train, 'train', 'train', 114, 0.31, 1.12)
        engine(sources.motor, 'cars', 'motor', 83, 0.079, 1.22)
        const racing = run.toyRace
        const rev = racing?.state === 'staging' ? 0.83 : 1.04 + Math.sin((racing?.elapsed ?? 0) * 5) * 0.045
        engine(sources.red, 'red', 'motor', 50, 0.118, rev)
        engine(sources.blue, 'blue', 'motor', 50, 0.107, rev * 1.14)
      } else {
        const craft = sources.flyby
        engine(
          craft,
          'flyby',
          winter ? 'sleigh' : 'plane',
          winter ? 66 : 76,
          winter ? 0.42 : 0.28,
          rate * (1 - craft.pan * (winter ? -0.072 : 0.072)),
        )
      }
    },
  }
}
