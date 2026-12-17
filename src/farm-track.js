import * as T from 'three/webgpu'
import { positionGeometry, positionLocal, vec3, uv, vec2 } from 'three/tsl'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { loadModel } from './models.js'
import { ROADS, CHECKPOINTS, LENGTH, FORKS, BOOSTS, RAILS } from './course.js'
import { RAMPS } from './farm.js'
import {
  TAU,
  random,
  vec,
  mix,
  grid,
  texture,
  world,
  frame,
  group,
  mesh,
  paint,
  instances,
  combine,
  cord,
  shadow,
} from './forms.js'
import { raceway } from './raceway.js'
import { crops } from './crops.js'
import { relief, vehicleCoat } from './miniatures.js'

const smooth = T.MathUtils.smoothstep
const color = (c) => new T.Color(c)
const routeFor = (road) => (road.id[0] === 'L' ? -1 : road.id[0] === 'R' ? 1 : 0)

// All distances in the artwork are metres. The same cart tracks and
// patches of clover continue through the bends on the smaller paths.
function earth(type) {
  const grass = type === 'grass',
    mud = type === 'sticky',
    milk = type === 'milk'
  const rand = random(9758)
  const map = texture(
    1024,
    (ctx, w) => {
      const palette = grass
        ? ['#78bd40', '#8dcc45', '#a3ce4a', '#81bd3b']
        : mud
          ? ['#914224', '#a9532f', '#883d2a', '#78362b']
          : milk
            ? ['#fff8e4', '#fffef6', '#fff5dc', '#f8f8ff']
            : ['#e78d43', '#e7974e', '#f2ac58', '#e59849']
      ctx.fillStyle = palette[0]
      ctx.fillRect(0, 0, w, w)
      for (let i = 0; i < 1360; i++) {
        const x = rand() * w,
          y = rand() * w
        const r = 6 + rand() ** 3 * 109
        ctx.globalAlpha = 0.16 + rand() * 0.32
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)]
        const stamps = [x]
        if (x < r || x > w - r) stamps.push(x < r ? x + w : x - w)
        for (const cx of stamps)
          for (const cy of [y, y < r ? y + w : y - w]) {
            ctx.beginPath()
            ctx.ellipse(cx, cy, r * 0.78, r, 0, 0, TAU)
            ctx.fill()
          }
      }
      ctx.globalAlpha = 1
      for (let i = 0; i < (milk ? 560 : grass ? 24000 : 15000); i++) {
        const x = rand() * w,
          y = rand() * w,
          r = 1 + rand() ** 6 * (milk ? 7 : 4)
        if (milk) {
          ctx.lineWidth = 1.6
          ctx.strokeStyle = '#cfb79550'
          ctx.beginPath()
          ctx.arc(x, y, r, 0, TAU)
          ctx.stroke()
          ctx.fillStyle = '#fff'
          ctx.fillRect(x - r * 0.44, y - r * 0.59, r * 0.89, 1.9)
        } else if (grass) {
          ctx.strokeStyle = rand() < 0.6 ? '#ccdf486a' : '#35752442'
          ctx.lineWidth = 1 + rand() ** 3 * 3
          ctx.beginPath()
          ctx.moveTo(x, y)
          ctx.quadraticCurveTo(x + r * 0.51, y - 2 * r, x + 3 * r, y - 2 * r)
          ctx.stroke()
        } else {
          ctx.fillStyle = rand() < 0.59 ? '#fff5b91e' : '#923c1e26'
          ctx.beginPath()
          ctx.ellipse(x, y, r * 1.22, r * 0.89, rand() * TAU, 0, TAU)
          ctx.fill()
        }
      }
      if (milk) return
      if (!grass && !mud) {
        // Sand and tumbled stones pressed into the warm clay. A narrow
        // lip of clay cups each stone, leaving just the polished top.
        for (let i = 0; i < 680; i++) {
          const x = rand() * w,
            y = rand() * w,
            a = rand() * TAU
          const r = 1.1 + rand() ** 3 * 6.8
          const stone = ['#d77b40', '#fbbb6f', '#ec984d', '#fdce86', '#bd7249'][i % 5]
          for (const [dy, scale, tint] of [
            [0.27, 1.27, '#91391056'],
            [0, 1, stone],
            [-0.21, 0.65, '#fff6bb70'],
          ]) {
            ctx.fillStyle = tint
            ctx.beginPath()
            ctx.ellipse(x, y + dy * r, r * scale, 0.72 * r * scale, a, 0, TAU)
            ctx.fill()
          }
        }
      }
      for (const dir of [-1, 1]) {
        for (const [shift, width, shade] of [
          [0, 146, '#ffe8a81b'],
          [-27, 8, '#823b1715'],
          [23, 7, '#9948130f'],
          [0, 47, '#eeefb122'],
        ]) {
          ctx.lineWidth = width
          ctx.strokeStyle = shade
          ctx.beginPath()
          for (let i = -1; i <= 128; i++) {
            const x = w * 0.5 + dir * 152 + Math.sin((i / 128) * TAU) * 32 + shift
            ctx.lineTo(x, (i * w) / 128)
          }
          ctx.stroke()
        }
      }
      if (!mud) return
      for (const x of [342, 622])
        for (let i = 0; i < 32; i++) {
          const y = i * 32 + 15
          ctx.strokeStyle = '#591727a3'
          ctx.lineWidth = 11
          ctx.beginPath()
          ctx.moveTo(x - 25, y - 9)
          ctx.lineTo(x, y)
          ctx.lineTo(x + 25, y - 9)
          ctx.stroke()
        }
    },
    true,
  )
  const finish = relief(
    map,
    milk ? 1.15 : mud ? 1.64 : 1.32,
    milk ? 0.174 : mud ? 0.265 : grass ? 0.82 : 0.75,
    milk ? 0.013 : mud ? 0.052 : 0.126,
    (ctx, n) => {
      if (milk) return
      ctx.scale(n / 1024, n / 1024)
      ctx.fillStyle = '#77471b59'
      for (let i = 0; i < 4000; i++) {
        const x = rand() * 1024,
          y = rand() * 1024
        ctx.fillRect(x, y, rand() ** 3 * 6 + 1, rand() * 3 + 1)
      }
      if (mud) {
        ctx.strokeStyle = '#28131f'
        ctx.lineWidth = 7
        for (const x of [342, 622])
          for (let i = 0; i < 32; i++) {
            const y = i * 32 + 15
            ctx.beginPath()
            ctx.moveTo(x - 25, y - 9)
            ctx.lineTo(x, y)
            ctx.lineTo(x + 25, y - 9)
            ctx.stroke()
          }
      }
    },
  )
  return new T.MeshPhysicalNodeMaterial({
    map,
    vertexColors: true,
    clearcoat: milk ? 0.56 : mud ? 0.48 : 0,
    ...finish,
  })
}

