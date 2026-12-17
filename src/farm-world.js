import * as T from 'three/webgpu'
import { loadAssets } from './islands.js'
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js'
import { fieldHalfWidth } from './farm.js'
import { LENGTH, FORKS } from './course.js'
import {
  TAU,
  frame,
  landscape,
  world,
  random,
  vec,
  grid,
  mesh,
  group,
  basic,
  paint,
  vignette,
  instances,
  mix,
  texture,
} from './forms.js'

const smooth = T.MathUtils.smoothstep

export function farmAssets() {
  return loadAssets(['farm', 'orchard', 'corral'], {
    Apple: [8.4, 0.155, 0.026],
    Poplar: [10.3, 0.228, 0.027],
    Sunflower: [3.1, 0.132, 0.029],
  })
}

function cloudGeometry(width, height) {
  const geo = new T.SphereGeometry(1, width, height)
  const p = geo.attributes.position,
    arr = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const size =
      1 + 0.096 * Math.cos(x * 13 + z * 2) * Math.cos(6 * z + y * 3) + 0.046 * Math.sin(14 * z - 4 * y)
    p.setXYZ(i, x * size, y * size * (y < 0 ? 0.21 : 0.5), z * 0.63 * size)
    const col = new T.Color('#ffd9c6').lerp(new T.Color('#fffcf2'), 0.49 + 0.51 * y)
    arr.push(col.r, col.g, col.b)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(arr, 3))
  geo.computeVertexNormals()
  return geo
}

function skyline(scene) {
  const root = group(scene)
  const sky = grid(36, 24, (u, v) => {
    const theta = TAU * u
    const h = Math.PI * (v - 0.5)
    const p = vec(Math.sin(theta) * Math.cos(h), Math.sin(h), Math.cos(theta) * Math.cos(h))
    const c = new T.Color('#fff5c3').lerp(new T.Color('#95d5ea'), smooth(p.y, 0, 0.29))
    c.lerp(new T.Color('#5da8e9'), smooth(p.y, 0.11, 0.67))
    c.lerp(new T.Color('#18469f'), smooth(p.y, 0.6, 1))
    c.lerp(new T.Color('#ffdaa6'), smooth(-p.y, 0, 0.41))
    return [p.multiplyScalar(655), c]
  })
  const dome = mesh(
    root,
    sky,
    basic(0xffffff, { vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }),
  )
  dome.renderOrder = -9
  const sun = new T.Sprite(
    new T.SpriteMaterial({
      map: vignette([
        [0, '#ffffff'],
        [0.065, '#fff9de'],
        [0.078, '#fff2bfd9'],
        [0.22, '#fff2ba67'],
        [1, '#ffb98000'],
      ]),
      fog: false,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
    }),
  )
  sun.scale.setScalar(426)
  sun.renderOrder = -8
  root.add(sun)

  const rand = random(179)
  const puffs = []
  for (let i = 0; i < 30; i++) {
    const a = (TAU * (i + rand() * 0.63)) / 30
    const base = vec(Math.sin(a) * 421, 42 + rand() ** 1.5 * 158, Math.cos(a) * 421)
    const r = 31 + rand() * 67
    for (let j = -1; j < 2; j++) {
      const p = base.clone().addScaledVector(vec(Math.cos(a), 0, -Math.sin(a)), r * j * 0.69)
      const k = j === 0 ? 1 : 0.4 + 0.27 * rand()
      p.y += k * r * 0.12
      puffs.push({ p, r: a, scale: vec(r * k, r * k * (0.75 + rand() * 0.52), r * k) })
    }
  }
  const clouds = group(root)
  const cloud = cloudGeometry(14, 8)
  const vapor = basic(0xffffff, { vertexColors: true, fog: false, depthWrite: false })
  for (let i = 0; i < puffs.length; i += 9)
    instances(clouds, cloud, vapor, puffs.slice(i, i + 9), false).renderOrder = -8
  for (let row = 0; row < 2; row++) {
    const hills = grid(178, 5, (u, v) => {
      const a = u * TAU
      const r = 324 - row * 37
      const h =
        0.105 -
        0.033 * row +
        0.044 * Math.sin(7 * a + row * 2.7) +
        0.025 * Math.cos(17 * a - row * 0.92) +
        0.011 * Math.cos(37 * a + row * 1.52)
      const c = new T.Color(row ? '#81cdb3' : '#9bd4de')
      c.lerp(new T.Color('#ffdfa3'), 0.32 + 0.31 * Math.cos(a * 13 + row))
      const height = h - 0.69 * (1 - v) ** 1.5
      c.lerp(new T.Color('#d4e9e3'), 1 - smooth(height, -0.054, 0.136))
      return [vec(Math.sin(a) * r, r * height, Math.cos(a) * r), c]
    })
    mesh(
      root,
      hills,
      basic(0xffffff, { vertexColors: true, side: T.DoubleSide, fog: false, depthWrite: false }),
    ).renderOrder = -7 + row
  }
  return (camera, sunDirection, time) => {
    root.position.copy(camera.position)
    root.scale.setScalar(camera.far / 725)
    sun.position.copy(sunDirection).multiplyScalar(533)
    clouds.rotation.y = time * 0.001
  }
}

