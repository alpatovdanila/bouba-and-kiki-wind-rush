import * as T from 'three/webgpu'
import { vertexColor, vec3 } from 'three/tsl'
import { loadAssets } from './islands.js'
import { pisteGuides } from './piste-guides.js'
import { LENGTH, FORKS, groundAt } from './course.js'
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
  cord,
  vignette,
  combine,
  instances,
  texture,
} from './forms.js'

const smooth = T.MathUtils.smoothstep
const mix = T.MathUtils.lerp
const clamp = T.MathUtils.clamp

export function winterAssets() {
  return loadAssets(['winter'], {
    Fir: [8.4, 0.11, 0.018],
    Spruce: [10.2, 0.18, 0.021],
    Sapling: [2.5, 0.085, 0.015],
    Holly: [0.72, 0.039, 0.011],
  })
}

// Two distant ridges close the valley in every direction. Irregular gullies
// descend from each summit, with a different snow line on opposing faces.
function skyline(scene) {
  const root = group(scene)
  const sky = grid(32, 18, (u, v) => {
    const theta = TAU * u
    const h = Math.PI * (v - 0.5)
    const p = vec(Math.sin(theta) * Math.cos(h), Math.sin(h), Math.cos(theta) * Math.cos(h))
    const c = new T.Color('#ffdcaf').lerp(new T.Color('#9cdeff'), smooth(p.y, 0, 0.29))
    c.lerp(new T.Color('#327bde'), smooth(p.y, 0.11, 0.67))
    c.lerp(new T.Color('#18469f'), smooth(p.y, 0.6, 1))
    c.lerp(new T.Color('#96bbef'), smooth(-p.y, 0, 0.41))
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
  const ridges = [0, 1].map((i) => {
    const rand = random(733 + i)
    const tops = Array.from({ length: 29 }, (_, k) => ({
      a: (TAU * (k + rand() * 0.56)) / 29,
      height: 0.05 + rand() * 0.19,
      slope: 0.78 + rand() * 0.52,
    }))
    const geo = grid(264, 8, (u, v) => {
      const a = TAU * u
      let peak = -0.02,
        slope = 0
      for (const t of tops) {
        const dx = ((t.a - a + 1.5 * TAU) % TAU) - Math.PI + 0.079 * Math.sin(t.a * 13) * (1 - v)
        const y = t.height - t.slope * Math.abs(dx)
        if (y > peak) {
          peak = y
          slope = dx * t.slope
        }
      }
      const wave =
        Math.sin(65 * a + 5 * v) + 0.63 * Math.sin(162 * a - 4 * v) + 0.36 * Math.cos(315 * a + 20 * v)
      const rib = Math.cos(44 * a - 6 * v + i) + 0.5 * Math.sin(225 * a + 4 * v)
      const r = (i ? 374 : 486) * (1 - 0.42 * (1 - v) + 0.029 * wave)
      const h = peak * (i ? 0.89 : 1.17) + 0.01 * wave - 0.87 * (1 - v) ** 1.65
      const light = smooth(slope + 0.011 * rib, -0.018, 0.027)
      const cliff = new T.Color(i ? '#6d91c6' : '#9baccb')
      cliff.lerp(new T.Color(i ? '#ffd9bb' : '#fff1df'), light * 0.72)
      cliff.lerp(new T.Color('#fff5ed'), smooth(v + 0.047 * rib, 0.812, 0.967) * (0.64 + 0.36 * light))
      cliff.multiplyScalar(0.94 + 0.053 * wave)
      cliff.lerp(new T.Color().setRGB(0.54, 0.69, 0.94), smooth(-h, -0.16, 0.086))
      return [vec(Math.sin(a) * r, r * h, Math.cos(a) * r), cliff]
    })
    const ridge = mesh(
      root,
      geo,
      basic(0xffffff, { vertexColors: true, side: T.DoubleSide, fog: false, depthWrite: false }),
    )
    ridge.renderOrder = -7 + i
    return ridge
  })
  return (camera, sunDirection) => {
    root.position.copy(camera.position)
    root.scale.setScalar(camera.far / 725)
    sun.position.copy(sunDirection).multiplyScalar(533)
    ridges[0].position.y = -0.009 * camera.position.y
    ridges[1].position.y = -0.012 * camera.position.y
  }
}

const tile = 80
const step = 4
const count = tile / step
const index = (x, z) => (Math.floor(x / tile) + 32) * 256 + Math.floor(z / tile) + 64
const pisteWidth = (s) => Math.max(8, groundAt(s, 0)?.right ?? 8)

// Coarse patches retain every border vertex. A triangle fan at the outside
// of the tile meets any neighbouring resolution without exposing a crack.
function terrainIndex(stride) {
  const indices = []
  const point = (i, j) => i * (count + 1) + j
  for (let i = 0; i < count; i += stride)
    for (let j = 0; j < count; j += stride) {
      const endI = i + stride,
        endJ = j + stride
      if (i && j && endI < count && endJ < count) {
        indices.push(
          point(i, j),
          point(endI, j),
          point(i, endJ),
          point(i, endJ),
          point(endI, j),
          point(endI, endJ),
        )
        continue
      }
      const ring = []
      for (let y = i; y < endI; y += j ? stride : 1) ring.push(point(y, j))
      for (let x = j; x < endJ; x += endI < count ? stride : 1) ring.push(point(endI, x))
      for (let y = endI; y > i; y -= endJ < count ? stride : 1) ring.push(point(y, endJ))
      for (let x = endJ; x > j; x -= i ? stride : 1) ring.push(point(i, x))
      const h = Math.floor(stride / 2)
      for (let k = 0; k < ring.length; k++)
        indices.push(point(i + h, j + h), ring[k], ring[(k + 1) % ring.length])
    }
  return new T.Uint16BufferAttribute(indices, 1)
}

// Use a single world-space snowfield, even between two ribbons at different
// heights. A weighted set of points along each road cuts its own valley out
// of the mountain. In the canyons the valley floor continues below the ramp.
function mountains(scene) {
  const patches = new Map()
  const coarse = [terrainIndex(2), terrainIndex(5)]
  const bowls = [
    [228, 312, 404, 492, 52],
    [1944, 1970, 1996, 2024, 18, -1],
    [2418, 2540, 2730, 2832, 56],
    [3145, 3200, 3298.5, 3366, 41, 1],
    [3780, 3820, 3970, 4022, 38, -1],
    [3780, 3830, 3960, 4050, 91, 1],
    [5550, 5672, 5784, 5912, 98],
  ]
  const low = frame(2450).center.y
  for (let s = -40; s <= LENGTH + 96; s += 4) {
    const split = FORKS.some((f) => s >= f.start && s <= f.end)
    for (const sign of split ? [-1, 1] : [0]) {
      const x = sign * 5
      const f = frame(s, sign)
      const floor = groundAt(s, x, sign)
      const p = world(s, x, floor?.y ?? 0, sign)
      const roll = Math.abs(Math.sin(f.bank))
      const g = Math.tan(f.pitch)
      const wide = split ? 0 : pisteWidth(s) - 8
      let level = p.y - 1.96 - roll * (split ? 5.4 : 8.6 + wide) - 1.21 * Math.abs(g)
      if (s > 2450 && s < 2860) level = Math.min(level, low - 0.066 * (s - 2450))
      for (const [a, b, c, d, depth, side] of bowls) {
        if (side && side !== sign) continue
        level -= depth * smooth(s, a, b) * (1 - smooth(s, c, d))
      }
      const anchor = { x: p.x, z: p.z, y: level, dx: Math.sin(f.yaw), dz: -Math.cos(f.yaw), g, wide, s }
      for (let j = -3; j <= 3; j++)
        for (let i = -3; i <= 3; i++) {
          const tx = (Math.floor(p.x / tile) + i) * tile,
            tz = (Math.floor(p.z / tile) + j) * tile
          const id = index(tx, tz)
          if (!patches.has(id)) patches.set(id, { x: tx, z: tz, points: [] })
          patches.get(id).points.push(anchor)
        }
    }
  }
  function sample(x, z) {
    const set = patches.get(index(x, z))
    if (!set) return { y: -2800, d: 1e4 }
    let total = 0,
      sum = 0,
      best = Infinity,
      line = 0,
      station = 0,
      apron = 0
    for (const a of set.points) {
      const dx = x - a.x,
        dz = z - a.z
      const d2 = dx * dx + dz * dz
      const inv = 1 / (12 + d2)
      const weight = inv * inv * inv
      total += weight
      sum += weight * a.y
      const h = dx * a.dx + dz * a.dz
      if (d2 < best) {
        best = d2
        line = a.y + a.g * clamp(h, -2, 2)
        station = a.s
        apron = a.wide
      }
    }
    // Measure ridges and tree setbacks from the moving edge of the wide
    // slopes. Continue to fade distant terrain at its real world distance.
    const dist = Math.sqrt(best)
    const d = Math.max(0, dist - apron)
    const base = mix(Math.min(line, sum / total), sum / total, smooth(d, 7, 23))
    const ridge = Math.sin(0.035 * x + 0.012 * z) + 0.64 * Math.cos(0.073 * z - 0.021 * x)
    const shelf = Math.sin(x * 0.152 + z * 0.023) * Math.cos(0.116 * z - 0.078 * x)
    const cliff = Math.cos(0.192 * z + 0.098 * x) + Math.cos(x * 0.17 - z * 0.074)
    const drift = 1.15 * Math.sin(0.28 * x + 0.16 * z) + 0.61 * Math.cos(0.367 * z - 0.111 * x)
    const rise = smooth(d, 10, 42) * (6 + 6.6 * ridge + 2 * shelf) + drift * smooth(d, 9, 24)
    const basin = smooth(d, 28, 125) * (26 + 20 * ridge + 3 * cliff + 8 * shelf)
    const peaks = smooth(d, 79, 206) * (47 + 24 * ridge + 5 * cliff + 4 * drift + 8 * shelf)
    const village = smooth(station, 5200, 5390)
    const y = base + rise * (1 - 0.76 * village) + basin + peaks - 128 * smooth(dist, 194, 249)
    return { y, d }
  }
  const mat = paint('#ffffff', 0.87, { vertexColors: true })
  const powder = new T.Color('#d6edff'),
    ice = new T.Color('#92bcf1')
  const rock = new T.Color('#63799b'),
    flute = new T.Color('#344e77')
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
        const fractures =
          0.53 * Math.cos(y * 0.47 + (x + u * tile) * 0.067) + 0.47 * Math.sin((z + v * tile) * 0.39)
        const c = powder.clone().lerp(ice, smooth(1 - normal.y, 0.015, 0.6))
        const exposed = smooth(0.8 - normal.y + fractures * 0.09, 0, 0.26) * smooth(d, 11, 45)
        c.lerp(rock, exposed)
        c.lerp(flute, exposed * (0.52 + 0.44 * fractures))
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
    const model = (patch.surface = mesh(root, geo, mat))
    model.name = 'Mountain'
    model.layers.enable(2)
    patch.vertices = geo.attributes.position
    geo.computeBoundingSphere()
    patch.levels = [
      geo,
      ...coarse.map((index) => {
        const reduced = new T.BufferGeometry()
        for (const [name, attr] of Object.entries(geo.attributes)) reduced.setAttribute(name, attr)
        reduced.setIndex(index)
        reduced.boundingSphere = geo.boundingSphere
        return reduced
      }),
    ]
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
    const { d, normal } = patch.field[i][j]
    return { p: vec(x, elevation(x, z, patch), z), d, normal, patch }
  }
  return { patches, feet, elevation }
}

// A near tile can include a tree by the camera and another a hundred metres
// away. Bin individual silhouettes instead of submitting that whole tile
// at the detail of its nearest corner. Keep a static shadow copy on layer 2.
function plant(scene, assets, terrain) {
  const { feet, patches } = terrain
  const rand = random(3449)
  const reservations = []
  const species = {}
  const batches = []
  function reserve(p, radius) {
    reservations.push({ p, radius })
  }
  function free(p, radius) {
    return !reservations.some((a) => (a.p.x - p.x) ** 2 + (a.p.z - p.z) ** 2 < (a.radius + radius) ** 2)
  }
  function add(name, { p }, r, scale) {
    ;(species[name] ??= []).push({ p, r, scale })
  }
  function forest() {
    for (const patch of patches.values()) {
      const { x, z } = patch
      for (let j = 0; j < 12; j++)
        for (let i = 0; i < 12; i++) {
          const px = x + ((i + 0.95 * rand()) * tile) / 12,
            pz = z + ((j + 0.95 * rand()) * tile) / 12
          const site = feet(px, pz)
          const { d, p, normal } = site
          if (d > 118 || d < 17 || normal.y < 0.56 || !free(p, 2.4) || terrain.submerged(p)) continue
          const clusters =
            0.41 + 0.26 * Math.cos(0.105 * px + 0.08 * pz) + 0.2 * Math.sin(0.046 * pz - 0.12 * px)
          if (rand() > clusters * (1 - smooth(d, 72, 118))) continue
          const scale = (0.68 + rand() ** 1.5 * 1.14) * (0.86 + 0.5 * smooth(d, 10, 78))
          p.y -= 0.03 * scale
          add(
            Math.sin(0.053 * px + 0.11 * pz) + rand() * 0.58 > 0 ? 'Spruce' : 'Fir',
            site,
            rand() * TAU,
            scale,
          )
        }
      delete patch.field
      delete patch.points
    }
    for (const [name, list] of Object.entries(species)) {
      const m = assets.scatter(scene, name, list)
      m.layers.set(2)
      const tree = name === 'Fir' || name === 'Spruce'
      const cabin = name === 'Chalet' || name === 'Lodge'
      if (cabin) {
        const c = vertexColor()
        const amber = c.r.sub(c.b).smoothstep(0.42, 0.79).mul(c.g.smoothstep(0.22, 0.54))
        m.material = new T.MeshStandardNodeMaterial({
          roughness: 0.7,
          vertexColors: true,
          emissiveNode: vec3(1, 0.4, 0.05).mul(amber),
        })
      }
      const triangles = tree
        ? [1160, 560, 252, 92, 48]
        : cabin
          ? [7400, 4180, 1860, 580, 188]
          : [2600, 1450, 510, 180, 90]
      const g = m.geometry
      g.computeBoundingSphere()
      const sources = list.map((o, i) => {
        const matrix = new T.Matrix4()
        m.getMatrixAt(i, matrix)
        const bounds = g.boundingSphere.clone().applyMatrix4(matrix)
        bounds.radius += 0.4
        return { matrix, bounds }
      })
      const levels = triangles.map((budget, i) => {
        const geometry = assets.lod(g, (budget * 3) / (g.index?.count ?? g.attributes.position.count))
        const batch = new T.InstancedMesh(geometry, m.material, list.length)
        batch.name = name
        batch.castShadow = i < 3
        batch.receiveShadow = true
        batch.frustumCulled = false
        batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
        batch.count = 0
        scene.add(batch)
        return batch
      })
      m.geometry = levels[3].geometry
      batches.push({ sources, levels, tree })
      delete species[name]
    }
  }
  const projection = new T.Matrix4()
  const frustum = new T.Frustum()
  function update(camera, distance) {
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(projection, camera.coordinateSystem, camera.reversedDepth)
    for (const { sources, levels, tree } of batches) {
      for (const m of levels) m.count = 0
      const bias = tree ? camera.userData.graphics.plants : camera.userData.graphics.detail
      const limit = Math.min(distance, bias * (tree ? 242 : 275)) ** 2
      for (const { matrix, bounds } of sources) {
        let d2 = bounds.center.distanceToSquared(camera.position)
        if (d2 > limit) continue
        const visible = frustum.intersectsSphere(bounds)
        if (!visible && d2 > 48 * 48) continue
        d2 /= bias ** 2
        let level = d2 < 26 ** 2 ? 0 : d2 < 52 ** 2 ? 1 : d2 < 87 ** 2 ? 2 : d2 < 142 ** 2 ? 3 : 4
        // Off-screen foreground trees still cast into the moving sun map.
        if (!visible) level = 2
        const m = levels[level]
        m.setMatrixAt(m.count++, matrix)
      }
      for (const m of levels) {
        m.visible = m.count > 0
        if (!m.visible) continue
        m.instanceMatrix.clearUpdateRanges()
        m.instanceMatrix.addUpdateRange(0, m.count * 16)
        m.instanceMatrix.needsUpdate = true
      }
    }
  }
  return { add, free, reserve, forest, update }
}

function hamlets(terrain, town) {
  const rand = random(719)
  const snowbase = paint(0xffffff, 0.82, { vertexColors: true })
  const podium = grid(8, 4, (u, v, i, j) => {
    const angle = u * TAU
    const [y, r, c] = [
      [-1, 1.78, '#739ac6'],
      [-0.17, 1.096, '#cee5ff'],
      [-0.03, 1.04, '#d7eaff'],
      [0, 0.912, '#ffffff'],
      [0, 0, '#e1edfc'],
    ][j]
    return [vec(Math.sin(angle) * r, y, Math.cos(angle) * r), new T.Color(c)]
  })
  const pads = new Map()
  function home(s, offset, scale = 1, yawOffset = 0, festive = false) {
    const side = Math.sign(offset)
    const edge = FORKS.some((f) => s >= f.start && s <= f.end) ? 10 : pisteWidth(s)
    offset = side * Math.max(Math.abs(offset), edge + 6 * scale + (edge > 10 ? 3.8 : 1.15))
    const anchor = landscape(s, offset, 0, side)
    const site = terrain.feet(anchor.x, anchor.z)
    if (!site || terrain.submerged(site.p) || !town.free(site.p, 5.1 * scale)) return
    const { p, patch } = site
    if (site.d < 8 + 3.1 * scale || (!festive && site.normal.y < 0.82)) return
    const r = 5.56 * scale
    let high = p.y,
      low = p.y
    for (let i = 0; i < 10; i++) {
      const h = terrain.feet(p.x + r * Math.sin((TAU * i) / 10), p.z + r * Math.cos((TAU * i) / 10)).p.y
      high = Math.max(high, h)
      low = Math.min(low, h)
    }
    if (high - low > 8 * scale) return
    p.y = Math.max(p.y + 0.38, high - 0.49 * scale)
    if (festive) p.y = Math.max(p.y, anchor.y - 1.08)
    const angle = -frame(s, side).yaw - side * 1.07 + yawOffset + rand() * 0.42 - 0.21
    town.reserve(p, 5.13 * scale)
    town.add(rand() > 0.46 ? 'Chalet' : 'Lodge', site, angle, scale)
    if (!pads.has(patch)) pads.set(patch, [])
    pads.get(patch).push({ p: p.clone().sub(patch.root.position), scale: vec(r, p.y - low + 0.89, r) })
  }
  home(27, -20, 1.24, 0.22)
  home(44, 23, 1.04)
  home(75, -39, 1.33)
  for (const [a, b, side] of [
    [748, 856, 1],
    [1730, 1844, 1],
    [1875, 2160, -1],
    [2360, 2494, -1],
    [2970, 3094, 1],
    [3093, 3420, -1],
    [3396, 3450, 1],
    [3758, 4030, 1],
  ]) {
    for (let s = a; s <= b; s += 16 + rand() * 8) {
      home(s, side * (16.5 + rand() * 5.6), 0.84 + rand() * 0.69)
      home(s + rand() * 13, side * (31 + rand() * 18), 1.02 + rand() * 0.81)
    }
  }
  for (let side of [-1, 1]) {
    for (let s = 5180; s < LENGTH + 44; s += 14.5 + rand() * 6) {
      if (s > 5544 && s < 5940) continue
      const width = s > LENGTH - 25 ? 25 : 16
      home(s, side * (width + rand() * 4), 1.12 + rand() * 0.41, -side * 0.27, true)
      home(s + rand() * 11, side * (width + 17 + rand() * 4), 1.23 + rand() * 0.64)
      home(s + rand() * 7, side * (width + 36 + rand() * 6), 1.33 + rand() * 0.82)
    }
  }
  for (const [a, b, side] of [
    [953, 1090, -1],
    [1275, 1510, 1],
    [1580, 1718, -1],
    [4170, 4310, 1],
    [4450, 4640, -1],
    [4900, 5072, -1],
  ]) {
    for (let s = a; s <= b; s += 22 + rand() * 12) {
      const edge = pisteWidth(s)
      home(s, side * (edge + 12 + rand() * 3), 1.23 + rand() * 0.58)
      home(s + 11, side * (edge + 33 + rand() * 5), 1.32 + rand() * 0.74)
    }
  }
  for (const [patch, list] of pads) instances(patch.root, podium, snowbase, list).layers.enable(2)
}

// Two parallel runs and a return wheel at either end form one continuous
// loop. Travel distance parameterises the whole cable, including the turns.
function lifts(scene, assets, section, terrain, town) {
  const updates = []
  const blue = paint('#145387'),
    red = paint('#f62830'),
    metal = paint('#314461'),
    sun = paint('#ffbc22')
  const cable = paint('#404364')
  for (const [s, h, reach, tilt, scale, alongside] of [
    [71, 15.2, 72, 0.084, 1.23],
    [665, 16, 92, -0.13, 1.53],
    [1108, 24, 126, 0.09, 1.83],
    [1548, 24, 118, -0.13, 1.72],
    [2086, 30, 108, 0.12, 1.52],
    [2642, -33, 122, 0.076, 2.1],
    [3230, -6, 126, -0.08, 1.8],
    [3783, 22, 101, 0.15, 1.4],
    [4600, 15, 339, 0, 1.64, 46],
    [5744, -41, 126, -0.084, 2.3],
  ]) {
    const f = frame(s)
    const axis = group(scene)
    if (!alongside) {
      axis.position.copy(f.center)
      axis.rotation.y = -f.yaw
    }
    const extent = alongside ? reach : 15
    section(axis, s - extent, s + extent)
    const wheel = 2.16 * scale,
      sag = reach * 0.09
    const turn = Math.PI * wheel,
      span = 2 * reach,
      half = span + turn
    // On the lower descent the cars follow the right shoulder and round
    // both turns with the skier. Six spans each have their own catenary.
    const spans = alongside ? 6 : 1
    const spanLength = span / spans
    function point(t, out) {
      const sign = t < half ? 1 : -1
      const dr = t % half
      const a = Math.max(0, dr - span) / wheel
      const x = sign * (-reach + Math.min(dr, span) + wheel * Math.sin(a))
      const z = wheel * sign * Math.cos(a)
      if (alongside) {
        const along = clamp(x, -reach, reach)
        const u = (along + reach) / spanLength
        out.copy(landscape(s + x, alongside + z, h + 3.46 * (1 - 4 * (u % 1) * (1 - (u % 1)))))
        return Math.PI / 2 - frame(s + along).yaw
      }
      const y = h + tilt * x + sag * Math.min(1, Math.abs(x) / reach) ** 2
      out.set(x, y, z)
      return 0
    }
    const towers = group(axis)
    for (let i = 0; i < 2; i++) {
      const anchors = Array.from({ length: 24 * spans + 1 }, (_, j) => {
        const p = vec()
        point(i * half + (span * j) / (24 * spans), p)
        return p
      })
      cord(towers, cable, anchors, 0.055 * scale, 16 * spans, 5)
      const sign = i === 0 ? 1 : -1
      const foot = alongside ? landscape(s + sign * reach, alongside) : landscape(s, sign * reach)
      const p = terrain.feet(foot.x, foot.z).p
      town.reserve(p, 7)
      const x = alongside ? 0 : sign * reach,
        y = h + tilt * x + (alongside ? 3.46 : sag)
      const terminal = group(towers)
      if (alongside) {
        terminal.position.copy(foot)
        terminal.rotation.y = Math.PI / 2 - frame(s + sign * reach).yaw
      }
      const bottom = p.y - foot.y - 3
      if (bottom < y) {
        const m = mesh(
          terminal,
          new T.CylinderGeometry(0.66, 1.22, y - bottom, 10),
          blue,
          x,
          (bottom + y) / 2,
          0,
        )
        m.scale.x = m.scale.z = scale
        mesh(terminal, new T.BoxGeometry(wheel * 2.15, 1.01, wheel * 2.4), red, x, y - 0.97)
        mesh(terminal, new T.CylinderGeometry(wheel, wheel, 0.81, 14), metal, x, y - 0.09)
        mesh(terminal, new T.CylinderGeometry(wheel * 0.84, wheel, 0.26, 14), sun, x, y + 0.34)
        mesh(terminal, new T.BoxGeometry(2.53, 0.61, 2.85), blue, x, y + 0.7)
        for (const z of [-1, 1])
          cord(
            terminal,
            metal,
            [
              [x, y - 5.7, 0],
              [x, y - 1.6, z * wheel],
            ],
            0.29,
            1,
            7,
          )
      }
    }
    if (alongside) {
      for (let k = s - reach; k < s + reach; k += 8) town.reserve(landscape(k, alongside), 5.5)
      for (let pier = 1; pier < spans; pier++) {
        const at = s - reach + pier * spanLength
        const foot = landscape(at, alongside)
        const station = group(towers)
        station.position.copy(foot)
        station.rotation.y = -frame(at).yaw
        const height = foot.y + h + 3.46 - terrain.elevation(foot.x, foot.z) + 0.75
        const tower = group(station, 0, h + 3.46, 0)
        mesh(tower, new T.CylinderGeometry(0.56, 0.84, height, 10), blue, 0, -height / 2, 0)
        mesh(tower, new T.BoxGeometry(9, 0.62, 1.3), metal, 0, 0.32)
        mesh(tower, new T.BoxGeometry(3.8, 1.13, 1.8), red, 0, 1.09)
        for (const x of [-wheel, wheel]) {
          mesh(tower, new T.CylinderGeometry(0.61, 0.61, 0.41, 12), sun, x, 0.58, 0).rotation.z = Math.PI / 2
          cord(
            tower,
            metal,
            [
              [0, -3.3, 0],
              [x * 0.65, 0.18, 0],
            ],
            0.19,
            2,
            7,
          )
        }
      }
    }
    combine(towers).layers.enable(2)
    const cars = []
    const num = Math.round(half / (15 * scale))
    for (let i = 0; i < num; i++) {
      const car = group(axis)
      const cabin = assets.add(car, 'Gondola', vec(0, -4.39 * scale, 0), scale)
      cars.push({ car, cabin })
    }
    const levels = [0.55, 0.32, 0.2, 0.135].map((k) => assets.lod(cars[0].cabin.geometry, k))
    const pos = vec()
    axis.updateMatrixWorld(true)
    updates.push((time, camera) => {
      if (!axis.visible) return
      for (let i = 0; i < num; i++) {
        const t = (time * 6.38 + (2 * half * (i + 0.33)) / num) % (2 * half)
        const { car, cabin } = cars[i]
        const yaw = point(t, car.position)
        const d2 = pos.copy(car.position).applyMatrix4(axis.matrixWorld).distanceToSquared(camera.position)
        car.visible = d2 < 305 ** 2
        if (!car.visible) continue
        const detailDistance = d2 / camera.userData.graphics.detail ** 2
        cabin.geometry =
          levels[
            detailDistance < 42 ** 2 ? 0 : detailDistance < 78 ** 2 ? 1 : detailDistance < 140 ** 2 ? 2 : 3
          ]
        car.rotation.set(
          0.039 * Math.sin(1.38 * time + i),
          yaw + Math.floor(t / half) * Math.PI + Math.max(0, (t % half) - span) / wheel,
          0,
          'YXZ',
        )
      }
    })
  }
  return (t, camera) => updates.forEach((update) => update(t, camera))
}

function festival(scene, assets, section, terrain, town) {
  for (const [s, x, size] of [
    [13, -11.8, 1.28],
    [49, 14, 1.18],
    [816, 14, 1.31],
    [1904, -15, 1.56],
    [2035, -13, 1.42],
    [2952, 16, 1.5],
    [3134, -15, 1.34],
    [3812, 15, 1.37],
    [5431, 14, 1.21],
    [5480, -14, 1.47],
    [5532, 14, 1.53],
    [5990, -17.5, 1.36],
    [5993, 17.4, 1.43],
  ]) {
    const side = Math.sign(x)
    const pos = landscape(s, x, 0, side)
    const site = terrain.feet(pos.x, pos.z)
    if (s === 13) site.p.copy(world(s, x, 0.12, 0))
    const yaw = -frame(s, side).yaw - side * 0.69
    town.reserve(site.p, 1.69 * size)
    town.add('Snowman', site, yaw, size)
  }
  const tree = group(scene)
  const spot = landscape(LENGTH + 26, -19.7)
  tree.position.copy(terrain.feet(spot.x, spot.z).p)
  tree.rotation.y = -frame(LENGTH).yaw
  town.reserve(tree.position, 12)
  const star = assets.add(tree, 'Festival', vec(0, 0, 0), 1.31)
  const c = vertexColor()
  star.material = new T.MeshStandardNodeMaterial({
    roughness: 0.48,
    vertexColors: true,
    emissiveNode: vec3(1, 0.48, 0.06)
      .mul(c.r.sub(c.b).smoothstep(0.42, 0.79))
      .mul(c.g.smoothstep(0.22, 0.54)),
  })
  star.layers.enable(2)
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: vignette([
        [0, '#ffffbc'],
        [0.18, '#ffb357aa'],
        [1, '#ff872000'],
      ]),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  tree.add(glow)
  glow.position.set(0, 32.06, 1)
  section(tree, LENGTH - 50, LENGTH)
  const levels = [0.21, 0.085, 0.026, 0.01].map((k) => assets.lod(star.geometry, k))
  return (t, camera) => {
    if (!tree.visible) return
    const d = tree.position.distanceTo(camera.position)
    tree.visible = d < 350
    star.geometry = levels[d < 55 ? 0 : d < 105 ? 1 : d < 185 ? 2 : 3]
    glow.scale.setScalar(11.9 + 1.6 * Math.sin(t * 2.7))
  }
}

// Timber bents anchor the narrow bridge in the frozen lake 30 m below.
function trestle(scene, section, terrain) {
  const center = landscape(3904, -34)
  const level = center.y - 22.1
  const yaw = frame(3904).yaw
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  function water(x, z) {
    const u = ((x - center.x) * c + (z - center.z) * s) / 121
    const v = ((z - center.z) * c - (x - center.x) * s) / 159
    return level - 89 * smooth(u * u + v * v, 0.62, 1.1)
  }
  terrain.submerged = (p) =>
    Math.abs(p.x - center.x) < 204 && Math.abs(p.z - center.z) < 204 && p.y < water(p.x, p.z)
  const lake = group(scene)
  section(lake, 3760, 4056)
  const ice = grid(
    30,
    40,
    (u, v) => {
      const a = 242 * (u - 0.5),
        b = 318 * (v - 0.5)
      const x = center.x + a * c - b * s,
        z = center.z + a * s + b * c
      const y = water(x, z)
      const depth = y - terrain.feet(x, z).p.y
      const blue = new T.Color('#bfeaf4').lerp(new T.Color('#1aaacc'), smooth(depth, 0, 8))
      blue.lerp(new T.Color('#286abb'), smooth(depth, 7, 23))
      return [vec(x, y, z), blue]
    },
    true,
  )
  const scratches = texture(
    512,
    (g, n) => {
      const rand = random(72)
      g.fillStyle = '#ceeafc'
      g.fillRect(0, 0, n, n)
      g.strokeStyle = '#ffffffaa'
      for (let i = 0; i < 130; i++) {
        let x = rand() * n,
          y = rand() * n,
          a = rand() * TAU
        g.beginPath()
        g.moveTo(x, y)
        for (let j = 0; j < 7; j++) {
          a += (rand() - 0.5) * 0.81
          x += Math.sin(a) * (1 + rand() * 12)
          y += Math.cos(a) * (1 + rand() * 12)
          g.lineTo(x, y)
        }
        g.lineWidth = rand() + 0.39
        g.stroke()
      }
    },
    true,
  )
  scratches.repeat.set(3.21, 4.48)
  const surface = mesh(lake, ice, paint(0xffffff, 0.29, { vertexColors: true, map: scratches }))
  surface.castShadow = false
  const supports = group(lake)
  const cedar = paint('#8d453d'),
    pine = paint('#bb6540'),
    trim = paint('#533c57')
  for (let i = 0; i < 12; i++) {
    const at = 3818 + i * 14
    const base = world(at, -5.6, -0.54, -1)
    const foot = terrain.feet(base.x, base.z).p
    const height = base.y - Math.max(level, foot.y) + 3.6
    const bent = group(supports)
    bent.position.copy(base)
    bent.rotation.y = -frame(at, -1).yaw
    mesh(bent, new T.BoxGeometry(3.98, 0.57, 1.26), pine, 0, -0.28)
    for (let side of [-1, 1]) {
      cord(
        bent,
        cedar,
        [
          [side * 1.24, -0.26, 0],
          [side * 2.48, -height, 0],
        ],
        0.41,
        1,
        6,
      )
      cord(
        bent,
        pine,
        [
          [side * 1.25, -0.64, 0],
          [-side * 1.61, -6.84, 0],
        ],
        0.204,
        1,
        5,
      )
      for (const depth of [1, 6.99, height - 4.3]) {
        mesh(
          bent,
          new T.CylinderGeometry(0.486, 0.486, 0.46, 6),
          trim,
          side * (1.24 + (1.24 * depth) / height),
          -depth,
          0,
        )
      }
      if (i < 11) {
        const beam = [0, 0.25, 0.5, 0.75, 1].map((t) => world(at + 14 * t, -5.6 + side * 1.12, -0.83, -1))
        cord(supports, cedar, beam, 0.27, 3, 6)
        const next = world(at + 14, -5.6 + side * 1.38, -0.95, -1)
        const beamEnd = world(at, -5.6 + side * 1.61, -0.95, -1)
        if (i % 2) next.y -= 6.98
        else beamEnd.y -= 6.98
        cord(supports, pine, [beamEnd, next], 0.24, 1, 5)
      }
    }
    for (const depth of [7, height - 4.3])
      mesh(bent, new T.BoxGeometry(3.18 + (2.6 * depth) / height, 0.44, 0.77), pine, 0, -depth)
  }
  combine(supports).layers.enable(2)
}

export function winterWorld(scene, assets, section) {
  const sky = skyline(scene)
  const signs = pisteGuides(scene, section, assets)
  const terrain = mountains(scene)
  assets.elevation = terrain.elevation
  trestle(scene, section, terrain)
  const town = plant(scene, assets, terrain)
  const cableCars = lifts(scene, assets, section, terrain, town)
  const star = festival(scene, assets, section, terrain, town)
  hamlets(terrain, town)
  town.forest()
  const direction = vec(-0.75, 0.88, -0.45).normalize()
  return (time, camera, progress, drawDistance = 500, sunDirection = direction) => {
    assets.breeze.value = time
    signs(progress)
    town.update(camera, drawDistance)
    cableCars(time, camera)
    star(time, camera)
    sky(camera, sunDirection)
    for (const patch of terrain.patches.values()) {
      const d = patch.center.distanceTo(camera.position)
      patch.root.visible = d - patch.radius < Math.min(drawDistance, 402)
      // Retain full detail under the nearby trees and cabins even when
      // they stand on the nearest corner of a broad tile.
      patch.surface.geometry = patch.levels[d < 122 ? 0 : d < 214 ? 1 : 2]
    }
    if (scene.fog) scene.fog.color.setRGB(0.54, 0.69, 0.94)
  }
}