function planks() {
  const rand = random(12576)
  const map = texture(
    1024,
    (ctx, n) => {
      ctx.fillStyle = '#542826'
      ctx.fillRect(0, 0, n, n)
      for (let i = 0; i < 12; i++) {
        const y = (i * n) / 12
        const h = n / 12
        ctx.fillStyle = ['#bc6034', '#d77c47', '#be633c', '#e18344'][i % 4]
        ctx.fillRect(0, y + 3, n, h - 5)
        ctx.fillStyle = '#ffcc75ac'
        ctx.fillRect(0, y + 3, n, 3)
        ctx.fillStyle = '#903e2d71'
        ctx.fillRect(0, y + h - 5, n, 2)
        const knotX = 140 + rand() * (n - 280),
          knotY = y + 21 + rand() * (h - 42)
        const lean = rand() * 0.176 - 0.088
        for (let j = 7; j > 0; j--) {
          ctx.lineWidth = 0.85 + rand() * 1.75
          ctx.strokeStyle = j % 3 ? '#5c160e62' : '#ffce808f'
          ctx.beginPath()
          ctx.ellipse(knotX, knotY, 2 + j * 9.3, 0.57 + j * 2.35, lean, 0, TAU)
          ctx.stroke()
        }
        for (let j = 0; j < 76; j++) {
          const x = rand() * n,
            b = y + 9 + rand() * (h - 17)
          ctx.strokeStyle = rand() > 0.42 ? '#88332336' : '#ffe19f44'
          ctx.lineWidth = 0.65 + rand() ** 2 * 2.8
          ctx.beginPath()
          ctx.moveTo(x, b)
          ctx.bezierCurveTo(x + 88, b + 10, x + 122, b - 6, x + rand() * 340 + 156, b - 1)
          ctx.stroke()
        }
        for (const x of [61, n - 61]) {
          ctx.fillStyle = '#643a31'
          ctx.beginPath()
          ctx.arc(x, y + h * 0.5, 9, 0, TAU)
          ctx.fill()
          ctx.fillStyle = '#b9aa89'
          ctx.beginPath()
          ctx.arc(x - 1, y + h * 0.5 - 1, 6, 0, TAU)
          ctx.fill()
          ctx.fillStyle = '#784a39'
          ctx.fillRect(x - 4, y + h * 0.5 - 2, 7, 2.4)
        }
      }
    },
    true,
  )
  return new T.MeshPhysicalNodeMaterial({
    map,
    vertexColors: true,
    clearcoat: 0.13,
    ...relief(map, 1.31, 0.61, 0.087),
  })
}

// Puddles have a scalloped meniscus, a trail of small splashes and
// a wet highlight. The rolling floor below remains the actual road.
function spill(patch, road, mat) {
  const { start, end, sample } = road
  const route = routeFor(road)
  const rand = random(319 + start)
  const milk = road.surface === 'milk'
  const wave = (x) =>
    0.34 * Math.sin(3 * x) + 0.27 * Math.sin(1.7 * x) + 0.093 * Math.cos(x * 6) + 0.037 * Math.sin(x * 9)
  const geo = grid(route ? 30 : 44, Math.ceil((end - start) * 1.15), (u, v) => {
    const along = mix(start, end, v)
    const { left, right } = sample(along)
    const x = mix(left, right, u)
    const s =
      along +
      (1 - smooth(Math.min(along - start, end - along), 0, 2.78)) *
        (wave(x) + (v < 0.5 ? 1 : -1) * 0.86 * Math.pow(Math.abs(u - 0.5) * 2, 4.4))
    const q =
      x + (u < 0.5 ? 1 : -1) * (0.44 + 0.42 * wave(s)) * (1 - smooth(Math.min(x - left, right - x), 0, 1.2))
    const edge = smooth(Math.min(x - left, right - x, along - start, end - along), 0, 0.265)
    const y = 0.023 + edge * (0.063 + 0.012 * Math.sin(5.3 * s + x * 2) + 0.009 * Math.cos(x * 4 - s * 2))
    const c = color(milk ? '#c2af9e' : '#54223a').lerp(color('#ffffff'), edge)
    return [world(s, q, y, route), c, [(q - (left + right) * 0.5) / 12 + 0.5, s / 12]]
  })
  mesh(patch, geo, mat)
  const drops = []
  for (let i = 0; i < 124; i++) {
    const tip = i < 54
    const d = i % 2 ? 1 : -1
    const s = tip ? (d < 0 ? start : end) + d * (0.66 + rand() ** 2 * 3.48) : mix(start, end, rand())
    const { left, right } = sample(s)
    const x = tip ? mix(left, right, rand()) : d < 0 ? left + rand() : right - rand()
    const size = 0.04 + rand() ** 4 * 0.299
    drops.push({
      p: world(s, x, 0.035, route),
      scale: vec(size, 0.16 * size + 0.031, size * 1.26),
      r: new T.Euler().setFromQuaternion(frame(s, route).rot),
    })
  }
  instances(patch, new T.SphereGeometry(1, 6, 3), paint(milk ? 0xfffaef : 0x9b472a, 0.23), drops, false)
}

