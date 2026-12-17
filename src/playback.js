import { Quaternion } from 'three/webgpu'

// A 132 Hz solver and a 60/144/160 Hz display rarely tick together.
// Render between the last two solved poses. Nothing is written back into
// the simulation, and an iris wipe never blends across a respawn.
export function playback() {
  const before = {},
    render = {},
    spin = [],
    deform = [],
    body = { deform }
  const keys = ['s', 'x', 'y', 'vx', 'vy', 'speed', 'load', 'time', 'compression', 'takeoffTravel']
  let source
  return {
    capture(r) {
      source = r
      for (const key of keys) before[key] = r[key]
      before.body = r.body
      before.spin = r.spin
      before.attemptStart = r.attemptStart
    },
    sample(r, fraction) {
      if (r !== source || r.crash || r.done || before.attemptStart !== r.attemptStart) return r
      Object.assign(render, r)
      for (const key of keys) render[key] = before[key] + fraction * (r[key] - before[key])
      Quaternion.slerpFlat(spin, 0, before.spin, 0, r.spin, 0, fraction)
      render.spin = spin
      if (before.body && r.body) {
        body.normal = r.body.normal
        body.lift = before.body.lift + fraction * (r.body.lift - before.body.lift)
        body.radius = before.body.radius + fraction * (r.body.radius - before.body.radius)
        for (let i = 0; i < 9; i++)
          deform[i] = before.body.deform[i] + fraction * (r.body.deform[i] - before.body.deform[i])
        render.body = body
      }
      return render
    },
    clear() {
      source = undefined
    },
  }
}
