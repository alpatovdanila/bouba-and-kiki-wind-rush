import { sceneryMaterial } from './paintwork.js'
import * as T from 'three/webgpu'
import {
  positionGeometry,
  positionLocal,
  positionView,
  positionWorld,
  screenCoordinate,
  interleavedGradientNoise,
  uniform,
  uv,
  vec3,
  vertexColor,
} from 'three/tsl'
import { loadModel } from './models.js'
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js'
import { LENGTH, FORKS } from './course.js'
import {
  TAU,
  frame,
  landscape,
  yaw,
  random,
  vec,
  grid,
  mesh,
  oval,
  group,
  paint,
  basic,
  instances,
  cord,
  combine,
  vignette,
} from './forms.js'

export async function orchard() {
  const assets = await loadAssets(['orchard', 'whale', 'houses'])
  assets.garden = garden(assets)
  return assets
}

// Keep the overlapping, folded outline of each blade. A generic edge
// collapse pinches long thin fronds down to spikes before they leave view.
// The loft rings are emitted by frond() in art/orchard.py in blade order.
function palmIndex(full, tier) {
  const trunk = full.index.array.filter((i) => i < 688 || i >= 2998)
  const [stem] = MeshoptSimplifier.simplify(
    trunk,
    full.attributes.position.array,
    3,
    3 * [1024, 420, 170, 52, 36, 24][tier],
    0.1,
    ['Prune', 'Permissive'],
  )
  const indices = Array.from(stem)
  const sides = tier === 0 ? [0, 1, 2, 3, 4, 5, 6, 8] : tier === 5 ? [0, 6] : [0, 2, 6, 8]
  let base = 688
  for (let blade = 0; blade < 15; blade++) {
    const n = blade < 11 ? 17 : 11
    const steps = tier < 2 ? n - 1 : tier === 2 ? 6 : tier === 3 ? 3 : 2
    let a = base
    for (let j = 1; j <= steps; j++) {
      const b = base + 10 * Math.round((j * (n - 1)) / steps)
      for (let k = 0; k < sides.length; k++) {
        const u = sides[k],
          v = sides[(k + 1) % sides.length]
        if (j > 1) indices.push(a + u, a + v, j === steps ? b + 3 : b + v)
        if (j < steps) indices.push(j === 1 ? a + 3 : a + u, b + v, b + u)
      }
      a = b
    }
    base += 10 * n
  }
  return new T.Uint16BufferAttribute(indices, 1)
}

// The stems are narrow enough to vanish before the flowers they support.
// Retain the end rings of each stem even on the intermediate flower meshes.
function flowerIndex(full, reduced) {
  const banana = full.attributes.position.count === 682
  if (!banana && full.attributes.position.count !== 908) return reduced.index
  const stems = banana ? [412, 547] : [320, 467, 614, 761]
  const sides = banana ? 5 : 4
  const indices = Array.from(reduced.index.array).filter(
    (i) => !stems.some((a) => i >= a && i < a + 3 * sides),
  )
  for (const a of stems) {
    const b = a + 2 * sides
    for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides
      indices.push(a + j, a + k, b + k, a + j, b + k, b + j)
    }
  }
  return new T.Uint16BufferAttribute(indices, 1)
}

// Group visible plants by their individual apparent size, not the nearest
// end of a whole 15 m section. This keeps foreground foliage dense without
// spending that detail on adjacent lanes or on leaves behind the camera.
function garden(assets) {
  const beds = new Map(),
    palm = []
  function add(parent, name, list, palette, bake = false) {
    if (!list.length) return
    const source = assets.scatter(parent, name, list, palette)
    const full = source.geometry
    if (!full.boundingSphere) full.computeBoundingSphere()
    if (!beds.has(full)) beds.set(full, { name, material: source.material, sources: [] })
    const { sources } = beds.get(full)
    source.updateWorldMatrix(true, false)
    for (let i = 0; i < list.length; i++) {
      const matrix = new T.Matrix4()
      source.getMatrixAt(i, matrix)
      matrix.premultiply(source.matrixWorld)
      const bounds = full.boundingSphere.clone().applyMatrix4(matrix)
      bounds.radius += 0.24
      sources.push({ matrix, bounds, size: matrix.getMaxScaleOnAxis() })
    }
    if (bake) {
      source.layers.set(2)
      source.geometry = assets.lod(full, 0.068)
    } else parent.remove(source)
  }
  function build(scene) {
    const batches = []
    for (const [full, { name, sources, material }] of beds) {
      const tall = name === 'Palm' || name === 'Tree'
      const fractions =
        name === 'Palm'
          ? [0.64, 0.29, 0.125, 0.045, 0.016, 0.009]
          : tall
            ? [0.41, 0.21, 0.11, 0.047, 0.025, 0.013]
            : [0.42, 0.22, 0.095, 0.039, 0.017]
      const levels = fractions.map((fraction, i) => {
        let geometry
        if (name === 'Palm' && full.attributes.position.count === 3502 && MeshoptSimplifier.supported) {
          geometry = new T.BufferGeometry()
          for (const [key, attr] of Object.entries(full.attributes)) geometry.setAttribute(key, attr)
          geometry.setIndex((palm[i] ??= palmIndex(full, i)))
        } else geometry = assets.lod(full, fraction)
        if (!tall && geometry !== full && i < (name === 'BananaPlant' ? 3 : 2))
          geometry.setIndex(flowerIndex(full, geometry))
        const m = new T.InstancedMesh(geometry, material, sources.length)
        m.name = name
        m.frustumCulled = false
        m.castShadow = m.receiveShadow = true
        m.instanceMatrix.setUsage(T.DynamicDrawUsage)
        scene.add(m)
        return m
      })
      batches.push({ sources, levels, tall })
    }
    beds.clear()
    const projection = new T.Matrix4(),
      frustum = new T.Frustum()
    return (camera, distance) => {
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      frustum.setFromProjectionMatrix(projection, camera.coordinateSystem, camera.reversedDepth)
      const scale = camera.userData.graphics.plants
      for (const { sources, levels, tall } of batches) {
        for (const m of levels) m.count = 0
        const limit = Math.min(distance, scale * (tall ? 427 : 94)) ** 2
        for (const { bounds, matrix, size } of sources) {
          const d2 = bounds.center.distanceToSquared(camera.position)
          if (d2 > limit) continue
          const visible = frustum.intersectsSphere(bounds)
          if (!visible && d2 > (tall ? 53 : 20) ** 2) continue
          const d = Math.sqrt(d2) / (scale * Math.min(size, tall ? 1.43 : 1.19))
          const tier = !visible
            ? 3
            : tall
              ? d < 17
                ? 0
                : d < 30
                  ? 1
                  : d < 51
                    ? 2
                    : d < 82
                      ? 3
                      : d < 148
                        ? 4
                        : 5
              : d < 11
                ? 0
                : d < 20
                  ? 1
                  : d < 34
                    ? 2
                    : d < 53
                      ? 3
                      : 4
          const m = levels[tier]
          m.setMatrixAt(m.count++, matrix)
        }
        for (const m of levels) {
          m.visible = m.count > 0
          if (!m.visible) continue
          m.instanceMatrix.clearUpdateRanges()
          m.instanceMatrix.addUpdateRange(0, m.count * 16)
          m.instanceMatrix.needsUpdate = true
        }
      }
    }
  }
  return { add, build }
}

