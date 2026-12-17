import { launches } from './launches.js'
import * as T from 'three/webgpu'
import { raceway } from './raceway.js'
import { trampolines } from './trampoline.js'
import { frame } from './path.js'
import { ROADS, LENGTH, CHECKPOINTS, BOOSTS, FORKS } from './course.js'
import { winter } from './level.js'
import { alpineModels, bridgeSupports, garlands, lights, piste, snowbank } from './alpine.js'
import { mix, world, texture, grid, mesh, group, paint, instances, random, vec, TAU } from './forms.js'

// Bake a small stockinette sample. Each loop has a darker twisted strand
// tucked under it. A periodic height field keeps the lighting continuous
// where the tile repeats on the fabric, even on steeply banked sections.
function knitting() {
  const tile = texture(128, (ctx, w) => {
    ctx.fillStyle = '#303030'
    ctx.fillRect(0, 0, w, w)
    ctx.lineCap = 'round'
    for (let y = -32; y <= w; y += 32)
      for (let x = 16; x < w; x += 32)
        for (const dir of [-1, 1]) {
          ctx.save()
          ctx.translate(x, y)
          ctx.scale(dir, 1)
          for (const [shift, width, light] of [
            [0, 14, '#5e5e5e'],
            [0, 12, '#a4a4a4'],
            [-0.5, 9, '#c2c2c2'],
            [-2.5, 3.5, '#ebebeb'],
            [0, 1.5, '#acacac'],
            [1.5, 2, '#d6d6d6'],
          ]) {
            ctx.beginPath()
            ctx.moveTo(3 + shift, 31)
            ctx.bezierCurveTo(4 + shift, 19, 13 + shift, 15, 12 + shift, 3)
            ctx.strokeStyle = light
            ctx.lineWidth = width
            ctx.stroke()
          }
          ctx.restore()
        }
  })
  const normalMap = texture(
    128,
    (ctx, w) => {
      const height = tile.image.getContext('2d').getImageData(0, 0, w, w).data
      const pixels = ctx.createImageData(w, w)
      const at = (x, y) => height[4 * (((y + w) % w) * w + ((x + w) % w))]
      for (let y = 0; y < w; y++)
        for (let x = 0; x < w; x++) {
          const i = 4 * (y * w + x)
          const dx = (at(x - 2, y) - at(x + 2, y)) / 192
          const dy = (at(x, y + 2) - at(x, y - 2)) / 146
          const k = 127 / Math.sqrt(1 + dx * dx + dy * dy)
          pixels.data.set([128 + k * dx, 128 + k * dy, 128 + k, 255], i)
        }
      ctx.putImageData(pixels, 0, 0)
    },
    true,
  )
  normalMap.colorSpace = T.NoColorSpace
  return { tile: tile.image, normalMap }
}

function stitches(ctx, x) {
  ctx.save()
  ctx.translate(x, 0)
  ctx.lineCap = 'round'
  for (let y = 0; y < 1024; y += 64) {
    for (const [dx, dy, width, tone] of [
      [0, 2, 16, '#77312853'],
      [0, 0, 12, '#d79054'],
      [-1, -1, 10, '#fff0be'],
      [-3, -2, 3, '#ffffed'],
    ]) {
      ctx.strokeStyle = tone
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.moveTo(dx, y + dy + 11)
      ctx.quadraticCurveTo(dx + 3, y + dy + 29, dx - 1, y + dy + 49)
      ctx.stroke()
    }
    ctx.strokeStyle = '#cb77294a'
    ctx.lineWidth = 1.5
    for (let j = 14; j < 52; j += 6) {
      ctx.beginPath()
      ctx.moveTo(-4, y + j - 3)
      ctx.lineTo(4, y + j)
      ctx.stroke()
    }
  }
  ctx.restore()
}

// Long, soft bands of light in the ice, honeycomb under the amber glaze.
// Both patterns tile exactly in the direction of travel.
function glaze(ctx, w, ice) {
  if (ice) {
    for (let y = -w; y <= 2 * w; y += w) {
      for (const [offset, width] of [
        [0, 153],
        [177, 19],
        [604, 66],
      ]) {
        const start = y + offset
        const g = ctx.createLinearGradient(0, start, width * 0.4, start + width * 0.8)
        g.addColorStop(0, '#eeffff00')
        g.addColorStop(0.85, '#eeffff34')
        g.addColorStop(1, '#eeffff00')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, w)
      }
    }
  } else {
    const height = w / 10
    for (let col = 0; col <= 12; col++)
      for (let row = -1; row <= 10; row++) {
        const x = (col * w) / 12
        const y = (row + (col % 2) / 2) * height
        ctx.beginPath()
        for (let i = 0; i < 6; i++)
          ctx.lineTo(x + 54 * Math.cos((i * TAU) / 6), y + 56 * Math.sin((i * TAU) / 6))
        ctx.closePath()
        ctx.lineJoin = 'round'
        ctx.lineWidth = 6
        ctx.strokeStyle = '#ffdf7124'
        ctx.stroke()
        ctx.fillStyle = '#c3431d14'
        ctx.fill()
      }
  }
}