const tile = 80
const step = 4
const count = tile / step
const index = (x, z) => (Math.floor(x / tile) + 48) * 256 + Math.floor(z / tile) + 64

// A repeating watercolour wash with directionally brushed blades. Successive
// mip levels keep the far fields smooth as the camera crosses a crest.
function stipple() {
  const rand = random(8013)
  const map = texture(
    512,
    (g, w) => {
      g.fillStyle = '#f8ffe9'
      g.fillRect(0, 0, w, w)
      for (let i = 0; i < 320; i++) {
        const x = rand() * w,
          y = rand() * w,
          r = 12 + rand() ** 3 * 55
        g.fillStyle = rand() < 0.4 ? '#ffffff67' : '#96896514'
        for (const u of [x, x < w / 2 ? x + w : x - w])
          for (const v of [y, y < w / 2 ? y + w : y - w]) {
            g.beginPath()
            g.ellipse(u, v, r, r * 0.75, 0.58, 0, TAU)
            g.fill()
          }
      }
      for (let i = 0; i < 7290; i++) {
        const x = rand() * w,
          y = rand() * w
        const width = 0.5 + rand() ** 2 * 1.42
        const a = 0.71 + 0.58 * Math.sin(((x * TAU) / w) * 3 + (y * TAU) / w) + 0.36 * (rand() - 0.5)
        g.strokeStyle = rand() > 0.51 ? '#ffffffc0' : '#74775239'
        g.lineWidth = width
        g.beginPath()
        g.moveTo(x, y)
        g.quadraticCurveTo(x, y - 2 * width, x + 4 * width * a, y - 3 * width)
        g.stroke()
      }
    },
    true,
  )
  map.repeat.setScalar(5)
  return map
}

