import * as T from 'three/webgpu'
import { uv, vec2 } from 'three/tsl'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { BOOSTS, CHECKPOINTS, LENGTH, ROADS } from './course.js'
import { railHeight, SKYWAY } from './toybox.js'
import { LOOPS } from './path.js'
import { frame, grid, group, instances, mesh, mix, paint, random, TAU, texture, vec, world } from './forms.js'
import { raceway } from './raceway.js'
import { motors, risers } from './motors.js'
import { relief } from './miniatures.js'
import { metricUV, tactile } from './toy-grain.js'
import { friendLanes } from './friend-lanes.js'

const cyan = 0x00d9f7,
  violet = 0xae54ff,
  lime = 0x91f226
const cream = 0xfff6d1,
  gold = 0xffca24,
  ink = 0x232058
const smooth = T.MathUtils.smoothstep
const panel = 18
const color = (c) => new T.Color(c)
const plastic = (options = {}) =>
  tactile('plastic', uv(), {
    roughness: 0.31,
    clearcoat: 0.64,
    clearcoatRoughness: 0.2,
    ...options,
  })

// Moulded ABS. All the marks are in track metres, including the line of
// pressure clips at each joint. A narrower panel keeps the same scale.
function surface(width) {
  const narrow = width < 10
  const area = width / 21.6
  const rand = random(8371)
  const map = texture(
    1024,
    (ctx, n) => {
      ctx.scale(n / width, n / panel)
      const fill = (x, y, w, h, tint) => {
        ctx.fillStyle = tint
        ctx.fillRect(x, y, w, h)
      }
      const g = ctx.createLinearGradient(0, 0, width, 0)
      for (const [t, c] of [
        [0, '#ba2c10'],
        [0.084, '#fa4e0a'],
        [0.19, '#ff630d'],
        [0.48, '#ff7613'],
        [0.63, '#ff6a0a'],
        [0.87, '#ff5a0a'],
        [0.956, '#ed4408'],
        [1, '#b52e16'],
      ])
        g.addColorStop(t, c)
      fill(0, 0, width, panel, g)
      // Fine rubbed streaks in the surface catch the moving highlight.
      for (let i = 0; i < 8200 * area; i++)
        fill(
          rand() * width,
          rand() * panel,
          0.006 + rand() * 0.024,
          0.02 + rand() ** 3 * 0.38,
          rand() < 0.52 ? '#fff5b421' : '#98213813',
        )
      // Short clusters of fine scratches from repeated assembly, and
      // crescent-shaped rubs where a toy wheel scuffed the polish.
      for (let i = 0; i < 94 * area; i++) {
        const x = rand() * width,
          y = rand() * panel
        const w = 0.08 + rand() ** 3 * 1.1,
          h = (rand() - 0.5) * 1.08
        const sweep = (rand() - 0.5) * 0.24
        ctx.lineWidth = 0.006 + rand() * 0.015
        for (let j = 0; j < 3; j++) {
          ctx.beginPath()
          ctx.moveTo(x, y + 0.026 * j)
          ctx.quadraticCurveTo(x + w * 0.6 + sweep, y + h * 0.54 + 0.043 * j, x + w, y + h + 0.037 * j)
          ctx.strokeStyle = j ? '#ffa46431' : '#ffedb940'
          ctx.stroke()
        }
      }
      for (const dir of [-1, 1]) {
        ctx.save()
        if (dir < 0) {
          ctx.translate(width, 0)
          ctx.scale(-1, 1)
        }
        for (const [x, w, tint] of [
          [0.28, 0.092, '#a81a199a'],
          [0.367, 0.042, '#ffbf6f'],
          [0.52, 0.17, '#fff6d8'],
          [0.702, 0.04, '#b23c28'],
          [0.77, 0.066, '#ffdb3d'],
          [0.836, 0.031, '#ad310e'],
        ])
          fill(x, 0, w, panel, tint)
        for (let j = 0; j < 12; j++) {
          ctx.beginPath()
          ctx.moveTo(0.88, j * 1.5 + 0.62)
          ctx.lineTo(1.11, j * 1.5 + 0.34)
          ctx.lineTo(1.11, j * 1.5 + 0.85)
          ctx.lineTo(0.88, j * 1.5 + 1.13)
          ctx.closePath()
          ctx.fillStyle = '#ffdc4c'
          ctx.fill()
        }
        if (!narrow) {
          // A pair of shallow recessed rails marks the three-way split.
          const x = width / 3
          fill(x - 0.08, 0, 0.16, panel, '#c6351671')
          fill(x - 0.093, 0, 0.034, panel, '#ffce7465')
          fill(x + 0.072, 0, 0.045, panel, '#ffeeb485')
          for (let j = 0; j < 3; j++) fill(x - 0.044, j * 6 + 2.06, 0.088, 1.88, '#fff1c8b3')
        }
        ctx.restore()
      }
      // Snap joint and the two recessed fasteners. The dark edge and
      // opposing highlight turn into a single fine seam in the distance.
      fill(0, 0, width, 0.042, '#862020')
      fill(0, 0.045, width, 0.036, '#ee5528')
      fill(0, 0.081, width, 0.036, '#ffa353')
      fill(0, panel - 0.036, width, 0.036, '#dd480e')
      for (const x of [1.46, width - 1.46])
        for (const y of [0.35, panel - 0.35]) {
          for (const [dy, r, c] of [
            [0.02, 0.136, '#ffcb71'],
            [-0.016, 0.134, '#b6391c'],
            [0, 0.104, '#ec5312'],
          ]) {
            ctx.fillStyle = c
            ctx.beginPath()
            ctx.arc(x, y + dy, r, 0, TAU)
            ctx.fill()
          }
          fill(x - 0.063, y - 0.018, 0.126, 0.036, '#972c16')
          fill(x - 0.018, y - 0.063, 0.036, 0.126, '#992e1d')
        }
    },
    true,
  )
  const finish = relief(map, 0.53, 0.313, 0.018, (ctx, n) => {
    ctx.scale(n / width, n / panel)
    // The parting line and sunken nail seats interrupt the specular
    // reflection. Deeper than the printed pinstriping on the same board.
    ctx.fillStyle = '#37221c'
    ctx.fillRect(0, 0, width, 0.05)
    for (const x of [1.46, width - 1.46]) {
      for (const y of [0.35, panel - 0.35]) {
        ctx.lineWidth = 0.054
        ctx.strokeStyle = '#4b261d'
        ctx.beginPath()
        ctx.arc(x, y, 0.155, 0, TAU)
        ctx.stroke()
      }
    }
    for (let i = 0; i < 220 * area; i++) {
      const x = rand() * width,
        y = rand() * panel
      ctx.lineWidth = 0.012 + rand() * 0.022
      ctx.strokeStyle = i % 2 ? '#36262a88' : '#ffd89c69'
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + 0.035, y + 0.361, x + (rand() - 0.5) * 0.427, y + 0.55 + rand() ** 2 * 0.95)
      ctx.stroke()
    }
  })
  return tactile('plastic', uv().mul(vec2(width, panel)), {
    map,
    vertexColors: true,
    clearcoat: 0.59,
    ...finish,
  })
}

