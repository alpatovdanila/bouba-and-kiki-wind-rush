import * as T from 'three/webgpu'
import { attribute, normalMap, positionGeometry, texture as sample, vec2 } from 'three/tsl'
import { random, texture } from './forms.js'

// Bake a tile's relief once. RG store the normal, B the roughness.
// The same filtered texture read drives both the base and its lacquer.
export function relief(source, depth, roughness, grain = 0.02, draw, coordinates = null) {
  const size = Math.min(768, source.image.width)
  const rand = random(328)
  const packed = texture(
    size,
    (g, n) => {
      g.drawImage(source.image, 0, 0, n, n)
      if (draw) draw(g, n)
      const image = g.getImageData(0, 0, n, n)
      const pixels = image.data
      const z = new Float32Array(n * n)
      for (let i = 0; i < z.length; i++) {
        const k = i * 4
        z[i] =
          ((pixels[k] * 0.26 + pixels[k + 1] * 0.65 + pixels[k + 2] * 0.09) / 255) * depth +
          (rand() - 0.5) * grain
      }
      for (let j = 0; j < n; j++) {
        const row = j * n
        const up = ((j + n - 1) % n) * n,
          down = ((j + 1) % n) * n
        for (let i = 0; i < n; i++) {
          const x = z[row + ((i + n - 1) % n)] - z[row + ((i + 1) % n)]
          const y = z[down + i] - z[up + i]
          const norm = 127.5 / Math.sqrt(1 + x * x + y * y)
          const k = (row + i) * 4
          pixels[k] = 127.5 + x * norm
          pixels[k + 1] = 127.5 + y * norm
          pixels[k + 2] =
            255 * (roughness + (rand() - 0.5) * grain * 1.25 + 0.16 * Math.min(1, Math.abs(x) + Math.abs(y)))
          pixels[k + 3] = 255
        }
      }
      g.putImageData(image, 0, 0)
    },
    true,
  )
  packed.colorSpace = T.NoColorSpace
  const pixel = sample(packed, coordinates)
  const normal = normalMap(pixel.xyz)
  normal.unpackNormalMode = T.NormalRGPacking
  return {
    normalNode: normal,
    roughnessNode: pixel.b,
    clearcoatNormalNode: normal,
    clearcoatRoughnessNode: pixel.b.mul(0.74),
  }
}

// Blender's vertex data records the substrate under each paint colour,
// including tyre tread, plated wheel rims, enamel and window glass.
export function vehicleCoat() {
  const material = new T.MeshPhysicalNodeMaterial({ vertexColors: true })
  const base = attribute('_surface', 'vec3')
  const wear = texture(
    256,
    (ctx, n) => {
      const rand = random(784)
      ctx.fillStyle = '#787878'
      ctx.fillRect(0, 0, n, n)
      for (let i = 0; i < 9000; i++) {
        const x = rand() * n,
          y = rand() * n
        ctx.fillStyle = rand() < 0.48 ? '#06060669' : '#ffffff81'
        ctx.fillRect(x, y, 1 + rand() ** 7 * 12, 0.5 + rand() ** 3 * 1.3)
      }
    },
    true,
  )
  wear.colorSpace = T.NoColorSpace
  const p = positionGeometry
  const wearUV = vec2(p.x.add(p.z.mul(0.69)), p.y.add(p.z.mul(0.42))).mul(0.79)
  const scuff = sample(wear, wearUV).r.sub(0.47)
  material.roughnessNode = base.x.add(scuff.mul(0.3))
  material.metalnessNode = base.y
  material.clearcoatNode = base.z
  material.clearcoatRoughnessNode = base.x.mul(0.62).add(scuff.mul(0.31)).max(0.09)
  return material
}
