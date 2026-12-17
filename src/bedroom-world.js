import * as T from 'three/webgpu'
import { uv, vec2, modelScale } from 'three/tsl'
import { loadAssets } from './islands.js'
import { nightWindow } from './night-window.js'
import { toySurfaces } from './toy-surfaces.js'
import { metricUV, tactile } from './toy-grain.js'
import { toyDetail, rounded } from './toy-lod.js'
import { TAU, random, vec, mesh, group, basic, cord, vignette, combine, texture, shadow } from './forms.js'

const floor = -185
const ceiling = 450
const unit = 20
const rand = random(301)

export function bedroomAssets() {
  return loadAssets(['bedroom', 'plane'])
}

function planks() {
  return texture(
    1024,
    (ctx, w) => {
      ctx.fillStyle = '#9f512b'
      ctx.fillRect(0, 0, w, w)
      const h = w / 8
      for (let i = 0; i < 8; i++) {
        const start = ((i % 3) * w) / 6
        for (let j = -1; j < 2; j++) {
          const x = start + (j * w) / 2,
            y = i * h
          const grad = ctx.createLinearGradient(0, y, 0, y + h)
          const color = ['#ffc775', '#ebb06f', '#f4bd74', '#f9b36b'][i % 4]
          for (const [a, c] of [
            [0, '#ffd392'],
            [0.043, color],
            [0.91, color],
            [0.99, '#df965e'],
          ])
            grad.addColorStop(a, c)
          ctx.fillStyle = grad
          ctx.fillRect(x + 1, y + 1, w / 2 - 2, h - 2)
          for (let k = 0; k < 52; k++) {
            const a = x + rand() * 224,
              b = y + rand() * 110 + 9
            ctx.beginPath()
            ctx.moveTo(a, b)
            ctx.bezierCurveTo(a + 35, b - 5, a + 90, b + 5, a + 153 + rand() * 129, b + rand() * 7)
            ctx.strokeStyle = k % 2 ? '#8f421323' : '#fffea637'
            ctx.lineWidth = 0.6 + rand() * 2.2
            ctx.stroke()
          }
        }
      }
    },
    true,
  )
}

function stars(ctx, x, y, r, tint) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = (TAU * i) / 10,
      rad = r * (i % 2 ? 0.54 : 1)
    ctx.lineTo(x + Math.sin(a) * rad, y - Math.cos(a) * rad)
  }
  ctx.closePath()
  ctx.fillStyle = tint
  ctx.fill()
}

function print() {
  return texture(
    1024,
    (ctx, size) => {
      const w = 512
      ctx.scale(size / w, size / w)
      const g = ctx.createLinearGradient(0, 0, 0, w)
      g.addColorStop(0, '#344887')
      g.addColorStop(0.63, '#7284bc')
      g.addColorStop(1, '#92b8d1')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, w)
      for (let i = 0; i < 23; i++) {
        stars(ctx, rand() * 447 + 32, rand() * 423 + 35, 5 + rand() * 15, i % 3 ? '#fffbd9b8' : '#ffe77b')
      }
      for (const [x, y, r] of [
        [116, 277, 49],
        [366, 116, 53],
        [343, 391, 37],
      ]) {
        ctx.fillStyle = '#fffef1b8'
        ctx.beginPath()
        ctx.moveTo(x - r * 1.35, y + r * 0.48)
        ctx.bezierCurveTo(x - r * 2.08, y + r * 0.05, x - r * 1.62, y - r * 0.56, x - r * 0.95, y - r * 0.45)
        ctx.bezierCurveTo(x - r * 0.74, y - r * 1.37, x + r * 0.66, y - r * 1.39, x + r * 0.85, y - r * 0.49)
        ctx.bezierCurveTo(x + r * 1.75, y - r * 0.55, x + r * 1.88, y + r * 0.33, x + r * 1.32, y + r * 0.48)
        ctx.fill()
      }
    },
    true,
  )
}