function timberwork() {
  const grain = texture(
    256,
    (ctx, n) => {
      const seed = random(1249)
      ctx.fillStyle = '#fffbec'
      ctx.fillRect(0, 0, n, n)
      for (let i = 0; i < 590; i++) {
        const x = seed() * n,
          b = seed() * n,
          w = 20 + seed() ** 3 * 187,
          h = 0.28 + seed() ** 3 * 1.72
        ctx.lineWidth = h
        ctx.strokeStyle = i % 4 ? '#a56b342e' : '#fffdcdb0'
        ctx.beginPath()
        ctx.moveTo(x, b)
        ctx.bezierCurveTo(x + w * 0.16, b + 3, x + w * 0.42, b - 4, x + w, b)
        ctx.stroke()
      }
      // Chipped enamel over pale wood at the raised corners.
      for (let i = 0; i < 65; i++) {
        const x = seed() * n,
          y = seed() * n
        ctx.fillStyle = i % 3 ? '#ac572969' : '#e19542af'
        ctx.beginPath()
        ctx.ellipse(x, y, 1 + seed() ** 2 * 9, 0.52 + seed() * 1.8, seed() * 0.23, 0, TAU)
        ctx.fill()
      }
    },
    true,
  )
  const finish = relief(grain, 1.34, 0.59, 0.09)
  const wood = (color) => new T.MeshPhysicalNodeMaterial({ map: grain, color, clearcoat: 0.13, ...finish })
  const weave = texture(
    96,
    (ctx, n) => {
      ctx.fillStyle = '#bf682a'
      ctx.fillRect(0, 0, n, n)
      for (let i = -1; i < 12; i++) {
        ctx.lineWidth = 7
        ctx.strokeStyle = '#ffdb81'
        ctx.beginPath()
        ctx.moveTo(i * 12, 0)
        ctx.lineTo(i * 12 + 12, n)
        ctx.stroke()
      }
    },
    true,
  )
  weave.repeat.set(3, 1)
  return {
    enamel: wood(0xffefd2),
    pier: wood(0xa85d38),
    cap: new T.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.36,
      clearcoat: 0.33,
      clearcoatRoughness: 0.22,
    }),
    bolt: paint(0x9f7150, 0.29, { metalness: 0.69 }),
    rope: paint(0xffe6a8, 0.79, { map: weave, bumpMap: weave, bumpScale: 0.061 }),
    post: new RoundedBoxGeometry(0.382, 1.738, 0.38, 1, 0.057),
    rail: new RoundedBoxGeometry(0.204, 0.238, 1, 1, 0.044),
    postCap: new RoundedBoxGeometry(0.43, 0.198, 0.43, 1, 0.07),
    fastener: new T.SphereGeometry(0.068, 5, 3),
    distantPost: new T.BoxGeometry(0.382, 1.738, 0.38),
    distantRail: new T.BoxGeometry(0.204, 0.238, 1),
    distantCap: new T.BoxGeometry(0.43, 0.198, 0.43),
    fences: [],
  }
}

function dairyFence(patch, road, a, b, trim) {
  const route = routeFor(road)
  const fork = FORKS.find((f) => a >= f.start && b <= f.end)
  const dock = road.surface === 'wood' && a > 3000
  const posts = [],
    caps = [],
    rails = [],
    bolts = []
  for (const d of [-1, 1]) {
    const inner = d === -route
    const pos = (s, y) => {
      const { left, right, y: h } = road.sample(s)
      return world(s, (d < 0 ? left : right) + d * 0.294, y + h, route)
    }
    for (const [r0, r1] of RAILS) {
      const start = Math.max(a, r0, inner ? fork.start + 54 : a)
      const end = Math.min(b, r1, inner ? fork.end - 54 : b)
      if (end - start < 0.51) continue
      const bank = RAMPS.some((r) => r.side === route && r.start < end && r.end > start)
      const count = Math.ceil((end - start) / (bank ? 3.04 : 4.3))
      for (let i = 0; i <= count; i++) {
        const s = mix(start, end, i / count)
        const frameAt = frame(s, route)
        const r = new T.Euler().setFromQuaternion(frameAt.rot)
        if (i !== count || end === r1) {
          posts.push({ p: pos(s, dock ? -0.2 : 0.66), r, scale: vec(1, dock ? 2 : 1, 1) })
          caps.push({ p: pos(s, 1.527), r, c: color(i % 3 ? 0xec4532 : 0xffae19) })
          for (const y of [0.57, 1.03])
            bolts.push({ p: pos(s, y).addScaledVector(frameAt.right, -d * 0.22), r })
        }
        if (!i) continue
        const prev = mix(start, end, (i - 1) / count)
        for (const y of [0.57, 1.03]) {
          const p = pos(s, y),
            q = pos(prev, y)
          const v = q.clone().sub(p)
          const rot = new T.Quaternion().setFromUnitVectors(
            vec(0, 0, 1).applyQuaternion(frameAt.rot),
            v.clone().normalize(),
          )
          rails.push({
            p: p.lerp(q, 0.5),
            r: new T.Euler().setFromQuaternion(rot.multiply(frameAt.rot)),
            scale: vec(1, 1, v.length() + 0.085),
          })
        }
      }
    }
  }
  if (!posts.length) return
  const center = world((a + b) / 2, route * 5.5, 0, route)
  const fence = (near, far, material, items) => {
    const model = instances(patch, near, material, items)
    if (model) trim.fences.push({ model, center, near, far })
  }
  fence(trim.post, trim.distantPost, trim.enamel, posts)
  fence(trim.postCap, trim.distantCap, trim.cap, caps)
  fence(trim.rail, trim.distantRail, trim.enamel, rails)
  fence(trim.fastener, null, trim.bolt, bolts)
}