export async function loadAssets(names, extraPlants = {}) {
  const load = (name) => loadModel(name + '.glb')
  const [library] = await Promise.all([Promise.all(names.map(load)), MeshoptSimplifier.ready])
  const scene = group()
  for (const asset of library) scene.add(asset.scene)
  const kit = {}
  const breeze = uniform(0)
  // Use the untransformed height to pin each plant's roots. A shared gust
  // travels through the whole stand, with a shorter ripple across leaf tips.
  function wind(height, sway, flutter) {
    const tip = positionGeometry.y.div(height).clamp(0, 1)
    const p = positionWorld
    const wave = breeze.mul(1.76).sub(p.x.mul(0.26)).add(p.z.mul(0.17))
    const gust = wave.sin().mul(sway)
    const rustle = wave.mul(2.42).add(p.z.mul(1.81)).sub(p.x.mul(1.46)).sin().mul(flutter).mul(tip)
    return positionLocal.add(
      vec3(
        gust.add(rustle),
        rustle.mul(0.46),
        wave
          .mul(0.83)
          .cos()
          .mul(0.43 * sway),
      ).mul(tip.mul(tip)),
    )
  }
  const plants = {
    Palm: [6.8, 0.19, 0.064],
    Tree: [8.2, 0.24, 0.057],
    BananaPlant: [1.85, 0.115, 0.047],
    Flowers: [0.61, 0.074, 0.031],
    ...extraPlants,
  }
  scene.traverse((m) => {
    if (!m.isMesh) return
    m.material = sceneryMaterial(m.name, !!plants[m.name])
    if (plants[m.name]) m.material.positionNode = wind(...plants[m.name])
    // Clip only foliage between the chase camera and the runner, feathering
    // the cut with a per-pixel coverage mask rather than a transparent sort.
    if (['Palm', 'Tree', 'BananaPlant', 'Fir', 'Spruce', 'Sapling'].includes(m.name)) {
      const fade = positionView.z.negate().sub(4.85).div(1.65).clamp(0, 1)
      m.material.maskNode = fade.greaterThan(interleavedGradientNoise(screenCoordinate))
    }
    m.castShadow = m.receiveShadow = true
    kit[m.name] = m
  })
  const variants = new Map()
  // Only the index changes with viewing distance. Keep the original painted
  // vertices, and share each simplified index between all seasonal palettes.
  const reduced = new Map()
  const indices = new Map()
  const sequential = new WeakMap()
  function lod(geometry, fraction) {
    if (
      !MeshoptSimplifier.supported ||
      fraction >= 1 ||
      geometry.attributes.position.itemSize !== 3 ||
      geometry.attributes.position.isInterleavedBufferAttribute
    )
      return geometry
    const key = geometry.id + '/' + fraction
    if (reduced.has(key)) return reduced.get(key)
    let source = geometry.index ?? sequential.get(geometry)
    if (!source) {
      const size = geometry.attributes.position.count
      const Index = size > 65535 ? Uint32Array : Uint16Array
      source = new T.BufferAttribute(
        Index.from({ length: size }, (_, i) => i),
        1,
      )
      sequential.set(geometry, source)
    }
    const target = 3 * Math.max(12, Math.round((source.count / 3) * fraction))
    if (target >= source.count) return geometry
    const indexKey = source.id + '/' + target
    if (!indices.has(indexKey)) {
      const [index] = MeshoptSimplifier.simplify(
        source.array,
        geometry.attributes.position.array,
        3,
        target,
        0.1,
        ['Prune', 'Permissive'],
      )
      indices.set(indexKey, new T.BufferAttribute(index, 1))
    }
    const model = new T.BufferGeometry()
    for (const [name, attr] of Object.entries(geometry.attributes)) model.setAttribute(name, attr)
    model.setIndex(indices.get(indexKey))
    reduced.set(key, model)
    return model
  }
  function colors(geo, name, palette) {
    if (!palette || palette === 'green') return geo
    const id = name + palette
    if (variants.has(id)) return variants.get(id)
    const variant = geo.clone(),
      vc = variant.attributes.color
    variant.setIndex(geo.index)
    const a = new T.Color()
    for (let i = 0; i < vc.count; i++) {
      a.fromBufferAttribute(vc, i)
      const leaf = a.g > a.r * 0.69 && a.g > a.b * 1.12
      const petal = name === 'Flowers' && !leaf
      const v = Math.max(a.g, a.r, a.b)
      if (palette === 'frost') {
        if (leaf) a.setRGB(0.055 * v + 0.05, 0.72 * v + 0.08, 1.4 * v + 0.14)
        if (petal) a.setRGB(0.96 * v, 0.69 * v + 0.09, 1.31 * v + 0.33)
      } else if (palette === 'blossom') {
        if (leaf && ['Tree', 'Palm'].includes(name)) a.setRGB(v * 1.46 + 0.12, 0.52 * v, 0.92 * v)
        if (petal) a.setRGB(1, v * 0.46 + 0.07, v * 0.69 + 0.29)
      } else if (palette === 'amber') {
        if (leaf) a.setRGB(v * 1.62 + 0.04, v * 0.6 + 0.02, v * 0.039)
        if (petal) a.setRGB(v * 1.5, v * 0.28 + 0.04, 0.18 * v)
      }
      vc.setXYZ(i, a.r, a.g, a.b)
    }
    variants.set(id, variant)
    return variant
  }
  return {
    colors,
    lod,
    wind,
    breeze,
    add(parent, name, pos, scale, angle = 0) {
      const m = kit[name].clone()
      m.position.copy(pos)
      m.scale.setScalar(scale)
      m.rotation.y = angle
      parent.add(m)
      return m
    },
    scatter(parent, name, list, palette) {
      const m = kit[name]
      return instances(parent, colors(m.geometry, name, palette), m.material, list)
    },
  }
}