function room(scene) {
  const wood = planks()
  wood.repeat.set(5, 4)
  const base = mesh(
    scene,
    new T.PlaneGeometry(1481, 1181),
    tactile('wood', uv().mul(vec2(1481, 1181)), {
      color: 0xffffff,
      roughness: 0.68,
      clearcoat: 0.14,
      clearcoatRoughness: 0.58,
      map: wood,
    }),
    530,
    floor,
    -410,
  )
  base.rotation.x = -Math.PI / 2
  base.castShadow = false
  base.layers.enable(2)
  const rug = texture(2048, (g, w) => {
    g.translate(w / 2, w / 2)
    g.scale(w / 1024, w / 1024)
    for (const [radius, color] of [
      [510, '#d7484a'],
      [487, '#f9b742'],
      [455, '#fff6ca'],
      [439, '#3fc2bc'],
      [364, '#1d9196'],
      [352, '#69dfd5'],
    ]) {
      g.beginPath()
      g.arc(0, 0, radius, 0, TAU)
      g.fillStyle = color
      g.fill()
    }
    for (let j = 0; j < 38; j++)
      stars(g, 398 * Math.cos((j * TAU) / 38), 398 * Math.sin((j * TAU) / 38), 26, '#ffec9d')
    stars(g, 0, 0, 303, '#fff3c9')
    stars(g, 0, 0, 248, '#ff9b47')
    // Two rows of embroidery frame the pile. Keep the minute threads
    // in the metric surface layer so they remain round on the oval rug.
    g.lineCap = 'round'
    g.lineWidth = 1.6
    g.setLineDash([3.5, 4])
    for (const [radius, ink] of [
      [499, '#ffb683'],
      [383, '#237686'],
      [421, '#fff4ba'],
      [337, '#218385'],
    ]) {
      g.beginPath()
      g.arc(0, 0, radius, 0, TAU)
      g.strokeStyle = ink
      g.stroke()
    }
  })
  const carpet = mesh(
    scene,
    new T.PlaneGeometry(645, 263),
    tactile('pile', uv().mul(vec2(645, 263)), {
      roughness: 0.93,
      map: rug,
      alphaTest: 0.5,
      sheen: 0.34,
      sheenColor: new T.Color('#bfe9fa'),
      sheenRoughness: 0.83,
    }),
    500,
    floor + 0.37,
    -395,
  )
  carpet.rotation.x = -Math.PI / 2
  carpet.castShadow = false
  const wallpaper = print()
  const trim = group(scene)
  for (const [x, z, width, angle] of [
    [530, -1000, 1480, 0],
    [530, 180, 1480, Math.PI],
    [-210, -410, 1180, Math.PI / 2],
    [1270, -410, 1180, -Math.PI / 2],
  ]) {
    const wall = group(scene, x, floor, z)
    wall.rotation.y = angle
    const map = wallpaper.clone()
    map.repeat.x = width / 358
    map.needsUpdate = true
    const paper = mesh(
      wall,
      new T.PlaneGeometry(width, 536),
      tactile('cloth', uv().mul(vec2(width, 536)), { roughness: 0.9, map }, 0.53),
      0,
      367,
      0,
    )
    paper.castShadow = false
    const woodwork = group(trim, x, floor, z)
    woodwork.rotation.y = angle
    rounded(woodwork, 0xffebb2, 0, 52, 1, width, 104, 4, 1.9)
    const slat = new T.BoxGeometry(1.46, 88, 1.8)
    for (let i = -width / 2 + 12; i < width / 2; i += 26) mesh(woodwork, slat, 0xf2bc7e, i, 54, 3)
    for (const [y, h, r, c] of [
      [6, 13, 9, 0xc36d41],
      [13, 3, 7, 0xffcc79],
      [96, 5, 7, 0xe6834d],
      [104, 12, 10, 0xffcc79],
      [112, 4, 8, 0xfff0b4],
      [629, 12, 12, 0xffefb5],
    ]) {
      rounded(woodwork, c, 0, y, 4, width, h, r, 1.49)
    }
  }
  const trimMesh = combine(trim)
  trimMesh.castShadow = false
  trimMesh.geometry = metricUV(trimMesh.geometry)
  trimMesh.material = tactile('wood', uv(), { vertexColors: true, roughness: 0.58, clearcoat: 0.13 }, 0.85)
  const lid = mesh(
    scene,
    new T.PlaneGeometry(1480, 1180),
    tactile('plastic', uv().mul(vec2(1480, 1180)), { color: 0xffeeca, roughness: 0.88 }, 0.69),
    530,
    ceiling,
    -410,
  )
  lid.rotation.x = Math.PI / 2
  lid.castShadow = false
}

