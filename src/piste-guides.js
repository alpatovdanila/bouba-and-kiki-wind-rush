import * as T from 'three/webgpu'
import { combine, cord, frame, group, mesh, TAU, world } from './forms.js'
import { friendModel } from './props.js'
import { ITEMS } from './frostpeak.js'

// The same face as the pickup, set into a glazed enamel ornament. The
// directional version hangs over the approach, the round one over the goal.
function ornament(index, side, pointer) {
  const plate = group()
  const edge = 0x321f55
  const snow = 0xffffe7
  const gold = 0xffb216
  const disk = (radius, depth, z, tint) => {
    const body = mesh(plate, new T.CylinderGeometry(radius, radius, depth, 32), tint, 0, 0, z)
    body.rotation.x = Math.PI / 2
  }
  if (pointer) {
    const tab = new T.Shape()
    tab.moveTo(0, 2.56)
    tab.lineTo(6.7, 2.56)
    tab.quadraticCurveTo(7.43, 2.56, 7.89, 2.12)
    tab.lineTo(9.63, 0.5)
    tab.quadraticCurveTo(10.13, 0, 9.63, -0.5)
    tab.lineTo(7.89, -2.12)
    tab.quadraticCurveTo(7.43, -2.56, 6.7, -2.56)
    tab.lineTo(0, -2.56)
    tab.closePath()
    const layer = (shape, x, z, scale, bevel, tint) => {
      const mould = new T.ExtrudeGeometry(shape, {
        depth: 0.16,
        bevelThickness: bevel,
        bevelSegments: 1,
        bevelSize: bevel,
        curveSegments: 4,
      })
      const part = mesh(plate, mould, tint, x * side, 0, z)
      part.scale.set(scale, scale, 1)
      if (side < 0) {
        part.rotation.y = Math.PI
        part.position.z += 0.16
      }
    }
    layer(tab, 0, -0.31, 1, 0.22, edge)
    layer(tab, 0.37, -0.04, 0.93, 0.12, snow)
    layer(tab, 1.16, 0.17, 0.807, 0.09, 0x4d2a83)
    const arrow = new T.Shape()
    arrow.moveTo(-0.74, 0.94)
    arrow.bezierCurveTo(-1.28, 1.59, -0.43, 2.01, 0.08, 1.57)
    arrow.lineTo(1.38, 0.32)
    arrow.quadraticCurveTo(1.69, 0, 1.38, -0.32)
    arrow.lineTo(0.08, -1.57)
    arrow.bezierCurveTo(-0.43, -2.01, -1.28, -1.59, -0.74, -0.94)
    arrow.lineTo(0.04, 0)
    arrow.closePath()
    layer(arrow, 4.65, 0.41, 0.96, 0.08, 0xffef99)
    layer(arrow, 7.14, 0.41, 0.96, 0.08, gold)
  }
  disk(3.55, 0.74, 0, edge)
  disk(3.37, 0.26, 0.44, snow)
  disk(3.02, 0.26, 0.64, 0x402076)
  mesh(plate, new T.TorusGeometry(3.4, 0.14, 5, 32), gold, 0, 0, 0.53)
  const stud = new T.IcosahedronGeometry(0.123)
  for (let i = 0; i < 24; i++) {
    const angle = (TAU * i) / 24
    mesh(plate, stud, i % 2 ? snow : 0x79f7fb, 3.13 * Math.sin(angle), 3.13 * Math.cos(angle), 0.65)
  }
  const { root, face } = friendModel(index, false, true)
  root.scale.set(2.28, 2.28, 1)
  root.position.set(0, -0.16, 0.97)
  face.root.rotation.x = 0
  face.pose(1, pointer ? side * 4 : 0, true)
  const hidden = []
  root.traverse((part) => {
    if (!part.visible) hidden.push(part)
  })
  for (const part of hidden) part.removeFromParent()
  plate.add(root)
  const badge = combine(plate)
  badge.material.roughness = 0.36
  badge.material.color.setScalar(1.9)
  return plate
}

export function pisteGuides(scene, section, assets) {
  const signs = []
  const bolt = new T.IcosahedronGeometry(0.27)
  // Hang from the existing strings of lights. The advance signs are
  // readable from either side before the first turn toward each friend.
  for (const [index, approach, target] of [
    [7, 966, 1345],
    [8, 4275, 4660],
  ]) {
    const item = ITEMS.find((i) => i.id === 'friend' + index)
    const side = Math.sign(item.x)
    for (const s of [approach, target]) {
      const pointer = s === approach
      const x = pointer ? -side * 8 : item.x
      const y = pointer ? 11.6 : 12.18
      const mount = group(scene)
      mount.position.copy(world(s, x, y))
      mount.quaternion.copy(frame(s).rot)
      mount.name = 'Piste guide ' + item.id
      section(mount, s - 2, s + 2)
      const badge = ornament(index, side, pointer)
      if (!pointer) badge.scale.setScalar(0.79)
      const fittings = group(mount)
      for (const u of pointer ? [0, side * 6.53] : [-1.4, 1.4]) {
        const top = 2.26 * (7.7 + 1.92 * ((x + u) / 32.86) ** 2) - y
        const bottom = pointer ? (u ? 2.57 : 3.47) : 2.37
        cord(
          fittings,
          0x1e3755,
          [
            [u, top, 0],
            [u, bottom, 0],
          ],
          0.115,
          1,
        )
        for (const h of [top, bottom]) mesh(fittings, bolt, 0xffbf22, u, h)
      }
      combine(fittings)
      mount.add(badge)
      const relief = badge.children[0]
      const levels = [1, 0.61, 0.28].map((k) => assets.lod(relief.geometry, k))
      signs.push({ s, mount, relief, levels })
    }
  }
  return (progress) => {
    for (const { s, mount, relief, levels } of signs) {
      const d = s - progress
      mount.visible &&= d > -2 && d < 256
      if (mount.visible) relief.geometry = levels[d < 65 ? 0 : d < 132 ? 1 : 2]
    }
  }
}