// Under the loops the moulded stiffening ribs, not the running surface,
// catch the light. The four recessed ejection pins anchor each panel.
function backing() {
  const map = texture(
    512,
    (ctx, n) => {
      ctx.fillStyle = '#fff9f1'
      ctx.fillRect(0, 0, n, n)
      const recess = (x, y, w, h, r) => {
        for (const [dy, stroke, line] of [
          [5, '#fffefa', 9],
          [0, '#a67a7575', 13],
          [-4, '#a934183f', 4],
        ]) {
          ctx.beginPath()
          ctx.roundRect(x, y + dy, w, h, r)
          ctx.strokeStyle = stroke
          ctx.lineWidth = line
          ctx.stroke()
        }
      }
      recess(19, 22, 474, 468, 49)
      for (const x of [76, 436]) for (const y of [73, 439]) recess(x - 19, y - 19, 38, 38, 19)
      ctx.fillStyle = '#77272290'
      ctx.fillRect(0, 0, n, 5)
    },
    true,
  )
  return tactile('plastic', uv(1), {
    map,
    vertexColors: true,
    clearcoat: 0.39,
    ...relief(map, 0.75, 0.35, 0.015),
  })
}

function finishLine() {
  const map = texture(
    128,
    (ctx, n) => {
      for (let i = 0; i < 2; i++)
        for (let j = 0; j < 2; j++) {
          ctx.fillStyle = i === j ? '#ff1736' : '#fff9de'
          ctx.fillRect((n / 2) * i, (n / 2) * j, n / 2, n / 2)
        }
    },
    true,
  )
  return tactile('plastic', uv().mul(vec2(1.8, 2.16)), { map, roughness: 0.33, clearcoat: 0.44 })
}