// Timber risers are let into turf banks. The bright rim ends exactly at
// the crest, including on branches with their own height profiles.
function takeoffs(scene, section, timber) {
  const trim = paint(0xffffff, 0.41, { vertexColors: true })
  for (const { lip, side } of RAMPS) {
    const road = ROADS.find((r) => routeFor(r) === side && r.start <= lip && r.end > lip)
    const patch = group(scene)
    section(patch, lip - 5, lip + 1)
    const deck = (s, u, dy) => {
      const { left, right, y } = road.sample(s)
      return world(s, mix(left + 0.21, right - 0.21, u), y + dy, side)
    }
    // Board lengths and UVs align the sunken edge bolts from the planks.
    mesh(
      patch,
      grid(road.wide ? 40 : 24, 16, (u, v) => [
        deck(lip - 4.46 + 4 * v, u, 0.026),
        color(0xffedb5),
        [road.wide ? 3 * u : u, v / 3],
      ]),
      timber,
    )
    const rim = [
      [-0.52, 0.034, 0x79301d],
      [-0.46, 0.04, 0xfffcf1],
      [-0.365, 0.046, 0xfffade],
      [-0.341, 0.048, 0xe47513],
      [-0.32, 0.054, 0xffb400],
      [-0.067, 0.055, 0xffce04],
      [-0.026, 0.048, 0xfff68e],
      [0, 0.033, 0xffed8b],
      [0.033, 0.019, 0x9e451a],
    ]
    mesh(
      patch,
      grid(road.wide ? 40 : 24, rim.length - 1, (u, v, j, i) => [
        deck(lip + rim[i][0], u, rim[i][1]),
        color(rim[i][2]),
      ]),
      trim,
    )
  }
}

function bridge(patch, road, a, b, trim) {
  const beams = [],
    pillars = [],
    bands = []
  for (const x of [-10.37, -0.63]) {
    const n = Math.ceil((b - a) / 10)
    for (let i = 0; i <= n; i++) {
      const s = mix(a + 0.36, b - 0.36, i / n)
      const r = new T.Euler().setFromQuaternion(frame(s, -1).rot)
      if (i !== 0 || a === road.start) {
        pillars.push({ p: world(s, x, -3.18, -1), r })
        for (const y of [0.53, 0.688, 0.85]) bands.push({ p: world(s, x, y, -1), r })
      }
      if (i < n)
        beams.push({
          p: world(mix(a, b, (i + 0.5) / n), x, -0.517, -1),
          r,
          scale: vec(1, 1, (b - a) / n + 0.17),
        })
    }
  }
  instances(patch, new T.CylinderGeometry(0.272, 0.348, 8.52, 8), trim.pier, pillars)
  instances(patch, new T.TorusGeometry(0.281, 0.078, 4, 9).rotateX(Math.PI / 2), trim.rope, bands)
  instances(patch, new T.BoxGeometry(0.677, 0.779, 1), trim.pier, beams)
  // Both ends ease into the banked grass. Sweep the underside through
  // exactly the same stations as the boards to keep it below the deck.
  const decking = paint(0xb26734, 0.67, { side: T.DoubleSide })
  const profile = [
    [0, 0],
    [0, -0.34],
    [0.08, -0.42],
    [10.92, -0.42],
    [11, -0.34],
    [11, 0],
  ]
  mesh(
    patch,
    grid(profile.length - 1, Math.ceil((b - a) * 0.73), (u, v, j) => {
      const [x, y] = profile[j]
      return [world(mix(a, b, v), -x, y, -1)]
    }),
    decking,
  )
  for (const s of [a, b])
    if (s === road.start || s === road.end)
      mesh(
        patch,
        grid(1, 1, (u, v) => [world(s, -11 * u, -0.42 * v, -1)]),
        decking,
      )
}

