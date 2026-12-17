import * as T from 'three/webgpu'
import {
  attribute,
  mix as blend,
  positionGeometry,
  positionLocal,
  positionWorld,
  texture as sample,
  uv,
  vec2,
  vec3,
} from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { guarded, LENGTH } from './course.js'
import {
  basic,
  combine,
  cord,
  frame,
  grid,
  group,
  instances,
  mesh,
  paint,
  random,
  TAU,
  texture,
  vec,
  world,
} from './forms.js'

// Six embroidered branches. The same emblem marks the edge of the piste
// and the little swallowtail flags along its shoulders.
function flake(ctx, x, y, r, color) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(r, r)
  ctx.strokeStyle = color
  ctx.lineWidth = 0.106
  ctx.lineCap = 'round'
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    ctx.moveTo(0, 0)
    ctx.lineTo(0, 1)
    ctx.moveTo(-0.25, 0.76)
    ctx.lineTo(0, 0.52)
    ctx.lineTo(0.25, 0.76)
    ctx.rotate(TAU / 6)
  }
  ctx.stroke()
  ctx.restore()
}

export function piste(surface, narrow, wide) {
  const snow = surface !== 'ice'
  const packed = surface === 'grass'
  const rand = random(1997)
  const map = texture(
    1024,
    (ctx, w) => {
      const g = ctx.createLinearGradient(0, 0, w, 0)
      for (const [t, shade, powder] of [
        [0, '#4573be', '#8561c9'],
        [0.11, '#509bd4', '#b6a0e3'],
        [0.23, '#62d1e9', '#ddc5f6'],
        [0.47, '#95e3f7', '#fce5ff'],
        [0.76, '#64d5ef', '#dfc7ff'],
        [0.91, '#57a4dc', '#b6a0e3'],
        [1, '#3f6db2', '#8561c9'],
      ])
        g.addColorStop(
          t,
          packed ? new T.Color(shade).lerp(new T.Color('#f7f8ff'), 0.66).getStyle() : snow ? powder : shade,
        )
      ctx.fillStyle = wide ? '#6acced' : g
      ctx.fillRect(0, 0, w, w)
      ctx.lineCap = 'round'
      if (snow) {
        // Groomed ridges and a pair of curving runner tracks.
        for (let x = 0; x < w; x += narrow ? 12 : 7) {
          ctx.fillStyle = '#795ca619'
          ctx.fillRect(x, 0, 3, w)
          ctx.fillStyle = '#ffffff88'
          ctx.fillRect(x + 3, 0, 2, w)
        }
      } else {
        // Long facets of refracted skylight, seamless across patch borders.
        for (let i = 0; i < 28; i++) {
          const x = rand() * (wide ? 1 : 1.8) * w
          const dx = 4 + rand() ** 3 * 174
          for (const start of wide ? [x, x + w] : [x])
            for (const shift of [0, w]) {
              ctx.beginPath()
              ctx.moveTo(start, -w + shift)
              ctx.lineTo(start - w / 2 + dx, shift)
              ctx.lineTo(start - w, w + shift)
              ctx.lineTo(start - w / 2 - dx * 0.3, shift)
              ctx.fillStyle = wide ? '#edffff15' : '#edffff19'
              ctx.fill()
            }
        }
      }
      for (let i = 0; i < (packed ? 0 : snow ? 2 : 12); i++) {
        const x = snow ? 442 + i * 87 : rand() * w
        const t = snow ? 0 : rand() * TAU
        ctx.beginPath()
        const swing = snow ? 100 : 67
        for (const start of wide ? [x - w, x, x + w] : [x]) {
          ctx.moveTo(start + Math.sin(t) * swing, 0)
          for (let y = 4; y <= w; y += 4) ctx.lineTo(start + Math.sin((y / w) * TAU + t) * swing, y)
        }
        ctx.lineWidth = snow ? 24 : rand() * 4
        ctx.strokeStyle = snow ? '#8544af63' : wide ? '#f7ffff23' : '#f7ffff3a'
        ctx.stroke()
        if (snow) {
          ctx.lineWidth = 16
          ctx.strokeStyle = '#ffffff77'
          ctx.stroke()
        }
      }
      // Frozen bubbles accumulate near the rim. Mild mottling gives the
      // clearcoat some texture even when the horizon isn't reflected in it.
      for (let i = 0; i < 5100; i++) {
        const x = rand() * w,
          y = rand() * w
        const r = 0.7 + rand() ** 6 * (wide ? 5.2 : 2 + 23 * Math.abs(x / w - 0.5))
        const ry = r * (narrow ? 1 : 1.45)
        ctx.fillStyle = rand() < 0.28 ? '#4171c127' : wide ? '#ffffff35' : '#ffffff45'
        const wrapped = wide && (x < r || x > w - r)
        for (const cx of wrapped ? [x, x < r ? x + w : x - w] : [x]) {
          ctx.beginPath()
          ctx.ellipse(cx, y, r, ry, 0, 0, TAU)
          ctx.fill()
          if (y < ry || y > w - ry) {
            ctx.beginPath()
            ctx.ellipse(cx, y < ry ? y + w : y - w, r, ry, 0, 0, TAU)
            ctx.fill()
          }
        }
      }
      if (wide) return
      for (const d of [-1, 1]) {
        const x = d < 0 ? 111 : w - 111
        const dx = narrow ? 42 : 29
        for (let y = -128; y < w; y += 256) {
          flake(ctx, x, y, dx, snow ? '#987ecdbb' : '#f6ffffc6')
          ctx.beginPath()
          ctx.moveTo(x, y + 56)
          ctx.lineTo(x, y + 200)
          ctx.lineWidth = 5
          ctx.strokeStyle = snow ? '#8569c385' : '#ffffff92'
          ctx.stroke()
        }
      }
    },
    true,
  )
  if (snow) return paint(0xffffff, 0.89, { map, bumpMap: map, bumpScale: 0.034, vertexColors: true })
  const ice = {
    map,
    roughness: 0.22,
    metalness: 0.11,
    clearcoat: 0.41,
    clearcoatRoughness: 0.18,
    vertexColors: true,
    bumpMap: map,
    bumpScale: 0.014,
  }
  if (!wide) return new T.MeshPhysicalMaterial(ice)
  // The big runs expand to four times their entry width. Tile the ice in
  // metres and sample a separate four-metre strip from each rail so that
  // the snowflakes never stretch or repeat down the middle of the field.
  const edge = texture(
    512,
    (ctx, w) => {
      const gradient = ctx.createLinearGradient(0, 0, w, 0)
      gradient.addColorStop(0, '#2948a6e8')
      gradient.addColorStop(0.55, '#2288ce84')
      gradient.addColorStop(1, '#359ce900')
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, w, w)
      ctx.scale(1.925, 1)
      for (let y = -64; y < w; y += 128) {
        flake(ctx, 112, y, 35, '#f4ffffeb')
        ctx.fillStyle = '#e3ffffb9'
        ctx.fillRect(110, y + 46, 4, 36)
      }
    },
    true,
  )
  edge.wrapS = T.ClampToEdgeWrapping
  const margin = attribute('edgeDistance', 'float')
  const print = sample(edge, vec2(margin.div(4), uv().y))
  const mat = new T.MeshPhysicalNodeMaterial(ice)
  // Two overlapping scales of trapped air keep the central ice from
  // forming obvious repeating lines across a sixty-four-metre expanse.
  const deep = sample(map, uv().mul(vec2(0.67, 0.53)).add(vec2(0.15, 0.43)))
  const surfaceColor = blend(sample(map).rgb, deep.rgb, 0.28)
  mat.colorNode = blend(surfaceColor, print.rgb, print.a)
  return mat
}