const routeFor = (road) => ({ L: -1, C: 2, R: 1 })[road.id[0]] || 0
const routeTint = (route) => (route === -1 ? cyan : route === 1 ? violet : lime)

// Sweep a U-section over one physical lane. Build the two rolled lips
// and the entire ribbed underside as one continuous strip, so a loop
// reads clearly from beneath as well as head-on.
function shell(rail, road, route, start, end, n, shellMat) {
  const lower = [
    [0, 0, 0xcb290c],
    [0.065, 0.044, 0xf53e05],
    [0.084, 0.17, 0xff6a00],
    [0.115, 0.69, 0xff4b00],
    [0.119, 0.74, 0xffcb37],
    [0.127, 0.82, cream],
    [0.131, 0.851, 0xff6510],
    [0.15, 0.924, 0xff5507],
    [0.19, 0.997, 0xff9629],
    [0.27, 1.025, 0xffb439],
    [0.43, 1.025, 0xff8216],
    [0.51, 0.976, 0xff4b08],
    [0.54, 0.925, 0xe13d0b],
    [0.54, 0.68, 0xff5311],
    [0.55, 0.61, ink],
    [0.563, 0.55, null],
    [0.563, 0.17, null],
    [0.54, 0.09, ink],
    [0.54, -0.54, 0xe03712],
    [0.52, -0.65, 0xa11921],
    [0.44, -0.72, 0xca370c],
    [0.29, -0.77, 0xea4311],
    [-0.7, -0.77, 0xec4904],
    [-0.79, -0.83, 0xad210e],
    [-0.86, -1.03, 0xed3c08],
    [-1.28, -1.03, 0xff630c],
    [-1.36, -0.77, 0xd7310c],
  ]
  const outside = (d) => !route || route === d
  const profile = [
    ...lower.map((row) => [1, ...row]),
    ...lower
      .slice()
      .reverse()
      .map((row) => [-1, ...row]),
  ]
  const loops = [cyan, lime, violet, cyan]
  const surfaceUV = []
  let distance = 0,
    previous
  const geo = grid(profile.length - 1, n, (u, v, j) => {
    const [d, dx, h, tint] = profile[j]
    const s = mix(start, end, v)
    const { left, right, y } = road.sample(s)
    const rise = railHeight(s) * (outside(d) ? 1 : smooth(Math.min(s - road.start, road.end - s), 0, 17))
    const w = dx > 0 ? dx * rise : dx
    const x = (d < 0 ? left : right) + d * w
    const loop = LOOPS.findIndex(({ boost, end }) => s >= boost && s <= end)
    let c = tint
    if (c === null)
      c = route
        ? routeTint(route)
        : loop >= 0
          ? loops[loop]
          : [cyan, lime, violet][Math.floor((s + 90) / 234) % 3]
    if (tint === cream && loop >= 0) c = loops[loop]
    const p = world(s, x, y + (h > 0 ? h * rise : h), route)
    // The ejection-pin pattern fits each panel. Its grain follows the
    // rolled edge's actual length, including the vertical sidewalls.
    if (j === 0) distance = 0
    else distance += p.distanceTo(previous)
    previous = p
    surfaceUV.push(distance, s)
    const copies = route ? 1 : 3
    const across = h < -0.75 ? (copies * (x - left)) / (right - left) : (u > 0.5 ? 0 : copies) + u * 0.019
    return [p, color(c), [across, (s / panel) * 3]]
  })
  geo.setAttribute('uv1', new T.Float32BufferAttribute(surfaceUV, 2))
  return mesh(rail, geo, shellMat)
}