function lilyPond(scene, assets, section) {
  const root = group(scene)
  section(root, 3100, 3400)
  root.position.copy(world(3236, -5.5, -3.8, -1))
  root.rotation.y = -frame(3236, -1).yaw
  const rand = random(531)
  const water = grid(26, 60, (u, v) => {
    const x = (u - 0.5) * 68,
      z = (0.5 - v) * 208
    const depth = (x / 34) ** 2 + (z / 104) ** 2
    const tint = color(0x177bb8).lerp(color(0x4ce4db), smooth(depth, 0.07, 0.74))
    return [vec(x, 0, z), tint, [x / 28, z / 19]]
  })
  const ripple = texture(
    512,
    (g, w) => {
      const seed = random(94)
      g.fillStyle = '#bad5e7'
      g.fillRect(0, 0, w, w)
      g.lineCap = 'round'
      for (let i = 0; i < 850; i++) {
        const x = seed() * w,
          y = seed() * w,
          r = seed() ** 2 * 26 + 1
        g.lineWidth = 0.4 + seed() ** 2 * 1.98
        g.strokeStyle = i % 4 ? '#ffffff89' : '#6793c866'
        for (const t of [x, x - w]) {
          g.beginPath()
          g.moveTo(t, y)
          g.quadraticCurveTo(t + r * 0.66, y + Math.sin(x) * 4.5, t + r, y + 1.4)
          g.stroke()
        }
      }
    },
    true,
  )
  const phase = assets.breeze.mul(1.78)
  // Travelling ripples break the broad white reflection into glints.
  const drift = uv().add(
    vec2(
      uv().y.mul(43).add(phase).sin().mul(0.008),
      uv().x.mul(17).sub(phase).sin().mul(0.006).add(phase.mul(0.016)),
    ),
  )
  const mat = new T.MeshPhysicalNodeMaterial({
    vertexColors: true,
    map: ripple,
    metalness: 0.054,
    clearcoat: 0.33,
    ...relief(ripple, 0.67, 0.242, 0.029, undefined, drift),
  })
  const chop = positionGeometry.x
    .mul(1.04)
    .add(phase)
    .sin()
    .mul(positionGeometry.z.mul(1.76).add(phase).cos())
  mat.positionNode = positionLocal.add(vec3(0, chop.mul(0.047), 0))
  mesh(root, water, mat)
  const pad = group()
  mesh(
    pad,
    grid(12, 2, (u, v, j) => {
      const a = TAU * (0.05 + u * 0.9),
        radius = 0.76 * (0.01 + 0.99 * v)
      return [
        vec(Math.cos(a) * radius, 0.071 + v * v * (0.059 + Math.sin(a * 6) * 0.034), Math.sin(a) * radius),
        color(0x2a9428)
          .lerp(color(0xa6ec36), v)
          .multiplyScalar(j % 2 ? 0.8 : 1.04),
      ]
    }),
    paint(0xffffff, 0.5, { vertexColors: true }),
  )
  const leaf = combine(pad, true)
  leaf.material.roughness = 0.41
  const bud = group()
  const petal = new T.SphereGeometry(1, 5, 3)
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU
    const p = mesh(bud, petal, i % 2 ? 0xff6fa4 : 0xffd5ec, 0.21 * Math.cos(a), 0.21, 0.21 * Math.sin(a))
    p.scale.set(0.32, 0.107, 0.166)
    p.rotation.order = 'YXZ'
    p.rotation.y = -a
    p.rotation.z = 0.466
  }
  mesh(bud, petal, 0xffcb24, 0, 0.29).scale.set(0.171, 0.14, 0.171)
  const blossom = combine(bud)
  const reed = group()
  for (let i = 0; i < 4; i++) {
    const r = rand() * 0.41,
      a = rand() * TAU,
      h = 0.57 + rand() * 1.34
    const x = Math.sin(a) * r,
      z = Math.cos(a) * r
    cord(
      reed,
      i % 2 ? 0x9dc73e : 0x5d9f41,
      [vec(x, -0.65, z), vec(x * 1.3, h * 0.7, z * 1.3), vec(x * 1.85, h, z * 1.85)],
      0.052,
      1,
      3,
    )
    if (i < 2) mesh(reed, petal, 0xb55324, x * 1.85, h, z * 1.85).scale.set(0.108, 0.32, 0.108)
  }
  const sedge = combine(reed)
  const pads = [],
    blooms = [],
    reeds = []
  for (let i = 0; i < 340; i++) {
    const a = rand() * TAU,
      t = i < 198 ? 0.78 + rand() * 0.107 : 0.32 + rand() * 0.44
    const p = vec(34 * Math.sin(a) * t, 0, 104 * Math.cos(a) * t)
    if (Math.abs(p.x) < 6.65) continue
    const plant = { p, r: a, scale: 0.63 + rand() * 0.94 }
    if (i < 198) reeds.push(plant)
    else {
      pads.push(plant)
      if (rand() < 0.43) blooms.push(plant)
    }
  }
  for (const [model, transforms] of [
    [leaf, pads],
    [blossom, blooms],
    [sedge, reeds],
  ])
    for (const sign of [-1, 1])
      for (let start = -104; start < 104; start += 52) {
        const cluster = transforms.filter(
          ({ p }) => Math.sign(p.x) === sign && p.z >= start && p.z < start + 52,
        )
        if (cluster.length) instances(root, model.geometry, model.material, cluster, false)
      }
  return root
}