function turned(profile, n = 6) {
  return grid(n, profile.length - 1, (u, v, j, i) => {
    const [y, r, c] = profile[i]
    return [vec(Math.sin(TAU * u) * r, y, Math.cos(TAU * u) * r), new T.Color(c), [0, 0]]
  })
}

export function alpineModels(breeze) {
  const gold = '#ffbb38',
    cream = '#fff6db',
    red = '#ee1638'
  const body = turned([
    [-0.26, 0.21, red],
    [0.36, 0.2, red],
    [0.44, 0.18, gold],
    [0.51, 0.097, gold],
    [0.55, 0.092, red],
    [0.87, 0.092, red],
    [0.88, 0.09, cream],
    [1.22, 0.09, cream],
    [1.23, 0.09, red],
    [1.57, 0.09, red],
    [1.58, 0.09, cream],
    [1.92, 0.09, cream],
    [1.93, 0.09, red],
    [2.8, 0.085, red],
    [2.81, 0.13, gold],
    [2.91, 0.13, gold],
    [2.94, 0.093, red],
    [3.05, 0.19, gold],
    [3.19, 0.166, '#ffdc54'],
    [3.29, 0.01, cream],
  ])
  const pennant = grid(8, 2, (u, v) => {
    const fold = u * 6.7 + 0.35 * v
    const x = 0.04 + u * (1.55 - 0.34 * (1 - 2 * Math.abs(v - 0.5)))
    const y = 1.77 + v * 0.98 + u * (0.13 * Math.sin(fold) - 0.12)
    return [vec(x, y, Math.sin(fold) * u * 0.28), new T.Color(0xffffff), [0.05 + u * 0.9, v]]
  })
  const flag = mergeGeometries([body, pennant])
  const applique = texture(256, (ctx, w) => {
    ctx.fillStyle = red
    ctx.fillRect(0, 0, w, w)
    ctx.fillStyle = cream
    for (const y of [0, w - 12]) ctx.fillRect(0, y, w, 12)
    ctx.fillStyle = gold
    for (const y of [15, w - 23]) ctx.fillRect(0, y, w, 8)
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, 10, w)
    flake(ctx, 107, 128, 84, '#ffffed')
  })
  const cloth = new T.MeshStandardNodeMaterial({
    map: applique,
    roughness: 0.41,
    vertexColors: true,
    side: T.DoubleSide,
  })
  // Pin the pole and the first fold of cloth. The tips of the flags ride
  // the same gusts as the trees, with a shorter ripple across each fold.
  const reach = positionGeometry.x.sub(0.21).max(0)
  const phase = breeze.mul(5.3).add(positionWorld.z.mul(0.4)).sub(reach.mul(4.5))
  const flap = phase.sin().mul(reach).mul(0.113)
  cloth.positionNode = positionLocal.add(vec3(flap.mul(0.32), phase.cos().mul(reach).mul(0.057), flap))
  const snow = grid(8, 4, (u, v) => {
    const a = TAU * u
    const b = (v - 0.32) * 2.31
    const r = Math.cos(b) * (1 + 0.13 * Math.sin(3 * a) + 0.056 * Math.cos(5 * a))
    const y = Math.sin(b) * (0.58 + 0.12 * r * Math.cos(2 * a))
    const c = new T.Color('#7ca1db').lerp(new T.Color('#fbfdff'), Math.min(1, v * 1.5))
    return [vec(r * Math.sin(a), y, r * Math.cos(a) * 1.52), c]
  })
  const icicles = turned(
    [
      [-1.6, 0.01, '#dcffff'],
      [-0.64, 0.125, '#7ce0ff'],
      [-0.4, 0.16, '#6ccaf2'],
      [-0.29, 0.16, '#99f3ff'],
      [-0.08, 0.2, '#c2faff'],
      [0.02, 0.1, '#eaffff'],
    ],
    7,
  )
  return {
    Pennant: [flag, cloth],
    Drift: [snow, paint(0xffffff, 0.87, { vertexColors: true })],
    Icicle: [icicles, paint(0xffffff, 0.22, { vertexColors: true })],
  }
}

