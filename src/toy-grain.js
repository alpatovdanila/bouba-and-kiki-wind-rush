import * as T from 'three/webgpu'
import { bitangentView, materialColor, normalView, tangentView, texture } from 'three/tsl'
import { random, TAU } from './forms.js'

// Each 4 m tile resolves 128 texels per track metre. A single filtered
// lookup gives two surface slopes, roughness and pigment. The illustrated
// prints and moulding details remain independent of this physical scale.
const span = 4
const size = span * 128
const tiles = new Map()
function tile(kind) {
  if (tiles.has(kind)) return tiles.get(kind)
  const rand = random(1732)
  const mask = size - 1
  const noise = Float32Array.from({ length: size * size }, () => rand() - 0.5)
  const at = (x, y) => (y & mask) * size + (x & mask)
  // These wavelengths divide the tile evenly, so the marks wrap at all
  // scales, including where a highlight grazes the edge of a repeat.
  function field(x, y, w, h = w) {
    const u = Math.floor(x / w) * w,
      v = Math.floor(y / h) * h
    const a = (x - u) / w,
      b = (y - v) / h
    return (
      (1 - b) * ((1 - a) * noise[at(u, v)] + a * noise[at(u + w, v)]) +
      b * ((1 - a) * noise[at(u, v + h)] + a * noise[at(u + w, v + h)])
    )
  }
  const z = new Float32Array(noise.length)
  const data = new Uint8ClampedArray(noise.length * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = at(x, y)
      const dots = noise[i],
        mottling = field(x, y, 4),
        patches = field(x, y, 32)
      let grain
      if (kind === 'cloth') {
        const cross = (x >> 3) + (y >> 3)
        const thread = (cross & 1 ? x : y) + 0.5
        grain = -0.37 * Math.cos((TAU * thread) / 8) + 0.36 * dots + 0.34 * field(x, y, 8)
      } else if (kind === 'wood') {
        const offset = y + 3.2 * field(x, y, 64, 32)
        grain = field(x, offset, 64, 4) + 0.38 * field(x, offset, 16, 2) + 0.21 * dots
      } else if (kind === 'pile') {
        const offset = x + 3.7 * field(x, y, 32)
        grain = field(offset, y, 2, 16) + 0.79 * field(offset, y, 4, 32) + 0.41 * dots
      } else {
        // Moulded plastic has shallow, irregular dimples under the gloss.
        grain = field(x, y, 2) + 0.44 * dots + 0.41 * mottling
      }
      z[i] = grain
      data[4 * i + 2] = 128 + 133 * grain + 84 * mottling + 81 * patches
      data[4 * i + 3] = 128 + 98 * grain + 45 * mottling + 109 * field(x, y, 16) + 64 * patches
    }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = 4 * at(x, y)
      data[i] = 128 + 141 * (z[at(x - 1, y)] - z[at(x + 1, y)])
      data[i + 1] = 128 + 141 * (z[at(x, y - 1)] - z[at(x, y + 1)])
    }
  const map = new T.DataTexture(new Uint8Array(data.buffer), size, size)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.anisotropy = 4
  map.generateMipmaps = true
  map.needsUpdate = true
  tiles.set(kind, map)
  return map
}

const response = {
  // slope, pigment, variation in roughness
  plastic: [0.092, 0.13, 0.17],
  wood: [0.17, 0.31, 0.19],
  cloth: [0.39, 0.37, 0.12],
  pile: [0.46, 0.45, 0.1],
}

export function tactile(kind, metres, options, strength = 1) {
  const [slope, pigment, matte] = response[kind]
  const detail = texture(tile(kind), metres.div(span))
  const relief = detail.xy.sub(0.5).mul(slope * strength)
  const grain = detail.a
    .sub(0.5)
    .mul(pigment * strength)
    .add(1)
  const wear = detail.b.sub(0.5).mul(matte * strength)
  const normal = (options.normalNode ?? normalView)
    .add(tangentView.mul(relief.x))
    .add(bitangentView.mul(relief.y))
    .normalize()
  const material = new T.MeshPhysicalNodeMaterial({
    ...options,
    colorNode: (options.colorNode ?? materialColor).mul(grain),
    normalNode: normal,
    roughnessNode: wear.add(options.roughnessNode ?? options.roughness ?? 0.6).clamp(0.09, 1),
  })
  if (options.clearcoat) {
    material.clearcoatNormalNode = normal
    material.clearcoatRoughnessNode = wear
      .mul(0.67)
      .add(options.clearcoatRoughnessNode ?? options.clearcoatRoughness ?? 0.22)
      .max(0.07)
  }
  if (options.emissiveNode) material.emissiveNode = options.emissiveNode.mul(grain)
  return material
}

// Merged trim and rounded hardware have no common UV layout. Project
// each triangle onto its largest face, preserving dimensions across joins.
export function metricUV(geometry) {
  const geo = geometry.index ? geometry.toNonIndexed() : geometry
  const { position, normal } = geo.attributes
  const values = new Float32Array(position.count * 2)
  const n = new T.Vector3(),
    sum = new T.Vector3()
  for (let i = 0; i < position.count; i += 3) {
    sum.set(0, 0, 0)
    for (let j = i; j < i + 3; j++) sum.add(n.fromBufferAttribute(normal, j))
    const x = Math.abs(sum.x),
      y = Math.abs(sum.y),
      z = Math.abs(sum.z)
    for (let j = i; j < i + 3; j++) {
      values[2 * j] = x > Math.max(y, z) ? position.getZ(j) : position.getX(j)
      values[2 * j + 1] = y >= Math.max(x, z) ? position.getZ(j) : position.getY(j)
    }
  }
  geo.setAttribute('uv', new T.BufferAttribute(values, 2))
  return geo
}