// A single rolling pasture connects both branches of each fork. Close to
// either road it follows the actual tilted cross-section, including banking.
function pasture(scene) {
  const patches = new Map()
  const pond = world(3236, -5.5, 0, -1)
  const axis = frame(3236, -1).yaw
  const ca = Math.cos(axis),
    sa = Math.sin(axis)
  function water(x, z) {
    const dx = x - pond.x,
      dz = z - pond.z
    return ((ca * dx + sa * dz) / 34) ** 2 + ((ca * dz - sa * dx) / 104) ** 2
  }
  for (let s = -40; s <= LENGTH + 88; s += 4) {
    const split = FORKS.some((f) => s >= f.start && s <= f.end)
    const extra = fieldHalfWidth(s) - 10
    // Sample the broad field on its outer wheel lines as well. A single
    // centre sample would cut a trough on the outsides of the two banks.
    const lanes = split
      ? [
          [-1, -5.5],
          [1, 5.5],
        ]
      : extra > 4
        ? [
            [0, 0],
            [0, -extra],
            [0, extra],
          ]
        : [[0, 0]]
    for (const [sign, lateral] of lanes) {
      const f = frame(s, sign)
      const p = world(s, lateral, 0, sign)
      const n = f.up
      const anchor = {
        x: p.x,
        z: p.z,
        y: p.y - 1.08 / Math.max(0.58, n.y),
        nx: n.x / n.y,
        nz: n.z / n.y,
        s,
        sign,
      }
      for (let j = -3; j <= 3; j++)
        for (let i = -3; i <= 3; i++) {
          const tx = (Math.floor(p.x / tile) + i) * tile,
            tz = (Math.floor(p.z / tile) + j) * tile
          const id = index(tx, tz)
          if (!patches.has(id)) patches.set(id, { x: tx, z: tz, points: [], trees: {}, lod: [] })
          patches.get(id).points.push(anchor)
        }
    }
  }
  function sample(x, z) {
    let total = 0,
      sum = 0,
      local = 0,
      best = Infinity,
      line = 0,
      s = 0,
      side = 0
    const set = patches.get(index(x, z))
    if (!set) return { y: -256, d: 1e4 }
    for (const a of set.points) {
      const dx = x - a.x,
        dz = z - a.z
      const r2 = dx * dx + dz * dz
      const inv = 1 / (10 + r2),
        w = inv * inv * inv
      const h = a.y - a.nx * dx - a.nz * dz
      total += w
      sum += w * a.y
      local += w * h
      if (r2 < best) {
        best = r2
        line = h
        s = a.s
        side = a.sign
      }
    }
    const d = Math.sqrt(best)
    const bank = mix(Math.min(line, local / total), local / total, smooth(d, 8, 17))
    const ground = mix(bank, sum / total, smooth(d, 15, 37))
    const a = Math.sin(0.028 * x - 0.011 * z) + 0.61 * Math.cos(0.045 * z + 0.026 * x)
    const b = Math.sin(0.041 * z - 0.082 * x) * Math.cos(0.067 * z + 0.021 * x)
    const c = Math.sin(0.014 * x - 0.008 * z) + Math.cos(0.026 * z + 0.002 * x)
    const rise = smooth(d, 13, 57) * (2.6 + 2.6 * a + 1.23 * b)
    const hills = smooth(d, 50, 175) * (22 + 12 * c + 8 * a + 2.5 * b)
    let y = ground + rise + hills - 92 * smooth(d, 200, 248)
    const r2 = water(x, z)
    if (r2 < 1.34) y = mix(pond.y - 6.7 + 5.7 * smooth(r2, 0.44, 1), y, smooth(r2, 1, 1.34))
    return { y, d, s, side }
  }
  const mat = paint('#ffffff', 0.87, { vertexColors: true, map: stipple() })
  mat.color.setScalar(1.17)
  const green = new T.Color('#70b230'),
    lemon = new T.Color('#dbe53d')
  const rye = new T.Color('#ffbf43'),
    deep = new T.Color('#359d50')
  const loam = new T.Color('#be7a32')
  const hay = new T.Color('#bb782d')
  for (const patch of patches.values()) {
    const { x, z } = patch
    const root = (patch.root = group(scene, x, 0, z))
    // Sample one extra ring to keep normals continuous across patch borders.
    const field = (patch.field = [])
    for (let i = -1; i <= count + 1; i++) {
      field[i] = []
      for (let j = -1; j <= count + 1; j++) field[i][j] = sample(x + j * step, z + i * step)
    }
    let nearest = Infinity
    const geo = grid(
      count,
      count,
      (u, v, j, i) => {
        const { y, d } = field[i][j]
        nearest = Math.min(nearest, d)
        const normal = vec(
          field[i][j - 1].y - field[i][j + 1].y,
          2 * step,
          field[i - 1][j].y - field[i + 1][j].y,
        ).normalize()
        field[i][j].normal = normal

        const px = x + u * tile,
          pz = z + v * tile
        const ring = water(px, pz)
        const hue = 0.34 + 0.29 * Math.sin(0.056 * px + 0.081 * pz) + 0.17 * Math.cos(0.19 * px - 0.13 * pz)
        const c = green.clone().lerp(lemon, hue)
        const furrow = 0.5 + 0.5 * Math.cos(0.592 * px - 0.134 * pz)
        const rows =
          smooth(d, 24, 51) *
          smooth(Math.sin(px * 0.033 + pz * 0.044) + Math.cos(pz * 0.039 - 0.023 * px), -0.12, 0.41)
        c.lerp(rye, rows * (0.94 - 0.26 * furrow))
        c.lerp(deep, smooth(0.83 - normal.y, 0, 0.33) * 0.79 + 0.31 * smooth(d, 82, 150))
        c.lerp(loam, 0.82 * (1 - smooth(ring, 0.66, 1.01)))
        const { s, side } = field[i][j]
        if (side === -1 && s > 692 && s < 848)
          c.lerp(hay, (1 - smooth(d, 16, 22)) * smooth(s, 692, 702) * (1 - smooth(s, 838, 848)))
        c.multiplyScalar(
          0.94 + 0.05 * Math.sin(0.32 * px + 0.36 * pz) + 0.045 * Math.sin(0.76 * px - 0.04 * pz),
        )
        return [vec(u * tile, y, v * tile), c]
      },
      true,
    )
    if (nearest > 247) {
      patches.delete(index(x, z))
      scene.remove(root)
      geo.dispose()
      continue
    }
    for (let i = 0; i <= count; i++)
      for (let j = 0; j <= count; j++) {
        const n = field[i][j].normal
        geo.attributes.normal.setXYZ(i * (count + 1) + j, n.x, n.y, n.z)
      }
    const model = mesh(root, geo, mat)
    patch.terrain = model
    model.layers.enable(2)
    patch.vertices = geo.attributes.position
    patch.geo = geo
    patch.paint = geo.attributes.color
    geo.computeBoundingSphere()
    patch.center = geo.boundingSphere.center.clone().add(root.position)
    patch.radius = geo.boundingSphere.radius
  }
  // Match the exact diagonal of the rendered triangles under each prop.
  function elevation(x, z, patch = patches.get(index(x, z))) {
    if (!patch) return
    const u = (x - patch.x) / step,
      v = (z - patch.z) / step
    const i = Math.floor(v),
      j = Math.floor(u),
      a = u - j,
      b = v - i
    const vertex = patch.vertices,
      k = i * (count + 1) + j
    const h1 = vertex.getY(k + 1),
      h2 = vertex.getY(k + count + 1)
    return a + b <= 1
      ? vertex.getY(k) * (1 - a - b) + h1 * a + h2 * b
      : vertex.getY(k + count + 2) * (a + b - 1) + h1 * (1 - b) + h2 * (1 - a)
  }
  function feet(x, z) {
    const patch = patches.get(index(x, z))
    if (!patch) return null
    const i = Math.floor((z - patch.z) / step),
      j = Math.floor((x - patch.x) / step)
    const { d, normal, s, side } = patch.field[i][j]
    return { p: vec(x, elevation(x, z, patch), z), d, normal, patch, s, side }
  }
  return { patches, feet, elevation, water }
}

