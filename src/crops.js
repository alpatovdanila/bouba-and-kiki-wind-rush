import * as T from 'three/webgpu'
import { uniform, positionGeometry, positionLocal } from 'three/tsl'
import { loadModel } from './models.js'
import { fieldHalfWidth } from './farm.js'
import { ROADS, FORKS, BOOSTS, OBSTACLES, routeAt } from './course.js'
import { vec, world, frame, mix, random, instances, TAU, texture, grid } from './forms.js'

// Thin double-sided ribbons give the leaves a curved silhouette even
// at grazing angles. The seed heads and flowers have rounded profiles.
function plant(kind, far = false) {
  const positions = [],
    colors = [],
    index = []
  const rand = random(721)
  function vertex(p, c) {
    const tint = new T.Color(c)
    colors.push(tint.r, tint.g, tint.b)
    positions.push(...p.toArray())
    return positions.length / 3 - 1
  }
  function ribbon(p, angle, rows) {
    const dir = vec(Math.cos(angle), 0, Math.sin(angle))
    const right = vec(-dir.z, 0, dir.x)
    let prev
    for (const [x, y, w, c] of rows) {
      const mid = p.clone().addScaledVector(dir, x)
      mid.y += y
      const i = vertex(mid.clone().addScaledVector(right, -w), c)
      vertex(mid.addScaledVector(right, w), c)
      if (prev !== undefined) index.push(prev, prev + 1, i, i, prev + 1, i + 1)
      prev = i
    }
  }
  function head(p, r, h, rows, n, bend = vec()) {
    let prev
    for (const [y, k, c] of rows) {
      const cur = positions.length / 3
      for (let j = 0; j < n; j++) {
        const a = (j * TAU) / n
        const mid = p.clone().addScaledVector(bend, y * (0.64 + 0.36 * y))
        vertex(mid.add(vec(Math.cos(a) * r * k, y * h, Math.sin(a) * r * k)), c)
        const next = (j + 1) % n
        if (prev !== undefined) index.push(prev + j, cur + j, prev + next, prev + next, cur + j, cur + next)
      }
      prev = cur
    }
  }
  if (kind === 'grass') {
    for (let i = 0; i < (far ? 4 : 9); i++) {
      const angle = rand() * TAU
      const r = rand() * 0.32,
        h = rand() * 0.45 + 0.22,
        w = (far ? 0.095 : 0.054) + rand() * 0.068
      const p = vec(r * Math.cos(angle), -0.03, r * Math.sin(angle))
      ribbon(p, angle, [
        [0, 0, w, 0x346b1b],
        ...(far ? [] : [[0.11, h * 0.62, w * 0.77, 0x87ca2e]]),
        [0.31, h, 0.004, i % 3 ? 0xb8de32 : 0xf1ed56],
      ])
    }
  } else if (kind === 'straw') {
    for (let i = 0; i < 6; i++) {
      const p = vec(rand() - 0.5, 0.015 + rand() * 0.028, rand() - 0.5)
      const tint = i % 2 ? 0xf9cf63 : 0xffe890
      ribbon(p, rand() * TAU, [
        [0, 0, 0.026, tint],
        [0.245, 0.04, 0.031, tint],
        [0.3 + rand() * 0.34, -0.037, 0.018, 0xf4af41],
      ])
    }
  } else if (kind === 'daisy') {
    for (let i = 0; i < 3; i++) {
      const p = vec(0.33 * Math.cos((i * TAU) / 3), 0, 0.33 * Math.sin((i * TAU) / 3))
      const h = 0.71 + rand() * 0.39
      const petal = [0xfff6cf, 0xff5882, 0xffc72b][i]
      if (far) {
        ribbon(p, i, [
          [0, 0, 0.043, 0x3e782a],
          [0, h, 0.042, 0x88ba34],
        ])
        p.y = h
        head(
          p,
          0.252,
          0.16,
          [
            [0, 0.28, 0xffac20],
            [1, 1, petal],
          ],
          5,
        )
        continue
      }
      for (let j = 0; j < 2; j++)
        ribbon(p, j * 1.57, [
          [0, 0, 0.026, 0x3e782a],
          [0, h, 0.024, 0x88ba34],
        ])
      for (let j = 0; j < 3; j++)
        ribbon(p, i + j * 2.39, [
          [0, 0.13, 0.02, 0x38731d],
          [0.19, 0.39, 0.118, 0x64b93a],
          [0.42, 0.51, 0.002, 0xb3d435],
        ])
      p.y = h
      for (let j = 0; j < 7; j++) {
        const a = (j * TAU) / 7
        const rise = 0.113 + 0.077 * Math.sin(a)
        ribbon(p, a, [
          [0.015, 0, 0.035, 0xfb7119],
          [0.16, rise * 0.55, 0.099, petal],
          [0.24, rise, 0.074, petal],
          [0.267, rise, 0.034, petal],
        ])
      }
      head(
        p,
        0.113,
        0.132,
        [
          [0, 0.82, 0xdf6512],
          [0.59, 1, 0xfcac0a],
          [1, 0.54, 0xffef56],
        ],
        7,
      )
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3 + rand() * 0.39
      const d = rand() * 0.76
      const p = vec(d * Math.cos(a), -0.25, d * Math.sin(a))
      const h = 2.56 + rand() * 1.92
      const shift = 0.21 + rand() * 0.63
      const lean = vec(shift * Math.cos(a), 0, shift * Math.sin(a))
      const drape = 0.21 + rand() * 0.46
      const length = 0.81 + rand() * 0.29
      const bend = vec(Math.cos(a) * drape, 0, Math.sin(a) * drape)
      const straw = i % 3 ? 0xffba24 : 0xffe343
      const tip = i % 3 ? 0xffe279 : 0xfff5aa

      ribbon(p, a, [
        [0, 0, 0.075, 0x986414],
        [shift * 0.36, h * 0.64, 0.072, 0xe29b14],
        [shift, h, 0.059, straw],
      ])
      ribbon(p, a + 1.31, [
        [0, 0.21, 0.028, 0xa37e1d],
        [0.28, h * 0.58, 0.17, 0xd3a61d],
        [0.71, h * 0.86, 0.024, 0xffec6a],
      ])
      ribbon(p, a - 1.42, [
        [0, 0.93, 0.038, 0xbf7613],
        [0.23, h * 0.78, 0.139, straw],
        [0.48, h + 0.13, 0.024, tip],
      ])
      p.add(lean)
      p.y += h - 0.06
      head(
        p,
        0.165,
        length,
        [
          [0, 0.43, 0xc3781a],
          [0.18, 0.98, straw],
          [0.38, 0.73, 0xde8f15],
          [0.48, 1.076, straw],
          [0.66, 0.714, 0xe89c0e],
          [0.78, 0.829, tip],
          [1, 0.15, tip],
        ],
        3,
        bend,
      )
      for (let j = -1; j < 2; j++)
        ribbon(p, a + j * 0.262, [
          [drape * 0.37, 0.42 * length, 0.028, straw],
          [drape * 1.35 + j * 0.094, 1.31 * length + j * 0.064, 0.004, tip],
        ])
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const uvs = []
  for (let i = 0; i < positions.length; i += 3)
    uvs.push(positions[i] + positions[i + 2] * 0.63, positions[i + 1] * 0.83)
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// Draw a sheaf once, then bend each clump at its roots in the wind shader.
// Layered silhouettes retain individual kernels even when a whole hectare
// is visible. The same stalks grow between the rows beneath the player.
function sheaf() {
  const rand = random(324)
  return texture(384, (g, n) => {
    const gradient = g.createLinearGradient(0, n * 0.18, 0, n)
    gradient.addColorStop(0, '#ffec7e')
    gradient.addColorStop(0.52, '#e29819')
    gradient.addColorStop(1, '#975222')
    for (let i = 0; i < 7; i++) {
      const stem = 42 + 48 * i
      const top = stem + (rand() - 0.5) * 56
      const y = 19 + rand() * 86
      g.lineWidth = 10 + rand() * 4
      g.strokeStyle = gradient
      g.beginPath()
      g.moveTo(stem, n)
      g.quadraticCurveTo(stem - 14, n * 0.48, top, y)
      g.stroke()
      for (const d of [-1, 1]) {
        const root = 230 + rand() * 129
        const reach = 45 + rand() * 32
        g.beginPath()
        g.moveTo(stem - 4, root)
        g.quadraticCurveTo(stem + 18 * d, root - 75, stem + d * reach, root - 109)
        g.quadraticCurveTo(stem + 32 * d, root - 54, stem + 4, root)
        g.fillStyle = gradient
        g.fill()
      }
      for (let j = 0; j < 5; j++) {
        for (const d of [-1, 1]) {
          g.beginPath()
          const x = top + d * (j === 4 ? 4 : 7)
          const h = y + 87 - j * 17
          g.ellipse(x, h, j === 4 ? 7 : 10, 15, d * 0.53, 0, TAU)
          g.fillStyle = ['#e49719', '#ffc126', '#ffd638', '#ffe66b', '#fff5a2'][j]
          g.fill()
          g.strokeStyle = '#ffec87'
          g.lineWidth = 2.4
          g.beginPath()
          g.moveTo(x, h)
          g.lineTo(x + d * 10, h - 24)
          g.stroke()
        }
      }
    }
  })
}
function wheatBlade(height, width, columns = 1, rows = 2) {
  const blade = grid(columns, rows, (u, v) => [
    vec((u - 0.5) * width, v * height - 0.09, columns === 1 ? 0 : 0.31 * Math.sin(u * Math.PI)),
    null,
    [u, v],
  ])
  // Upward normals give the thicket the warm sunlit top of a rounded sheaf.
  const normals = blade.attributes.normal
  for (let i = 0; i < normals.count; i++) normals.setXYZ(i, 0, 0.8, 0.6)
  return blade
}

// Keep transforms in station order. Each detail level draws one contiguous
// slice, uploaded only as the camera enters the next 17–18 m band.
function wheatBatches(scene, name, seeds, rows, levels) {
  const [geometry, material] = levels[0]
  const source = instances(new T.Group(), geometry, material, seeds, false)
  return levels.map(([model, coat, shadow, limit = rows.length]) => {
    let capacity = 0
    for (let i = 0; i < rows.length; i++)
      capacity = Math.max(capacity, rows[Math.min(i + limit, rows.length - 1)] - rows[i])
    const mesh = new T.InstancedMesh(model, coat, capacity)
    mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(3 * capacity), 3)
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.name = name
    mesh.frustumCulled = false
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    scene.add(mesh)
    let first = -1,
      last = -1
    return (start, end) => {
      const a = rows[T.MathUtils.clamp(start, 0, rows.length - 1)]
      const b = rows[T.MathUtils.clamp(end, 0, rows.length - 1)]
      if (first === a && last === b) return
      first = a
      last = b
      mesh.count = b - a
      mesh.visible = b > a
      if (!mesh.visible) return
      for (const field of ['instanceMatrix', 'instanceColor']) {
        const attr = mesh[field]
        const width = attr.itemSize
        attr.array.set(source[field].array.subarray(a * width, b * width))
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, mesh.count * width)
        attr.needsUpdate = true
      }
    }
  })
}

export async function crops(scene, assets) {
  const rand = random(27815)
  const bands = []
  const kinds = {}
  const striations = texture(
    128,
    (ctx, n) => {
      const seed = random(10132)
      ctx.fillStyle = '#fffbec'
      ctx.fillRect(0, 0, n, n)
      for (let i = 0; i < 200; i++) {
        const x = seed() * n,
          y = seed() * n
        ctx.strokeStyle = i % 3 ? '#ac572541' : '#fffeddba'
        ctx.lineWidth = 0.46 + seed() ** 2 * 1.6
        ctx.beginPath()
        ctx.moveTo(x, y - 48)
        ctx.lineTo(x + 2.94, y + seed() * 38)
        ctx.stroke()
      }
    },
    true,
  )
  const kernels = sheaf()
  for (const [name, h, sway] of [
    ['grass', 0.65, 0.18],
    ['daisy', 1.22, 0.16],
    ['wheat', 5, 0.546],
    ['straw', 0.26, 0.012],
  ]) {
    const mat = new T.MeshStandardNodeMaterial({
      roughness: 0.81,
      vertexColors: true,
      side: T.DoubleSide,
      map: striations,
    })
    mat.positionNode = assets.wind(h, sway, 0.048)
    const geometry = plant(name)
    const low = name === 'wheat' ? wheatBlade(5.1, 2.25) : plant(name, true)
    let lowMat = mat
    if (name === 'wheat') {
      lowMat = new T.MeshStandardNodeMaterial({
        map: kernels,
        alphaTest: 0.37,
        roughness: 0.89,
        side: T.DoubleSide,
      })
      lowMat.positionNode = mat.positionNode
    }
    kinds[name] = { geometry, mat, low, lowMat }
  }
  const submit = (s, route, name, items) => {
    if (!items.length) return
    const { geometry, mat, low } = kinds[name]
    const object = instances(scene, geometry, mat, items, false)
    object.name = name
    bands.push({ p: world(s, route * 5.5, 0, route), object, name, geometry, low })
  }
  const up = vec(0, 1, 0)
  for (const road of ROADS) {
    if (road.wide) continue
    if (road.surface === 'wood') {
      if (road.start < 900) {
        const straw = random(258)
        const items = []
        for (let s = road.start + 1; s < road.end - 1; s += 0.381) {
          const x = straw() < 0.5 ? -10.72 + 1.12 * straw() : -0.28 - 1.12 * straw()
          items.push({ p: world(s, x, 0.079, -1), r: straw() * TAU, scale: 0.7 + straw() * 0.81 })
        }
        submit((road.start + road.end) * 0.5, -1, 'straw', items)
      }
      continue
    }
    const route = road.id[0] === 'L' ? -1 : road.id[0] === 'R' ? 1 : 0
    const fork = FORKS.find((f) => road.start >= f.start && road.end <= f.end)
    for (let start = road.start; start < road.end; start += 16) {
      const end = Math.min(start + 16, road.end)
      const grass = [],
        daisy = []
      for (const d of [-1, 1])
        for (let s = start; s < end; s += 0.172 + rand() * 0.228) {
          const inland =
            d === -route ? T.MathUtils.smoothstep(Math.min(s - fork.start, fork.end - s), 12, 48) : 1
          if (!inland) continue
          if (route === -1 && s > 690 && s < 845) continue
          const { left, right, y } = road.sample(s)
          const x = (d < 0 ? left : right) + d * (rand() * 1.03 - 0.19)
          const rotation = frame(s, route).rot.multiply(new T.Quaternion().setFromAxisAngle(up, rand() * TAU))
          const r = new T.Euler().setFromQuaternion(rotation)
          const scale = (0.69 + rand() * 0.82) * inland
          grass.push({ p: world(s, x, y + 0.028, route), r, scale })
          if (rand() < 0.104)
            daisy.push({
              p: world(s, x + d * 0.187, y + 0.031, route),
              r,
              scale: (0.66 + rand() * 0.561) * inland,
            })
        }
      submit((start + end) / 2, route, 'grass', grass)
      submit((start + end) / 2, route, 'daisy', daisy)
    }
  }
  // The headland next to the second path is left open for the tractor.
  // The last right branch is open pasture for the chicken coops.
  const b = 2020,
    front = [],
    field = [],
    frontRows = [],
    fieldRows = []
  for (let start = 1740; start < b; start += 18) {
    frontRows.push(front.length)
    fieldRows.push(field.length)
    for (const d of [-1, 1]) {
      const aisle = d > 0 ? 10 : 0
      for (let row = 0; row < 19; row++) {
        for (let s = start + rand(); s < Math.min(b, start + 18); s += 0.44 + rand() * 1.32) {
          const x =
            (d > 0 ? 11 : 0) +
            d * (1.9 + row * 1.45 + aisle + rand() * 1.47 + 0.44 * Math.sin(0.63 * s + row))
          const p = world(s, x, 0, 1)
          p.y = assets.elevation(p.x, p.z) ?? p.y
          const scale =
            0.86 + rand() * 0.52 + 0.19 * Math.sin(0.48 * s + x * 0.5) + 0.113 * Math.cos(0.22 * s + x * 0.95)
          const c = new T.Color(0xffc868).lerp(new T.Color(0xfffbef), rand())
          const fieldScale = row < 3 ? 0.85 + rand() * 0.35 : 1.28 + rand() * 0.41
          const r = new T.Euler(
            (rand() - 0.5) * 0.167,
            -frame(s, 1).yaw + (rand() - 0.5) * 1.62,
            (rand() - 0.5) * 0.22,
            'YXZ',
          )
          const item = { p, r, scale: vec(fieldScale, scale, fieldScale), c }
          if (row < 2) front.push(item)
          else if (row % 2 === 0) field.push(item)
        }
      }
    }
  }
  frontRows.push(front.length)
  fieldRows.push(field.length)
  const { geometry, mat, low, lowMat } = kinds.wheat
  const [close, edge] = wheatBatches(scene, 'Wheat verge', front, frontRows, [
    [geometry, mat, true, 4],
    [low, lowMat, false],
  ])
  const [flanks] = wheatBatches(scene, 'Wheat field', field, fieldRows, [[low, lowMat, false]])
  const flush = await throughWheat(scene, assets, kernels)
  return (run, distance, t, camera) => {
    const detail = camera.userData.graphics.plants
    const row = Math.floor((run.s - 1740) / 18)
    const right = (run.route || routeAt(run.s, run.x)) === 1
    const start = row - 1,
      end = row + Math.ceil(Math.min(distance, 184 * detail) / 18)
    const split = right ? row + Math.min(3, Math.ceil(detail)) : start
    close(start, split)
    edge(split, end)
    flanks(start, end)
    flush(run, t, detail, camera.userData.hear)
    for (const { object, name, p: center, geometry, low } of bands) {
      const d = camera.position.distanceTo(center) / detail
      object.visible = d < (name === 'straw' ? 132 : 94)
      if (!object.visible) continue
      object.geometry = d < 21 ? geometry : low
    }
  }
}

function furrow(s, x) {
  // The cut swath follows the central run and the two outward gem lines.
  const ramp = (a, b) => T.MathUtils.clamp((s - a) / (b - a), 0, 1)
  const center =
    3.6 -
    1.5 * ramp(2350, 2420) +
    2.7 * ramp(2420, 2530) -
    2.6 * ramp(2530, 2590) -
    3.5 * ramp(2590, 2644) -
    0.95 * ramp(2644, 2704) +
    2.75 * ramp(2704, 2760) -
    8 * ramp(2760, 2820)
  const outer = 9 + 11 * ramp(2400, 2510) - 3 * ramp(2560, 2636) - 10 * ramp(2710, 2820)
  const inner = Math.min(Math.abs(x - center), Math.abs(x + 5 * (1 - ramp(2300, 2420))))
  const gutter = Math.min(inner, Math.abs(Math.abs(x) - outer))
  const edge = Math.abs(x) / fieldHalfWidth(s)
  return (
    (0.83 + 0.64 * T.MathUtils.smoothstep(gutter, 0.72, 4.2) + 1.2 * T.MathUtils.smoothstep(edge, 0.71, 1)) *
    (0.4 + 0.6 * T.MathUtils.smoothstep(Math.min(s - 2300, 2850 - s), 0, 24))
  )
}

async function throughWheat(scene, assets, kernels) {
  const origin = uniform(vec()),
    right = uniform(vec()),
    forward = uniform(vec()),
    up = uniform(vec())
  const offset = positionLocal.sub(origin)
  const x = offset.dot(right),
    s = offset.dot(forward)
  // The stalks lean away from Bouba in a moving bow wave. Only the
  // flexible tips move, with a damped rebound in the wake.
  const tip = positionGeometry.y.div(1.81).clamp(0, 1)
  const proximity = x.abs().smoothstep(0.48, 2.38).oneMinus().mul(offset.dot(up).smoothstep(-1.9, -0.23))
  const contact = proximity.mul(s.smoothstep(-14, -4)).mul(s.smoothstep(0.35, 4.7).oneMinus())
  const bend = contact.mul(tip.mul(tip))
  const wake = proximity
    .mul(s.smoothstep(-20, -8))
    .mul(s.smoothstep(-9, -2).oneMinus())
    .mul(s.mul(1.71).sin())
  const shifted = right.mul(x.mul(2.6).clamp(-1, 1)).add(forward.mul(0.76)).sub(up.mul(0.53))
  const straw = new T.MeshStandardNodeMaterial({
    alphaTest: 0.27,
    roughness: 0.82,
    side: T.DoubleSide,
    map: kernels,
  })
  straw.positionNode = assets
    .wind(1.88, 0.191, 0.075)
    .add(shifted.mul(bend))
    .add(right.mul(wake.mul(tip).mul(0.18)))
  const geometry = wheatBlade(1.81, 2.17, 2)
  const middle = wheatBlade(1.81, 2.17)
  const distant = wheatBlade(1.81, 2.17, 1, 1)
  const rand = random(3287)
  const seeds = []
  const rowStarts = []
  const fieldRoads = ROADS.filter((r) => r.wide)
  const strips = BOOSTS.filter((b) => b.start >= 2300 && b.end <= 2850)
  const hurdles = OBSTACLES.filter((o) => o.type === 'fence' && o.s > 2300 && o.s < 2850)
  for (let a = 2300; a < 2850; a += 17) {
    const b = Math.min(a + 17, 2850)
    rowStarts.push(seeds.length)
    for (let row = a; row < b; row += 0.97) {
      const half = fieldHalfWidth(row)
      for (let edge = -half; edge < half; edge += 1.11) {
        const x = edge + rand() * 1.04
        const s = Math.min(2849.98, row + rand())
        // Keep the entire field planted, including the lip and checkpoint
        // strips. Stalks bow just along the individual speed chevrons.
        let height = furrow(s, x)
        for (const strip of strips) {
          const across = Math.abs(x - strip.x) - strip.width / 2
          const gap = Math.max(across, strip.start - s, s - strip.end)
          height = mix(Math.min(0.51, height), height, T.MathUtils.smoothstep(gap, 0, 3.8))
        }
        for (const fence of hurdles) {
          const gap = Math.max(
            Math.abs(x - fence.x) - fence.width / 2 - 1.1,
            fence.s - s - 5.8,
            s - fence.s - 1,
          )
          height = mix(Math.min(0.45, height), height, T.MathUtils.smoothstep(gap, 0, 4))
        }
        const road = fieldRoads.find((r) => s >= r.start && s < r.end)
        const h = height * (0.92 + 0.47 * rand() + 0.14 * Math.sin(x * 1.21 + s * 0.95))
        const rotation = frame(s, 0).rot.multiply(
          new T.Quaternion().setFromAxisAngle(vec(0, 1, 0), (rand() - 0.5) * 1.61),
        )
        seeds.push({
          p: world(s, x, road.sample(s).y, 0),
          r: new T.Euler().setFromQuaternion(rotation),
          scale: vec(1, h / 1.63, 1),
          c: new T.Color(0xffc15c).lerp(new T.Color(0xfffbe6), rand()).multiplyScalar(1.18),
        })
      }
    }
  }
  rowStarts.push(seeds.length)
  const batches = wheatBatches(scene, 'Furrows', seeds, rowStarts, [
    [geometry, straw, true, 5],
    [middle, straw, true, 8],
    [distant, straw, false],
  ])
  const sites = [2355, 2534, 2710].map((a) => ({
    a,
    side: 0,
    road: ROADS.find((r) => r.wide && a >= r.start && a < r.end),
  }))
  const flock = await finches(scene, sites, assets)
  return (run, t, detail, hear) => {
    const side = run.route || routeAt(run.s, run.x)
    const f = frame(run.s, side)
    origin.value.copy(world(run.s, run.x, run.y, side))
    right.value.copy(f.right)
    up.value.copy(f.up)
    forward.value.copy(f.forward)
    const section = Math.floor((run.s - 2300) / 17)
    const close = section + Math.ceil(1.37 * detail)
    const mid = section + Math.ceil(3.55 * detail)
    batches[0](section - 1, close)
    batches[1](close, mid)
    batches[2](mid, section + Math.ceil(14 * Math.max(1, detail)))
    flock(run, t, side, hear)
  }
}

async function finches(scene, sites, assets) {
  const { scene: kit } = await loadModel('finch.glb')
  const rand = random(759)
  for (const site of sites) {
    const { a, side, road } = site
    const count = side ? 8 : 12
    site.birds = Array.from({ length: count }, (_, i) => {
      const s = a + 6 + rand() * 12
      const d = i % 2 ? -1 : 1
      const x = 5.5 * side + d * (0.98 + rand() * (side ? 3.7 : 7.8))
      const perch = world(s, x, road.sample(s).y + 1.23 + rand() * 0.44, side)
      return {
        p: perch,
        rot: frame(s, side).rot,
        s,
        x,
        d,
        phase: rand() * TAU,
        scale: 0.76 + rand() * 0.33,
        start: s - 32 - rand() * 18,
        range: 32 + rand() * 17,
        arc: 13 + rand() * 12,
      }
    })
  }
  const scratch = new T.Object3D(),
    wing = new T.Object3D(),
    combined = new T.Matrix4()
  const build = (name, n) => {
    const m = new T.InstancedMesh(
      assets.lod(kit.getObjectByName(name).geometry, 0.27),
      new T.MeshStandardMaterial({ roughness: 0.72, vertexColors: true, side: T.DoubleSide }),
      n,
    )
    m.frustumCulled = false
    m.castShadow = m.receiveShadow = true
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(m)
    return m
  }
  const bodies = build('Finch', 12),
    wings = build('Flight', 24)
  return (run, t, route, hear) => {
    const site = sites.find(({ a, side }) => side === route && run.s > a - 95 && run.s < a + 75)
    bodies.visible = wings.visible = !!site
    if (!site) return
    let bird = 0
    for (const { p, rot, start, scale, phase, range, arc, d } of site.birds) {
      const u = Math.max(0, (run.s - start) / 82)
      if (u > 0 && u < 0.52) hear?.('birds', p)
      const launch = T.MathUtils.smoothstep(u, 0, 0.17)
      const bob = Math.sin(t * 6 + phase)
      const flap = Math.sin(t * 24 + phase)
      scratch.position
        .set(
          d * arc * u * u,
          (12 + phase) * u - 0.67 * u * u + 0.14 * bob + 0.216 * flap * launch,
          -range * u * u,
        )
        .applyQuaternion(rot)
        .add(p)
      scratch.quaternion.copy(rot)
      scratch.rotateY(d * (0.21 + 0.34 * bob + 2.31 * launch))
      scratch.rotateX(-0.18 - 0.31 * launch)
      scratch.rotateZ(d * 0.38 * Math.sin(1.8 * u) * launch)
      scratch.scale.setScalar(scale)
      scratch.updateMatrix()
      bodies.setMatrixAt(bird, scratch.matrix)
      for (const sign of [-1, 1]) {
        wing.position.set(0.359 * sign, 0.108, -0.052)
        wing.rotation.set(
          0.16,
          sign * mix(1.28, 0.071, launch),
          sign * mix(-0.36, 0.1 + 0.89 * flap, launch),
          'YXZ',
        )
        wing.scale.set(sign * mix(0.68, 1, launch), 1, 1)
        wing.updateMatrix()
        wings.setMatrixAt(
          bird * 2 + (sign > 0 ? 1 : 0),
          combined.multiplyMatrices(scratch.matrix, wing.matrix),
        )
      }
      bird++
    }
    bodies.count = bird
    wings.count = bird * 2
    bodies.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true
  }
}