function balloon(colors, distant = false) {
  const g = group()
  const geo = grid(
    distant ? 24 : 48,
    distant ? 7 : 16,
    (u, v) => {
      const a = TAU * u,
        t = v * Math.PI
      const radius =
        (0.98 + 0.045 * Math.cos(12 * a)) *
        (Math.sin(t) ** 0.81 * (0.97 - 0.26 * Math.cos(t)) + 0.21 * (1 - v) ** 6)
      const p = vec(
        radius * Math.cos(a),
        1.16 * (1 - Math.cos(t)) + 0.34 * Math.sin(t / 2),
        radius * Math.sin(a),
      )
      const col = new T.Color(Math.cos(6 * a) > 0.06 ? colors[0] : colors[1])
      if (v < 0.093 || v > 0.96) col.set('#fabc31')
      return [p, col]
    },
    true,
  )
  mesh(g, geo, paint(0xffffff, 0.58, { vertexColors: true }))
  basket(g)
  combine(g)
  return g
}

function basket(g) {
  for (let i = 0; i < 6; i++) {
    const x = Math.sin((i * TAU) / 6),
      z = Math.cos((i * TAU) / 6)
    cord(
      g,
      0x793f31,
      [
        [x * 0.4, 0.11, z * 0.4],
        [x * 0.21, -0.51, z * 0.21],
      ],
      0.018,
      2,
      5,
    )
  }
  mesh(g, new T.CylinderGeometry(0.24, 0.18, 0.27, 12), 0xff8a29, 0, -0.64, 0)
  mesh(g, new T.TorusGeometry(0.235, 0.029, 6, 24), 0xffcd46, 0, -0.52, 0).rotation.x = Math.PI / 2
}

// The parade balloon looks down into the ascent. Each silken petal twists
// out of the rim, with a round, inflated tip and a warmer fold underneath.
function sunflower() {
  const g = group()
  const ropes = group(g, 0, -0.98, -0.29)
  basket(ropes)
  const face = group(g)
  face.rotation.x = 0.62
  for (let i = 0; i < 14; i++) {
    const theta = (TAU * i) / 14
    const petal = grid(
      16,
      16,
      (u, v) => {
        const t = Math.PI * v
        const r = Math.sin(t) ** 0.81
        const length = 1 - Math.cos(t) * (i % 2 ? 0.36 : 0.29)
        const w = Math.sin(TAU * u) * 0.212 * r + 0.165 * v * v
        const p = vec(
          length * Math.cos(theta) - w * Math.sin(theta),
          length * Math.sin(theta) + w * Math.cos(theta),
          0.16 * r * Math.cos(TAU * u) + 0.25 * v * v - 0.12,
        )
        const tip = new T.Color(i % 2 ? '#ffb52e' : '#ffeb50')
        return [p, new T.Color('#ed411b').lerp(tip, v)]
      },
      true,
    )
    mesh(face, petal, 0xffffff)
  }
  const body = grid(96, 56, (u, v) => {
    const a = u * TAU
    const t = Math.PI * (v - 0.5)
    const r = Math.cos(t) * (0.993 + 0.007 * Math.cos(12 * a))
    const p = vec(r * Math.sin(a), Math.sin(t), r * Math.cos(a) * 0.8)
    const col = new T.Color('#ff8027').lerp(new T.Color('#ffe964'), 0.5 + 0.43 * p.y)
    if (p.z > 0) {
      const cheek = Math.hypot((Math.abs(p.x) - 0.51) * 4.65, (p.y + 0.12) * 7.3)
      col.lerp(new T.Color('#fd4453'), 1 - T.MathUtils.smoothstep(cheek, 0.45, 1))
    }
    return [p, col]
  })
  mesh(face, body, 0xffffff)
  for (const side of [-1, 1]) {
    const eye = group(face, side * 0.34, 0.106, 0.735)
    eye.rotation.y = side * 0.28
    oval(eye, 0xfffcdd, 0, 0, 0, 0.133, 0.176, 0.091)
    oval(eye, 0x321633, -0.015 * side, -0.018, 0.058, 0.104, 0.14, 0.081)
    oval(eye, 0xffffff, -0.044, 0.035, 0.137, 0.037)
  }
  cord(
    face,
    0x561538,
    Array.from({ length: 17 }, (_, i) => {
      const t = i / 8 - 1
      return [0.225 * t, 0.124 * t * t - 0.302, 0.76]
    }),
    0.034,
  )
  const model = combine(g)
  const silk = new T.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.61 })
  silk.emissiveNode = vertexColor().rgb.mul(0.48)
  model.material = silk
  return g
}

function isleGeometry(frost = false) {
  const rows = [
    [0.01, -1.89, '#604270'],
    [0.32, -1.49, '#884d68'],
    [0.53, -1.02, '#a25a60'],
    [0.75, -0.87, '#d67559'],
    [0.81, -0.47, '#e28a5d'],
    [0.91, -0.41, '#a45741'],
    [0.93, -0.31, '#96473b'],
    [1, -0.28, '#4e983a'],
    [1.04, -0.16, '#70b827'],
    [1, -0.073, '#9bce2a'],
    [0.88, 0, '#a4d932'],
    [0.66, 0.018, '#94d436'],
    [0, 0.018, '#79be24'],
  ]
  if (frost) {
    const snow = [
      '#51537c',
      '#625a94',
      '#845f9f',
      '#9c84cc',
      '#aec0ea',
      '#6074b6',
      '#699adb',
      '#85ccee',
      '#c4f6ff',
      '#e7fbff',
      '#fcfffc',
      '#e9fcff',
      '#c8e8f8',
    ]
    rows.forEach((v, i) => {
      v[2] = snow[i]
    })
  }
  return grid(36, rows.length - 1, (u, v, j, i) => {
    const a = TAU * u
    let [r, y, c] = rows[i]
    r *= 1 + 0.04 * Math.sin(5 * a) + 0.02 * Math.cos(13 * a + 0.4 * y) + 0.015 * Math.sin(a * 7)
    if (i < 10) y += 0.046 * Math.sin(8 * a + 0.2 * y)
    return [
      vec(Math.sin(a) * r, y, Math.cos(a) * r),
      new T.Color(c).multiplyScalar(0.96 + 0.1 * r * Math.sin(8 * a)),
    ]
  })
}