function trail(surface, yarn, narrow) {
  const rand = random(132)
  const fabric = surface === 'grass',
    ice = surface === 'ice'
  const columns = narrow ? 6 : 10
  const color = { grass: '#ffcc86', sticky: '#ed8e31', ice: '#76e3f7' }[surface]
  const map = texture(
    1024,
    (ctx, w) => {
      ctx.fillStyle = color
      ctx.fillRect(0, 0, w, w)
      function ellipse(x, y, a, b, r, c) {
        ctx.fillStyle = c
        ctx.beginPath()
        ctx.ellipse(x, y, a, b, r, 0, TAU)
        ctx.fill()
      }
      if (fabric) {
        ctx.save()
        ctx.scale(8 / columns, 0.8)
        ctx.globalCompositeOperation = 'soft-light'
        ctx.globalAlpha = 0.39
        ctx.fillStyle = ctx.createPattern(yarn.tile, 'repeat')
        ctx.fillRect(0, 0, w * 2, w * 2)
        ctx.restore()
      } else glaze(ctx, w, ice)
      // Mottled fibres, small impressions, and translucent scuffs
      for (let i = 0; i < 5800; i++) {
        const x = rand() * w,
          y = rand() * w,
          s = rand() ** 7 * 14 + 1
        ellipse(
          x,
          y,
          s,
          s * (0.3 + rand() * 0.63),
          rand() * 0.8 - 0.4,
          ice ? '#ffffff27' : rand() > 0.42 ? '#c86d4317' : '#fffad324',
        )
      }
      for (let i = 0; i < 170; i++) {
        const x = rand() * w,
          y = rand() * w
        if (fabric) {
          const s = 1 + rand() * 5
          ellipse(x, y, s * 1.6, s, 0, '#bd653432')
          ellipse(x, y - 2, s * 1.3, s * 0.88, 0, '#fff6bb70')
        } else if (ice) {
          ctx.fillStyle = '#edffff49'
          ctx.beginPath()
          ctx.moveTo(x, y)
          ctx.lineTo(x + 10, y - 4)
          ctx.lineTo(x - 72, y + 94)
          ctx.fill()
        } else {
          const s = 2 + rand() * 17
          ellipse(x, y, s, s, 0, '#fffbd864')
          ellipse(x, y, s - 2, s - 2, 0, color)
          ellipse(x - s * 0.32, y - s * 0.45, s * 0.32, s * 0.18, -0.6, '#fffbd8aa')
        }
      }
      for (const dir of [-1, 1]) {
        const x = dir < 0 ? 0 : w
        const g = ctx.createLinearGradient(x, 0, x - dir * 163, 0)
        g.addColorStop(0, fabric ? '#985029bf' : '#74277466')
        g.addColorStop(0.38, fabric ? '#dc81314f' : '#128db822')
        g.addColorStop(1, '#ffb55300')
        ctx.fillStyle = g
        ctx.fillRect(x, 0, -dir * 170, w)
        if (fabric) stitches(ctx, x - dir * (narrow ? 182 : 115))
        for (let j = 0; j < 600; j++) {
          const s = rand() * 5
          ellipse(x - dir * rand() ** 2 * 125, rand() * w, s, s * 0.8, 0, '#ad4b2726')
        }
      }
    },
    true,
  )
  if (fabric) {
    const normalMap = yarn.normalMap.clone()
    normalMap.repeat.set(columns, 10)
    return paint(0xffffff, 0.87, {
      map,
      vertexColors: true,
      normalMap,
      normalScale: new T.Vector2(0.23, 0.23),
    })
  }
  return new T.MeshPhysicalMaterial({
    roughness: ice ? 0.19 : 0.33,
    clearcoat: ice ? 0.65 : 0.46,
    clearcoatRoughness: ice ? 0.14 : 0.19,
    map,
    metalness: ice ? 0.17 : 0,
    vertexColors: true,
    bumpMap: map,
    bumpScale: ice ? 0.011 : 0.026,
  })
}