// A coarser rail can sample a column the finest mesh skips. Pack the
// union of vertices used at any distance, retaining the original normals
// and one shared attribute buffer per stream.
export function compactBoard(levels) {
  const base = levels[0]
  // Preserve the full mould's bounds for the course-wide shadow camera.
  if (!base.boundingBox) base.computeBoundingBox()
  const remap = new Int32Array(base.attributes.position.count).fill(-1)
  let count = 0
  for (const level of levels) {
    level.boundingBox = base.boundingBox
    const index = level.index.array
    for (let i = 0; i < index.length; i++) {
      const vertex = index[i]
      if (remap[vertex] < 0) remap[vertex] = count++
      index[i] = remap[vertex]
    }
  }
  for (const [name, source] of Object.entries(base.attributes)) {
    const array = new source.array.constructor(count * source.itemSize)
    const packed = new T.BufferAttribute(array, source.itemSize, source.normalized)
    for (let i = 0; i < remap.length; i++) {
      if (remap[i] >= 0) packed.copyAt(remap[i], source, i)
    }
    for (const level of levels) level.setAttribute(name, packed)
  }
}

// A long straight needs only its ends, while the loops must remain
// round even when seen from another part of the track. Fit both edges
// and the crowns of the two rails to the same sequence of rows. The
// deck and the shell share seam vertices at every level of detail.
function buildBoardLods(deck, sides, n) {
  const width = deck.geometry.attributes.position.count / (n + 1)
  const edge = sides.geometry.attributes.position
  const samples = Array.from({ length: n + 1 }, (_, i) =>
    [0, 9, 44, 53].map((j) => vec().fromBufferAttribute(edge, 54 * i + j)),
  )
  const nearest = []
  const point = vec()
  for (let i = 0; i <= n; i += 25) nearest.push(samples[i][0].clone().lerp(samples[i][3], 0.5))
  const rows = (tolerance) => {
    const list = [0]
    function split(start, end) {
      let cut = -1,
        error = tolerance * tolerance
      for (let j = start + 1; j < end; j++) {
        const t = (j - start) / (end - start)
        for (let k = 0; k < 4; k++) {
          const d = point.lerpVectors(samples[start][k], samples[end][k], t).distanceToSquared(samples[j][k])
          if (d > error) {
            error = d
            cut = j
          }
        }
      }
      if (cut > 0) {
        split(start, cut)
        split(cut, end)
      } else list.push(end)
    }
    split(0, n)
    return list
  }
  const strip = (base, stride, cols, steps) => {
    const geo = new T.BufferGeometry(),
      indices = []
    for (const [name, attr] of Object.entries(base.attributes)) geo.setAttribute(name, attr)
    for (let i = 1; i < steps.length; i++) {
      const a = steps[i - 1] * stride,
        b = steps[i] * stride
      for (let j = 1; j < cols.length; j++) {
        const l = cols[j - 1],
          r = cols[j]
        indices.push(a + l, a + r, b + l, b + l, a + r, b + r)
      }
    }
    geo.setIndex(indices)
    if (!base.boundingSphere) base.computeBoundingSphere()
    geo.boundingSphere = base.boundingSphere
    return geo
  }
  const levels = [
    [0.008, [0, 2, 3, 4, 5, 6, 8, 9, 11, 13, 15, 16, 17, 19, 21, 23, 24, 25, 26]],
    [0.034, [0, 3, 5, 7, 9, 11, 13, 15, 16, 19, 21, 26]],
    [0.112, [0, 5, 9, 11, 16, 21, 26]],
    [0.29, [0, 9, 15, 21]],
  ].map(([tolerance, cols], i) => {
    const steps = rows(tolerance)
    const deckCols =
      i === 0 ? [0, Math.floor(width / 3), Math.floor((width * 2) / 3), width - 1] : [0, width - 1]
    const shellCols = [
      ...cols,
      ...cols
        .slice()
        .reverse()
        .map((j) => 53 - j),
    ]
    return [strip(deck.geometry, width, deckCols, steps), strip(sides.geometry, 54, shellCols, steps)]
  })
  compactBoard(levels.map(([face]) => face))
  compactBoard(levels.map(([, rim]) => rim))
  return { levels, nearest }
}