async function tractor(scene, assets) {
  const { scene: library } = await loadModel('tractor.glb')
  const root = group(scene)
  // Continuous pressed herringbone tracks match the back wheels. The
  // field is sampled under each tyre so the imprint follows its slope.
  const center = (s) => 17.8 + 0.51 * Math.sin(s * 0.059)
  const tracks = texture(
    512,
    (ctx, n) => {
      ctx.clearRect(0, 0, n, n)
      const seed = random(1500)
      for (const dir of [-1, 1]) {
        const x = n * 0.5 + dir * 122
        const g = ctx.createLinearGradient(x - 64, 0, x + 64, 0)
        for (const [t, c] of [
          [0, '#a8802700'],
          [0.25, '#afa136b0'],
          [0.5, '#bc8134ed'],
          [0.76, '#b3a136bc'],
          [1, '#a8802700'],
        ])
          g.addColorStop(t, c)
        ctx.fillStyle = g
        ctx.fillRect(x - 64, 0, 128, n)
        ctx.lineWidth = 7
        for (let j = 0; j < 16; j++)
          for (const [dy, c] of [
            [3, '#f3c57c'],
            [0, '#8f5b27'],
          ]) {
            ctx.strokeStyle = c
            ctx.beginPath()
            ctx.moveTo(x - 29, j * 32 + 22 + dy)
            ctx.lineTo(x, j * 32 + 7 + dy)
            ctx.lineTo(x + 29, j * 32 + 22 + dy)
            ctx.stroke()
          }
        for (let j = 0; j < 4000; j++) {
          ctx.fillStyle = seed() < 0.42 ? '#74542666' : '#eacf7688'
          ctx.fillRect(x + (seed() - 0.5) * 95, seed() * n, seed() * 3, seed() * 5)
        }
      }
    },
    true,
  )
  const ruts = grid(6, 180, (u, v) => {
    const s = mix(1740, 2020, v)
    const p = world(s, center(s) + 12 * (u - 0.5), 0, 1)
    p.y = (assets.elevation(p.x, p.z) ?? p.y) + 0.045
    return [p, null, [u, s / 12]]
  })
  const wheelMarks = mesh(
    root,
    ruts,
    paint(0xffffff, 0.87, { map: tracks, transparent: true, depthWrite: false }),
  )
  wheelMarks.castShadow = false
  wheelMarks.renderOrder = -1
  const contact = group(root)
  shadow(contact, 13.2, 10.6, 0.68).position.y = 0.081
  const car = group(root)
  const mat = vehicleCoat()
  car.scale.setScalar(2.28)
  const details = []
  function part(name, ...args) {
    const source = library.getObjectByName(name).geometry
    const levels = [0.67, 0.29, 0.079].map((r) => assets.lod(source, r))
    const m = mesh(car, levels[0], mat, ...args)
    details.push({ m, levels })
    return m
  }
  part('OrchardTractor')
  const wheels = []
  for (const d of [-1, 1])
    for (const [x, r, z] of [
      [-1.15, 1, 1.255],
      [1.435, 0.637, 1.13],
    ]) {
      const wheel = part('Tyre', x, r, d * z)
      wheel.scale.setScalar(r)
      wheel.rotation.order = 'ZYX'
      wheel.rotation.y = d < 0 ? Math.PI : 0
      wheels.push(wheel)
      shadow(contact, 4 * r, 3.8 * r, 0.86).position.set(x * 2.28, 0.092, d * z * 2.28)
    }
  const puff = new T.SphereGeometry(1, 8, 6)
  const exhaust = Array.from({ length: 6 }, () => mesh(root, puff, 0xf6e7c7))
  // Match a fraction of the runner's speed so the player overtakes
  // the tractor near the friend on this branch, even on a boosted run.
  return (run, t, camera) => {
    root.visible = run.s > 1510 && run.s < 2150
    if (!root.visible) return
    const s = Math.max(1750, Math.min(2010, 1884 + (run.s - 1850) * 0.44 + 3 * Math.sin(t * 0.8)))
    const x = center(s)
    const p = world(s, x, 0, 1)
    p.y = assets.elevation(p.x, p.z) ?? p.y
    car.position.copy(p)
    camera.userData.hear?.('tractor', p)
    const d = p.distanceTo(camera.position) / camera.userData.graphics.detail
    for (const { m, levels } of details) m.geometry = levels[d < 32 ? 0 : d < 87 ? 1 : 2]
    car.rotation.y = Math.PI / 2 - frame(s, 1).yaw - 0.03 * Math.cos(s * 0.059)
    contact.position.copy(p)
    contact.rotation.y = car.rotation.y
    car.rotation.z = 0.013 * Math.sin(s * 3)
    for (const wheel of wheels) wheel.rotation.z = -s / (2.28 * wheel.scale.x)
    for (let j = 0; j < exhaust.length; j++) {
      const v = (t * 0.84 + j / 6) % 1
      const ball = exhaust[j]
      ball.position
        .set(0.691 - v * 5.6, 3.37 + v * 1.89, -0.48 + 0.134 * Math.sin(v * 12))
        .applyQuaternion(car.quaternion)
        .multiplyScalar(2.28)
        .add(p)
      ball.scale.setScalar(0.2 + 0.53 * Math.sin(Math.PI * v))
    }
  }
}

