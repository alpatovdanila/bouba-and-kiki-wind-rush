import * as T from 'three/webgpu'
import { loadModel } from './models.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { TAU, grid, group, instances, mesh, paint, vec, random, texture } from './forms.js'
import { vehicleCoat } from './miniatures.js'
import { toyCircuits } from './toy-circuit.js'

// Coordinates are room X/Z, the tyre contact height, and the scale of
// the train. The clockwork runs on its own even while Bouba waits.
const trains = [
  [-87, -24, -211, -23, -16, 2.77],
  [355, 790, -312, -217, -96, 2.91],
  [522, 796, -664, -553, -183.6, 3.21],
]
const cars = [
  [24, 110, -138, -21, -27, 2.35],
  [103, 202, -568, -446, -132, 2.61],
]

// An arc-length capsule keeps a fixed gap to the coach in bends.
function stadium(x0, x1, z0, z1, height) {
  const across = x1 - x0 > z1 - z0
  const r = Math.min(x1 - x0, z1 - z0) * 0.5
  const line = Math.max(x1 - x0, z1 - z0) - 2 * r
  const length = 2 * line + TAU * r
  const center = vec((x1 + x0) * 0.5, height, (z1 + z0) * 0.5)
  function at(s, d = 0, h = 0) {
    const t = T.MathUtils.euclideanModulo(s, length),
      turn = t >= length * 0.5
    const u = t % (length * 0.5)
    const a = Math.max(0, u - line) / r
    const side = turn ? -1 : 1
    const x = side * (Math.min(u, line) - line / 2 + (r + d) * Math.sin(a))
    const z = side * (-(r + d) * Math.cos(a))
    const yaw = -(a + (turn ? Math.PI : 0) + (across ? 0 : Math.PI * 0.5))
    return { p: center.clone().add(across ? vec(x, h, z) : vec(-z, h, x)), r: yaw }
  }
  const rows = []
  for (const start of [0, length / 2]) {
    rows.push(start)
    for (let i = 0; i < 32; i++) rows.push(start + line + (i * r * Math.PI) / 32)
  }
  rows.push(length)
  return { at, length, center, rows, extent: line * 0.5 + r }
}

// All the support towers are assembled from the same press-fit parts.
export function risers(scene, floor, detail) {
  const towers = [],
    shoes = [],
    collars = [],
    mounts = [],
    brackets = []
  const indigo = new T.Color(0x273595),
    yellow = new T.Color(0xffbf22)
  return {
    add(owner, p, rot, scale = 1, bracket) {
      const h = p.y - floor
      if (h < 3) return
      const q = p.clone()
      const r = new T.Euler().setFromQuaternion(rot)
      towers.push({ owner, p: vec(q.x, floor + h * 0.5, q.z), scale: vec(scale, h, scale), c: indigo })
      shoes.push({ owner, p: vec(q.x, floor + 0.7, q.z), scale: vec(scale, 1, scale), c: indigo })
      for (let y = 2; y < h - 5; y += 23)
        collars.push({ owner, p: vec(q.x, floor + y, q.z), scale, c: yellow })
      mounts.push({ owner, p: q, r, scale, c: yellow })
      if (bracket) brackets.push({ owner, p: bracket, r, c: indigo })
    },
    finish() {
      const mat = new T.MeshPhysicalMaterial({ roughness: 0.31, clearcoat: 0.37, clearcoatRoughness: 0.24 })
      const batch = (items, geometry, thresholds = [], far) => {
        detail.batch(
          instances(scene, geometry, mat, items),
          far ? [geometry, far] : [geometry],
          thresholds,
          items,
        )
      }
      batch(towers, new T.CylinderGeometry(1.61, 1.94, 1, 8, 1, true))
      batch(shoes, new RoundedBoxGeometry(8, 1.62, 8, 1, 0.56), [0.084], new T.BoxGeometry(8, 1.62, 8))
      batch(collars, new T.CylinderGeometry(2.17, 2.17, 1.17, 7), [0.0115])
      batch(
        mounts,
        new RoundedBoxGeometry(7.21, 1.66, 3.88, 1, 0.39),
        [0.064],
        new T.BoxGeometry(7.21, 1.66, 3.88),
      )
      batch(
        brackets,
        new RoundedBoxGeometry(2.2, 6.91, 2.4, 1, 0.35),
        [0.067],
        new T.BoxGeometry(2.2, 6.91, 2.4),
      )
    },
  }
}

