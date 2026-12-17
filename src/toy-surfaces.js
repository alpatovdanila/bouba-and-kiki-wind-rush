import * as T from 'three/webgpu'
import { attribute, texture as sample, uv, varying, vec3, vertexColor } from 'three/tsl'
import { random, TAU, texture, vec, instances } from './forms.js'
import { tactile } from './toy-grain.js'

// The kit from Blender carries UVs scaled in model units. Repeated toys
// retain their woven and painted surfaces at different scales.
const rand = random(104)
function grain() {
  return texture(
    512,
    (g, w) => {
      g.fillStyle = '#fffbf6'
      g.fillRect(0, 0, w, w)
      for (let i = 0; i < 431; i++) {
        const y = rand() * w,
          x = rand() * w
        g.beginPath()
        for (let j = 0; j <= 32; j++) {
          const u = x + j * (4 + Math.sin(y))
          const v =
            y +
            Math.sin(((u * TAU) / w) * 3 + y * 0.015) * 3.2 +
            Math.cos(((u * TAU) / w) * 5 - y * 0.051) * 1.46
          g.lineTo(u, v)
        }
        g.lineWidth = 0.85 + rand() ** 3 * 3
        g.strokeStyle = i % 2 ? '#ffffff99' : '#73351a35'
        g.stroke()
      }
      for (const [x, y] of [
        [139, 317],
        [392, 158],
      ])
        for (let i = 0; i < 8; i++) {
          g.beginPath()
          g.ellipse(x, y, 11 + i ** 1.36 * 6, 1 + i * 0.7, 0.018, 0, TAU)
          g.strokeStyle = '#6d2c1f3a'
          g.lineWidth = 1.8
          g.stroke()
        }
    },
    true,
  )
}

function twill() {
  return texture(
    384,
    (g, w) => {
      g.fillStyle = '#d4cecb'
      g.fillRect(0, 0, w, w)
      for (let x = 0; x < w; x += 4)
        for (let y = 0; y < w; y += 4) {
          const skip = ((x + y) / 4) % 3 === 0
          g.fillStyle = rand() > 0.24 ? '#fffef7' : '#eee8e0'
          g.fillRect(x + 0.23, y + 0.23, skip ? 3.9 : 3, skip ? 3 : 3.9)
          g.fillStyle = rand() > 0.45 ? '#ffe9c855' : '#ffffff65'
          g.fillRect(x, y, skip ? 7 : 2, skip ? 2 : 7)
        }
    },
    true,
  )
}

function nap() {
  return texture(
    512,
    (g, n) => {
      g.fillStyle = '#d3c4b8'
      g.fillRect(0, 0, n, n)
      g.lineCap = 'round'
      for (let i = 0; i < 39421; i++) {
        const x = rand() * n,
          y = rand() * n
        const drift = Math.sin((TAU * (x + 3 * y)) / n) * 3.3 + Math.sin((TAU * (2 * x - y)) / n) * 2.1
        const h = 5 + rand() * 12
        g.strokeStyle = rand() > 0.39 ? '#fff7ef76' : rand() > 0.34 ? '#ab775350' : '#894a3139'
        g.lineWidth = 0.63 + rand() ** 3 * 2.42
        g.beginPath()
        g.moveTo(x, y)
        g.quadraticCurveTo(x + drift + rand() * 4 - 2, y + h * 0.51, x + drift * 0.76, y + h)
        g.stroke()
      }
    },
    true,
  )
}

function scuffs() {
  return texture(
    256,
    (g, w) => {
      g.fillStyle = '#f8f6f1'
      g.fillRect(0, 0, w, w)
      for (let i = 0; i < 16941; i++) {
        g.fillStyle = i % 2 ? '#bec9d359' : '#ffffffb9'
        g.fillRect(rand() * w, rand() * w, 0.94, 1.26)
      }
      for (let i = 0; i < 90; i++) {
        const x = rand() * w,
          y = rand() * w
        g.strokeStyle = i % 2 ? '#fff7e395' : '#b0a7a138'
        g.lineWidth = 0.81
        g.beginPath()
        g.moveTo(x, y)
        g.bezierCurveTo(x + 7, y - 1, x + 13, y + 1, x + 15 + rand() * 24, y - 6 + rand() * 10)
        g.stroke()
      }
    },
    true,
  )
}