// A broad gap between pen fences and the racing strip keeps the exposed
// edges readable. Each opening faces the next little flock of running hens.
function chickenYard(scene, assets) {
  const bins = new Map(),
    batches = []
  const turn = vec(0, 1, 0)
  function add(name, s, p, rot, scale = 1) {
    const key = name + Math.floor(s / 38)
    if (!bins.has(key)) bins.set(key, { name, items: [] })
    bins.get(key).items.push({ p, r: new T.Euler().setFromQuaternion(rot), scale })
  }
  function site(s, x) {
    const p = world(s, x, 0, 1)
    p.y = assets.elevation(p.x, p.z) ?? p.y
    return p
  }
  for (const s of [3054, 3477]) add('HenArch', s, world(s, 5.5, 0, 1), frame(s, 1).rot)
  for (const { center, side, scale, x } of assets.farmyards) {
    const rot = new T.Quaternion().setFromAxisAngle(turn, -frame(center, 1).yaw - side * 0.94)
    add(center % 2 === 0 ? 'CoopGold' : 'Coop', center, site(center, x), rot, scale)
    for (let s = center - 12; s < center + 12; s += 6) {
      const a = site(s, 5.5 + side * 10),
        b = site(s + 6, 5.5 + side * 10)
      const edge = b.clone().sub(a)
      const orientation = new T.Quaternion().setFromUnitVectors(vec(1, 0, 0), edge.clone().normalize())
      add('HenPen', s, a.lerp(b, 0.5), orientation, vec(edge.length() / 6, 1, 1))
    }
    for (const j of [-1, 1]) {
      const s = center + j * 8.6
      add('EggBasket', s, site(s, 5.5 + side * 8.1), rot, 1.41)
    }
  }
  for (const { name, items } of bins.values()) {
    const m = assets.scatter(scene, name, items)
    m.computeBoundingSphere()
    m.name = name
    m.layers.enable(2)
    const levels =
      name === 'HenArch' ? [1, 0.49, 0.21] : name === 'HenPen' ? [0.68, 0.22, 0.11] : [0.5, 0.18, 0.066]
    const detail = levels.map((k) => assets.lod(m.geometry, k))
    m.geometry = detail[2]
    batches.push({ m, detail, range: name === 'HenArch' ? 245 : name.startsWith('Coop') ? 177 : 117 })
  }
  return (run, camera) => {
    for (const { m, detail, range } of batches) {
      m.visible = run.s > 2800 && run.s < 3530
      if (!m.visible) continue
      const d = camera.position.distanceTo(m.boundingSphere.center)
      m.visible = d < range
      if (m.visible) {
        m.geometry = detail[d < 44 ? 0 : d < 87 ? 1 : 2]
        m.castShadow = d < 75
      }
    }
  }
}

// Reflect the arrows on the bent seed heads. The tread stays on the soil
// and the whole strip remains planted, including the wide approach to the lip.
function speedArrows() {
  const map = texture(
    256,
    (g, n) => {
      g.lineJoin = 'round'
      g.lineCap = 'round'
      for (const y of [59, 121]) {
        for (const [width, tone] of [
          [45, '#bc2247'],
          [36, '#ff5531'],
          [21, '#fff9d1'],
          [11, '#ffdd72'],
        ]) {
          g.strokeStyle = tone
          g.lineWidth = width
          g.beginPath()
          g.moveTo(55, y + 44)
          g.lineTo(n / 2, y)
          g.lineTo(n - 55, y + 44)
          g.stroke()
        }
      }
    },
    true,
  )
  const material = new T.MeshBasicMaterial({ map, alphaTest: 0.42 })
  return (parent, { sample }, a, b, { start, end, x, width }, tiles) => {
    const repeats = Math.round((end - start) / 8)
    const arrows = grid(tiles * 3, 6, (u, v) => {
      const s = mix(Math.max(a, start), Math.min(b, end), v)
      return [
        world(s, x + width * (u - 0.5), sample(s).y + 0.59),
        null,
        [u * tiles, ((s - start) / (end - start)) * repeats],
      ]
    })
    const cue = mesh(parent, arrows, material)
    cue.castShadow = cue.receiveShadow = false
  }
}

