import * as T from 'three/webgpu'
import { LENGTH } from './course.js'
import { clamp, frame, grid, group, mesh, mix, paint, random, TAU, texture, vec, world } from './forms.js'

const lip = LENGTH + 12.2
const half = 7.8
const smooth = T.MathUtils.smoothstep

// A repeat of the quilt is two diamonds, with a pair of rows of thread
// either side of the pinched seam. The same coordinates drive the loft.
function quilt() {
  const grain = random(624)
  return texture(
    512,
    (ctx, w) => {
      ctx.fillStyle = '#fff6e8'
      ctx.fillRect(0, 0, w, w)
      for (let i = 0; i < 9000; i++) {
        ctx.fillStyle = grain() < 0.5 ? '#a64b3720' : '#fffdfbbb'
        ctx.fillRect(grain() * w, grain() * w, 1 + grain() * 5, 1.4)
      }
      ctx.lineCap = 'round'
      for (const d of [-1, 1])
        for (let i = -1; i <= 2; i++) {
          function seam(offset, width, tint) {
            ctx.beginPath()
            ctx.moveTo(-w, (i - d) * w + offset)
            ctx.lineTo(2 * w, (i + 2 * d) * w + offset)
            ctx.lineWidth = width
            ctx.strokeStyle = tint
            ctx.stroke()
          }
          seam(0, 9, '#a6264c36')
          seam(0, 3, '#85234442')
          ctx.setLineDash([15, (Math.SQRT2 * w) / 30 - 15])
          for (const off of [-13, 13]) {
            seam(off + 1, 4.5, '#a42a5257')
            seam(off, 3.2, '#fffbd6f0')
          }
          ctx.setLineDash([])
        }
    },
    true,
  )
}

function pennants() {
  return texture(
    1024,
    (ctx, w) => {
      const colors = ['#ea3776', '#1fcdbc', '#4051cc', '#ff763d', '#9843ca', '#0fb8d9']
      const size = w / colors.length
      ctx.scale(1, colors.length)
      for (const tone of colors) {
        ctx.fillStyle = tone
        ctx.fillRect(-1, 0, size + 2, size)
        ctx.strokeStyle = '#ffffb9d1'
        ctx.lineWidth = 2.8
        ctx.setLineDash([7, 5])
        ctx.strokeRect(7, 6, size - 14, size - 18)
        ctx.fillStyle = '#fff8c7'
        ctx.beginPath()
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5
          const r = i % 2 ? 19 : 38
          ctx.lineTo(size / 2 + r * Math.sin(a), size * 0.56 - 1.24 * r * Math.cos(a))
        }
        ctx.fill()
        ctx.translate(size, 0)
      }
    },
    true,
  )
}

function weave() {
  const yarn = texture(
    128,
    (ctx, w) => {
      ctx.fillStyle = '#555'
      ctx.fillRect(0, 0, w, w)
      for (let i = -1; i <= 16; i++)
        for (let j = -1; j <= 16; j++) {
          ctx.fillStyle = '#bbb'
          ctx.beginPath()
          ctx.ellipse(i * 8, j * 8, 5, 3.7, (i + j) % 2 ? 0 : Math.PI / 2, 0, TAU)
          ctx.fill()
        }
    },
    true,
  )
  yarn.colorSpace = T.NoColorSpace
  yarn.repeat.set(3, 3)
  return yarn
}

// Pleated badge and a rounded, five-lobed star cushion on each bolster.
function prize(parent) {
  const g = group(parent, 0, 5.13, 0.52)
  const petal = (lobes, radius, depth, peak) =>
    grid(lobes * 6, 8, (u, v) => {
      const a = TAU * u
      const r = Math.sin(v * Math.PI)
      const wave = 0.5 + 0.5 * Math.cos(lobes * a)
      const width = radius * r * (1 - peak * (1 - wave ** 1.55) * r)
      return [vec(Math.sin(a) * width, Math.cos(a) * width, depth * Math.cos(v * Math.PI))]
    })
  mesh(g, petal(12, 1.06, 0.35, 0.13), paint('#3935aa', 0.56))
  mesh(g, petal(12, 0.96, 0.36, 0.13), paint('#3ddaf0', 0.48), 0, 0, 0.1)
  mesh(
    g,
    petal(5, 0.87, 0.32, 0.42),
    new T.MeshPhysicalMaterial({
      color: 0xffc72b,
      roughness: 0.28,
      metalness: 0.21,
      clearcoat: 0.56,
      clearcoatRoughness: 0.22,
    }),
    0,
    0,
    0.38,
  )
  return g
}