// Keep the full-resolution sampling grid out of the per-frame closure.
function boardDetail(deck, sides, n) {
  const { levels, nearest } = buildBoardLods(deck, sides, n)
  deck.name = 'Toy deck'
  sides.name = 'Rolled rail'
  // The static shadow bake precedes the first camera update.
  deck.geometry = levels[1][0]
  sides.geometry = levels[1][1]
  return (eye, detail) => {
    let d = Infinity
    for (const p of nearest) d = Math.min(d, p.distanceToSquared(eye))
    d /= detail ** 2
    const k = d < 34 ** 2 ? 0 : d < 87 ** 2 ? 1 : d < 201 ** 2 ? 2 : 3
    deck.geometry = levels[k][0]
    sides.geometry = levels[k][1]
  }
}

function raceBoards(scene, section, detail) {
  const patches = []
  const deck = surface(21.6),
    lane = surface(7.2)
  const shellMat = backing()
  const checks = finishLine()
  const { boost } = raceway()
  const clasp = metricUV(new RoundedBoxGeometry(1.12, 1.98, 1.92, 1, 0.22))
  const clip = metricUV(new RoundedBoxGeometry(0.24, 0.91, 1.34, 1, 0.105))
  const cap = metricUV(new T.CylinderGeometry(0.166, 0.166, 0.18, 7))
  const trim = plastic()
  const metal = plastic({ metalness: 0.76, roughness: 0.216, clearcoat: 0.29 })
  const fasteners = [],
    insets = [],
    pins = []
  for (const road of ROADS) {
    const route = routeFor(road)
    const pos = (s, x, y) => world(s, x, y, route)
    const { sample } = road
    for (let start = road.start; start < road.end; start += 108) {
      const end = Math.min(start + 108, road.end)
      const n = Math.ceil((end - start) * 1.75)
      const patch = group(scene)
      section(patch, start, end)
      const board = grid(3, n, (u, v) => {
        const s = mix(start, end, v)
        const { left, right, y } = sample(s)
        const x = mix(left, right, u)
        const shade = 0.96 + 0.025 * Math.cos(x * 3 + s * 0.39) + 0.016 * Math.sin(x * 5 + s * 0.65)
        return [pos(s, x, y), new T.Color(shade, shade, shade), [u, s / panel]]
      })
      const face = mesh(patch, board, route ? lane : deck)
      const sides = shell(patch, road, route, start, end, n, shellMat)
      patches.push({ road, start, end, patch, update: boardDetail(face, sides, n) })
      for (let s = Math.ceil(start / panel) * panel; s < end; s += panel) {
        // A clip spans both sides of the joint. Leave it off where the
        // moulded lip rolls down into the unguarded outer edge.
        if (railHeight(s - 1) < 0.99 || railHeight(s + 1) < 0.99) continue
        const { left, right, y } = sample(s)
        const rot = frame(s, route).rot
        const r = new T.Euler().setFromQuaternion(rot)
        const bolt = new T.Euler().setFromQuaternion(
          rot.clone().multiply(new T.Quaternion().setFromAxisAngle(vec(0, 0, 1), Math.PI / 2)),
        )
        const c = color(route ? routeTint(route) : [cyan, lime, violet][Math.floor((s + 90) / 234) % 3])
        for (const d of [-1, 1]) {
          if (route && route !== d && Math.min(s - road.start, road.end - s) < 52) continue
          const x = d < 0 ? left : right
          fasteners.push({ p: pos(s, x + d * 0.56, y + 0.086), r, c })
          insets.push({ p: pos(s, x + d * 1.103, y + 0.15), r, c: color(ink) })
          for (const j of [-1, 1])
            pins.push({ p: pos(s + j * 0.32, x + d * 1.24, y + 0.15), r: bolt, c: color(gold) })
        }
      }
      for (const strip of BOOSTS) {
        const from = strip.end === SKYWAY.lip ? SKYWAY.paint : strip.start
        if (from < end && strip.end > start)
          boost(patch, { ...road, start, end }, from, strip.end, strip.x, strip.width)
      }
      for (const s of [...CHECKPOINTS, LENGTH]) {
        if (s < start || s >= end) continue
        const { left, right, y } = sample(s)
        mesh(
          patch,
          grid(18, 5, (u, v) => {
            const z = s + (v - 0.5) * (s === LENGTH ? 2.16 : 1.08)
            return [
              pos(z, mix(left, right, u), y + 0.034),
              null,
              [u * (route ? 4 : 12), v * (s === LENGTH ? 1 : 0.5)],
            ]
          }),
          checks,
        )
      }
    }
  }
  detail.batch(
    instances(scene, clasp, trim, fasteners),
    [clasp, metricUV(new T.BoxGeometry(1.12, 1.98, 1.92))],
    [0.038, 0.006],
  )
  detail.batch(instances(scene, clip, trim, insets), [clip], [0.018])
  detail.batch(instances(scene, cap, metal, pins), [cap], [0.006])
  return patches
}