function grassBlade(rand) {
  const verts = [],
    colors = [],
    faces = []
  for (let i = 0; i < 13; i++) {
    const rot = rand() * TAU
    const l = rand() * 0.18
    const x = Math.sin(rot),
      z = Math.cos(rot),
      size = 0.2 + rand() * 0.29
    const w = 0.026 + rand() * 0.034
    const base = vec(x * l, 0, z * l)
    const b = verts.length / 3
    for (const [t, h] of [
      [0, 0],
      [0.35, 0.67],
      [1, 1],
    ]) {
      const p = base.clone().add(vec(x * size * t * 0.46, h * size, z * size * t * 0.46))
      const half = w * (1 - t)
      const c = new T.Color('#218443').lerp(new T.Color(i % 3 ? '#b9ed36' : '#ffe142'), h ** 2)
      verts.push(p.x + z * half, p.y, p.z - x * half)
      colors.push(c.r, c.g, c.b)
      if (half) {
        verts.push(p.x - z * half, p.y, p.z + x * half)
        colors.push(c.r, c.g, c.b)
      }
    }
    faces.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return geo
}

// Batch the two verges of a road together but cull diverging forks independently.
// The long sections used for the road should never keep a whole forest at
// full detail just because one end of the road is in view.
function verges(stage, assets, grass) {
  const bands = new Map()
  const decor = winter ? alpineModels(assets.breeze) : {}
  const tree = (name) => name === 'Palm' || name === 'Tree' || name === 'Fir' || name === 'Spruce'
  const span = 15
  const up = vec(0, 1, 0)
  function add(s, palette, name, transform, route) {
    const mid = Math.round(s / span) * span
    const key = mid + palette + route
    let band = bands.get(key)
    if (!band) {
      band = { mid, palette, route, lists: {} }
      bands.set(key, band)
    }
    // Grass follows the ground. Taller plants grow upright on slopes but
    // lean with steep turns to keep their crowns clear of the driving line.
    if (typeof transform.r === 'number') {
      const f = frame(s, route)
      const tilt = new T.Quaternion()
      if (tree(name)) tilt.setFromAxisAngle(vec(Math.sin(f.yaw), 0, -Math.cos(f.yaw)), f.bank * 0.82)
      else tilt.setFromUnitVectors(up, f.up)
      transform.r = new T.Euler().setFromQuaternion(
        tilt.multiply(new T.Quaternion().setFromAxisAngle(up, transform.r)),
      )
    }
    const list = (band.lists[name] ??= [])
    list.push(transform)
  }
  function build() {
    const grassMat = new T.MeshStandardNodeMaterial({
      roughness: 0.82,
      vertexColors: true,
      side: T.DoubleSide,
    })
    if (!winter) grassMat.positionNode = assets.wind(0.45, 0.065, 0.022)
    const stoneMat = paint(0xffffff, 0.85, { vertexColors: true })
    const pebble = new T.IcosahedronGeometry(1, 0)
    const smallPebble = new T.OctahedronGeometry(1)
    const rows = []
    // Drop whole blades in the distance. Simplifying them into slivers
    // causes crawling highlights when moving at speed.
    const tufts = new Map()
    function grassLod(full) {
      if (!tufts.has(full)) {
        const levels = [full, full.clone(), full.clone()]
        levels[0].setDrawRange(0, 7 * 9)
        levels[1].setDrawRange(0, 4 * 9)
        levels[2].setDrawRange(0, 2 * 9)
        tufts.set(full, levels)
      }
      return tufts.get(full)
    }
    for (const { mid, palette, route, lists } of bands.values()) {
      const row = group(stage)
      const models = []
      for (const [name, list] of Object.entries(lists)) {
        if (!winter && name !== 'blade' && name !== 'stone') {
          assets.garden.add(row, name, list, palette)
          continue
        }
        const tall = tree(name)
        const m = decor[name]
          ? instances(row, ...decor[name], list)
          : name === 'blade'
            ? instances(row, assets.colors(grass, name, palette), grassMat, list, true)
            : name === 'stone'
              ? instances(row, pebble, stoneMat, list, true)
              : assets.scatter(row, name, list, palette)
        m.name = name
        const full = m.geometry
        const detail =
          name === 'Pennant'
            ? [full, assets.lod(full, 0.28), assets.lod(full, 0.12)]
            : name === 'blade'
              ? grassLod(full)
              : name === 'stone'
                ? [full, smallPebble, smallPebble]
                : tall
                  ? [0.36, 0.064, 0.015].map((f) => assets.lod(full, f))
                  : [0.157, 0.041, 0.016].map((f) => assets.lod(full, f))
        models.push({
          m,
          detail,
          tall,
          small: name === 'blade' || name === 'stone',
          range: tall ? 320 : name === 'stone' ? 28 : name === 'blade' ? 42 : name === 'Pennant' ? 150 : 75,
        })
      }
      if (models.length) rows.push({ row, mid, center: world(mid, route * 5, 0, route), models })
      else stage.remove(row)
    }
    bands.clear()
    return (run, drawDistance, plantScale) => {
      const eye = world(run.s, run.x, run.y, run.route || run.x)
      for (const { row, mid, center, models } of rows) {
        // A banked crossing or the other side of a loop can be close by
        // even when it's hundreds of metres away by route distance.
        const gap = mid - run.s
        const separation = center.distanceTo(eye)
        const crossing = Math.abs(gap) > 146 && separation < Math.abs(gap) * 0.8
        const dist =
          (crossing ? Math.max(50, separation - span / 2) : Math.max(gap, separation) - span / 2) / plantScale
        row.visible = dist < Math.min(drawDistance, 360) && (gap >= -span / 2 - 25 || crossing)
        if (!row.visible) continue
        for (const { m, detail, tall, small, range } of models) {
          m.visible = dist < range && !(crossing && small)
          if (!m.visible) continue
          const lod = tall ? (dist < 28 ? 0 : dist < 80 ? 1 : 2) : dist < 14 ? 0 : dist < 39 ? 1 : 2
          m.geometry = detail[lod]
        }
      }
    }
  }
  return { add, build }
}

// Thin longitudinal samples on distant sweeps. Retain the full cross
// section and the exact boundary rows so adjacent patches still meet.
function coarseSweep(mesh) {
  const source = mesh.geometry
  const grid = source.userData.grid
  if (!grid || grid.ny < 14 || source.attributes.position.usage === T.DynamicDrawUsage) return
  const { nx, ny, reverse } = grid
  const indices = []
  for (let i = 0; i < ny; i += 4) {
    for (let j = 0; j < nx; j++) {
      const a = i * (nx + 1) + j,
        b = Math.min(ny, i + 4) * (nx + 1) + j
      if (reverse) indices.push(a, b, a + 1, b, b + 1, a + 1)
      else indices.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }
  const proxy = new T.BufferGeometry()
  for (const [k, v] of Object.entries(source.attributes)) proxy.setAttribute(k, v)
  proxy.setIndex(indices)
  source.computeBoundingSphere()
  proxy.boundingSphere = source.boundingSphere
  return { mesh, source, proxy }
}
export function buildTrack(stage, assets, section) {
  const sweepsByDistance = []
  const rand = random(655)
  const { dress, boost } = raceway()
  const yarn = knitting()
  const trampoline = trampolines(yarn)
  const trails = {},
    pads = []
  const banks = verges(stage, assets, winter ? null : grassBlade(rand))
  const felt = texture(
    256,
    (ctx, w) => {
      const fibre = random(173)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, w, w)
      for (let i = 0; i < 4200; i++) {
        ctx.fillStyle = winter ? '#8096ca12' : fibre() > 0.25 ? '#90598623' : '#58776c30'
        ctx.beginPath()
        ctx.ellipse(fibre() * w, fibre() * w, 1 + fibre() * 4, 0.85, fibre() * Math.PI, 0, TAU)
        ctx.fill()
      }
    },
    true,
  )
  const turfMat = paint(0xffffff, 0.81, {
    map: felt,
    bumpMap: felt,
    bumpScale: 0.005,
    vertexColors: true,
    side: T.DoubleSide,
  })
  const rockLayers = winter
    ? [
        '#f0f8ff',
        '#c4e7ff',
        '#9ed3fb',
        '#5bcce6',
        '#3288c2',
        '#5273b5',
        '#524f93',
        '#7387c6',
        '#585993',
        '#4b457a',
        '#38305b',
      ]
    : [
        '#9ce048',
        '#6bc833',
        '#399245',
        '#5b7135',
        '#814934',
        '#d5844f',
        '#e6945c',
        '#b05c38',
        '#984937',
        '#8e4436',
        '#703852',
      ]
  // A weathered stone cap for exposed cliff edges, with a broken inner
  // seam so that it reads as terrain.
  const rock = random(758)
  const schist = texture(
    1024,
    (ctx, w) => {
      ctx.fillStyle = winter ? '#40619b' : '#594053'
      ctx.fillRect(0, 0, w, w)
      for (let i = 0; i < 5; i++) {
        const count = 4 + (i % 2)
        for (let j = -1; j <= count; j++) {
          const x = (w * (j + 0.32 * (i % 2))) / count
          const y = (i * w) / 5
          const h = w / 5 - 9
          const width = w / count - 10
          const tone = (
            winter
              ? ['#92c6ef', '#96d4ef', '#6bb5e1', '#b6ddff', '#8baae8']
              : ['#c17e62', '#bd7252', '#ab6150', '#ca8261', '#a45a4d']
          )[Math.floor(rock() * 5)]
          const g = ctx.createLinearGradient(0, y, 0, y + h)
          for (const [t, color] of [
            [0, winter ? '#f0ffff' : '#ffd7a3'],
            [0.11, tone],
            [0.76, tone],
            [0.95, winter ? '#627eb6' : '#824b4d'],
            [1, winter ? '#3d5896' : '#563843'],
          ])
            g.addColorStop(t, color)
          ctx.beginPath()
          ctx.roundRect(x + 4, y + 3, width, h, [20 + rock() * 30, 24, 16 + rock() * 22, 32])
          ctx.fillStyle = g
          ctx.fill()
          for (let k = 0; k < 110; k++) {
            ctx.beginPath()
            ctx.ellipse(
              x + 20 + rock() * (width - 34),
              y + 17 + rock() * (h - 35),
              rock() * 8,
              rock() * 5,
              -0.35,
              0,
              TAU,
            )
            ctx.fillStyle =
              rock() > 0.44 ? (winter ? '#4e4fac31' : '#6228403f') : winter ? '#fff5e646' : '#ffe6af46'
            ctx.fill()
          }
        }
      }
    },
    true,
  )
  const stoneCap = paint(0xffffff, 0.78, { map: schist, bumpMap: schist, bumpScale: 0.062 })
  const palmNames = ['Palm', 'Tree']
  const checkpointMap = texture(
    128,
    (ctx, n) => {
      for (let a = 0; a < 2; a++)
        for (let b = 0; b < 2; b++) {
          ctx.fillStyle = (a + b) % 2 ? '#fffbe9' : '#493771'
          ctx.fillRect(a * 64, b * 64, 64, 64)
        }
    },
    true,
  )
  const checkMat = paint(0xffffff, 0.65, { map: checkpointMap })
  const meadow = (s) => T.MathUtils.smoothstep(s, LENGTH - 28, LENGTH + 3)
  // Open the verge around each pair of forkGuides in props.js. Set the
  // younger palms out on this shoulder, below the portraits on either bank.
  const guides = [497, 903, 1401, 1868, 2710]
  const clearing = (s) => {
    if (winter) return 0
    for (const sign of guides)
      if (s > sign - 51 && s < sign + 16)
        return (
          T.MathUtils.smoothstep(s, sign - 51, sign - 36) *
          (1 - T.MathUtils.smoothstep(s, sign + 6, sign + 16))
        )
    return 0
  }
  const wide = (s) =>
    1.65 + 4.85 * (1 - T.MathUtils.smoothstep(s, 35, 45)) + 6.4 * meadow(s) + 1.9 * clearing(s)
  // Split kilometre-long descents into short cullable sweeps. They share
  // one continuous surface sampler, UV space and set of physical rails.
  const sweeps = ROADS.flatMap((road) => {
    if (!road.wide) return [road]
    return Array.from({ length: Math.ceil((road.end - road.start) / 100) }, (_, i) => {
      const start = road.start + 100 * i
      return { ...road, start, end: Math.min(start + 100, road.end) }
    })
  })
  // Decorative banks live on the solid side of each edge.
  for (const road of sweeps) {
    const { start, end, surface, sample } = road
    // Choose a branch once for the whole sweep. Its inner edge can cross
    // local x=0, particularly where the last ribbon peels off.
    const route = road.id[0] === 'L' ? -1 : road.id[0] === 'R' ? 1 : 0
    const onRoad = (s, x, y) => world(s, x, y, route)
    const narrow = route !== 0
    const ribbon = winter ? road.ribbon : road.id === 'R2750'
    const soft = surface === 'soft'
    const padStart = soft
      ? start
      : launches.some((j) => j.lip === end && (!j.route || j.route === route))
        ? end - 8
        : end
    const launch = padStart < end
    const palette = winter
      ? 'green'
      : surface === 'ice'
        ? 'frost'
        : start >= 944 && end <= 1208 && road.id.startsWith('R')
          ? 'blossom'
          : start >= 1444 && end <= 1776
            ? 'amber'
            : 'green'
    const patch = group(stage)
    const loop = dress(patch, road, route)
    const points = []
    for (let s = start; s < end; s += 35) points.push(onRoad(s, route * 5, 0))
    points.push(onRoad(end, route * 5, 0))
    sweepsByDistance.push({ patch, points })
    section(patch, start, end)
    if (winter && !route) for (const s of garlands) if (s >= start && s < end) lights(patch, s, sample)
    const n = Math.max(Math.ceil((end - start) * (loop || soft ? 0.94 : road.wide ? 0.46 : 0.68)), 3)
    if (padStart > start) {
      const key = road.wide ? 'downhill' : surface + narrow
      const mat =
        loop || (trails[key] ??= winter ? piste(surface, narrow, road.wide) : trail(surface, yarn, narrow))
      const margins = []
      const paved = grid(road.wide ? 9 : 5, n, (u, v) => {
        const s = mix(start, padStart, v)
        const { left, right, y } = sample(s)
        const q = mix(left, right, u)
        const shade =
          0.96 + 0.036 * Math.sin(0.82 * s + Math.sin(q * 2)) + 0.042 * Math.sin(0.51 * s + q * 0.5)
        if (road.wide) margins.push(Math.min(q - left, right - q))
        return [onRoad(s, q, y), new T.Color(shade, shade, shade), [road.wide ? q / 15 + 0.5 : u, s / 7.7]]
      })
      if (road.wide) paved.setAttribute('edgeDistance', new T.Float32BufferAttribute(margins, 1))
      mesh(patch, paved, mat)
    }
    if (launch) pads.push(trampoline(patch, road, padStart, route))
    if (!winter && start === 2320) boost(patch, road, start, start + 7.7, 0, sample(start).right * 2 - 1.72)
    const strips = BOOSTS.filter((lane) => lane.start < end && lane.end > start)
    for (const lane of strips) boost(patch, road, lane.start, lane.end, lane.x, lane.width)
    if (ribbon) {
      // The elevated shortcut has a bound hem curving entirely below the
      // rolling surface. The full width remains visible right to the edge.
      const hems = winter
        ? ['#efffff', '#9ef8ff', '#32c1ee', '#476ae2', '#6648ca', '#423280']
        : ['#fff0a7', '#ffbe50', '#fa6857', '#d2376c', '#863e78', '#653662']
      for (const d of [-1, 1]) {
        mesh(
          patch,
          grid(
            5,
            n,
            (u, v, j) => {
              const s = mix(start, end, v)
              const { left, right, y } = sample(s)
              const x = (d < 0 ? left : right) - d * 0.18 * u ** 3
              return [onRoad(s, x, y - 0.51 * u), new T.Color(hems[j]), [u, s / 2.8]]
            },
            d < 0,
          ),
          turfMat,
        )
      }
      mesh(
        patch,
        grid(
          2,
          n,
          (u, v) => {
            const s = mix(start, end, v)
            const { left, right, y } = sample(s)
            return [
              onRoad(s, mix(left + 0.18, right - 0.18, u), y - 0.51),
              new T.Color(hems[5]),
              [u, s / 2.8],
            ]
          },
          true,
        ),
        turfMat,
      )
    }
    if (!loop && !ribbon)
      for (const d of [-1, 1]) {
        const pos = (s, f = 0, lift = 0) => {
          const { left, right, y } = sample(s)
          return onRoad(s, (d < 0 ? left : right) + d * f, y + lift)
        }
        const inner = () => road.id.startsWith(d < 0 ? 'R' : 'L')
        // A snow ridge can only rise where the two decks are separate.
        // Let it taper under the running surface at each junction.
        const fork = winter && inner() && FORKS.find((fork) => start >= fork.start && end <= fork.end)
        const ridge = (s) => (fork ? T.MathUtils.smoothstep(Math.min(s - fork.start, fork.end - s), 0, 9) : 1)
        const edge = (s) => {
          let w = -0.8 - 0.14 * Math.sin(s * 1.8 + d) - 0.123 * Math.cos(3 * s)
          // Pull the overhanging grass clear of a strip along the rail.
          for (const lane of strips) {
            const distance = Math.max(lane.start - s, s - lane.end)
            if (distance > 2) continue
            const { left, right } = sample(s)
            const x = typeof lane.x === 'function' ? lane.x(s) : lane.x
            const room = d * ((d < 0 ? left : right) - x) - lane.width / 2
            if (room >= 0 && room < 1.25) w = mix(-0.09, w, T.MathUtils.smoothstep(distance, 0, 2))
          }
          if (fork) return mix(-0.02, w, ridge(s))
          return launch
            ? mix(w, -0.01, T.MathUtils.smoothstep(s, padStart - 1.2, padStart))
            : w + 0.65 * meadow(s)
        }
        const width = (s) => (inner(s) ? 0.035 : wide(s))
        const offset = (s, u) => mix(edge(s), width(s), u)
        const crest = (u) => Math.min(u * 4, 1) * (0.18 + 0.05 * Math.sin(u * 8)) - 0.14 * u ** 3
        const lip = (s, u) =>
          winter
            ? ridge(s) *
                (crest(u) + Math.sin(u * Math.PI) * (inner() ? 0.05 : 0.21 + 0.094 * Math.sin(s * 1.7))) -
              0.026
            : crest(u) - 0.022 + 0.03 * Math.sin(5 * u + s * 2)
        const bank = grid(
          5,
          n,
          (u, v) => {
            const s = mix(start, end, v)
            const p = pos(s, offset(s, u), lip(s, u))
            const c = winter
              ? new T.Color('#b6d6fc').lerp(new T.Color('#fffaff'), Math.sin(u * Math.PI))
              : new T.Color(
                  palette === 'frost' ? '#86ecff' : palette === 'amber' ? '#e98c28' : '#82c72c',
                ).lerp(
                  new T.Color(palette === 'frost' ? '#f7ffff' : '#d7ec38'),
                  (0.5 + 0.5 * Math.sin(3 * s + u * 5)) * 0.46,
                )
            c.multiplyScalar(
              winter ? 0.94 + rand() * 0.06 : 0.81 + 0.15 * Math.sin(21 * u + s * 1.6) + rand() * 0.12,
            )
            return [p, c, [offset(s, u) / 2.8, s / 2.8]]
          },
          d < 0,
        )
        mesh(patch, bank, turfMat)
        const wall = grid(
          4,
          n,
          (u, v, j) => {
            const s = mix(start, end, v)
            const w = width(s)
            const p = pos(
              s,
              w - 0.44 * u + Math.sin(Math.PI * u) * 0.27 + Math.sin(2 * s) * 0.14 * u,
              lip(s, 1) - u * (3.3 + Math.sin(0.9 * s) * 0.4),
            )
            const c = new T.Color(rockLayers[Math.round(u * 10)]).multiplyScalar(0.82 + rand() * 0.17)
            if (palette === 'frost' && j <= 1) c.set(['#b2f3ff', '#7aceee', '#4082c7', '#654987'][j])
            return [p, c, [u, s / 2.8]]
          },
          d < 0,
        )
        mesh(patch, wall, turfMat)
        const plant = (s, name, transform) => {
          if (!launch || s < padStart - 0.4) banks.add(s, palette, name, transform, route)
        }
        if (winter) {
          snowbank({
            start: fork ? Math.max(start, fork.start + 9) : start,
            end: fork ? Math.min(end, fork.end - 9) : end,
            route,
            wide: road.wide,
            d,
            pos,
            lip,
            width,
            offset,
            plant,
          })
          continue
        }
        for (let s = start + 0.18; s < end - 0.1; s += 0.12 + rand() * 0.094) {
          const t = rand() ** 1.7 * 0.77
          const base = pos(s, offset(s, t), crest(t) - 0.05)
          plant(s, 'blade', { p: base, r: rand() * TAU, scale: 0.51 + rand() * 0.68 })
          if (rand() < 0.38) {
            const p = pos(s, edge(s) - rand() * 0.38)
            plant(s, 'stone', {
              p,
              r: rand() * TAU,
              scale: vec(0.04 + rand() * 0.16, 0.025 + rand() * 0.042, 0.03 + rand() * 0.1),
              c: new T.Color(rand() < 0.6 ? '#f8e1ae' : '#cc874a'),
            })
          }
          if (rand() < 0.18 && !inner(s)) {
            plant(s, 'Flowers', {
              p: pos(s, edge(s) + rand() * 0.72),
              r: rand() * TAU,
              scale: 0.62 + rand() * 0.67,
            })
          }
        }
        for (let s = start + 0.38; s < end - 0.4; s += 1.3 + rand() * 2.2) {
          if (!inner(s) && rand() > 0.23) {
            plant(s, 'BananaPlant', {
              p: pos(s, 0.42 + rand() * 0.65 + 2.4 * meadow(s)),
              r: rand() * TAU,
              scale: 0.48 + rand() * 0.42,
            })
          }
        }
        if (start < 1) {
          for (const [s, name, size, off] of d < 0
            ? [
                [4.4, 0, 1.16, 2.6],
                [8, 1, 0.97, 5.6],
                [18, 0, 0.92, 2.6],
                [28, 0, 1.12, 1.9],
                [35, 1, 1, 3.8],
              ]
            : [
                [1.8, 1, 1.4, 4.1],
                [7, 0, 1.34, 3.7],
                [19, 0, 1, 2.2],
                [25, 1, 1.34, 4],
                [32, 0, 1.3, 1.9],
              ]) {
            if (s <= end) plant(s, palmNames[name], { p: pos(s, off), r: d < 0 ? 0.42 : 2.9, scale: size })
          }
        } else {
          for (let s = start + 4; s < end - 2; s += 7 + rand() * 9)
            if (!inner(s) && rand() > 0.31 && (s < LENGTH - 21 || s > LENGTH + 3)) {
              const scale = 0.69 + rand() * 0.61
              const open = clearing(s)
              if (
                !(d > 0 && s > 1060 && s < 1148) &&
                (s < 920 || s > 984) &&
                (s < 1152 || s > 1428) &&
                (s < 1876 || s > 1970) &&
                !(d < 0 && s > 1740 && s < 1798)
              )
                plant(s, 'Palm', {
                  p: pos(s, 1.34 + 4.1 * meadow(s) + 1.6 * open),
                  r: d < 0 ? Math.PI + 0.16 : -0.16,
                  scale: scale * (1 - 0.61 * open),
                })
            }
        }
      }
    // Close only actual cliffs. The same top lip follows the inner and outer
    // bank widths, then curls down over scalloped strata and hanging leaves.
    for (const s of [start, end]) {
      const { left, right, y } = sample(s)
      const dir = s === start ? 1 : -1
      if (
        sweeps.some(
          (other) =>
            other !== road &&
            (s === other.start || s === other.end) &&
            other.sample(s).right > left + 0.1 &&
            other.sample(s).left < right - 0.1,
        )
      )
        continue
      const a = left - (road.id.startsWith('R') ? 0.035 : wide(s))
      const b = right + (road.id.startsWith('L') ? 0.035 : wide(s))
      const edgeFrame = frame(s, route)
      const endCap = grid(
        60,
        10,
        (u, v, j, i) => {
          const w = Math.sin(u * 42) * 0.12 + Math.sin(u * 19) * 0.09
          const p = onRoad(
            s,
            mix(a + 0.42 * v, b - 0.42 * v, u),
            y - v * (3.25 + 0.46 * Math.cos(u * 11)) + w * Math.min(1, 6 * v),
          )
          p.addScaledVector(edgeFrame.forward, -dir * (0.18 * Math.sin(v * Math.PI) + w * Math.min(v * 3, 1)))
          const c = new T.Color(rockLayers[i]).multiplyScalar(0.88 + 0.21 * Math.sin(u * 44) + rand() * 0.08)
          return [p, c, [((b - a) * u) / 2.8, v]]
        },
        s === start,
      )
      mesh(patch, endCap, turfMat)
      if (winter && s > 0 && s < LENGTH) bridgeSupports(patch, road, route, s, dir, assets.elevation)
      for (let j = 0; j < (b - a) * 2; j++) {
        const x = mix(a + 0.16, b - 0.16, rand())
        const p = onRoad(s, x, y - 0.11)
        p.addScaledVector(edgeFrame.forward, -dir * 0.06)
        if (winter) {
          const r = new T.Euler().setFromQuaternion(edgeFrame.rot)
          const scale = 0.31 + rand() * 0.92
          banks.add(s, palette, 'Icicle', { p, r, scale }, route)
          continue
        }
        const local = new T.Quaternion().setFromEuler(new T.Euler(dir * 1.98, rand() * TAU, 0))
        const r = new T.Euler().setFromQuaternion(local.premultiply(edgeFrame.rot))
        const scale = 0.34 + rand() * 0.59
        if (!launch) banks.add(s, palette, 'Flowers', { p, r, scale }, route)
      }
      if (!launch && s > 0 && s < LENGTH) {
        mesh(
          patch,
          grid(
            38,
            12,
            (u, v) => {
              const x = mix(left, right, u)
              const depth = (s === end ? 3.15 : 1.55) + 0.23 * Math.sin(2.8 * x) + 0.13 * Math.sin(5.2 * x)
              const z = s + dir * v * depth
              return [
                onRoad(z, x, sample(z).y + 0.032 + 0.06 * Math.sin(v * Math.PI) + 0.018 * Math.cos(x * 7)),
                null,
                [(u * (right - left)) / 4.3, v * (s === end ? 1 : 0.6)],
              ]
            },
            s === end,
          ),
          stoneCap,
        )
      }
    }
    for (const s of [LENGTH, ...CHECKPOINTS]) {
      if (s > start && s <= end) {
        const { left, right } = sample(s)
        mesh(
          patch,
          grid(road.wide ? 32 : 1, 3, (u, v) => {
            const z = s + v * 1.2 - 0.6
            const count = road.wide ? Math.round((right - left) / 1.2) : 10
            return [onRoad(z, mix(left, right, u), sample(z).y + 0.024), null, [count * u, v]]
          }),
          checkMat,
        )
      }
    }
  }
  for (const entry of sweepsByDistance) {
    entry.lights = entry.patch.children.filter((m) => m.userData.reflectors)
    entry.lods = entry.patch.children
      .filter((m) => m.isMesh && !m.isInstancedMesh)
      .map(coarseSweep)
      .filter(Boolean)
  }
  const showBanks = banks.build()
  const garden = assets.garden?.build(stage)
  return (run, t, drawDistance = 500, camera) => {
    for (const entry of sweepsByDistance) {
      if (!entry.patch.visible) continue
      const threshold = (entry.close ? 104 : 88) * camera.userData.graphics.track
      let close = false
      for (const point of entry.points)
        if (camera.position.distanceToSquared(point) < threshold * threshold) {
          close = true
          break
        }
      if (close === entry.close) continue
      entry.close = close
      for (const light of entry.lights) light.visible = close
      for (const { mesh, source, proxy } of entry.lods) mesh.geometry = close ? source : proxy
    }
    showBanks(run, drawDistance, camera.userData.graphics.plants)
    garden?.(camera, drawDistance)
    for (const update of pads) update(run)
  }
}