function route(scene, path, scale, rail, towers, detail) {
  const { at, length, rows } = path
  const bed = group(scene)
  const n = rows.length - 1
  const lacquer = new T.MeshPhysicalMaterial({
    roughness: 0.29,
    vertexColors: true,
    side: T.DoubleSide,
    clearcoat: 0.45,
    clearcoatRoughness: 0.22,
  })
  const steel = paint(0xffffff, 0.245, { metalness: 0.71, vertexColors: true, side: T.DoubleSide })
  const strip = (profile, finish = lacquer) => {
    mesh(
      bed,
      grid(profile.length - 1, n, (u, v, i, j) => {
        const [d, h, tint] = profile[i]
        return [at(rows[j], d * scale, h * scale).p, new T.Color(tint)]
      }),
      finish,
    )
  }
  if (rail) {
    for (const sign of [-1, 1]) {
      const d = sign * 1.225
      strip(
        [
          [d - 0.094, -0.177, 0x24316a],
          [d - 0.085, 0, 0xadd7ed],
          [d + 0.085, 0, 0xebffff],
          [d + 0.094, -0.177, 0x22367a],
          [d - 0.094, -0.177, 0x223982],
        ],
        steel,
      )
    }
    const count = Math.ceil(length / (scale * 0.99))
    const sleepers = []
    for (let i = 0; i < count; i++) {
      const { p, r } = at((i / count) * length, 0, -0.268 * scale)
      sleepers.push({ p, r, scale, c: new T.Color(i % 2 ? 0xa64a24 : 0xbd552e) })
    }
    const grain = texture(
      128,
      (ctx, n) => {
        const rand = random(115)
        ctx.fillStyle = '#f6dcbc'
        ctx.fillRect(0, 0, n, n)
        for (let i = 0; i < 144; i++) {
          ctx.fillStyle = i % 3 ? '#45183540' : '#fff4d940'
          ctx.fillRect(rand() * n, rand() * n - 48, rand() * 1.5, rand() ** 2 * 112)
        }
      },
      true,
    )
    const ties = instances(
      bed,
      new RoundedBoxGeometry(0.49, 0.22, 3.37, 1, 0.065),
      paint(0xffffff, 0.53, { map: grain, bumpMap: grain, bumpScale: 0.042 }),
      sleepers,
    )
    detail.batch(ties, [ties.geometry, new T.BoxGeometry(0.49, 0.22, 3.37)], [0.13, 0.016])
  } else {
    strip([
      [-1.85, -0.16, 0x174dbc],
      [-1.85, 0.22, 0x3292fb],
      [-1.72, 0.24, 0x65feff],
      [-1.67, 0.04, 0x13baff],
      [-1.55, 0, 0x187bef],
      [1.55, 0, 0x23befc],
      [1.67, 0.04, 0x13baff],
      [1.72, 0.24, 0x65feff],
      [1.85, 0.22, 0x3292fb],
      [1.85, -0.16, 0x174dbc],
      [-1.85, -0.16, 0x214abc],
    ])
  }
  const top = rail ? -0.38 : -0.16
  strip([
    [-1.26, top, 0x3943a8],
    [-1.26, top - 0.25, 0x292a70],
    [1.26, top - 0.25, 0x202361],
    [1.26, top, 0x4449a7],
    [-1.26, top, 0x3c3a9d],
  ])
  const count = Math.ceil(length / 42)
  for (let i = 0; i < count; i++) {
    const { p, r } = at((i * length) / count, 0, scale * (top - 0.25) - 0.48)
    towers.add(bed, p, new T.Quaternion().setFromAxisAngle(vec(0, 1, 0), r + Math.PI * 0.5), 0.68)
  }
  return bed
}