function stands(patches, towers) {
  // Test columns in the room's XZ plane against every deck, including
  // the other turns of the parking spiral and the lower braid strands.
  const stations = []
  for (const road of ROADS) {
    const route = routeFor(road)
    for (let s = road.start; s < road.end; s += 2) {
      const { left, right } = road.sample(s)
      for (let j = 0; j <= 4; j++) stations.push({ p: world(s, mix(left, right, j / 4), 0, route), s, route })
    }
  }
  const finish = frame(LENGTH)
  for (const road of ROADS) {
    const route = routeFor(road)
    const { left, right } = road.sample(road.start)
    const x = (left + right) * 0.5
    for (let s = road.start + 14; s < road.end; s += 54) {
      if ((s > 398 && s < 755) || LOOPS.some((l) => s > l.start && s < l.end)) continue
      const spiral = s >= 3690 && s <= 4580
      const col = world(s, spiral ? -10 : x, spiral ? -7.7 : -1.55, route)
      // The elevated braids sit behind the finish sign. Leave a clear
      // sightline through their support frames on the final approach.
      const offset = col.clone().sub(finish.center)
      const depth = offset.dot(finish.forward)
      if (depth > 0 && Math.abs(offset.dot(finish.right)) < 8 + 0.21 * depth) continue
      if (
        stations.some(
          ({ p, s: station, route: r }) =>
            (r !== route || Math.abs(s - station) > 25) &&
            p.y < col.y + 5 &&
            (p.x - col.x) ** 2 + (p.z - col.z) ** 2 < 6.35 ** 2,
        )
      )
        continue
      const rot = frame(s, route).rot
      const { patch } = patches.find((p) => p.road === road && p.start <= s && s < p.end)
      towers.add(patch, col, rot, route ? 0.73 : 1, spiral ? world(s, -10, -4.05, route) : null)
    }
  }
}