function cloudGeometry(width, height) {
  const geo = new T.SphereGeometry(1, width, height)
  const p = geo.attributes.position,
    arr = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const size =
      1 + 0.096 * Math.cos(x * 13 + z * 2) * Math.cos(6 * z + y * 3) + 0.046 * Math.sin(14 * z - 4 * y)
    p.setXYZ(i, x * size, y * size * (y < 0 ? 0.21 : 0.5), z * 0.63 * size)
    const col = new T.Color('#a9ccff').lerp(new T.Color('#fffdfa'), 0.49 + 0.51 * y)
    arr.push(col.r, col.g, col.b)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(arr, 3))
  geo.computeVertexNormals()
  return geo
}

// The Blender mesh swims nose-first along local -X. Bank gently as it follows
// an oval, and derive both heading and pitch from the path's actual velocity.
function skyWhale(scene, assets, scenery, s, x, height, size, phase, motion) {
  const orbit = group(scene)
  const hover = motion === 'hover'
  const escort = motion === 'escort'
  // The starting line looks out over a cliff. Place its greeter in that
  // sightline, independent of how fast the trail drops away underneath.
  const greeting = s === 0
  if (greeting) {
    const start = frame(0)
    orbit.position.copy(start.center).addScaledVector(start.forward, 72).addScaledVector(start.up, height)
    orbit.position.addScaledVector(start.right, x)
    orbit.rotation.y = -start.yaw + 0.12
  } else {
    orbit.position.copy(landscape(s, x, height, escort ? 1 : 0))
    orbit.rotation.y = -yaw(s)
  }
  const whale = assets.add(orbit, 'Whale', vec(), size)
  whale.geometry = whale.geometry.clone().setIndex(whale.geometry.index)
  const attr = whale.geometry.attributes.position
  const base = attr.array.slice()
  const centre = orbit.position.clone()
  const inset = frame(s).right.multiplyScalar(-x * 0.44)
  let lastBeat = -1
  scenery(orbit, 16, [whale])
  return (time, progress, eye, portrait) => {
    if (hover) orbit.position.copy(centre).addScaledVector(inset, portrait)
    if (escort) {
      // Pace the blossom route for a few seconds. The drifting whale has
      // room to wave a fin over the verge without hiding a landing.
      const u = T.MathUtils.smoothstep(progress, 1018, 1164)
      const at = s + 72 * u
      orbit.position.copy(landscape(at, x - 2 * portrait, height + 1.4 * Math.sin(time * 1.3), 1))
      orbit.rotation.y = -frame(at, 1).yaw
    }
    if (!orbit.visible) return
    // Let the greeter tread air, finning gently against the wind. Its
    // profile and crown stay readable above the title even after a long idle.
    // At the summit keep the pair in profile, facing the passing runner.
    const a = (greeting || hover ? Math.sin(time * 0.29) * 0.225 : time * 0.27) + phase
    whale.position.set(15 * Math.sin(a), 1.08 * Math.sin(2 * a), 9 * Math.cos(a))
    const dx = 15 * Math.cos(a)
    const dy = 2.16 * Math.cos(2 * a)
    const dz = -9 * Math.sin(a)
    whale.rotation.set(
      (hover ? 0.27 : -0.07) - 0.06 * Math.sin(time * 1.2 + phase),
      Math.atan2(dz, -dx),
      (hover ? 0.41 : 0) - Math.atan2(dy, Math.hypot(dx, dz)),
      'YZX',
    )
    if (escort) {
      whale.position.set(1.05 * Math.sin(0.82 * time), 0.3 * Math.cos(time), 0)
      whale.rotation.set(0.13, -0.48 + 0.11 * Math.sin(time), 0.09 * Math.cos(1.3 * time), 'YZX')
    }
    if (time - lastBeat < 0.1 && orbit.position.distanceTo(eye) > 135) return
    lastBeat = time
    const beat = time * 2.7 + phase
    const flap = Math.sin(beat)
    for (let j = 0; j < attr.count; j++) {
      const x = base[3 * j]
      const z = base[3 * j + 2]
      if (x > 3 || Math.abs(z) > 3)
        attr.setY(
          j,
          base[3 * j + 1] +
            T.MathUtils.smoothstep(x, 3, 6.6) * 0.9 * Math.sin(beat - 0.28 * x) +
            T.MathUtils.smoothstep(Math.abs(z), 3, 5.4) * 1.18 * flap,
        )
    }
    attr.needsUpdate = true
  }
}

