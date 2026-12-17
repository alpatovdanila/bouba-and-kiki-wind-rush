import * as T from 'three/webgpu'
import {
  attribute,
  modelScale,
  normalGeometry,
  normalViewGeometry,
  normalWorldGeometry,
  positionGeometry,
  positionView,
  positionWorld,
  texture as sample,
  vec3,
  dFdx,
  dFdy,
} from 'three/tsl'
import { random, texture, TAU } from './forms.js'

// A two-metre seamless tile, shared by every course. Use the same spatial
// frequencies for hand-painted props as for the larger track textiles.
// R is stipple, G is cut timber, B is the weave used on felt and straw.
export const TEXELS_PER_METRE = 128
let grain
function detailTile() {
  if (grain) return grain
  const rand = random(914)
  grain = texture(
    TEXELS_PER_METRE * 2,
    (ctx, n) => {
      const data = ctx.createImageData(n, n)
      for (let j = 0; j < n; j++) {
        const v = (TAU * j) / n
        for (let i = 0; i < n; i++) {
          const u = (TAU * i) / n
          const k = (j * n + i) * 4
          const warp = 2 * Math.sin(u + v * 2) + 1.4 * Math.cos(3 * u - v) + 0.85 * Math.sin(6 * v + u * 5)
          const cloud = Math.sin(6 * u + warp) * Math.sin(7 * v + 0.5 * warp)
          const tip = Math.sin(u * 19 + v * 8 + warp) * Math.sin(v * 24 - u * 4)
          const fibres = Math.sin(u * 36 + warp * 2) * Math.cos(v * 37 + warp * 0.45)
          const fleck = (rand() - 0.5) * 68
          data.data[k] = 128 + fleck + 32 * cloud + 42 * tip + 16 * fibres
          data.data[k + 1] =
            128 + fleck * 0.5 + 22 * cloud + 45 * Math.sin(u * 16 + warp) + 32 * Math.sin(u * 47 + warp * 3)
          data.data[k + 2] = 128 + fleck + 15 * cloud + 62 * fibres + 19 * tip
          data.data[k + 3] = 255
        }
      }
      ctx.putImageData(data, 0, 0)
    },
    true,
  )
  grain.colorSpace = T.NoColorSpace
  return grain
}

// Grain, albedo variation, relief depth in metres, roughness, metalness.
// Keep enamel smooth even though the density of paint flecks is comparable.
const recipes = {
  paint: ['r', 0.24, 0.0035, 0.5, 0],
  wood: ['g', 0.37, 0.006, 0.56, 0],
  paper: ['b', 0.21, 0.002, 0.45, 0],
  enamel: ['r', 0.15, 0.0018, 0.28, 0.05],
  tin: ['r', 0.17, 0.003, 0.34, 0.45],
  cloth: ['b', 0.27, 0.005, 0.78, 0],
  straw: ['g', 0.38, 0.009, 0.82, 0],
  snow: ['r', 0.21, 0.005, 0.87, 0],
  leaf: ['r', 0.24, 0.003, 0.62, 0],
}
export function finishMaterial(kind, attached = false, parcel = false) {
  const [channel, variation, depth, roughness, metalness] = recipes[kind]
  const mat = new T.MeshStandardNodeMaterial({ vertexColors: true, roughness, metalness })
  // World projection preserves detail even on differently sized instances.
  // Moving parts use their undeformed local coordinates to pin the grain.
  const p = (
    attached ? positionGeometry.mul(parcel ? attribute('parcelScale', 'vec3') : modelScale) : positionWorld
  ).mul(0.5)
  const n = attached ? normalGeometry : normalWorldGeometry
  const w = n.mul(n).mul(n.mul(n))
  const weights = w.div(w.x.add(w.y).add(w.z).max(0.001))
  const map = detailTile()
  const height = sample(map, p.zy)
    [channel].mul(weights.x)
    .add(sample(map, p.xz)[channel].mul(weights.y))
    .add(sample(map, p.xy)[channel].mul(weights.z))
    .sub(0.5)
  mat.colorNode = vec3(height.mul(variation).add(1))
  mat.roughnessNode = height.mul(0.19).add(roughness)
  // Convert height derivatives into a surface gradient in view space.
  // This avoids UV seams and works on decimated meshes without tangents.
  const a = dFdx(positionView),
    b = dFdy(positionView)
  const N = normalViewGeometry
  const r1 = b.cross(N),
    r2 = N.cross(a)
  const det = a.dot(r1)
  const gradient = r1.mul(dFdx(height)).add(r2.mul(dFdy(height)))
  mat.normalNode = N.sub(gradient.mul(det.sign().mul(depth).div(det.abs().max(1e-8)))).normalize()
  return mat
}

const finishes = {
  Barn: 'wood',
  House: 'wood',
  Windmill: 'paint',
  Sails: 'cloth',
  Hay: 'straw',
  Silo: 'tin',
  Chalet: 'wood',
  Lodge: 'wood',
  Festival: 'wood',
  Snowman: 'snow',
  Gondola: 'enamel',
  BerryHouse: 'paint',
  PlumHouse: 'paint',
  MintHouse: 'paint',
  Whale: 'cloth',
  Pumpkin: 'enamel',
  Boulder: 'snow',
  Drift: 'snow',
}
export function sceneryMaterial(name, plant) {
  return finishMaterial(
    finishes[name] ?? (plant ? 'leaf' : 'paint'),
    plant || ['Whale', 'Sails', 'Gondola'].includes(name),
  )
}