// The two open ends are snap-on pieces rather than hollow channels.
// The bright studded rim is visible from below as the camera rises.
function rampEnds(patches) {
  const housing = plastic({ color: 0x303081 })
  const clip = plastic({ color: 0x06cbdf, emissive: 0x05466c, emissiveIntensity: 0.39 })
  const light = plastic({ color: 0xffe860, emissive: 0xffcf36, emissiveIntensity: 0.83 })
  const beam = metricUV(new RoundedBoxGeometry(22.8, 1.52, 2.38, 1, 0.31))
  const latch = metricUV(new RoundedBoxGeometry(1.54, 2.82, 3.8, 2, 0.48))
  const bar = metricUV(new RoundedBoxGeometry(1.66, 0.47, 0.3, 1, 0.13))
  const stud = metricUV(new T.SphereGeometry(0.48, 10, 7))
  for (const s of [SKYWAY.lip, SKYWAY.landing]) {
    const arriving = s === SKYWAY.landing
    const { patch } = patches.find((p) => (arriving ? p.start === s : p.end === s))
    const end = group(patch)
    end.position.copy(world(s))
    end.quaternion.copy(frame(s).rot)
    if (!arriving) end.rotateY(Math.PI)
    mesh(end, beam, housing, 0, -0.8, -1)
    for (const sign of [-1, 1]) {
      mesh(end, latch, clip, sign * 11.54, -0.06, -1.47)
      for (let j = 0; j < 2; j++) mesh(end, stud, light, sign * 11.54, 0.56 - j * 1.17, 0.37).scale.z = 0.54
    }
    if (!arriving) continue
    for (let i = -4; i <= 4; i++) mesh(end, bar, light, 2.32 * i, -0.75, 0.22)
    const stripe = texture(
      256,
      (g, n) => {
        g.fillStyle = '#22d8e6'
        g.fillRect(0, 0, n, n)
        g.fillStyle = '#fffaad'
        for (const x of [-n, 0, n]) {
          g.beginPath()
          g.moveTo(x, 0)
          g.lineTo(x + n * 0.5, 0)
          g.lineTo(x + n, n)
          g.lineTo(x + n * 0.5, n)
          g.fill()
        }
        for (const y of [0, n - 21]) {
          g.fillStyle = '#2c2971'
          g.fillRect(0, y, n, 21)
          g.fillStyle = '#fff9dc'
          g.fillRect(0, y + 7, n, 6)
        }
      },
      true,
    )
    const paint = tactile('plastic', uv().mul(vec2(2.4, 1.76)), {
      map: stripe,
      emissiveMap: stripe,
      emissive: 0xffffff,
      emissiveIntensity: 0.4,
      roughness: 0.36,
    })
    mesh(
      patch,
      grid(3, 3, (u, v) => [world(s + 1.76 * v, (u - 0.5) * 21.6, 0.038), null, [u * 9, v]]),
      paint,
    )
  }
}

function finish(scene, section) {
  const end = group(scene)
  section(end, LENGTH - 3, LENGTH + 28)
  const blue = plastic({ color: 0x168dda }),
    yellow = plastic({ color: gold })
  const puff = metricUV(new RoundedBoxGeometry(1.42, 3.8, 3.5, 1, 0.63))
  for (const d of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const s = LENGTH + 3 + i * 3.47
      const block = mesh(end, puff, i % 2 ? blue : yellow)
      block.position.copy(world(s, d * 10.1, 1.35))
      block.quaternion.copy(frame(s).rot)
    }
  }
  const back = mesh(end, metricUV(new RoundedBoxGeometry(22.7, 4.8, 4, 2, 0.86)), blue)
  back.position.copy(world(LENGTH + 26, 0, 1.47))
  back.quaternion.copy(frame(LENGTH + 26).rot)
}

export async function bedroomTrack(scene, assets, section) {
  const towers = risers(scene, assets.elevation?.(0, 0) ?? -185, assets.detail)
  const patches = raceBoards(scene, section, assets.detail)
  const stickers = friendLanes(patches)
  stands(patches, towers)
  rampEnds(patches)
  finish(scene, section)
  const updateMotors = await motors(scene, towers, assets)
  towers.finish()
  return (run, t, distance, camera) => {
    stickers(run.s)
    for (const { patch, update } of patches)
      if (patch.visible) update(camera.position, camera.userData.graphics.track)
    updateMotors(run, t, distance, camera)
    assets.detail.update(camera)
  }
}
