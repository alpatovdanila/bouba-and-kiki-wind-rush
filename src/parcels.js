import * as T from 'three/webgpu'
import { loadModel } from './models.js'
import { finishMaterial } from './paintwork.js'
import { vec, random } from './forms.js'
import { bedroom, winter } from './level.js'

export async function loadParcels() {
  if (bedroom) return
  const { scene } = await loadModel('parcels.glb')
  const models = []
  const material = finishMaterial(winter ? 'paper' : 'wood', true, true)
  const prefix = winter ? 'Gift' : 'Crate'
  scene.traverse((m) => {
    if (m.isMesh && m.name.startsWith(prefix)) models.push({ geometry: m.geometry, material })
  })
  if (!models.length) throw Error('Missing ' + prefix + ' meshes in parcels.glb')
  return models
}

// Build the stack from the floor up. Every tier fits the collision span,
// with staggered seams, heavier bottom boxes and an uneven skyline.
export function packWall(parent, o, models, walls, lod) {
  const rand = random((o.s * 51337 + o.x * 117 + 61481) | 0)
  const tiers = Math.max(1, Math.round(o.height / 1.18))
  const sets = models.map(() => [])
  let y = 0,
    previous = -1
  for (let tier = 0; tier < tiers; tier++) {
    const top = tier === tiers - 1
    const h = ((o.height - y) / (tiers - tier)) * (top ? 1 : 0.9 + 0.2 * rand())
    const average = bedroom ? 1.31 : tier === 0 ? 1.69 : 1.41
    const columns = Math.max(1, Math.round(o.width / average + rand() * 0.65 - 0.32))
    const weights = Array.from({ length: columns }, () => 1 + (rand() - 0.5) * (bedroom ? 0.34 : 0.68))
    const unit = o.width / weights.reduce((a, b) => a + b)
    let x = -o.width / 2
    for (const weight of weights) {
      const w = weight * unit
      const height = h * (top ? 0.81 + rand() * 0.37 : 1)
      const model = (previous + 1 + Math.floor(rand() * (models.length - 1))) % models.length
      previous = model
      sets[model].push({
        initial: vec(x + w * 0.5, y + height * 0.5 - 0.005, (rand() - 0.5) * 0.24),
        scale: vec(w - 0.025, height, 1.04 + rand() * 0.25),
        yaw: (rand() - 0.5) * 0.17,
        roll: (rand() - 0.5) * (top ? 0.066 : 0.018),
        tint: new T.Color().setScalar(0.84 + 0.23 * rand()),
        scatter: rand() - 0.5,
        lift: 0.48 + 0.4 * rand(),
        spin: rand() * 1.7 - 0.85,
      })
      x += w
    }
    y += h
  }
  sets.forEach((boxes, i) => {
    if (!boxes.length) return
    // Share vertex data but keep per-stack grain scales with its instances.
    const model = models[i]
    const { geometry, material } = model
    model.userData ??= {}
    const proxy = (model.userData.proxy ??= bakeParcel(geometry))
    const geo = new T.BufferGeometry()
    const near = lod(geometry, bedroom ? 0.62 : winter ? 0.38 : 0.282)
    geo.setIndex(near.index)
    for (const [name, attribute] of Object.entries(geometry.attributes)) geo.setAttribute(name, attribute)
    geo.setAttribute(
      'parcelScale',
      new T.InstancedBufferAttribute(new Float32Array(boxes.flatMap((box) => box.scale.toArray())), 3),
    )
    const pieces = new T.InstancedMesh(geo, material, boxes.length)
    pieces.castShadow = pieces.receiveShadow = true
    pieces.frustumCulled = true
    boxes.forEach(({ tint }, j) => pieces.setColorAt(j, tint))
    parent.add(pieces)
    walls.push({ boxes, pieces, o, near: geo, material, proxy })
  })
}