function furniture(scene, assets, lamps) {
  const rand = random(3480484412)
  const displays = new Map()
  function place(name, p, scale = unit, r = 0) {
    if (!displays.has(name)) displays.set(name, [])
    displays.get(name).push({ p, scale, r })
  }
  function at(name, x, z, scale = unit, angle = 0, y = floor) {
    place(name, vec(x, y, z), scale, angle)
  }
  function books(x, z, angle, n, scale = unit, y = floor) {
    for (let i = 0; i < n; i++)
      at('Book' + ((n + i) % 5), x, z, scale, angle + (rand() - 0.5) * 0.49, y + i * 0.47 * scale)
    return y + n * 0.47 * scale
  }
  function stack(x, z, n, scale, angle = 0, y = floor) {
    const dx = Math.cos(angle) * 1.569 * scale,
      dz = -Math.sin(angle) * 1.569 * scale
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n - j; i++) {
        const k = i - 0.5 * (n - j - 1)
        at(
          'Block' + 'ABC'[(i + j * 2) % 3],
          x + k * dx,
          z + k * dz,
          scale,
          angle + (rand() - 0.5) * 0.101,
          y + 1.482 * scale * j,
        )
      }
  }
  const glowMap = vignette([
    [0, '#fffa8add'],
    [0.41, '#ffaa3961'],
    [1, '#ff701300'],
  ])
  function lamp(x, y, z, scale) {
    at('Lamp', x, z, scale, 0, y)
    at('Shade', x, z, scale, 0, y)
    const p = vec(x, y + 2.86 * scale, z)
    lamps.push({ p, scale })
    const bulb = new T.PointLight(0xffb263, scale * scale * 53, scale * 14.75, 2)
    bulb.position.copy(p)
    scene.add(bulb)
    const beam = new T.Sprite(
      new T.SpriteMaterial({
        map: glowMap,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    beam.position.copy(p)
    beam.scale.setScalar(9.47 * scale)
    scene.add(beam)
  }
  // The window and the small table lamps light different ends of the room.
  const bedSize = 23.2
  for (const name of ['Bed', 'Mattress', 'Quilt']) at(name, 555, -52, bedSize, Math.PI / 2)
  for (const z of [-1, -105])
    at('Pillow', 392, z, bedSize, Math.PI / 2 + (rand() - 0.5) * 0.19, floor + 4.2 * bedSize)
  at('Teddy', 475, -9, 16.3, 2.1, floor + 4.55 * bedSize)
  books(586, -92, 1.14, 2, 24, floor + 4.6 * bedSize)
  at('Nightstand', 257, -81, 23.5, Math.PI)
  at('Clock', 285, -111, 20.1, -2.62, floor + 102.75)
  lamp(227, floor + 102.75, -66, 17.4)
  at('Nightstand', -151, -157, 26.8, Math.PI / 2)
  lamp(-132, floor + 116.91, -198, 18.3)
  at('Nightstand', 1142, -862, 27, -0.78)
  lamp(1142, floor + 117.78, -862, 27.5)
  at('Desk', 695, -875, 22)
  const top = floor + 163.59
  at('Pencils', 791, -900, 26, 0.42, top)
  books(719, -896, 0.1, 4, 22, top)
  books(646, -844, -0.17, 1, 25, top)
  lamp(583, top, -886, 25)
  function shelf(x, z, angle, scale) {
    at('Shelf', x, z, scale, angle)
    const local = (u, h, v = 0) =>
      vec(u, h, v)
        .multiplyScalar(scale)
        .applyAxisAngle(vec(0, 1, 0), angle)
        .add(vec(x, floor, z))
    for (let j = 0; j < 3; j++) {
      const base = 4.245 + j * 3.481
      const split = j === 0 ? -0.21 : j === 1 ? -0.79 : 1.79
      for (const [left, right] of [
        [-5.8, split - 0.19],
        [split + 0.19, 5.8],
      ]) {
        const center = (left + right) * 0.5
        if (j === 0 && left > -5) {
          for (let k = 0; k < 4; k++)
            place('Book' + k, local(center, base + k * 0.47), scale, angle + (rand() - 0.5) * 0.18)
          continue
        }
        if (j === 1 && left < -5) {
          place('Rocket', local(center, base), scale * 0.842, angle)
          continue
        }
        let u = left + 0.532
        while (u < right) {
          const w = 0.76 + rand() * 0.291
          const k = Math.floor(rand() * 5)
          place(
            'Book' + k,
            local(u, base + 1.44 * w, 0.342),
            scale * w,
            new T.Euler(0, angle, Math.PI / 2, 'YXZ'),
          )
          u += 0.573
        }
      }
    }
    place('Teddy', local(-3.2, 15.11), scale * 0.94, angle)
    place('Rocket', local(2.2, 15.11), scale * 1.17, angle)
  }
  shelf(-157, -388, Math.PI / 2, 24)
  shelf(1214, -515, -Math.PI / 2, 26)
  shelf(996, -955, 0, 20)
  at('Teddy', 130, -247, 43, -0.46)
  at('Teddy', 102, -826, 33, 0.88)
  at('BeachBall', -133, -17, 44, 0.35)
  at('BeachBall', -66, -358, 32, -0.35)
  at('BeachBall', 883, -109, 62, -0.51)
  at('BeachBall', 874, -531, 46, -0.57)
  at('BeachBall', 68, -752, 34, -0.51)
  at('BeachBall', 1087, -780, 40, 0.35)
  at('Rocket', -90, -619, 37, 1.43)
  at('Rocket', 271, -246, 34, 2.52)
  at('Rocket', 875, -774, 30, -1.7)
  at('Rocket', 532, -737, 26, -1.1)
  stack(155, -44, 3, 14, -0.38)
  stack(19, -302, 2, 15, -0.41)
  stack(248, -408, 3, 15, 0.31)
  stack(459, -448, 3, 16, 0.91)
  stack(872, -244, 4, 24, 2.97)
  stack(1094, -383, 3, 23, -1.4)
  stack(1048, -850, 3, 20, 1.2)
  stack(340, -885, 5, 21, 0.29)
  stack(-89, -766, 4, 20, 0.62)
  stack(746, -497, 3, 18, -1.67)
  books(-64, -244, -0.7, 4, 22)
  books(1033, -205, -2.41, 6, 36)
  books(605, -461, -1.23, 7, 23)
  books(366, -400, 2.27, 3, 18)
  books(-56, -529, 1.54, 4, 28)
  books(754, -753, 1.3, 3, 19)
  books(1116, -618, 1.26, 2, 26)
  books(146, -766, 0.536, 5, 18)
  const surface = toySurfaces(scene)
  displays.set('Beads', displays.get('Teddy'))
  for (const [name, list] of displays) {
    const m = assets.scatter(scene, name, list)
    m.name = name
    m.layers.enable(2)
    const pile = surface(name, m, list)
    if (pile) assets.detail.batch(pile, [pile.geometry], [0.61])
    const kind = name.startsWith('Book') ? 'Book' : name.startsWith('Block') ? 'Block' : name
    const levels = {
      Quilt: [0.107, 0.072, 0.054, 0.04],
      Bed: [0.24, 0.15, 0.096, 0.073],
      Mattress: [0.58, 0.41, 0.3, 0.28],
      Teddy: [0.31, 0.154, 0.09, 0.062],
      Beads: [0.71, 0.42, 0.24, 0.14],
      Book: [0.19, 0.084, 0.041, 0.018],
      Block: [0.32, 0.15, 0.07, 0.031],
      Shelf: [0.26, 0.19, 0.12, 0.08],
      BeachBall: [0.41, 0.2, 0.11, 0.08],
    }[kind] ?? [0.37, 0.17, 0.085, 0.045]
    const models = levels.map((f) => assets.lod(m.geometry, f))
    assets.detail.batch(m, models, [0.38, 0.15, 0.065])
  }
  for (const [x, z, r] of [
    [130, -247, 155],
    [-66, -358, 58],
    [875, -774, 79],
    [-90, -619, 82],
    [883, -109, 121],
  ]) {
    const contact = shadow(scene, r, r * 0.75, 0.34)
    contact.position.set(x, floor + 0.21, z)
  }
  const mobile = []
  const airframe = new Map()
  const enamel = tactile('plastic', uv().mul(modelScale.x), {
    vertexColors: true,
    roughness: 0.47,
    clearcoat: 0.21,
  })
  for (const [x, y, z, k, a] of [
    [-65, 17, -389, 16, 0.47],
    [795, 59, -539, 27, 2.56],
    [400, 29, -825, 21, 2.37],
  ]) {
    const hook = group(scene, x, y, z)
    hook.rotation.y = a
    hook.rotation.x = 0.24
    hook.scale.setScalar(k)
    const plane = assets.add(hook, 'Plane', vec(), 1)
    const prop = assets.add(hook, 'Propeller', vec(2.12, 0.03, 0), 1)
    for (const part of [plane, prop]) {
      if (!airframe.has(part.geometry)) airframe.set(part.geometry, metricUV(assets.lod(part.geometry, 0.16)))
      part.geometry = airframe.get(part.geometry)
      part.material = enamel
    }
    for (const side of [-1, 1]) {
      const line = cord(
        scene,
        0xf5ebca,
        [
          [x, y, z],
          [x + side * 35, ceiling, z],
        ],
        0.31,
        1,
        5,
      )
      line.castShadow = false
    }
    mobile.push({ hook, prop, a })
  }
  return (t) => {
    for (const { hook, prop, a } of mobile) {
      hook.rotation.y = a + 0.149 * Math.sin(0.53 * t + a)
      hook.rotation.z = 0.074 * Math.cos(0.77 * t)
      prop.rotation.x = t * 3.48
    }
  }
}

function dust(scene) {
  const count = 248
  const glow = vignette([
    [0, '#fffed8'],
    [0.29, '#fff2ab9e'],
    [1, '#fffad300'],
  ])
  const specks = new T.InstancedMesh(
    new T.PlaneGeometry(),
    basic(0xffffff, {
      transparent: true,
      map: glow,
      blending: T.AdditiveBlending,
      depthWrite: false,
      opacity: 0.66,
    }),
    count,
  )
  specks.frustumCulled = false
  scene.add(specks)
  const mat = new T.Matrix4(),
    p = vec(),
    scale = vec()
  const motes = Array.from({ length: count }, () => ({
    x: rand() * 106,
    y: rand() * 106,
    z: rand() * 106,
    r: 0.071 + rand() * 0.34,
  }))
  const fold = (x, a) => x - 106 * Math.round((x - a) / 106)
  return (time, camera) => {
    for (let i = 0; i < count; i++) {
      const m = motes[i]
      p.set(
        fold(m.x + time * 0.41, camera.position.x),
        fold(m.y + Math.cos(time * 0.61 + i) * 1.2, camera.position.y),
        fold(m.z, camera.position.z),
      )
      const d = p.distanceTo(camera.position)
      const r = m.r * T.MathUtils.smoothstep(d, 1.9, 8) * (1 - T.MathUtils.smoothstep(d, 42, 53))
      specks.setMatrixAt(i, mat.compose(p, camera.quaternion, scale.setScalar(r)))
    }
    specks.instanceMatrix.needsUpdate = true
  }
}

export function bedroomWorld(scene, assets, section) {
  assets.elevation = () => floor
  assets.detail = toyDetail()
  scene.background = new T.Color('#111933')
  room(scene)
  const lamps = []
  const planes = furniture(scene, assets, lamps)
  const beams = nightWindow(scene, lamps)
  const motes = dust(scene)
  return (time, camera, s, distance, direction = vec(0.33, 0.46, -0.82)) => {
    assets.breeze.value = time
    beams(camera, direction)
    planes(time)
    motes(time, camera)
    if (scene.fog) scene.fog.color.setRGB(0.053, 0.07, 0.155)
  }
}