// A mesh reducer tends to drop isolated petals and trunks before the
// canopy. Keep these outline-defining parts even on the opposite hillside.
function distantPlant(name) {
  const pos = [],
    rgb = [],
    index = []
  function point(x, y, z, c) {
    pos.push(x, y, z)
    const tint = new T.Color(c)
    rgb.push(tint.r, tint.g, tint.b)
    return pos.length / 3 - 1
  }
  function rings(profile, n) {
    let prev
    for (const [y, r, c, w = 0] of profile) {
      const start = pos.length / 3
      for (let i = 0; i < n; i++) {
        const a = (i * TAU) / n
        const radius = r * (1 + w * Math.sin(5 * a))
        point(radius * Math.cos(a), y + w * Math.cos(3 * a), radius * Math.sin(a), c)
        if (prev !== undefined) {
          const j = (i + 1) % n
          index.push(prev + i, start + i, prev + j, prev + j, start + i, start + j)
        }
      }
      prev = start
    }
  }
  if (name === 'Sunflower') {
    rings(
      [
        [-0.48, 0.08, 0x20823a],
        [2.65, 0.059, 0x99cc23],
      ],
      3,
    )
    for (const d of [-1, 1]) {
      const y = 1.27 + 0.35 * d
      const a = point(0, y - 0.2, 0, 0x479533),
        b = point(0.74 * d, y + 0.27, 0, 0xa7d22e)
      const c = point(0.24 * d, y + 0.28, 0.08, 0x84b735)
      index.push(a, b, c, c, b, a)
    }
    const center = point(0, 2.69, 0.225, 0xb35a21)
    const n = 14
    const disk = (angle, r, c, d) =>
      point(r * Math.cos(angle), 2.69 + r * Math.sin(angle), d - 0.23 * r * Math.sin(angle), c)
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n,
        b = ((i + 1) * TAU) / n
      index.push(center, disk(a, 0.37, 0x973b1a, 0.1), disk(b, 0.37, 0x973b1a, 0.1))
      const gold = i % 2 ? 0xffbe13 : 0xffe028
      const base = disk(a - 0.056, 0.334, gold, 0.07)
      const tip = disk(mix(a, b, 0.31), 0.68, gold, 0.04)
      const end = disk(mix(a, b, 0.71), 0.69, 0xffd12a, 0.09)
      const next = disk(b + 0.056, 0.334, 0xf5a017, 0.07)
      index.push(base, tip, end, base, end, next)
    }
  } else {
    rings(
      [
        [-0.94, 0.76, 0x7f472b],
        [4, 0.3, 0x9b5631],
      ],
      5,
    )
    if (name === 'Apple') {
      rings(
        [
          [2.2, 0.33, 0x174c39],
          [3.4, 3.8, 0x19673b, 0.128],
          [5.01, 4.14, 0x499330, 0.127],
          [6.94, 2.82, 0x77b835, 0.196],
          [8.02, 0.04, 0xb7dc43],
        ],
        10,
      )
    } else {
      rings(
        [
          [1.29, 0.19, 0x14523b],
          [2.61, 1.88, 0x196538, 0.15],
          [5.23, 1.94, 0x4f962d, 0.17],
          [8.65, 1.21, 0x89b52e, 0.16],
          [10.98, 0.02, 0xb8de3c],
        ],
        7,
      )
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

function gardens(scene, assets, terrain, section) {
  const { feet, patches, water } = terrain
  const barn = world(770, -5.5, 0, -1)
  const gate = assets.add(scene, 'Barn', barn, 1, -frame(770, -1).yaw)
  const gateLevels = [0.23, 0.071, 0.019].map((k) => assets.lod(gate.geometry, k))
  gate.layers.enable(2)
  section(gate, 680, 850)
  const rand = random(1677)
  const reservations = []
  const mills = []
  const distant = {}
  function reserve(p, r) {
    reservations.push({ p, r })
  }
  function free(p, r) {
    return !reservations.some((a) => (a.p.x - p.x) ** 2 + (a.p.z - p.z) ** 2 < (a.r + r) ** 2)
  }
  function shade(p, r, strength, level = false) {
    // Bake overlapping root shadows and level yards in the sward. Edit
    // duplicate vertices on the patch boundaries together to avoid seams.
    const a = step * Math.ceil((p.x - r) / step),
      b = step * Math.ceil((p.z - r) / step)
    for (let z = b; z <= p.z + r; z += step)
      for (let x = a; x <= p.x + r; x += step) {
        const v = ((x - p.x) ** 2 + (z - p.z) ** 2) / (r * r)
        if (v >= 1) continue
        const k = 1 - strength * (1 - v) ** 2
        for (let j = 0; j <= (x % tile === 0 ? 1 : 0); j++)
          for (let i = 0; i <= (z % tile === 0 ? 1 : 0); i++) {
            const patch = patches.get(index(x - j, z - i))
            if (!patch) continue
            const row = (z - patch.z) / step,
              col = (x - patch.x) / step
            const c = patch.paint,
              t = row * (count + 1) + col
            c.setXYZ(t, c.getX(t) * k, c.getY(t) * k, c.getZ(t) * (0.7 * k + 0.3))
            if (level) {
              const point = patch.field[row][col]
              const weight = smooth(point.d, 14, 20) * (1 - smooth(v, 0.37, 0.98))
              if (weight === 0) continue
              const h = mix(patch.vertices.getY(t), p.y - 0.17, weight)
              patch.vertices.setY(t, h)
              point.y = h
              patch.graded = true
            }
          }
      }
  }
  function place(name, site, r, scale) {
    const { p, patch } = site
    if (['Poplar', 'Apple', 'Hay'].includes(name)) shade(p, 5.25 * scale, name === 'Hay' ? 0.31 : 0.48)
    if (name === 'Sunflower') shade(p, 3.54, 0.106)
    ;(patch.trees[name] ||= []).push({ p: p.clone().sub(patch.root.position), r, scale })
  }
  function at(s, x, side = Math.sign(x)) {
    x += Math.sign(x) * (fieldHalfWidth(s) - 10)
    const p = landscape(s, x, 0, side)
    return feet(p.x, p.z)
  }
  for (let i = 704; i <= 837; i += 11) reserve(at(i, -5.5).p, 22.69)
  reserve(at(765, 5.5).p, 28)
  // Grade the ground before the coops get their little porches. Each
  // nesting basket also darkens the grass directly underneath it.
  assets.farmyards = [
    [3071, -1, 1.15],
    [3091, 1, 1.51],
    [3128, -1, 1.29],
    [3151, 1, 1.18],
    [3222, 1, 1.34],
    [3249, -1, 1.28],
    [3357, 1, 1.38],
    [3383, -1, 1.25],
    [3418, 1, 1.14],
    [3442, -1, 1.61],
    [3463, 1, 1.2],
  ].map(([center, side, scale]) => {
    const x = 5.5 + side * (11.2 + scale * 5.6)
    const p = world(center, x, 0, 1)
    p.y = terrain.elevation(p.x, p.z) ?? p.y
    shade(p, 6.66 * scale, 0.655, true)
    for (const j of [-1, 1]) shade(world(center + j * 8.6, 5.5 + side * 8.1, 0, 1), 3.88, 0.42)
    return { center, side, scale, x }
  })

  // Place the farmhouses and machinery before scattering the windbreaks.
  // Grade each yard to a flat pad, blending it back into the hillside.
  function house(name, s, x, k, turn, side = Math.sign(x)) {
    const site = at(s, x, side)
    if (!site) return
    const { p, patch, d } = site
    const front = -frame(s, side).yaw + turn
    const radius = { Windmill: 2.61, Silo: 3.18, House: 7.18, Barn: 70.92 }[name] * k
    if (!free(p, radius) || d < radius + 10 || water(p.x, p.z) < 1.86) return
    let high = p.y,
      low = p.y
    for (let i = 0; i < 16; i++) {
      const a = (i * TAU) / 16
      const h = terrain.elevation(p.x + radius * Math.sin(a), p.z + radius * Math.cos(a))
      low = Math.min(h, low)
      high = Math.max(h, high)
    }
    if (high - low > 1.3 * radius) return
    p.y = mix(p.y, high, 0.14)
    reserve(p, radius + 1.93)
    shade(p, radius * 1.73, 0.65, true)
    if (name !== 'Windmill') return place(name, site, front, k)
    const mill = group(patch.root, p.x - patch.x, p.y, p.z - patch.z)
    mill.rotation.y = front
    const base = assets.add(mill, 'Windmill', vec(), k)
    base.geometry = assets.lod(base.geometry, 0.076)
    base.layers.enable(2)
    const sails = assets.add(mill, 'Sails', vec(0, 5.45, 2.86).multiplyScalar(k), k)
    sails.geometry = assets.lod(sails.geometry, 0.21)
    mills.push({ sails, s })
  }
  for (const [s, x, k, r] of [
    [107, -66, 3.06, 0.48],
    [807, 61, 3.37, -0.69],
    [1387, -52, 4.52, 0.62],
    [2077, -51, 3.72, 0.92],
    [2369, -41, 5.01, 0.71],
    [2764, 59, 3.7, -0.52],
    [3281, -66, 4.6, 0.64],
    [3888, 57, 3.73, -0.84],
    [4331, -41, 4.49, 0.78],
  ])
    house('Windmill', s, x, k, r)
  for (const [s, x, k, r] of [
    [86, 32, 2.74, -0.46],
    [91, 50, 2.29, -1.16],
    [674, -42, 2.83, 0.77],
    [814, -52, 2.51, 0.71],
    [1049, 34, 2.81, -0.96],
    [1847, 62, 2.93, -0.33],
    [1830, 67, 2.19, -0.48],
    [2087, 45, 2.11, -0.74],
    [2688, 31, 2.79, -0.67],
    [2707, 33, 2.51, -0.47],
    [2728, 34, 1.966, -0.42],
    [3108, -67, 2.17, 0.77],
    [3533, 44, 2.94, -0.77],
    [4268, 35, 2.16, -0.4],
  ])
    house('Silo', s, x, k, r)
  for (const [s, x, k, r] of [
    [49, 28, 1.69, -0.74],
    [129, -29, 1.64, 0.32],
    [322, 32, 1.81, -0.61],
    [411, -26, 1.67, 0.66],
    [458, -43, 1.72, 1.07],
    [625, 44, 1.76, -0.63],
    [791, -46, 1.89, 0.54],
    [915, 32, 2.38, -0.88],
    [1140, -43, 1.63, 0.37],
    [1281, 31, 1.56, -0.39],
    [1520, -42, 2.14, 0.86],
    [1614, 29, 1.93, -0.85],
    [1826, -35, 1.73, 0.72],
    [1921, -48, 1.91, 0.73],
    [2052, 34, 1.82, -0.67],
    [2136, 33, 1.73, -1.38],
    [2263, 30, 1.66, -0.83],
    [2406, -49, 1.98, 0.65],
    [2583, -35, 1.73, 0.69],
    [2627, -31, 1.49, 0.95],
    [2687, -39, 1.78, 0.41],
    [2996, -31, 1.84, 0.76],
    [3164, -59, 1.77, 0.72],
    [3340, -62, 1.76, 0.81],
    [3500, 33, 1.65, -0.78],
    [3734, 46, 1.87, -1.86],
    [4021, 37, 1.94, -0.84],
    [4169, -33, 1.82, 0.81],
    [4216, -34, 1.62, 1.4],
    [4293, 32, 1.71, -0.79],
    [4333, 31, 1.96, -0.44],
    [4344, -74, 1.82, 0.38],
  ])
    house('House', s, x, k, r)
  for (const [s, x, k, r] of [
    [271, -73, 0.37, 0.09],
    [731, 74, 0.32, -0.1],
    [1818, -91, 0.42, 0.09],
    [1964, 79, 0.39, -0.28],
    [2323, 68, 0.28, -0.43],
    [3200, 82, 0.35, -0.1],
    [4217, 68, 0.33, -0.28],
  ])
    house('Barn', s, x, k, r)

  function bale(s, x, side, stack = false) {
    const site = at(s, x, side)
    if (!site || !free(site.p, 2.47)) return
    const k = 1.09 + rand() * 0.36
    const r = -frame(s, side).yaw - Math.sign(x) * (0.25 + 0.7 * rand())
    place('Hay', site, r, k)
    reserve(site.p, 2 * k)
    if (stack) {
      const next = at(s + 4.38, x, side)
      place('Hay', next, r, k)
      reserve(next.p, 2 * k)
      const high = at(s + 2.19, x, side)
      high.p.y += 2.63 * k
      place('Hay', high, r, k)
    }
  }
  for (let s = 13; s < LENGTH; s += 31 + rand() * 53) {
    const side = rand() > 0.5 ? 1 : -1
    if ((s > 3030 && s < 3480) || (s > 1740 && s < 2040 && side === 1)) continue
    bale(s, side * (15 + rand() * 9), side, rand() > 0.37)
    if (rand() > 0.36) bale(s + 11, side * (30 + rand() * 6), side)
  }
  // Straw rolls and pumpkin baskets on the verges of the open central aisle.
  for (const side of [-1, 1]) {
    for (let s = 709; s <= 833; s += 16.88) {
      const site = at(s, -5.5 + side * 11.83, -1)
      const a = -frame(s, -1).yaw - side * 1.17
      place('Hay', site, a, 1.45)
      const pair = at(s + 4.07, -5.5 + side * 11.83, -1)
      place('Hay', pair, a, 1.46)
      if (rand() > 0.37) {
        const top = at(s + 2.03, -5.5 + side * 11.83, -1)
        top.p.y += 3.8
        place('Hay', top, a, 1.46)
      }
      for (let j = 0; j < 4; j++)
        place(
          'Pumpkin',
          at(s + 7 + j * 1.47, -5.5 + side * (9.6 + rand() * 2.32), -1),
          rand() * TAU,
          0.98 + rand() * 0.94,
        )
    }
  }

  // Alternating rows follow the contour of the fields. Flowers turn toward
  // the approaching camera while apple trees form a shaded avenue.
  for (const [start, end, rows] of [
    [4, 108, 3],
    [217, 324, 2],
    [516, 629, 2],
    [928, 986, 2],
    [1170, 1241, 3],
    [1524, 1622, 3],
    [2103, 2226, 2],
    [2430, 2582, 2],
    [2902, 3018, 2],
    [3486, 3626, 2],
    [3701, 3928, 6],
    [4215, 4347, 3],
  ]) {
    for (const side of [-1, 1])
      for (let row = 0; row < rows; row++) {
        for (let s = start + rand() * 3; s < end; s += 2.02 + rand() * 0.37) {
          const x = side * (13.9 + row * 2.35 + rand() * 0.96)
          const site = at(s, x, side)
          if (!site || !free(site.p, 0.96) || site.d < 7.7) continue
          place(
            'Sunflower',
            site,
            -frame(s, side).yaw - side * (0.51 + rand() * 0.93),
            0.91 + 0.183 * row + rand() * 0.6,
          )
        }
      }
  }
  for (const [start, end] of [
    [99, 203],
    [397, 539],
    [972, 1104],
    [1308, 1485],
    [2124, 2305],
    [2598, 2659],
    [2784, 2985],
    [3480, 3631],
    [3932, 4175],
  ]) {
    for (const side of [-1, 1])
      for (let s = start + rand() * 6; s < end; s += 11.7 + rand() * 4) {
        const site = at(s, side * (20.87 + rand() * 4.19), side)
        if (!site || !free(site.p, 5)) continue
        place(start === 3932 || rand() > 0.38 ? 'Apple' : 'Poplar', site, rand() * TAU, 1.21 + rand() * 0.75)
        reserve(site.p, 5)
      }
  }
  for (const patch of patches.values()) {
    const { x, z, root } = patch
    if (patch.graded) {
      const { geo } = patch
      // Re-sample across the borders of each graded yard. Shared edge
      // normals keep the grass continuous through the slope transition.
      for (let i = 0; i <= count; i++)
        for (let j = 0; j <= count; j++) {
          const px = x + j * step,
            pz = z + i * step
          const h = terrain.elevation
          const n = vec(
            h(px - step, pz) - h(px + step, pz),
            2 * step,
            h(px, pz - step) - h(px, pz + step),
          ).normalize()
          geo.attributes.normal.setXYZ(i * (count + 1) + j, n.x, n.y, n.z)
        }
      geo.computeBoundingSphere()
      patch.center.copy(geo.boundingSphere.center).add(root.position)
      patch.radius = geo.boundingSphere.radius
    }
    for (let j = 0; j < 9; j++)
      for (let i = 0; i < 9; i++) {
        const px = x + ((i + rand() * 0.95) * tile) / 9,
          pz = z + ((j + rand() * 0.95) * tile) / 9
        const site = feet(px, pz)
        const { d, p, normal, s, side } = site
        if (d < 27 || d > 152 || normal.y < 0.69 || water(px, pz) < 1.28) continue
        // Preserve the silhouette of the rotating sails behind the start gate.
        if (s < 129 && px < 0 && Math.abs(px + 0.61 * s) < 31) continue
        if (side === 1 && d < 45 && ((s > 1710 && s < 2043) || (s > 3074 && s < 3490))) continue
        const grove =
          0.32 + 0.27 * Math.cos(0.128 * px + 0.082 * pz) + 0.26 * Math.sin(0.049 * pz - 0.112 * px)
        if (rand() > grove * (1 - smooth(d, 110, 152)) || !free(p, 4.78)) continue
        const k = (0.9 + rand() ** 1.5 * 1.12) * (1 + 0.37 * smooth(d, 22, 82))
        place(
          Math.sin(0.057 * px + 0.115 * pz) + rand() * 0.44 > 0 ? 'Apple' : 'Poplar',
          site,
          rand() * TAU,
          k,
        )
      }
    const { geo } = patch
    // Keep boundary vertices in both versions so consecutive tiles always join.
    patch.coarse = geo
    if (MeshoptSimplifier.supported) {
      const [index] = MeshoptSimplifier.simplify(
        geo.index.array,
        geo.attributes.position.array,
        3,
        510,
        0.2,
        ['LockBorder'],
      )
      const coarse = new T.BufferGeometry()
      for (const [name, attr] of Object.entries(geo.attributes)) coarse.setAttribute(name, attr)
      coarse.setIndex(new T.BufferAttribute(index, 1))
      patch.coarse = coarse
    }
    for (const [name, list] of Object.entries(patch.trees)) {
      const small = ['Pumpkin', 'Sunflower', 'Hay'].includes(name)
      const tree = ['Poplar', 'Apple'].includes(name)
      const scales = tree
        ? [0.218, 0.128, 0.038, 0, 0]
        : name === 'Sunflower'
          ? [0.29, 0, 0, 0, 0]
          : name === 'Silo'
            ? [0.63, 0.43, 0.28, 0.097, 0.025]
            : small
              ? [0.18, 0.075, 0.023, 0.009, 0.005]
              : [0.35, 0.24, 0.125, 0.045, 0.013]
      const cells = {}
      const width = small ? 12 : 40
      for (const item of list) {
        const key = Math.floor(item.p.x / width) + ':' + Math.floor(item.p.z / width)
        ;(cells[key] ||= []).push(item)
      }
      for (const items of Object.values(cells)) {
        const m = assets.scatter(root, name, items)
        m.name = name
        m.layers.enable(2)
        m.computeBoundingSphere()
        const center = m.boundingSphere.center.clone().add(root.position)
        const detail = scales.map((k) =>
          k ? assets.lod(m.geometry, k) : (distant[name] ??= distantPlant(name)),
        )
        const bias =
          name === 'Sunflower' ? (center.distanceTo(world(0)) < 36 ? 0.61 : 1.04) : small ? 1.39 : 1
        patch.lod.push({ m, detail, center, bias, range: small ? 114 : 304 })
        m.geometry = detail.at(-1)
      }
    }
    delete patch.trees
    delete patch.field
    delete patch.points
  }
  return (t, camera) => {
    const d = camera.position.distanceTo(barn) / camera.userData.graphics.detail
    gate.geometry = gateLevels[d < 63 ? 0 : d < 135 ? 1 : 2]
    for (const { sails, s } of mills) sails.rotation.z = -t * 0.39 + s
  }
}

export function farmWorld(scene, assets, section) {
  const sky = skyline(scene)
  const terrain = pasture(scene)
  assets.elevation = terrain.elevation
  const animate = gardens(scene, assets, terrain, section)
  const direction = vec(0.32, 0.44, -0.87).normalize()
  return (time, camera, s, drawDistance = 500, sunDirection = direction) => {
    assets.breeze.value = time
    animate(time, camera)
    sky(camera, sunDirection, time)
    for (const patch of terrain.patches.values()) {
      const d = patch.center.distanceTo(camera.position)
      patch.root.visible = d - patch.radius < Math.min(drawDistance, 374)
      if (!patch.root.visible) continue
      patch.terrain.geometry = d > 132 * camera.userData.graphics.detail ? patch.coarse : patch.geo
      for (const { m, detail, center, bias, range } of patch.lod) {
        const distance = center.distanceTo(camera.position) / camera.userData.graphics.plants
        m.visible = distance < range
        if (!m.visible) continue
        m.castShadow = distance < 92
        const e = distance * bias
        m.geometry = detail[e < 24 ? 0 : e < 54 ? 1 : e < 97 ? 2 : e < 168 ? 3 : 4]
      }
    }
    if (scene.fog) scene.fog.color.setRGB(0.93, 0.746, 0.557)
  }
}