// Bake the six views of a painted model once, sharing them across every
// wall. Even a box a few pixels wide keeps its ribbon, label and colours.
// This avoids simplifying small decorations into disconnected triangles.
export function bakeParcel(geometry) {
  const size = 96,
    stride = size + 4,
    width = stride * 3,
    height = stride * 2
  const pixels = new Uint8Array(width * height * 4)
  const zbuffer = new Float32Array(width * height).fill(-Infinity)
  const proxy = new T.BoxGeometry(1, 1, 0.84)
  const { position: p, color: c } = geometry.attributes,
    index = geometry.index?.array
  const color = new T.Color()
  const corners = [new T.Vector3(), new T.Vector3(), new T.Vector3()]
  const colors = corners.map(() => new T.Color())
  // BoxGeometry face order. u and v describe the in-plane directions
  // with the camera looking along the negative face normal.
  const sides = [
    [-3, 2, 1],
    [3, 2, -1],
    [1, -3, 2],
    [1, 3, -2],
    [1, 2, 3],
    [-1, 2, -3],
  ]
  const coord = (i, k) => (p.getComponent(i, Math.abs(k) - 1) * Math.sign(k)) / (Math.abs(k) === 3 ? 0.84 : 1)
  for (const [side, [u, v, w]] of sides.entries()) {
    const x0 = (side % 3) * stride + 2,
      y0 = Math.floor(side / 3) * stride + 2
    const uv = proxy.attributes.uv
    for (let i = side * 4; i < side * 4 + 4; i++)
      uv.setXY(i, (x0 + uv.getX(i) * size) / width, (y0 + uv.getY(i) * size) / height)
    for (let i = 0; i < (index?.length ?? p.count); i += 3) {
      for (let j = 0; j < 3; j++) {
        const vi = index ? index[i + j] : i + j
        corners[j].set((0.5 + coord(vi, u)) * size - 0.5, (0.5 + coord(vi, v)) * size - 0.5, coord(vi, w))
        colors[j].fromBufferAttribute(c, vi)
      }
      const [a, b, d] = corners
      const bx = b.x - a.x,
        by = b.y - a.y,
        dx = d.x - a.x,
        dy = d.y - a.y
      const area = bx * dy - by * dx
      if (area <= 0.00001) continue
      const x1 = Math.max(0, Math.ceil(Math.min(a.x, b.x, d.x))),
        x2 = Math.min(size - 1, Math.floor(Math.max(a.x, b.x, d.x)))
      const y1 = Math.max(0, Math.ceil(Math.min(a.y, b.y, d.y))),
        y2 = Math.min(size - 1, Math.floor(Math.max(a.y, b.y, d.y)))
      for (let y = y1; y <= y2; y++)
        for (let x = x1; x <= x2; x++) {
          const t = ((x - a.x) * dy - (y - a.y) * dx) / area
          const l = (bx * (y - a.y) - by * (x - a.x)) / area
          const r = 1 - t - l
          if (Math.min(t, l, r) < -1e-5) continue
          const k = (y + y0) * width + x + x0,
            z = r * a.z + t * b.z + l * d.z
          if (z < zbuffer[k]) continue
          zbuffer[k] = z
          const [ca, cb, cc] = colors
          color.setRGB(
            r * ca.r + t * cb.r + l * cc.r,
            r * ca.g + t * cb.g + l * cc.g,
            r * ca.b + t * cb.b + l * cc.b,
          )
          color.multiplyScalar(0.72 + 0.28 * Math.min(1, z * 2)).convertLinearToSRGB()
          const j = k * 4
          pixels[j] = Math.min(255, color.r * 255)
          pixels[j + 1] = Math.min(255, color.g * 255)
          pixels[j + 2] = Math.min(255, color.b * 255)
          pixels[j + 3] = 255
        }
    }
    // Bleed the last painted texels into bevels and atlas gutters.
    const words = new Uint32Array(pixels.buffer)
    for (let axis = 0; axis < 2; axis++)
      for (let line = -2; line < size + 2; line++) {
        const origin = (y0 + (axis ? 0 : line)) * width + x0 + (axis ? line : 0),
          step = axis ? width : 1
        for (const sign of [-1, 1]) {
          let last = 0
          for (let i = -2; i < size + 2; i++) {
            const k = origin + step * (sign > 0 ? i : size - 1 - i)
            last = words[k] || last
            words[k] = last
          }
        }
      }
  }
  proxy.clearGroups()
  const map = new T.DataTexture(pixels, width, height)
  map.colorSpace = T.SRGBColorSpace
  map.magFilter = T.LinearFilter
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.needsUpdate = true
  return { geometry: proxy, material: new T.MeshStandardMaterial({ map, roughness: 0.57 }) }
}