export const festive = [0xff104a, 0xffc42e, 0x13ffe3, 0x7d57ff, 0xff5e2e]

// Painted fresnel and hot filament for hundreds of tiny glass lamps.
export function lamps() {
  // Only a few pixels wide at driving speed. Sample the painted highlight
  // from a radial normal so it stays smooth on this much smaller mesh.
  const geometry = new T.IcosahedronGeometry(1)
  const colors = []
  const normal = vec()
  for (let i = 0; i < geometry.attributes.normal.count; i++) {
    normal.fromBufferAttribute(geometry.attributes.position, i).normalize()
    const hotspot = Math.max(0, -0.5 * normal.x + 0.58 * normal.y + 0.64 * normal.z) ** 16
    const glow = 0.4 + (1 - normal.y ** 2) * 0.37 + 2.5 * hotspot
    colors.push(glow, glow, glow)
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return [geometry, basic(0xffffff, { vertexColors: true })]
}

export const garlands = [
  34, 232, 523, 819, 966, 1345, 1550, 2256, 2380, 2850, 3586, 4275, 4660, 4900, 5235, 5355, 5449, 5564, 5942,
  5971,
]

// Garlands share the local cross-section frame of their support posts.
export function lights(parent, s, sample) {
  const { right, y: base } = sample(s)
  const half = right + 0.86
  const scale = right > 18 ? 2.26 : 1
  const line = (x, y) => world(s, x, base + (y + 1.25) * scale, 0)
  const at = (u, dy = 0) => line(u * half, 6.45 + 1.92 * u * u + dy)
  const fir = paint(0x015960, 0.36)
  const red = paint(0xef2245, 0.38)
  const gold = paint(0xffc220, 0.25, { metalness: 0.26 })
  const rot = new T.Euler().setFromQuaternion(frame(s).rot)
  const drops = [],
    sockets = []
  for (const d of [-1, 1]) {
    cord(parent, red, [line(d * half, -1.45), line(d * half, 8.6)], 0.145 * scale, 1)
    for (const h of [-0.66, 0.8, 7.76, 8.42])
      sockets.push({ p: line(d * half, h), r: rot, scale: vec(0.22, 0.16, 0.22).multiplyScalar(scale) })
    drops.push({
      p: line(d * half, 8.8),
      r: rot,
      scale: 0.31 * scale,
      c: new T.Color(0xffb837).multiplyScalar(3),
    })
  }
  cord(
    parent,
    fir,
    [-1, -0.5, 0, 0.5, 1].map((u) => at(u)),
    0.048 * scale,
    32,
    6,
  )
  const count = scale > 1 ? 18 : 10
  for (let j = -count; j <= count; j++) {
    const u = j / (count + 1)
    sockets.push({ p: at(u, -0.095), r: rot, scale: vec(0.092, 0.17, 0.092).multiplyScalar(scale) })
    drops.push({
      p: at(u, -0.333),
      r: rot,
      scale: vec(0.157, 0.221, 0.157).multiplyScalar(scale),
      c: new T.Color(festive[(j + count + 1) % festive.length]).multiplyScalar(3.35),
    })
  }
  instances(parent, new T.CylinderGeometry(1, 1, 2, 5, 1, true), gold, sockets)
  instances(parent, ...lamps(), drops, false)
}

export function snowbank({ start, end, route, d, pos, lip, width, offset, plant, wide }) {
  const rand = random(137 + start * 26 + d)
  const facing = (s, yaw) => {
    const turn = new T.Quaternion().setFromAxisAngle(vec(0, 1, 0), yaw)
    return new T.Euler().setFromQuaternion(turn.premultiply(frame(s, route).rot))
  }
  const inside = d === -route
  for (let s = start + 0.6; s < end - 0.5; s += 1.15 + 1.45 * rand()) {
    const rail = guarded(s)
    const t = rail && !inside ? 0.74 + rand() * 0.2 : 0.34 + rand() * 0.48
    const r = (0.58 + rand() * 0.46) * (rail ? 0.73 : 1)
    plant(s, 'Drift', {
      p: pos(s, offset(s, t), lip(s, t) - 0.11),
      r: facing(s, rand() * 0.34 - 0.17),
      scale: vec((inside ? 0.38 : 0.86) * r, (inside ? 0.41 : 0.93) * r, 1.25 * r),
    })
    if (!inside && rand() > 0.58) {
      const bush = rand() > 0.32
      plant(s, bush ? 'Holly' : 'Boulder', {
        p: pos(s, rail ? 0.98 : bush ? -0.07 : 0.68, bush ? 0.19 : 0.05),
        r: rand() * TAU,
        scale: 0.49 + rand() * 0.51,
      })
    }
  }
  if (inside) return
  const poleGap = (s) =>
    (d < 0 && ((s > 1748 && s < 1781) || (s > 3657 && s < 3695))) || (d > 0 && s > 2972 && s < 3007)
  // The chase camera rides behind and outside the runner in a banked turn.
  // Leave both portraits clear even from the far rail on a narrow phone.
  const signs = [1775, 3019, 3688]
  const approach = (s) => signs.some((marker) => s > marker - 58 && s < marker + 8)
  const poles = garlands.filter((s) => s > start - 2 && s < end + 2)
  for (let s = Math.ceil((start - 4) / 22) * 22 + 4; s < end; s += 22) {
    if (s < 0 || (s < 10 && d < 0) || s > LENGTH - 8 || poleGap(s)) continue
    if (poles.some((p) => Math.abs(p - s) < 2)) continue
    poles.push(s)
    if (approach(s)) continue
    plant(s, 'Pennant', { p: pos(s, 0.5), r: facing(s, d > 0 ? 0 : Math.PI), scale: wide ? 1.45 : 0.95 })
  }
  // Keep the tall silhouettes out of the line of sight to the fork signs.
  for (let s = start + 3; s < end - 1; s += 6 + 7 * rand()) {
    if (poles.some((p) => Math.abs(p - s) < 1.8)) continue
    if (poleGap(s) || (d < 0 && s < 17) || (d > 0 && s > 3038 && s < 3062)) continue
    // Let the ski village frame the slalom and finish.
    if (s >= LENGTH - 420) break
    const tall = rand() > 0.24
    const name = tall ? (rand() > 0.45 ? 'Spruce' : 'Fir') : 'Sapling'
    const r = rand() * TAU
    const size = 0.73 + rand() * 0.5
    // Sample first so clearing a sightline keeps the rest of the forest fixed.
    if (tall && approach(s)) continue
    const crown = Math.min(size, width(s) / (name === 'Spruce' ? 1.55 : 2))
    plant(s, name, {
      p: pos(s, tall ? width(s) * 0.89 : 0.83, 0.012),
      r,
      scale: tall ? vec(crown, size, crown) : size,
    })
  }
  for (let s = start + 1; s < end - 1; s += 3.2 + 3.7 * rand())
    if (!poles.some((p) => Math.abs(p - s) < 1.15))
      plant(s, 'Sapling', { p: pos(s, 0.73, 0.09), r: rand() * TAU, scale: 0.46 + rand() * 0.39 })
}

// Anchor both sides of each gap into the actual snowfield. The landing
// apron can be wider and considerably steeper than the run-up, so each
// bent has its own cap width and individually measured vertical posts.
export function bridgeSupports(parent, road, route, lip, direction, elevation) {
  const root = group(parent)
  const cedar = paint('#8d453d'),
    pine = paint('#cb7843')
  const iron = paint('#533c57'),
    brass = paint('#ffa929')
  for (let inset = 1.65; inset < Math.min(87, road.end - road.start); inset += 21) {
    const s = lip + direction * inset
    const f = frame(s, route)
    if (Math.abs(f.bank) > 0.23) break
    const { left, right, y } = road.sample(s)
    const width = right - left
    const radius = width > 14 ? 0.68 : 0.42
    const half = width * 0.32
    const center = world(s, (left + right) / 2, y - 2.92, route)
    const lengths = [-1, 1].map((side) => {
      const p = center.clone().addScaledVector(f.right, side * half)
      return center.y - (elevation(p.x, p.z) ?? center.y) + 2.5
    })
    if (Math.max(...lengths) < 4) continue
    const bent = group(root)
    bent.position.copy(center)
    bent.rotation.y = -f.yaw
    mesh(bent, new T.BoxGeometry(width * 0.98, 1.25, 2), pine).rotation.z = -f.bank
    const step = width > 14 ? 12 : 7
    const r = radius * 0.59
    for (const d of [-1, 1]) {
      const x = d * half
      const h = Math.max(lengths[d < 0 ? 0 : 1], 3)
      const head = -x * Math.sin(f.bank)
      cord(
        bent,
        cedar,
        [
          [x, head, 0],
          [x, -h, 0],
        ],
        radius,
        1,
        6,
      )
      for (const b of [-1, 1])
        cord(
          bent,
          pine,
          [
            [x, head - 3.8, 0],
            [x + b * width * 0.145, head - 0.4, 0],
          ],
          r,
          1,
          5,
        )
      for (let depth = 1; depth < h; depth += step) {
        mesh(bent, new T.CylinderGeometry(radius * 1.15, radius * 1.15, 0.65, 6), iron, x, head - depth)
        if (depth + step > Math.min(...lengths)) continue
        cord(
          bent,
          cedar,
          [
            [x, head - depth, d * 0.21],
            [-x, -head - depth - step, d * 0.21],
          ],
          r * 0.82,
          1,
          5,
        )
      }
      mesh(bent, new T.IcosahedronGeometry(0.255), brass, x, head, direction)
    }
  }
  combine(root, true)
}
