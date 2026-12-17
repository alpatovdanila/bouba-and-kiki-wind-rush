import { springAt } from './launches.js'
import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three/webgpu'
import { groundAt, ROADS } from './course.js'

// The big kickers carry their own curved frame through empty space. Bouba
// can be dozens of metres above the earth but nearly level with that frame.
// Find those launches from gaps across the entire course, excluding forks
// where a player may simply have drifted over an unguarded edge.
const runways = [...ROADS].sort((a, b) => a.start - b.start)
const launches = []
let end = runways[0].end
for (const road of runways) {
  if (road.start - end > 45) launches.push([end, road.start])
  end = Math.max(end, road.end)
}

const origin = new Vector3()
const zAxis = new Vector3(0, 0, 1)
const identity = new Quaternion()

export function airPose(face) {
  const view = new Matrix4(),
    direction = new Vector3(),
    up = new Vector3()
  const inverse = new Quaternion(),
    target = new Quaternion(),
    tilt = new Quaternion()
  const pose = new Quaternion(),
    offset = new Quaternion()
  const faceCorrection = face.quaternion.clone().invert()
  let age = 0,
    release = 0,
    expression = 0,
    spent = false,
    airborne = 0

  function reset() {
    age = release = expression = airborne = 0
    spent = false
  }

  function update(dt, r, spin, root, camera) {
    if (!camera || r.grounded || r.crash || r.done) {
      reset()
      return 0
    }
    // At low render rates a touchdown and a second take-off can fall
    // between rendered frames. Don't carry one expression into the next.
    if (r.contactTime < airborne) reset()
    airborne = r.contactTime
    if (!spent) {
      const spring = springAt(r.s, r.route)
      const gap = launches.find(([a, b]) => r.s >= a && r.s < b)
      const gapEnd = gap?.[1] ?? (spring && r.s >= spring.lip && r.s < spring.landing ? spring.landing : 0)
      const lift = r.y - (groundAt(r.s, r.x, r.route)?.y ?? r.launchY)
      const climbing = r.vy > 1 && (r.jumps >= 2 || lift > 2.65)
      const soaring = r.gliding && r.contactTime > 0.85 && lift > 3.5
      if (!age) {
        if (r.contactTime < 0.06 || !(gapEnd || climbing || soaring)) return 0
        pose.copy(spin)
      }
      // Start the return while there is still air under the player. A
      // double jump, a spring and a glide can all change the landing time.
      const descending = r.vy < 0 && lift < -r.vy * 0.24 + 0.68
      if (gapEnd ? gapEnd - r.s < r.speed * 0.23 : descending || lift < 0.1) {
        spent = true
        offset.copy(spin).invert().multiply(pose)
      } else {
        age += dt
        inverse.copy(root.quaternion).invert()
        direction.subVectors(camera.position, root.position).applyQuaternion(inverse)
        up.set(0, 1, 0).applyQuaternion(camera.quaternion).applyQuaternion(inverse)
        view.lookAt(direction, origin, up)
        const roll = -0.123 + 0.042 * Math.sin(age * 4.9) + MathUtils.clamp(r.vx * 0.009, -0.12, 0.12)
        target
          .setFromRotationMatrix(view)
          .multiply(tilt.setFromAxisAngle(zAxis, roll))
          .multiply(faceCorrection)
        // Ease the rendered orientation from its previous pose. Blending
        // against the rapidly rolling solver every frame flips the arc.
        pose.slerp(target, 1 - Math.exp(-20 * dt))
        spin.copy(pose)
        expression = MathUtils.smoothstep(age, 0.04, 0.21)
        return expression
      }
    }
    // At release let the simulation carry the roll again. Fade one fixed
    // angular offset away without touching the actual body's spin or torque.
    if (release < 0.17) {
      release += dt
      const mix = MathUtils.smoothstep(release, 0, 0.17)
      spin.multiply(pose.slerpQuaternions(offset, identity, mix))
      return expression * (1 - mix)
    }
    return 0
  }
  return {
    update,
    reset,
    get age() {
      return age
    },
  }
}