export async function motors(scene, towers, assets) {
  const { scene: library } = await loadModel('motors.glb')
  const material = vehicleCoat()
  const parts = new Map()
  function model(parent, name, x = 0, y = 0) {
    if (!parts.has(name)) {
      const source = library.getObjectByName(name).geometry
      const ratios =
        name === 'Wheelset' || name === 'Key' ? [0.33, 0.139, 0.05, 0.024] : [0.42, 0.19, 0.089, 0.047]
      parts.set(
        name,
        ratios.map((r) => assets.lod(source, r)),
      )
    }
    const choices = parts.get(name)
    const m = mesh(parent, choices[0], material, x, y)
    m.name = name
    m.userData.choices = choices
    return m
  }
  function show(part, level) {
    const geo = part.userData.choices[level]
    part.visible = !!geo
    if (geo) part.geometry = geo
  }
  const lod = (d) => (d < 55 ? 0 : d < 116 ? 1 : d < 184 ? 2 : 3)
  const updates = []
  function train(spec, index) {
    const path = stadium(...spec)
    const scale = spec[5]
    const root = route(scene, path, scale, true, towers, assets.detail)
    const count = index === 0 ? 1 : 2
    for (let i = 0; i < count; i++) {
      const wagons = [],
        wheels = []
      for (let j = 0; j < 4; j++) {
        const car = group(root)
        car.scale.setScalar(scale)
        model(car, j ? 'Coach' : 'Comet')
        for (const x of j ? [-1.6, 1.6] : [-1.96, -0.16, 1.64]) wheels.push(model(car, 'Wheelset', x, 0.54))
        wagons.push(car)
      }
      const key = model(wagons[0], 'Key', -1.89, 3.39)
      // Soft puffs are decorative cotton balls on a clockwork toy.
      const steam = []
      const cloud = paint(0xfff8de, 0.88)
      const fluff = new T.SphereGeometry(1, 7, 5)
      for (let k = 0; k < 8; k++) steam.push(mesh(root, fluff, cloud))
      updates.push((t, eye, distance, hear) => {
        root.visible = eye.distanceTo(path.center) < distance + path.extent + 40
        if (!root.visible) return
        const speed = index === 1 ? 32 : 19
        const s = (index === 0 ? -49 : 79) + t * speed + (path.length * i) / count
        for (let j = 0; j < wagons.length; j++) {
          const pos = path.at(s - scale * (j * 5.91 + (j ? 0.43 : 0)))
          if (j === 0) hear?.('train', pos.p)
          wagons[j].position.copy(pos.p)
          wagons[j].rotation.y = pos.r
          const level = lod(pos.p.distanceTo(eye))
          for (const part of wagons[j].children) show(part, level)
        }
        for (const wheel of wheels) wheel.rotation.z = -s / (0.54 * scale)
        key.rotation.y = t * 3.47
        for (let k = 0; k < steam.length; k++) {
          steam[k].visible = wagons[0].position.distanceToSquared(eye) < 254 ** 2
          if (!steam[k].visible) continue
          const u = (t * 0.66 + k / steam.length) % 1
          const { p } = path.at(
            s + 1.35 * scale - u * speed * 0.89,
            Math.sin(7 * u) * 0.43,
            scale * (4.41 + 4.49 * u),
          )
          steam[k].position.copy(p)
          steam[k].scale.setScalar(scale * (0.14 + 0.59 * Math.sin(u * Math.PI)) * (1 - u ** 6))
        }
      })
    }
  }
  function racers(spec) {
    const path = stadium(...spec)
    const scale = spec[5]
    const root = route(scene, path, scale, false, towers, assets.detail)
    const fleet = Array.from({ length: 5 }, (_, i) => model(root, i % 2 ? 'Bumble' : 'Sprint'))
    for (const car of fleet) car.scale.setScalar(scale)
    updates.push((t, eye, distance, hear) => {
      root.visible = eye.distanceTo(path.center) < distance + path.extent + 26
      if (!root.visible) return
      for (let i = 0; i < fleet.length; i++) {
        const pos = path.at((i * path.length) / fleet.length + 42 * t)
        hear?.('motor', pos.p)
        fleet[i].position.copy(pos.p)
        fleet[i].rotation.y = pos.r
        show(fleet[i], lod(pos.p.distanceTo(eye)))
      }
    })
  }
  trains.forEach(train)
  cars.forEach(racers)
  const circuits = toyCircuits(scene, assets, model, show, lod)
  return (run, t, distance, camera) => {
    for (const update of updates) update(t, camera.position, distance, camera.userData.hear)
    circuits(run, t, distance, camera)
  }
}
