import { loadModel } from './models.js'
import { frame } from './path.js'
import { PACE } from './run.js'
import { winter } from './level.js'

function sleighMotion(sleigh) {
  const mitten = sleigh.getObjectByName('Mitten')
  const team = [0, 1].map((i) => {
    const deer = sleigh.getObjectByName('Deer' + i)
    const legs = deer.children.map((leg) => ({
      leg,
      fore: leg.name.includes('Fore') ? 1 : -1,
      side: leg.name.includes('Near') ? 1 : -1,
    }))
    return { deer, legs, y: deer.position.y }
  })
  return (t) => {
    mitten.rotation.z = 0.1 + Math.sin(10 * t) * 0.46
    for (let i = 0; i < team.length; i++) {
      const { deer, y, legs } = team[i]
      const phase = t * 9 + i * 1.65
      deer.position.y = y + 0.069 * Math.sin(phase)
      deer.rotation.z = 0.081 * Math.cos(phase)
      for (const { leg, fore, side } of legs) {
        leg.rotation.z = fore * (0.58 + 0.53 * Math.cos(phase + side * 0.76 + fore * 0.54))
      }
    }
  }
}

// Crossing time is measured from the first physics tick of an attempt.
// The flyby follows its own trajectory. An early player dash can beat it.
export async function flyby(scene) {
  const asset = winter ? 'santa.glb' : 'plane.glb'
  const { scene: craft } = await loadModel(asset)
  const propeller = craft.getObjectByName('Propeller')
  const gallop = winter && sleighMotion(craft)
  if (winter) craft.getObjectByName('Sleigh').material.color.setScalar(1.48)
  craft.name = winter ? 'Frostpeak Sleigh' : 'Wind Rush Express'
  craft.scale.setScalar(winter ? 2.05 : 2.4)
  craft.traverse((m) => {
    if (m.isMesh) m.castShadow = m.receiveShadow = true
  })
  scene.add(craft)
  const crossing = frame(winter ? 366 : 254)
  return (run, camera) => {
    const t = (run.time - run.attemptStart) * PACE - (winter ? 6.67 : 5.267)
    craft.visible = t < 2 && !run.checkpoint
    if (!craft.visible) return
    craft.position
      .copy(crossing.center)
      .addScaledVector(crossing.up, (winter ? -7.15 : -6.15) + 0.64 * Math.sin(t * 1.6))
      .addScaledVector(crossing.right, (winter ? -23 : 29) * t)
      .addScaledVector(crossing.forward, 6 * t)
    camera?.userData.hear?.('flyby', craft.position)
    craft.quaternion.copy(crossing.rot)
    craft.rotateY(winter ? Math.PI - 0.06 : 0.2)
    craft.rotateX(0.13 * Math.sin(t * 2) - (winter ? 0.21 : 0))
    craft.rotateZ(0.06 * Math.cos(t * 2))
    if (winter) gallop(t)
    else propeller.rotation.x = t * 31
  }
}