export function skyWorld(scene, assets) {
  const rand = random(721)
  const animations = []
  // The track folds back across itself. Keep scenery on both sides of each
  // crossing visible by using camera distance instead of lap progress.
  const views = []
  function scenery(root, radius, details = []) {
    const models = details.map((mesh) => ({
      mesh,
      levels: (mesh.name === 'Whale'
        ? [0.48, 0.145, 0.05]
        : mesh.isInstancedMesh
          ? [0.11, 0.029, 0.009]
          : [0.235, 0.064, 0.017]
      ).map((k) => assets.lod(mesh.geometry, k)),
    }))
    let active = -1
    views.push((eye, drawDistance, scale) => {
      const d = root.position.distanceTo(eye)
      root.visible = d < drawDistance + radius
      if (!root.visible) return
      const range = (d - radius) / scale
      const quality = range < 0.98 * radius + 24 ? 0 : range < 3.1 * radius + 52 ? 1 : 2
      if (quality !== active) {
        for (const { mesh, levels } of models) mesh.geometry = levels[quality]
        active = quality
      }
    })
  }
  const sunlight = vec(-0.75, 0.88, -0.45).normalize()
  const skyGeo = grid(24, 32, (u, v) => {
    const phi = (v - 0.5) * Math.PI,
      a = u * TAU
    const p = vec(Math.cos(a) * Math.cos(phi), Math.sin(phi), Math.sin(a) * Math.cos(phi))
    const tint = new T.Color('#fffbde').lerp(
      new T.Color('#51d3ff'),
      Math.min(1, Math.max(0, p.y + 0.13) * 3.2),
    )
    tint.lerp(new T.Color('#89b9fa'), T.MathUtils.smoothstep(-p.y, 0.12, 0.72))
    tint.lerp(new T.Color('#2871ef'), Math.min(1, Math.max(0, p.y - 0.1) * 1.5))
    return [p.multiplyScalar(305), tint]
  })
  const sky = mesh(
    scene,
    skyGeo,
    basic(0xffffff, { vertexColors: true, side: T.DoubleSide, fog: false, depthWrite: false }),
  )
  sky.renderOrder = -2
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: vignette([
        [0, '#fffff3'],
        [0.09, '#fff6b8bf'],
        [0.26, '#ffec9566'],
        [1, '#ffed9200'],
      ]),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      fog: false,
    }),
  )
  glow.scale.set(197, 197, 1)
  sky.add(glow)
  // Keep the clean horizon gradient so moving the light never leaves an
  // old halo in the vertex colours. Only update the dome after a change.
  const rays = skyGeo.attributes.position
  const tint = skyGeo.attributes.color.setUsage(T.DynamicDrawUsage)
  const clearSky = tint.array.slice()
  const warm = new T.Color('#fff1ac')
  const ray = vec()
  const hue = new T.Color()
  function aimHalo(direction) {
    sunlight.copy(direction)
    glow.position.copy(sunlight).multiplyScalar(254)
    for (let i = 0; i < rays.count; i++) {
      const sun = Math.max(0, ray.fromBufferAttribute(rays, i).dot(sunlight) / 305)
      hue.fromArray(clearSky, 3 * i).lerp(warm, sun ** 12 * 0.73)
      tint.setXYZ(i, hue.r, hue.g, hue.b)
    }
    tint.needsUpdate = true
  }
  aimHalo(sunlight)
  const cloud = cloudGeometry(13, 8)
  const puffs = []
  for (let i = 0; i < 156; i++) {
    const a = (i / 156) * TAU
    const r = 160 + rand() * 101
    puffs.push({
      p: vec(Math.cos(a) * r, -29 + rand() ** 3 * 86, Math.sin(a) * r),
      r: rand() * TAU,
      scale: vec(14 + rand() * 30, 8 + rand() * 31, 23),
      c: new T.Color().setScalar(0.94 + rand() * 0.16),
    })
  }
  // The deep blue undersky should read as a long drop between cloud banks.
  const wind = random(481)
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU
    const r = 135 + wind() * 91
    puffs.push({
      p: vec(Math.cos(a) * r, -79 - wind() * 66, Math.sin(a) * r),
      r: wind() * TAU,
      scale: vec(17 + wind() * 35, 10 + wind() * 16, 25),
      c: new T.Color('#b5d6ff').lerp(new T.Color('#f8faff'), wind() * 0.64),
    })
  }
  const bank = group(sky)
  const puffGeo = cloudGeometry(9, 5)
  const puffMat = basic(0xffffff, { vertexColors: true, fog: false })
  // Cull independent sky sectors instead of submitting a 360° cloud ring.
  const sectors = Array.from({ length: 16 }, () => [])
  for (const entry of puffs) {
    const phi = Math.atan2(entry.p.z, entry.p.x) / TAU + 0.5
    sectors[(Math.floor(phi * 8) % 8) + (entry.p.y < -60 ? 8 : 0)].push(entry)
  }
  for (const sector of sectors)
    if (sector.length) instances(bank, puffGeo, puffMat, sector, false).renderOrder = -1
  const island = isleGeometry()
  const snowShelf = isleGeometry(true)
  const islandMat = paint(0xffffff, 0.79, { vertexColors: true })
  const water = new T.MeshStandardNodeMaterial({
    color: 0x56defc,
    roughness: 0.24,
    vertexColors: true,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
  })
  // Keep the lip opaque, then let the falling sheet disperse into mist well
  // below the islands. From a banked turn we sometimes see under the clouds.
  const fall = uv().y.smoothstep(0.55, 0.95)
  const edge = uv().x.sub(0.5).abs().smoothstep(0.29, 0.5)
  water.opacityNode = fall.oneMinus().mul(edge.mul(fall).oneMinus())
  const foam = paint(0xe5fffd)
  const bubble = new T.IcosahedronGeometry(1, 0)
  const cloudMat = basic(0xffffff, { vertexColors: true })
  const stripes = [
    ['#ff443b', '#fff7cc'],
    ['#08aebb', '#fff3b3'],
    ['#ffab00', '#fe417a'],
  ]
  const balloons = stripes.map((colors) => balloon(colors))
  const distantBalloons = stripes.map((colors) =>
    assets.lod(balloon(colors, true).children[0].geometry, 0.38),
  )
  // Vignettes sit at different heights, leaving open air between the routes.
  const layout = [
    // The lip of the dive, waterfall canyon and far side of the big leap.
    [40, -25, 1, 11, 'mill'],
    [45, 24, -3, 10, 'grove'],
    [87, 43, 9, 19, 'falls'],
    [99, -32, -19, 16, 'grove'],
    [142, 26, -8, 12, 'mill'],
    [163, -40, 15, 21, 'falls'],
    [192, 41, 5, 18, 'falls'],
    [242, -49, -30, 11, 'grove'],
    [282, 51, -22, 16, 'mill'],
    [322, -39, -9, 15, 'mill'],
    [333, 30, -2, 13, 'grove'],
    [376, 51, 10, 21, 'falls'],
    [420, -31, 6, 13, 'falls'],
    [468, 32, 1, 14, 'grove'],
    [526, -33, -5, 16, 'grove'],
    [556, 32, 1, 13, 'mill'],
    [624, -39, 5, 14, 'grove'],
    [746, -32, 4, 14, 'falls'],
    [806, 24, -6, 9, 'mill'],
    [818, -46, 8, 17, 'falls'],
    [882, -34, -4, 14, 'mill'],
    [996, 31, 1, 13, 'grove'],
    [1074, -35, 6, 16, 'falls'],
    [1112, 30, -2, 12, 'mill'],
    [1154, -28, 5, 10, 'grove'],
    [1198, 62, 8, 18, 'falls'],
    [1298, -71, -9, 19, 'mill'],
    [1418, 35, 2, 14, 'grove'],
    [1460, -34, 1, 14, 'falls'],
    [1514, 31, 8, 14, 'grove'],
    [1568, -38, -6, 15, 'mill'],
    [1714, 38, 3, 16, 'grove'],
    [1762, 28, 6, 10, 'falls'],
    [1806, -29, -6, 11, 'mill'],
    [1830, 30, -4, 14, 'grove'],
    [1892, 37, 8, 13, 'mill'],
    [2032, -33, -7, 13, 'falls'],
    [2070, 36, 3, 17, 'mill'],
    [2112, -36, 7, 12, 'falls'],
    [2176, 29, 11, 12, 'grove'],
    [2220, -30, -4, 13, 'mill'],
    [2268, 33, 5, 15, 'falls'],
    [2290, -28, 0, 13, 'grove'],
    // At the summit, the route passes between two tiers of waterfalls.
    // Leave the central opening empty all the way down to the cloud sea.
    [2344, 33, 1, 13, 'mill'],
    [2374, -37, 1, 17, 'falls'],
    [2420, 47, -6, 19, 'grove'],
    [2464, -61, -8, 24, 'falls'],
    [2492, 70, -21, 21, 'mill'],
    [2531, -39, -43, 16, 'grove'],
    [2558, 43, -30, 19, 'falls'],
    [2608, -61, 8, 20, 'mill'],
    [2634, 51, 10, 16, 'grove'],
    [2688, -41, 5, 17, 'falls'],
    [2712, 44, -3, 21, 'mill'],
    [2778, -28, 4, 11, 'grove'],
    [2820, 34, -9, 15, 'falls'],
    [2868, -31, -2, 14, 'mill'],
    [LENGTH + 24, 29, 0, 13, 'mill'],
    [LENGTH + 54, -32, 6, 14, 'falls'],
  ]
  // Sample the whole course once. In the banked turns a distant island can
  // otherwise sit right on top of a later stretch of road.
  const spine = [],
    lanes = []
  for (let s = -20; s < LENGTH + 30; s += 3) {
    spine.push(landscape(s))
    if (FORKS.some((f) => s >= f.start && s <= f.end)) {
      for (const side of [-1, 1]) lanes.push(landscape(s, side * 5, 0, side))
    }
  }
  // Offsets on a fork are relative to its own route frame. A positive
  // local x can still be on the right bank of the left-hand ice road.
  const districts = [
    [610, -27, 4, 13, 'grove', -1],
    [667, -25, 7, 11, 'falls', -1],
    [613, 29, 1, 14, 'mill', 1],
    [675, 26, -6, 11, 'grove', 1],
    [1004, -20, -1.7, 7, 'BerryHouse', -1],
    [1021, 9.5, -0.5, 7, 'PlumHouse', -1],
    [1037, -19.4, -1.2, 7.6, 'MintHouse', -1],
    [1055, 9.2, -0.5, 7, 'BerryHouse', -1],
    [1073, -19, 0.1, 7.3, 'PlumHouse', -1],
    [1092, 9.6, -1.6, 7.4, 'MintHouse', -1],
    [1112, -20, -0.4, 7.8, 'BerryHouse', -1],
    [1134, 10, -1, 7.1, 'PlumHouse', -1],
    [1152, -21, 0.3, 7, 'MintHouse', -1],
    [1043, 35, -7, 16, 'grove', 1],
    [1173, 31, -8, 15, 'falls', 1],
    [1508, -27, -10, 10, 'crowns', -1],
    [1542, -32, -15, 14, 'crowns', -1],
    [1578, -29, -12, 12, 'crowns', -1],
    [1614, -31, -10, 13, 'crowns', -1],
    [1585, 20, -16, 10, 'crowns', -1],
    [1508, 27, -2, 12, 'millFalls', 1],
    [1556, 30, 5, 15, 'falls', 1],
    [1618, 26, -1, 12, 'millFalls', 1],
    [1996, 28, 4, 13, 'MintHouse', 1],
    [2048, 25, -4, 11, 'PlumHouse', 1],
    [2100, 26, 0.5, 12, 'BerryHouse', 1],
    [2015, -24, -5, 10, 'grove', -1],
    [2065, -29, -9, 14, 'falls', -1],
  ]
  const planar = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2
  const placed = [],
    original = []
  for (let i = 0; i < 166; i++)
    layout.push([
      rand() * (LENGTH + 60),
      (rand() < 0.5 ? 1 : -1) * (54 + rand() * 67),
      -19 + rand() * 54,
      6 + rand() * 15,
      'far',
    ])
  // Draw each island's random samples before checking the new roads. Removing
  // one tree island at a fork must not rearrange distant trees or clouds.
  const detail = random(784)
  const escortPath = [1074, 1086, 1098, 1110, 1122, 1134, 1146].map((s) => landscape(s, 20, 9.5, 1))
  for (const [s, x, y, rad, kind, hint = 0] of [...districts, ...layout]) {
    const center = landscape(s, x, y, hint)
    if (!hint) {
      if (spine.some((p) => planar(p, center) < (10 + 1.18 * rad) ** 2)) continue
      if (original.some(([p, r]) => planar(p, center) < (r + rad) ** 2)) continue
      original.push([center, rad])
    }
    const roll = hint ? detail : rand
    const rise = rad * (0.58 + roll() * 0.75)
    const frost = kind.endsWith('House')
    const millSite = kind === 'mill' || kind === 'millFalls'
    const trees = [],
      palms = [],
      froth = []
    for (let i = 0; i < (kind === 'far' ? 3 : 7); i++) {
      const a = i * 2.39
      const r = rad * (0.5 + roll() * 0.34)
      if (millSite && Math.cos(a) > 0.38) continue
      if (frost && Math.cos(a) > -0.4) continue
      const place = {
        p: vec(r * Math.sin(a), 0, r * Math.cos(a)),
        scale: rad * (0.055 + roll() * 0.105),
        r: a,
      }
      if (frost) place.scale *= 0.71
      if (kind === 'crowns') place.scale = rad * (0.135 + roll() * 0.055)
      if (roll() < 0.38 || frost || kind === 'crowns') trees.push(place)
      else palms.push(place)
    }
    if (kind === 'falls' || kind === 'grove' || kind === 'millFalls') {
      for (let j = 0; j < 15; j++) {
        const w = roll() - 0.5
        froth.push({
          p: vec(w * rad * 0.55, 0.16, rad * 0.96 + roll() * 0.78),
          scale: vec(0.25 + roll() * 0.38, 0.15 + roll() * 0.28, 0.51),
        })
      }
    }
    if (lanes.some((p) => planar(p, center) < (5.5 + 1.14 * rad) ** 2)) continue
    if (escortPath.some((p) => planar(p, center) < (11 + 1.14 * rad) ** 2)) continue
    if (placed.some(([p, r]) => planar(p, center) < (r + rad) ** 2)) continue
    placed.push([center, rad])
    const g = group(scene)
    g.position.copy(center)
    g.rotation.y = -frame(s, hint).yaw
    const base = mesh(g, frost ? snowShelf : island, islandMat)
    base.layers.enable(2)
    base.scale.set(rad, rise, rad)
    base.geometry = assets.lod(base.geometry, 0.32)
    const season = frost
      ? 'frost'
      : s >= FORKS[1].start && s < FORKS[1].end
        ? x < 0
          ? 'frost'
          : 'blossom'
        : s >= FORKS[2].start && s < FORKS[2].end
          ? 'amber'
          : 'green'
    if (frost) {
      const home = group(g, 0, rise * 0.016)
      home.rotation.y = -Math.sign(x) * 0.84
      const scale = Math.min(1.86, rad * 0.201)
      assets.add(home, kind, vec(), scale).layers.enable(2)
      const beds = [-1, 1].flatMap((side) =>
        [0.41, 0.72, 1.01].map((angle) => ({
          p: vec(side * Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(3.04 * scale),
          r: angle * side,
          scale: scale * 0.94,
        })),
      )
      assets.garden.add(home, 'Flowers', beds, 'frost', true)
    }
    if (millSite) {
      const mill = group(g, 0, base.scale.y * 0.015)
      const scale = rad * 0.198
      mill.rotation.y = -Math.sign(x) * 0.52
      assets.add(mill, 'Windmill', vec(0, 0, 0), scale).layers.enable(2)
      const sails = assets.add(mill, 'Sails', vec(0, 5.45, 2.86).multiplyScalar(scale), scale)
      const beds = []
      for (const side of [-1, 1]) {
        for (const [a, r, size] of [
          [0.35, 0.66, 0.14],
          [0.56, 0.58, 0.19],
          [0.75, 0.63, 0.16],
          [1.01, 0.59, 0.12],
        ]) {
          beds.push({
            p: vec(Math.sin(a) * side * rad * r, 0, Math.cos(a) * rad * r),
            scale: size * rad,
            r: a * 4 * side,
          })
        }
      }
      assets.garden.add(mill, 'Flowers', beds, season, true)
      animations.push((t) => {
        if (g.visible) sails.rotation.z = -t * 0.39 + s
      })
    }
    // Capture the resting canopy in the distant sun map. Nearby shadows
    // follow the moving leaves and the sails of each windmill.
    assets.garden.add(g, 'Tree', trees, season, true)
    assets.garden.add(g, 'Palm', palms, season, true)
    const models = []
    g.traverse((child) => {
      if (child.isMesh && child !== base && !child.isInstancedMesh) models.push(child)
    })
    scenery(g, rad, models)
    if (froth.length) {
      const lip = group(g)
      lip.rotation.y = -Math.sign(x) * (s === 2176 ? 0.48 : 0.94)
      const stream = mesh(
        lip,
        grid(
          8,
          9,
          (u, v) => {
            const w = (u - 0.5) * rad * 0.52
            const p = vec(
              w * (1 + v * 0.45),
              0.27 - 40 * v ** 1.7 - 48 * v ** 6,
              rad * 0.97 + Math.sqrt(v) * 4 + 0.08 * Math.sin(u * 42),
            )
            const col = new T.Color('#50ceff').lerp(
              new T.Color('#e6ffff'),
              Math.min(1, 0.4 + 0.28 * Math.sin(u * 32) + 0.33 * Math.sin(u * 69) + v * 0.45),
            )
            return [p, col]
          },
          true,
        ),
        water,
      )
      stream.castShadow = false
      instances(lip, bubble, foam, froth, false)
    }
  }
  const balloonStops = [
    [78, 20, 29, 3.7],
    [120, -16, 16, 3.1],
    [171, 18, -3, 3.6],
    [195, -18, -8, 4.2],
    [235, 22, -1, 4.1],
    [272, -17, -2, 3.3],
    [283, -32, 8, 4.6],
    [310, 24, 21, 3.5],
    [395, -24, 11, 4.4],
    [506, 25, 7, 4.2],
    [562, -22, 15, 5],
    [802, -29, 13, 4.6],
    [1042, -34, 17, 4, -1],
    [1142, 34, 24, 4.1, 1],
    [1175, -28, 16, 4.3, -1],
    [1444, 25, 10, 4.2],
    [1538, -23, 14, 4.9],
    [1690, 20, 23, 4],
    [1772, -20, 19, 4.6],
    [1846, 27, 12, 4.4],
    [2046, 38, 24, 5.9, 1],
    [2150, -20, 9, 5.2],
    [2230, 20, 12, 4.1],
    [2352, -16, 10, 3.2],
    [2405, 18, 22, 3.8],
    [2449, -38, 40, 4.8],
    [2490, 26, 23, 3.7],
    [2512, -18, -13, 3.6],
    [2562, 68, 61, 6.1],
    [2602, 24, -1, 6.3],
    [2625, -28, 9, 5.2],
    [2684, 23, -1, 3.3],
    [2730, -25, 16, 5.2],
    [2800, 22, 5, 4.1],
    [2867, 32, 13, 5.4],
    [LENGTH + 40, -15, 10, 4.1],
  ]
  for (const [i, [s, x, h, size, side]] of balloonStops.entries()) {
    const b = balloons[i % 3].clone()
    scene.add(b)
    b.position.copy(landscape(s, x, h, side))
    b.rotation.y = -yaw(s)
    const y = b.position.y
    b.scale.setScalar(size)
    const model = b.children[0]
    const full = model.geometry
    views.push((eye, drawDistance) => {
      const d = eye.distanceTo(b.position)
      b.visible = d < drawDistance
      model.geometry = d > 64 ? distantBalloons[i % 3] : full
    })
    animations.push((t) => {
      b.position.y = y + Math.sin(0.7 * t + i) * 0.76
      b.rotation.z = 0.08 * Math.sin(t * 0.51 + i)
    })
  }
  const parade = sunflower()
  scene.add(parade)
  const high = landscape(2615, -72, 152)
  const inset = frame(2615).right.multiplyScalar(37)
  const heading = -yaw(2615) + 0.68
  parade.position.copy(high)
  scenery(parade, 32)
  animations.push((t, progress, eye, portrait) => {
    parade.position.copy(high).addScaledVector(inset, portrait)
    parade.scale.setScalar(22 - 4.5 * portrait)
    parade.position.y = high.y + 2.8 * Math.sin(0.67 * t)
    parade.rotation.y = heading - 0.32 * portrait + 0.08 * Math.cos(0.45 * t)
    parade.rotation.z = 0.092 * Math.sin(0.92 * t)
  })
  // Two cloud decks, with a much deeper opening between them at the leap.
  // Unlike the distant horizon these stay fixed in space, so the runner
  // overtakes the upper layer and sees the lower one through its gaps.
  const cells = new Map()
  const baskets = balloonStops.map(([s, x, h, r, side]) => [landscape(s, x, h - r, side), r])
  spine.push(...lanes)
  function cloudAt(s, x, height, r, thickness = 1) {
    const center = landscape(s, x, height)
    // Drop cloud tops below the lowest nearby trail, even beside a plunge.
    const top = r * thickness * 0.59
    for (const p of spine)
      if (planar(center, p) < (12 + 1.15 * r) ** 2) center.y = Math.min(center.y, p.y - top - 13)
    // Keep cloud banks around the feet of the islands. A high side cloud
    // over the dive can otherwise cut through the mill on the lower shelf.
    for (const [isle, radius] of placed)
      if (planar(center, isle) < (radius + 1.14 * r) ** 2)
        center.y = Math.min(center.y, isle.y - top - 0.28 * radius)
    for (const [p, radius] of baskets)
      if (planar(center, p) < (radius + 1.14 * r) ** 2) center.y = Math.min(center.y, p.y - top - 2)
    const cell = Math.floor(s / 80)
    if (!cells.has(cell)) cells.set(cell, [])
    cells.get(cell).push({ p: center, r: -yaw(s), scale: vec(r, r * thickness, r) })
  }
  for (let s = 0; s < LENGTH + 55; s += 11) {
    const leap = s > 185 && s < 340
    const x = (rand() - 0.5) * 112
    cloudAt(s, x, (leap ? -69 : -30) - rand() * 16, 13 + rand() * 26)
  }
  for (let s = 23; s < 400; s += 9) {
    const r = 4 + rand() * 12
    const x = (rand() < 0.5 ? -1 : 1) * (15 + r * 1.15 + rand() * 14)
    // Let the plane skim over the cloud tops as it enters from the left.
    const channel = x < 0 && s > 230 && s < 276 ? 14 : 0
    cloudAt(s, x, -19 + rand() * 22 - channel, r, 0.58)
  }
  for (let s = 0; s < 450; s += 16) {
    const x = (rand() - 0.5) * 212
    cloudAt(s, x, -99 - rand() * 27, 20 + rand() * 34)
  }
  // Wisps beside the ascent, then a second, deeper cloud deck seen straight
  // down through the airborne gems at the top of the arc.
  for (let s = 2330; s < 2730; s += 13) {
    const side = rand() < 0.5 ? -1 : 1
    cloudAt(s, side * (23 + rand() * 43), -10 + rand() * 18, 8 + rand() * 13, 0.51)
    cloudAt(s, (rand() - 0.5) * 203, -91 - rand() * 46, 28 + rand() * 25)
  }
  // Fragments swept past the camera at the brink and the bottom of the dive.
  for (const [s, x, h, r] of [
    [65, -20, -8, 6],
    [75, 23, -10, 9],
    [91, -28, 1, 13],
    [126, 28, 8, 13],
    [140, -23, 6, 9],
    [185, 26, 13, 12],
    [241, -24, -18, 10],
    [262, 28, -23, 13],
  ])
    cloudAt(s, x, h, r, 0.52)
  const wisps = cloudGeometry(7, 5)
  for (const [cell, list] of cells) {
    const center = landscape(cell * 80 + 40, 0, -42)
    for (const entry of list) entry.p.sub(center)
    const clump = instances(scene, cloud, cloudMat, list, false)
    clump.position.copy(center)
    views.push((eye, drawDistance) => {
      const d = eye.distanceTo(center)
      clump.visible = d < drawDistance + 82
      clump.geometry = d > 145 ? wisps : cloud
    })
  }
  for (const [s, side, height = -10, offset = 3, size = 1] of [
    [157, -1, 72, 27],
    [324, 1, 3, 7, 1.35],
    [634, -1],
    [1106, 1],
    [1524, -1],
    [2076, 1],
    [2630, 1, 53, 5, 1.76],
    [LENGTH + 62, -1],
  ]) {
    const rainbow = group(scene)
    rainbow.position.copy(landscape(s, side * offset, height))
    rainbow.scale.setScalar(size)
    rainbow.rotation.y = -yaw(s) - side * 0.09
    const col = ['#ff5266', '#ff9035', '#ffda25', '#81eb57', '#4bdaff', '#aa89ff']
    for (let i = 0; i < 6; i++) {
      // Fade the ends into the sky as the runner dives below the arch.
      const band = new T.RingGeometry(40 - i * 1.25, 41.26 - i * 1.25, 54, 1, 0, Math.PI)
      const colors = []
      const pos = band.attributes.position
      for (let j = 0; j < pos.count; j++) colors.push(1, 1, 1, T.MathUtils.smoothstep(pos.getY(j), 0, 15))
      band.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
      mesh(
        rainbow,
        band,
        basic(col[i], { vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false }),
      )
    }
    scenery(rainbow, 42 * size)
    animations.push((t, progress) => {
      rainbow.visible &&= s > progress + 1
      if (!rainbow.visible) return
      for (const ring of rainbow.children)
        ring.material.opacity = 0.65 * T.MathUtils.smoothstep(s - progress, 1, 30)
    })
  }
  for (const route of [
    [0, 6, 20.5, 0.64, -0.74],
    [280, 5, 26, 1.76, 1.1],
    [424, 18, 25, 1.41, -0.67],
    [858, 2, 23, 1.71, 0.6],
    [1074, 20, 9.5, 1.16, -0.2, 'escort'],
    [1576, 5, 26, 1.63, 1.9],
    [1826, 11, 27, 1.84, -0.3],
    [2300, -10, 20, 1.61, 2.2],
    [2575, 45, 54, 1.84, 3.02, 'hover'],
    [2589, 54, 52, 0.96, 3.02, 'hover'],
    [LENGTH - 25, -6, 22, 1.56, 0.9],
  ])
    animations.push(skyWhale(scene, assets, scenery, ...route))
  return (time, camera, progress, drawDistance = 500, sunDirection) => {
    if (sunDirection && !sunlight.equals(sunDirection)) aimHalo(sunDirection)
    assets.breeze.value = time
    sky.position.copy(camera.position)
    sky.scale.setScalar(camera.far / 336)
    bank.scale.setScalar(Math.min(1, drawDistance / 500))
    // Keep both sides of the aerial parade in view on portrait screens.
    const portrait = 1 - T.MathUtils.smoothstep(camera.aspect, 0.46, 1.22)
    for (const update of views) update(camera.position, drawDistance, camera.userData.graphics.detail)
    for (const animate of animations) animate(time, progress, camera.position, portrait)
  }
}