export async function farmTrack(scene, assets, section) {
  const { boost } = raceway()
  const tipArrows = speedArrows()
  const trim = timberwork()
  const panels = []
  const surfaces = {
    soil: earth('soil'),
    grass: earth('grass'),
    sticky: earth('sticky'),
    milk: earth('milk'),
    wood: planks(),
  }
  const shoulderMap = texture(
    512,
    (g, w) => {
      const seed = random(991)
      g.fillStyle = '#fffcfb'
      g.fillRect(0, 0, w, w)
      for (let i = 0; i < 3200; i++) {
        const x = seed() * w,
          y = seed() * w
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x + seed() * 9 - 4.5, y + seed() * 19 - 9.5)
        g.strokeStyle = i % 3 ? '#71383d57' : '#79952166'
        g.lineWidth = 1 + seed() ** 2 * 4
        g.stroke()
      }
    },
    true,
  )
  const shoulder = paint(0xffffff, 0.87, {
    vertexColors: true,
    map: shoulderMap,
    bumpMap: shoulderMap,
    bumpScale: 0.061,
  })
  const check = paint(0xffffff, 0.66, {
    map: texture(
      128,
      (ctx, n) => {
        for (let i = 0; i < 2; i++)
          for (let j = 0; j < 2; j++) {
            ctx.fillStyle = i === j ? '#fff2b1' : '#b33143'
            ctx.fillRect((i * n) / 2, (j * n) / 2, n / 2, n / 2)
          }
      },
      true,
    ),
  })
  for (const road of ROADS) {
    const { start, end, surface, sample } = road
    const route = routeFor(road)
    const wet = surface === 'sticky' || surface === 'milk'
    const wood = surface === 'wood'
    const fork = FORKS.find((f) => start >= f.start && end <= f.end)
    const fade = (s) => (fork ? smooth(Math.min(s - fork.start, fork.end - s), 0, 57) : 1)
    for (let a = start; a < end; a += 100) {
      const b = Math.min(a + 100, end)
      const patch = group(scene)
      section(patch, a, b)
      panels.push({ patch, a, b })
      // Share all stations between the road and shoulders. Pin each crest
      // exactly at its takeoff point, with extra samples under the boards.
      const stations = (from, to) => {
        const n = Math.ceil((to - from) * 0.84)
        const points = new Set(Array.from({ length: n + 1 }, (_, i) => mix(from, to, i / n)))
        for (const { lip, side } of RAMPS)
          if (side === route && lip >= from - 0.5 && lip <= to + 5)
            for (let s = lip - 5; s <= lip + 0.5; s += 0.25) if (s > from && s < to) points.add(s)
        return [...points].sort((a, b) => a - b)
      }
      const rows = stations(a, b)
      const base = (from, to, key) => {
        const along = from === a && to === b ? rows : stations(from, to)
        mesh(
          patch,
          grid(route ? 5 : road.wide ? 16 : 7, along.length - 1, (u, v, j, i) => {
            const s = along[i]
            const { left, right, y } = sample(s)
            const x = mix(left, right, u)
            const c = color(0xffffff).multiplyScalar(
              wood ? 1 : 0.956 + 0.053 * Math.cos(s * 0.84 + x * 0.6) + 0.032 * Math.sin(x * 3.5 - s * 0.77),
            )
            // Repeat across widened ground at the same physical grain width.
            if (road.wide) c.lerp(color(0xffcc61), smooth(Math.min(s - 2300, 2850 - s), 0, 36) * 0.44)
            return [world(s, x, y, route), c, [road.wide ? x / 20 + 0.5 : u, s / (wood ? 12 : 16)]]
          }),
          surfaces[key],
        )
      }
      if (wet) {
        // Continue both neighboring materials underneath the puddle. This
        // hides the change from turf to soil under the opaque liquid.
        const before = ROADS.find((r) => routeFor(r) === route && r.end === start)?.surface ?? 'soil'
        const after = ROADS.find((r) => routeFor(r) === route && r.start === end)?.surface ?? 'soil'
        if (before === after) base(a, b, before)
        else {
          base(a, (a + b) * 0.5, before)
          base((a + b) * 0.5, b, after)
        }
        spill(patch, road, surfaces[surface])
      } else base(a, b, surface)
      if (wood && a > 3000) bridge(patch, road, a, b, trim)
      for (let f = a; f < b; f += 25) dairyFence(patch, road, f, Math.min(f + 25, b), trim)
      for (const d of [-1, 1]) {
        if (wood && a > 3000) continue
        mesh(
          patch,
          grid(
            5,
            rows.length - 1,
            (u, v, j, i) => {
              const s = rows[i]
              const { left, right, y: h } = sample(s)
              const w = d === -route ? fade(s) : 1
              const k = Math.min(1, u * 1.5)
              const lip =
                (0.72 +
                  0.18 * Math.sin(s * 3.41 + d) +
                  0.22 * Math.sin(0.53 * s + d) +
                  0.11 * Math.sin(1.94 * s + d * 4.1)) *
                w
              const runoff = smooth(u, 0.67, 1)
              const x = (d < 0 ? left : right) + d * (mix(-lip, 1.91 * w, k) + (1.85 + h * 0.86) * w * runoff)
              const y = w * (0.107 + 0.084 * Math.sin(s * 1.32)) * Math.sin(k * Math.PI) - 0.042
              const c = color(wood ? 0xb87234 : u < 0.72 ? 0x60b834 : 0x7d941e).lerp(
                color(wood ? 0xffdb68 : u < 0.72 ? 0xc2dc37 : 0xb5c830),
                0.46 +
                  0.144 * Math.sin(0.88 * s + j * 1.41) +
                  0.073 * Math.cos(s * 4.63 - j * 0.71) +
                  0.106 * Math.sin(0.267 * s + d),
              )
              const p = world(s, x, y + h, route)
              if (runoff > 0) p.y = mix(p.y, (assets.elevation(p.x, p.z) ?? p.y - 2) - 0.24, runoff)
              return [p, c, [u, s / 5.5]]
            },
            d < 0,
          ),
          shoulder,
        )
      }
      const raised = wet ? (s) => ({ ...sample(s), y: 0.096 }) : sample
      for (const strip of BOOSTS) {
        if (strip.start >= b || strip.end <= a) continue
        // Tile the artwork on the field-wide accelerator. Each repeat
        // follows the bank with the same physical pitch as the narrow pads.
        const tiles = road.wide ? Math.ceil(strip.width / 9) : 1
        if (road.wide) tipArrows(patch, road, a, b, strip, tiles)
        const pad = boost(
          patch,
          { ...road, sample: raised, start: a, end: b },
          strip.start,
          strip.end,
          strip.x,
          strip.width,
        )
        if (pad && tiles > 1) {
          const uv = pad.geometry.attributes.uv
          for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * tiles)
        }
      }
      for (const s of [...CHECKPOINTS, LENGTH])
        if (s >= a && s < b) {
          const { left, right } = sample(s)
          mesh(
            patch,
            grid(12, 4, (u, v) => [
              world(s + (v - 0.5) * 1.35, mix(left, right, u), sample(s + (v - 0.5) * 1.35).y + 0.025, route),
              null,
              [u * (road.wide ? Math.round((right - left) * 0.75) : 15), v],
            ]),
            check,
          )
        }
    }
  }
  takeoffs(scene, section, surfaces.wood)
  const pond = lilyPond(scene, assets, section)
  const yard = chickenYard(scene, assets)
  const [updateCrops, updateTractor] = await Promise.all([crops(scene, assets), tractor(scene, assets)])
  return (run, t, distance, camera) => {
    pond.visible = run.s > 3100 - Math.min(distance, 185) && run.s < 3450
    for (const { patch, a, b } of panels)
      patch.visible = run.s > a - Math.min(distance, 304) && run.s < b + 53
    for (const { model, center, near, far } of trim.fences) {
      const d = center.distanceTo(camera.position) / camera.userData.graphics.track
      model.visible = d < (far ? 194 : 30)
      if (!model.visible) continue
      model.geometry = d < 30 ? near : far
      model.castShadow = d < 75
    }
    yard(run, camera)
    updateCrops(run, distance, t, camera)
    updateTractor(run, t, camera)
  }
}