export function catcher(scene) {
  const root = group(scene)
  root.position.copy(world(lip))
  root.quaternion.copy(frame(lip).rot)
  const cloth = weave()
  function plush(color, options = {}) {
    return new T.MeshPhysicalMaterial({
      color,
      roughness: 0.9,
      sheen: 0.54,
      sheenRoughness: 0.86,
      sheenColor: new T.Color('#ffdfd0'),
      bumpMap: cloth,
      bumpScale: 0.006,
      side: T.DoubleSide,
      ...options,
    })
  }
  const braid = texture(
    256,
    (ctx, w) => {
      ctx.fillStyle = '#ffbd21'
      ctx.fillRect(0, 0, w, w)
      for (let i = -1; i <= 1; i++) {
        ctx.fillStyle = '#fff1ac'
        ctx.beginPath()
        ctx.moveTo(i * w, 0)
        ctx.lineTo(i * w + 62, 0)
        ctx.lineTo((i + 1) * w + 62, w)
        ctx.lineTo((i + 1) * w, w)
        ctx.fill()
      }
    },
    true,
  )
  const piping = plush(0xffffff, { map: braid })
  const moving = []
  function stretch(geometry, material) {
    const p = geometry.attributes.position
    p.setUsage(T.DynamicDrawUsage)
    geometry.attributes.normal.setUsage(T.DynamicDrawUsage)
    moving.push({ geometry, base: p.array.slice() })
    mesh(root, geometry, material)
  }
  const height = (x) => 3.94 + 1.02 * (x / half) ** 2
  // Give the released friends a little space at the sides of the pocket.
  const curve = (x, y) =>
    0.02 - 0.045 * (y - 1.2) ** 2 - 1.18 * smooth(Math.abs(x), 1.8, 5.85) + 0.61 * (x / half) ** 14
  const berry = new T.Color('#c91d5a'),
    peach = new T.Color('#ff956b')
  stretch(
    grid(72, 24, (u, v) => {
      const x = mix(-half, half, u)
      const y = mix(-0.2, height(x), v)
      const a = u * 6,
        b = v * 2
      const loft = Math.abs(Math.sin(Math.PI * (a + b)) * Math.sin(Math.PI * (a - b))) ** 0.63
      const tint = berry.clone().lerp(peach, 0.78 * Math.sin(v * Math.PI) + 0.08)
      tint.multiplyScalar(0.78 + 0.22 * loft)
      return [vec(x, y, curve(x, y) + 0.17 * (loft - 0.58)), tint, [a, b]]
    }),
    plush(0xffffff, { map: quilt(), vertexColors: true }),
  )
  for (const top of [true, false]) {
    stretch(
      grid(
        52,
        8,
        (u, v) => {
          const x = mix(-half, half, u)
          const y = top ? height(x) : 0.055
          const radius = top ? 0.255 : 0.17
          return [
            vec(x, y + radius * Math.cos(TAU * v), curve(x, y) + 0.08 + radius * Math.sin(TAU * v)),
            null,
            [u * 16, v],
          ]
        },
        true,
      ),
      piping,
    )
  }
  stretch(
    grid(72, 5, (u, v) => {
      const x = mix(-half, half, u)
      const scallop = Math.abs(Math.sin(12 * Math.PI * u))
      const y = height(x) - 0.09 - (1 - v) * (0.53 + 0.4 * scallop ** 0.63)
      return [vec(x, y, curve(x, y) + 0.14 + 0.075 * scallop), null, [u * 2, v]]
    }),
    plush(0xffffff, { map: pennants() }),
  )
  const supports = []
  const aqua = plush(0xffffff, { vertexColors: true })
  for (const d of [-1, 1]) {
    const wing = group(root, d * 7.72, 0, -0.75)
    const bolster = grid(18, 19, (u, v) => {
      const theta = TAU * u
      const y = -0.18 + 5.67 * v
      const r = 0.66 + 0.18 * Math.cos(v * TAU) - 0.77 * smooth(v, 0.87, 1)
      const col = new T.Color('#2861cd').lerp(new T.Color('#26dccf'), Math.sin(Math.PI * v))
      return [vec(r * Math.sin(theta), y, r * Math.cos(theta)), col, [u * 2, v * 2]]
    })
    mesh(wing, bolster, aqua)
    for (const y of [0.47, 4.31]) {
      mesh(
        wing,
        grid(22, 7, (u, v) => {
          const r = (y < 1 ? 0.8 : 0.68) + 0.13 * Math.cos(TAU * v)
          return [
            vec(r * Math.sin(TAU * u), y + 0.16 * Math.sin(TAU * v), r * Math.cos(TAU * u)),
            null,
            [u * 6, v],
          ]
        }),
        piping,
      )
    }
    supports.push({ wing, d, badge: prize(wing) })
  }

  let impact = -10,
    previous = 0,
    at = 0
  return (s, x, depth, time) => {
    root.visible = s > lip - 440
    if (!root.visible) {
      impact = -10
      return
    }
    if (depth > 0.02 && previous <= 0.02 && time - impact > 1) {
      impact = time
    }
    if (depth) at = clamp(x, -5.8, 5.8)
    const age = time - impact
    const ring = age < 1.75 ? Math.exp(-age * 3.1) * Math.sin(age * 19) : 0
    for (const { wing, badge, d } of supports) {
      wing.rotation.z = -d * (0.045 + 0.008 * depth + 0.042 * ring)
      badge.rotation.z = d * (0.13 + 0.12 * ring + 0.035 * Math.sin(time * 2.9))
    }
    if (!depth && !previous && age > 1.88) return
    previous = depth
    // Pin both ends, keeping a broad contact patch around the runner. The
    // secondary ripple propagates out through the cloth after the first hit.
    for (const { geometry, base } of moving) {
      const p = geometry.attributes.position
      for (let i = 0; i < p.count; i++) {
        const j = i * 3
        const px = base[j],
          py = base[j + 1]
        const dx = px - at
        const fraction = Math.abs(dx) / (half - Math.sign(dx) * at)
        const weight = 1 - smooth(fraction, 0.08, 1)
        const reach = 1 - 0.61 * smooth(py, 2, 5.5)
        const wave = age - 0.052 * Math.abs(dx)
        const ripple = wave > 0 && age < 1.75 ? 0.23 * Math.exp(-wave * 3.3) * Math.sin(19 * wave) : 0
        p.setY(i, py - weight * (0.082 * depth + 0.15 * ring) * smooth(py, 1, 4))
        p.setZ(i, base[j + 2] - weight * (depth * reach + ripple))
      }
      p.needsUpdate = true
      geometry.computeVertexNormals()
    }
  }
}