// Short fibres along the stuffed contours catch rim light. Emit on the
// honey-coloured pieces only, leaving eyes, bow and stitching smooth.
function plush(scene, source, list) {
  const indices = source.index.array
  const { position, normal, color } = source.attributes
  const points = [],
    normals = [],
    tints = []
  const p = vec(),
    q = vec(),
    r = vec(),
    v = vec(),
    axis = vec(),
    side = vec(),
    tip = vec()
  const c = new T.Color()
  function vertex(point, width, tint) {
    points.push(point.x + side.x * width, point.y + side.y * width, point.z + side.z * width)
    normals.push(axis.x, axis.y, axis.z)
    tints.push(c.r * tint, c.g * tint, c.b * tint)
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      d = indices[i + 2]
    c.fromBufferAttribute(color, a)
    if (c.r < 0.11 || c.g < c.r * 0.117 || c.g > c.r * 0.67 || c.b > c.g * 0.64) continue
    p.fromBufferAttribute(position, a)
    q.fromBufferAttribute(position, b).sub(p)
    r.fromBufferAttribute(position, d).sub(p)
    const area = v.crossVectors(q, r).length() * 0.5
    const count = Math.floor(area * 96 + rand())
    axis.fromBufferAttribute(normal, a)
    for (let j = 0; j < count; j++) {
      const u = Math.sqrt(rand()),
        w = rand()
      v.copy(p)
        .addScaledVector(q, u * w)
        .addScaledVector(r, u * (1 - w))
      const angle = rand() * TAU
      side.set(Math.sin(angle), 0.33, Math.cos(angle)).cross(axis).normalize()
      const size = 0.012 + rand() ** 2 * 0.019
      const tint = 1.06 + rand() * 0.59
      v.addScaledVector(axis, -0.004)
      tip.copy(v).addScaledVector(axis, size)
      tip.x += size * (0.35 * Math.sin(v.x * 10 + v.y * 2) + rand() * 0.32 - 0.16)
      tip.y -= size * (0.16 + rand() * 0.59)
      vertex(v, -0.0058, tint * 0.69)
      vertex(v, 0.0058, tint * 0.79)
      vertex(tip, 0, tint)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
  const mat = new T.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.96,
    sheen: 0.62,
    sheenColor: new T.Color('#ffc493'),
    sheenRoughness: 0.71,
    side: T.DoubleSide,
  })
  const pile = instances(scene, geo, mat, list, false)
  pile.receiveShadow = true
  pile.name = 'Plush'
  return pile
}

export function toySurfaces(scene) {
  // The same mesh may be a toy on the shelf or a much larger toy beside
  // the road. Correct for each copy's scale before sampling either layer.
  const metres = varying(uv().mul(attribute('modelMetres', 'float')))
  function finish(type, tint, roughness, coat, sheen = 0, strength = 1) {
    return tactile(
      type,
      metres,
      {
        vertexColors: true,
        colorNode: tint,
        roughness,
        clearcoat: coat,
        clearcoatRoughness: 0.29,
        sheen,
        sheenColor: new T.Color('#ffd8b5'),
        sheenRoughness: 0.56,
      },
      strength,
    )
  }
  const grainTint = sample(grain(), metres.div(26)).rgb.mul(1.075)
  const fabric = sample(twill(), metres.div(17)).rgb.mul(1.14)
  const fleece = sample(nap(), metres.div(18)).rgb.mul(1.48)
  const wear = sample(scuffs(), metres.div(11)).rgb.mul(1.1)
  const wood = finish('wood', grainTint, 0.59, 0.19)
  const cloth = finish('cloth', fabric, 0.86, 0, 0.33)
  const fur = finish('pile', fleece, 0.91, 0, 0.52)
  const vinyl = finish('plastic', wear, 0.36, 0.34)
  const book = finish('cloth', fabric, 0.63, 0.18, 0, 0.76)
  const shade = tactile('cloth', metres, {
    side: T.DoubleSide,
    roughness: 0.79,
    vertexColors: true,
    colorNode: fabric,
    emissiveNode: vertexColor()
      .rgb.mul(vec3(1.79, 0.86, 0.4))
      .mul(fabric.r),
  })
  return (name, m, list) => {
    m.geometry.setAttribute(
      'modelMetres',
      new T.InstancedBufferAttribute(
        Float32Array.from(list, (p) => p.scale),
        1,
      ),
    )
    if (name === 'Teddy') {
      m.material = fur
      return plush(scene, m.geometry, list)
    } else if (name === 'Beads')
      m.material = new T.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.19,
        clearcoat: 1,
        clearcoatRoughness: 0.087,
      })
    else if (['Mattress', 'Quilt', 'Pillow'].includes(name)) m.material = cloth
    else if (name.startsWith('Book')) m.material = book
    else if (name === 'Shade') m.material = shade
    else if (['Lamp', 'Clock', 'BeachBall', 'Rocket', 'Pencils'].includes(name)) m.material = vinyl
    else m.material = wood
  }
}
