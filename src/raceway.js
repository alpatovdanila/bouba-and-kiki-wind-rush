import * as T from 'three/webgpu'
import { RAILS } from './course.js'
import { LOOP } from './path.js'
import { winter } from './level.js'
import { festive, lamps } from './alpine.js'
import { grid, paint, mesh, texture, world, mix, TAU, instances, vec, frame } from './forms.js'

function lacquer(color, options) {
  return new T.MeshPhysicalMaterial({
    color,
    roughness: 0.29,
    clearcoat: 0.58,
    clearcoatRoughness: 0.2,
    side: T.DoubleSide,
    ...options,
  })
}

// Enamel bumpers mark the spans that have physical side contacts. Stripes
// and reflectors follow distance along the curve, including the inversion.
export function raceway() {
  const stripe = texture(
    256,
    (ctx, w) => {
      ctx.fillStyle = winter ? '#e7103a' : '#ff4756'
      ctx.fillRect(0, 0, w, w)
      ctx.fillStyle = '#fff9dc'
      for (const y of [-256, 0, 256]) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(256, y + 52)
        ctx.lineTo(256, y + 165)
        ctx.lineTo(0, y + 113)
        ctx.fill()
        if (winter) {
          ctx.beginPath()
          ctx.strokeStyle = '#00877a'
          ctx.lineWidth = 37
          ctx.moveTo(0, y + 56)
          ctx.lineTo(256, y + 108)
          ctx.stroke()
        }
      }
      const shine = ctx.createLinearGradient(0, 0, w, 0)
      for (const [t, c] of [
        [0, '#9a314c88'],
        [0.18, '#ffe4b600'],
        [0.25, '#fff9ee81'],
        [0.3, '#fff9ee20'],
        [0.64, '#ffb68f00'],
        [1, '#6d245a9e'],
      ])
        shine.addColorStop(t, c)
      ctx.fillStyle = shine
      ctx.fillRect(0, 0, w, w)
    },
    true,
  )
  // Warm ground and cold sky reflections wrapped around the metal tubing.
  // Keep the horizon in the profile when the rail goes through the loop.
  const gilt = texture(
    128,
    (ctx, w) => {
      const g = ctx.createLinearGradient(0, 0, w, 0)
      for (const [t, c] of [
        [0, '#fd9e23'],
        [0.14, '#ffdd56'],
        [0.2, '#fff3a7'],
        [0.23, '#ffd63b'],
        [0.36, '#ffae12'],
        [0.44, '#fff3bf'],
        [0.46, '#ffda54'],
        [0.5, '#ffc01b'],
        [0.53, '#b84b22'],
        [0.7, '#ec831b'],
        [0.84, '#ffc152'],
        [1, '#fd9e23'],
      ])
        g.addColorStop(t, c)
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, w)
      ctx.fillStyle = '#71302977'
      ctx.fillRect(0, 0, w, 2)
      ctx.fillStyle = '#ffffb9d8'
      ctx.fillRect(0, 2, w, 1)
    },
    true,
  )
  const vinyl = lacquer(0xffffff, { map: stripe })
  const trim = lacquer(0xffffff, { map: gilt, roughness: 0.24, metalness: 0.34 })
  const navy = paint(0x235186, 0.38, { metalness: 0.22, side: T.DoubleSide })
  const turquoise = lacquer(0x23dbd8, { emissive: 0x00727e })
  const [bulb, light] = winter
    ? lamps()
    : [
        new T.IcosahedronGeometry(1, 0),
        paint(0xfff8ba, 0.16, { emissive: 0xff9f22, emissiveIntensity: 1.55 }),
      ]
  const tread = (single) =>
    texture(
      1024,
      (ctx, w) => {
        const g = ctx.createLinearGradient(0, 0, w, 0)
        for (const d of [0, 1])
          for (const [t, c] of [
            [0, '#81285a'],
            [0.065, '#f03763'],
            [0.17, '#ff6944'],
            [0.48, '#ec474d'],
          ])
            g.addColorStop(d ? 1 - t : t, c)
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, w)
        for (let i = 0; i < 32; i++)
          for (let j = 0; j < 32; j++) {
            // Recessed dimples with a bright lower lip in the moulded tread.
            const x = 16 + i * 32,
              y = 16 + j * 32
            for (const [dy, color] of [
              [2, '#ffbf873a'],
              [0, '#64094442'],
            ]) {
              ctx.fillStyle = color
              ctx.beginPath()
              ctx.ellipse(x, y + dy, 5.2, 8, 0, 0, TAU)
              ctx.fill()
            }
          }
        for (const x of [22, 62, 962, 1002]) {
          const outer = x === 22 || x === 1002
          ctx.fillStyle = '#94205080'
          ctx.fillRect(x - 12, 0, 24, w)
          ctx.fillStyle = outer ? '#ffcd15' : '#ffeebc'
          ctx.fillRect(x - 9, 0, 18, w)
          ctx.fillStyle = '#ffffe6bb'
          ctx.fillRect(x - 8, 0, 4, w)
          for (let y = 0; y < w; y += 32) {
            ctx.fillStyle = outer ? '#a856253d' : '#ab482943'
            ctx.fillRect(x - 9, y, 18, 3)
          }
        }
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        for (const x of single ? [512] : [225, 512, 799]) {
          const half = single ? 267 : 84
          const rise = single ? 167 : 120
          for (const y of single ? [204, 417, 630] : [318, 460]) {
            for (const [dy, width, tone] of [
              [6, 74, '#ad18387d'],
              [4, 55, '#e0782f'],
              [-2, 54, '#fff8c9'],
              [1, 49, '#ffcf74'],
              [0, 35, '#ffd880'],
            ]) {
              ctx.lineWidth = width
              ctx.strokeStyle = tone
              ctx.beginPath()
              ctx.moveTo(x - half, y + dy + rise)
              ctx.lineTo(x, y + dy)
              ctx.lineTo(x + half, y + dy + rise)
              ctx.stroke()
            }
          }
        }
        ctx.fillStyle = '#710e382b'
        ctx.fillRect(0, 0, w, 9)
        ctx.fillStyle = '#fffed53d'
        ctx.fillRect(0, 9, w, 5)
      },
      true,
    )
  function turboMaterial(single) {
    const map = tread(single)
    return paint(0xffffff, 0.43, {
      map,
      emissive: 0x590021,
      emissiveIntensity: 0.3,
      bumpMap: map,
      bumpScale: 0.048,
    })
  }
  const loopMat = turboMaterial(false)
  let laneMat
  // Clip strips to each patch, while keeping continuous UVs over joins.
  function boost(parent, road, start, end, x, width) {
    const a = Math.max(start, road.start),
      b = Math.min(end, road.end)
    const center = typeof x === 'function' ? x : () => x
    const mid = (a + b) / 2
    const { left, right } = road.sample(mid)
    if (b <= a || center(mid) < left || center(mid) > right) return
    const route = road.id[0] === 'L' ? -1 : road.id[0] === 'R' ? 1 : 0
    const repeats = Math.max(1, Math.round((end - start) / 7.7))
    const strip = grid(4, Math.ceil((b - a) * 1.6), (u, v) => {
      const s = mix(a, b, v)
      const { left, right, y } = road.sample(s)
      const q = T.MathUtils.clamp(center(s) + width * (u - 0.5), left, right)
      return [world(s, q, y + 0.037, route), null, [u, ((s - start) / (end - start)) * repeats]]
    })
    return mesh(parent, strip, width <= 6 ? (laneMat ??= turboMaterial(true)) : loopMat)
  }
  function dress(patch, road, route) {
    if (road.ribbon) return null
    const { start, end, sample } = road
    const loop = !winter && start >= LOOP.boost && end <= LOOP.end
    const bulbs = []
    // A solid underside prevents the sky showing through the upper deck.
    const bridge = winter || (start < 982 && end > 860) || (start < 1726 && end > 1566)
    if (loop || bridge) {
      const n = Math.ceil((end - start) * (loop ? 0.78 : 0.32))
      const underside = grid(
        4,
        n,
        (u, v) => {
          const s = mix(start, end, v)
          const { left, right, y } = sample(s)
          const a = road.id[0] === 'R' ? 0.035 : 1.45
          const b = road.id[0] === 'L' ? 0.035 : 1.45
          const drop = loop ? 0.84 : 2.45
          return [
            world(
              s,
              mix(left - (loop ? 0.36 : a), right + (loop ? 0.36 : b), u),
              y - drop - 0.29 * Math.sin(Math.PI * u),
              route,
            ),
          ]
        },
        true,
      )
      mesh(patch, underside, navy)
    }
    for (const [low, high] of RAILS) {
      const a = Math.max(low, start),
        b = Math.min(high, end)
      if (b <= a) continue
      for (const d of [-1, 1]) {
        const inner = road.id.startsWith(d < 0 ? 'R' : 'L')
        const rail = (s, x, y) => {
          const { left, right, y: base } = sample(s)
          return world(s, (d === 1 ? right : left) + d * x, base + y, route)
        }
        const solid = (s) => {
          const { left, right } = sample(s)
          return !inner || road.innerGuard || Math.abs(d === 1 ? right : left) > 1.49
        }
        let from = a,
          to = b
        while (from < to && !solid(from)) from += 0.125
        while (to > from && !solid(to)) to -= 0.125
        if (to - from < 0.2) continue
        const span = to - from
        const sweep = (n, profile, mat) => {
          const g = grid(
            n,
            Math.ceil(span * (loop ? 0.75 : 0.46)),
            (u, v) => {
              const s = mix(from, to, v)
              const [x, y] = profile(u)
              return [rail(s, x, y), null, [u, s / (winter ? 2.7 : 4)]]
            },
            d < 0,
          )
          mesh(patch, g, mat)
        }
        const tube = (x, y, r, mat) =>
          sweep(6, (u) => [x + r * Math.cos(TAU * u), y - r * Math.sin(TAU * u)], mat)
        if (loop) {
          sweep(4, (u) => [0.075 + Math.sin(Math.PI * u) * 0.46, 0.4 - 1.42 * u], navy)
          tube(0.23, -0.65, 0.21, trim)
          tube(0.2, -0.06, 0.29, turquoise)
          tube(0.19, 0.62, 0.22, trim)
        } else {
          sweep(3, (u) => [0.19 - 0.21 * Math.sin(Math.PI * u), 0.58 - 0.64 * u], vinyl)
          tube(0.11, 0.61, 0.087, trim)
        }
        const first = road.wide ? low + 0.42 + Math.ceil((from - low - 0.42) / 2.67) * 2.67 : from + 0.42
        for (let s = first; s < to; s += winter ? 2.67 : loop ? 1.95 : 4.15) {
          const p = rail(s, 0.15, loop || winter ? 0.82 : 0.7)
          const r = new T.Euler().setFromQuaternion(frame(s, route).rot)
          if (winter) {
            const c = new T.Color(festive[bulbs.length % festive.length]).multiplyScalar(3.2)
            bulbs.push({ p, r, c, scale: vec(0.157, 0.204, 0.157) })
          } else bulbs.push({ p, r, scale: loop ? vec(0.14, 0.16, 0.34) : vec(0.116, 0.076, 0.24) })
        }
      }
    }
    const bulbsMesh = instances(patch, bulb, light, bulbs, false)
    if (bulbsMesh) bulbsMesh.userData.reflectors = true
    return loop ? loopMat : null
  }
  return { dress, boost }
}
