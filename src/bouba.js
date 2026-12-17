import * as T from 'three/webgpu'
import {
  attribute,
  color,
  mix as blend,
  mx_noise_vec3,
  positionLocal,
  normalLocal,
  normalViewGeometry,
  positionViewDirection,
  uniform,
  vec3,
} from 'three/tsl'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { airPose } from './air-pose.js'
import { vec, grid, mesh, oval, paint, basic, group, mix, clamp, cord } from './forms.js'

// The solver supplies the bulk strain and rotation. These finer radial masses
// ride the material as it rolls, so contact dents can rebound and propagate
// around the skin independently of the motion of the centre of mass.
export class Membrane {
  constructor() {
    const poly = new T.IcosahedronGeometry(1, 10)
    poly.deleteAttribute('uv')
    poly.deleteAttribute('normal')
    this.geo = mergeVertices(poly)
    const p = this.geo.attributes.position
    this.unit = p.array.slice()
    this.radius = new Float32Array(p.count).fill(1)
    this.speed = new Float32Array(p.count)
    this.tension = new Float32Array(p.count)
    const pairs = new Set()
    const ids = this.geo.index.array
    for (let i = 0; i < ids.length; i++) {
      const a = ids[i],
        b = ids[i % 3 === 2 ? i - 2 : i + 1]
      pairs.add(Math.min(a, b) * p.count + Math.max(a, b))
    }
    this.edges = new Uint16Array([...pairs].flatMap((k) => [Math.floor(k / p.count), k % p.count]))
    this.geo.computeVertexNormals()
    this.geo.boundingSphere = new T.Sphere(vec(), 2)
    this.geo.setAttribute('materialPoint', new T.BufferAttribute(this.unit, 3))
    this.soft = new Float32Array(p.count)
    this.gear = new Float32Array(p.count)
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i)
      this.soft[i] = 1 + 0.014 * Math.cos(5 * y + 2 * x) + 0.011 * Math.sin(6 * x + 3 * z)
      this.gear[i] = 0.995 + 0.195 * Math.cos(7 * Math.atan2(x, y)) * (1 - z * z)
    }
    this.spin = new T.Quaternion()
    this.inverse = new T.Quaternion()
    this.normal = vec()
    this.reset()
  }
  reset() {
    this.spin.identity()
    this.radius.fill(1)
    this.speed.fill(0)
    this.hardness = this.squeeze = this.velocity = 0
  }
  // Friends pop out after the gameplay simulation has stopped.
  impact(force) {
    this.velocity += force
  }
  integrate(dt, hard, floor) {
    this.hardness = mix(this.hardness, hard ? 1 : 0, 1 - Math.exp(-dt * 17))
    const h = this.hardness
    this.velocity -= dt * (185 * this.squeeze + 9 * this.velocity)
    this.squeeze = clamp(this.squeeze + dt * this.velocity, -0.22, 0.38)
    const { unit, normal, radius: r, speed: v, edges, tension: f } = this
    f.fill(0)
    for (let k = 0; k < edges.length; k += 2) {
      const i = edges[k],
        j = edges[k + 1]
      const pull = (r[i] - r[j]) * 190
      f[i] -= pull
      f[j] += pull
    }
    let volume = 0
    for (const a of r) volume += a * a * a
    const pressure = (1 - volume / r.length) * 250
    // Load bulges the soft skin around the contact patch. The pressure term
    // redistributes that volume and travelling waves survive lift-off.
    const strain = normal.length()
    const load = (0.105 + 0.24 * Math.max(0, 1 - strain)) * (1 - h)
    for (let i = 0; i < r.length; i++) {
      const j = i * 3
      const y = unit[j] * normal.x + unit[j + 1] * normal.y + unit[j + 2] * normal.z
      const bulge = load * clamp(-y / floor, 0, 1) ** 2
      const spring = (mix(this.soft[i], this.gear[i], h) + bulge - r[i]) * (1160 + 1510 * h)
      v[i] += dt * (spring + pressure + f[i] - v[i] * (19 + 35 * h))
      r[i] = clamp(r[i] + v[i] * dt, 0.25, 1.5)
      if (y * r[i] < -floor) {
        r[i] = -floor / y
        v[i] = Math.min(0, v[i])
      }
    }
  }
  update(dt, hard, spin, up, floor) {
    const parts = Math.max(1, Math.ceil(dt * 120))
    for (let i = 1; i <= parts; i++) {
      // Transform the floor plane into the rotating material frame. Sweep the
      // contact patch between frames even when one render spans several ticks.
      this.inverse.slerpQuaternions(this.spin, spin, i / parts).invert()
      this.normal.copy(up).applyQuaternion(this.inverse)
      this.integrate(dt / parts, hard, floor)
    }
    this.spin.copy(spin)
    const coords = this.geo.attributes.position
    for (let i = 0; i < this.radius.length; i++) {
      const j = i * 3,
        d = this.radius[i]
      coords.setXYZ(i, this.unit[j] * d, this.unit[j + 1] * d, this.unit[j + 2] * d)
    }
    coords.needsUpdate = true
    this.geo.computeVertexNormals()
  }
  // Pin facial features and the sprout to the nearby patch of deformed skin.
  support(q) {
    let d = 0,
      w = 0
    for (let i = 0; i < this.radius.length; i++) {
      const j = i * 3
      const cosine = q.x * this.unit[j] + q.y * this.unit[j + 1] + q.z * this.unit[j + 2]
      if (cosine < 0.985) continue
      const weight = (cosine - 0.985) ** 2
      d += weight * this.radius[i]
      w += weight
    }
    return w ? d / w : 1
  }
}

const white = paint(0xfffdf5, 0.32),
  black = paint(0x301b39, 0.37),
  eyes = paint(0x221638, 0.24)
const highlight = basic(0xffffff),
  pink = paint(0xff7992, 0.5)
function sprout(parent) {
  const g = group(parent)
  for (const sign of [-1, 1]) {
    const shape = grid(
      10,
      16,
      (u, v) => {
        const w = Math.sin(Math.PI * v) ** 0.64
        const p = vec(
          v * sign * (sign < 0 ? 0.59 : 0.49),
          Math.sin(v * 2.35) * (0.32 + (sign > 0 ? 0.16 : 0)) - 0.1 + w * (1 - Math.abs(2 * u - 1)) * 0.086,
          (u - 0.5) * 0.51 * w + v * 0.12,
        )
        return [p, new T.Color(sign > 0 ? '#64cc25' : '#92e42a').lerp(new T.Color('#edff4c'), v * 0.66)]
      },
      sign > 0,
    )
    mesh(g, shape, paint(0xffffff, 0.48, { side: T.DoubleSide, vertexColors: true }))
    cord(
      g,
      0xbced37,
      Array.from({ length: 8 }, (_, i) => {
        const v = i / 10
        return [
          v * sign * (sign < 0 ? 0.59 : 0.49),
          Math.sin(v * 2.35) * (0.32 + (sign > 0 ? 0.16 : 0)) - 0.097 + 0.086 * Math.sin(Math.PI * v) ** 0.64,
          v * 0.12,
        ]
      }),
      0.019,
      8,
    )
  }
  return g
}

// In flight Bouba uses the original game’s small ink smile and arc blink.
export function face(parent, kiki = false, player = false) {
  const fp = group(parent)
  const lids = []
  const sockets = [],
    pupils = []
  for (const side of [-1, 1]) {
    const socket = group(fp, side * 0.35, 0.105, 0.916)
    socket.rotation.y = side * 0.19
    sockets.push(socket)
    if (player) {
      const lid = group(fp, side * 0.35, 0.105, 0.94)
      lid.rotation.y = side * 0.29
      cord(
        lid,
        black,
        [
          [-0.17, -0.05, 0.035],
          [0, 0.06, 0.04],
          [0.17, -0.05, 0.035],
        ],
        0.04,
        12,
        6,
      )
      lid.visible = false
      lids.push(lid)
    }
    oval(socket, white, 0, 0, 0, 0.224, 0.266, 0.112)
    const pupil = group(socket, -side * 0.026, 0.014, 0.071)
    pupils.push(pupil)
    oval(pupil, eyes, 0, 0, 0, 0.142, 0.187, 0.079)
    oval(pupil, highlight, -0.044, 0.074, 0.067, 0.041)
    oval(pupil, highlight, 0.05, -0.067, 0.067, 0.017)
    if (kiki) {
      const brow = roundedBrow(socket)
      brow.rotation.z = side * 0.32
    } else {
      const cheek = oval(fp, pink, side * 0.577, -0.135, 0.805, 0.146, 0.072, 0.036)
      cheek.rotation.y = side * 0.64
      cheek.rotation.z = side * 0.13
    }
  }
  const mouth = group(fp, 0, -0.165, 0.973)
  const arc = cord(
    mouth,
    black,
    [
      [-0.155, 0.017, 0],
      [0, -0.082, 0.006],
      [0.155, 0.017, 0],
    ],
    0.033,
    16,
  )
  for (const i of [-1, 1]) oval(mouth, black, i * 0.155, 0.017, 0, 0.033)
  if (kiki) {
    mouth.rotation.z = Math.PI
    arc.scale.y = 0.7
  }
  const smile = group(fp, 0, -0.19, 0.982)
  oval(smile, black, 0, 0, 0, 0.153, 0.143, 0.037)
  oval(smile, pink, 0, -0.066, 0.028, 0.108, 0.061, 0.019)
  smile.visible = false
  return {
    root: fp,
    pose(t, vx, happy, hard = false, airborne = 0, flightTime = 0) {
      const blink = t % 3.9 < 0.13 && t > 0.2 ? Math.max(0.055, Math.abs((t % 3.9) - 0.065) * 15) : 1
      const closed = airborne > 0.55 && flightTime >= 1.02 && (flightTime - 1.02) % 2.35 < 0.12
      sockets.forEach((s, i) => {
        s.visible = !closed
        if (player) lids[i].visible = closed
        s.scale.y = mix(blink * (hard ? 0.62 : 1), 0.87, airborne)
        s.scale.x = 1 - 0.08 * airborne
        const pupil = pupils[i]
        pupil.scale.set(1 - 0.21 * airborne, 1 - 0.21 * airborne, 1)
        pupil.position.set(
          (i ? -0.028 : 0.028) + vx * 0.006 * (1 - airborne),
          0.014 + 0.034 * airborne,
          0.071,
        )
      })
      mouth.visible = !happy || airborne >= 0.16
      mouth.scale.set(1 + 0.48 * airborne, 1 + 0.32 * airborne, 1)
      smile.visible = !mouth.visible
    },
  }
}
function roundedBrow(socket) {
  return cord(
    socket,
    black,
    [
      [-0.23, 0.09, 0.11],
      [0, 0.12, 0.12],
      [0.22, 0.13, 0.11],
    ],
    0.045,
    8,
  )
}
function velvet(material, geometry, p, pigment, sheen, rimLight) {
  const skin = new T.MeshPhysicalNodeMaterial({
    roughness: 0.97,
    specularIntensity: 0.1,
    sheen: 0.56,
    sheenRoughness: 0.88,
  })
  // Noise is evaluated in the undeformed skin coordinates, so both the
  // nap and the pattern stay attached through rolling and compression.
  const fiber = mx_noise_vec3(p.mul(91))
  const nap = mx_noise_vec3(p.mul(17))
  const weave = fiber.x.mul(0.34).add(nap.y.mul(0.105)).add(1)
  skin.colorNode = pigment.mul(p.y.mul(0.13).add(1)).mul(weave)
  skin.normalNode = normalViewGeometry.add(fiber.mul(0.115)).normalize()
  skin.sheenNode = sheen.mul(0.52)
  const rim = normalViewGeometry.dot(positionViewDirection).clamp(0, 1).oneMinus().pow(2.15)
  skin.emissiveNode = rimLight.mul(rim.mul(weave))
  mesh(material, geometry, skin)
  // Two very short clipped layers give the silhouette visible pile.
  // Both share the membrane's live position and normal buffers.
  for (const [length, cut] of [
    [0.013, -0.09],
    [0.026, 0.155],
  ]) {
    const fibers = new T.MeshStandardNodeMaterial({ roughness: 1 })
    fibers.positionNode = positionLocal.add(normalLocal.mul(length))
    fibers.maskNode = fiber.z.greaterThan(cut)
    fibers.colorNode = skin.colorNode.mul(1.09)
    fibers.emissiveNode = skin.emissiveNode.mul(1.3)
    const coat = mesh(material, geometry, fibers)
    coat.castShadow = false
  }
}

// Put the dye on the mesh. Baking each friend's colour into the shader
// created four expensive pipelines the first time each face came into view.
let plush
export function friendFur(parent, geometry, tint) {
  const count = geometry.attributes.position.count
  const dye = new T.BufferAttribute(new Float32Array(count * 3), 3)
  const c = new T.Color(tint)
  for (let i = 0; i < count; i++) dye.setXYZ(i, c.r, c.g, c.b)
  geometry.setAttribute('dye', dye)
  if (plush) {
    for (const { material, castShadow } of plush) mesh(parent, geometry, material).castShadow = castShadow
    return
  }
  const start = parent.children.length
  const p = positionLocal.normalize()
  const pigment = attribute('dye', 'vec3')
  const light = blend(pigment, color(0xffffff), 0.34)
  velvet(
    parent,
    geometry,
    p,
    blend(pigment, light, p.y.mul(0.22).add(0.15).clamp(0, 1)),
    light,
    light.mul(0.34),
  )
  plush = parent.children.slice(start).map(({ material, castShadow }) => ({ material, castShadow }))
}

export function avatar(parent) {
  const root = group(parent)
  // Compose deformation * rotation * material point. This common transform
  // keeps every feature attached while the contact patch stays on the road.
  const shape = group(root)
  shape.matrixAutoUpdate = false
  const material = group(shape)
  const shell = new Membrane()
  const hard = uniform(0)
  const p = attribute('materialPoint', 'vec3').normalize()
  // Asymmetric freckles across the back keep the roll legible from behind.
  const dot = (x, y, z, size) =>
    p.dot(vec3(x, y, z).normalize()).smoothstep(Math.cos(size + 0.035), Math.cos(size - 0.035))
  const mark = dot(0.46, -0.18, -1, 0.17)
    .max(dot(0.06, 0.07, -1, 0.235))
    .max(dot(-0.39, 0.22, -1, 0.128))
    .max(dot(1, -0.16, 0.36, 0.17))
    .max(dot(-1, 0.31, 0.43, 0.185))
    .max(dot(-0.74, -1, -0.18, 0.155))
  const base = blend(color(0x24bced), color(0xa42beb), hard)
  const light = blend(color(0xa6fff4), color(0xf4acff), hard)
  const tint = p.y.mul(0.22).add(0.15).add(mark.mul(0.68)).clamp(0, 1)
  velvet(
    material,
    shell.geo,
    p,
    blend(base, light, tint),
    blend(color(0x75dfef), color(0xde91fc), hard),
    blend(vec3(0.09, 0.28, 0.33), vec3(0.23, 0.12, 0.27), hard),
  )
  const mask = face(material, false, true)
  mask.root.rotation.x = -0.285
  const flight = airPose(mask.root)
  const attachments = mask.root.children.map((child) => {
    const pin = child.position.clone()
    const direction = pin.clone().normalize().applyQuaternion(mask.root.quaternion)
    return { child, pin, direction, length: pin.length() }
  })
  const leaves = sprout(material)
  const stem = vec(0, 1, -0.1).normalize()
  const up = vec()
  const strain = new T.Matrix3()
  const neutral = new T.Matrix3().set(1.035, 0, 0, 0, 0.96, 0, 0, 0, 1.035)
  const upright = new T.Quaternion()
  let growth = 0.82,
    joy = 0,
    finish = 0
  return {
    root,
    shell,
    reset() {
      growth = 0.82
      joy = finish = 0
      flight.reset()
      shell.reset()
    },
    react(type) {
      if (type === 'friend' || type === 'rare') joy = 0.74
    },
    update(dt, t, r, rest, camera) {
      joy -= dt
      finish = r.done ? finish + dt : 0
      const settle = r.done ? T.MathUtils.smoothstep(finish, 0, 0.57) : rest ? 1 : 0
      const spin = material.quaternion
      spin.fromArray(r.spin).slerp(upright, settle)

      const body = r.body
      if (body) {
        strain.fromArray(body.deform).transpose()
        if (settle) {
          for (let i = 0; i < 9; i++)
            strain.elements[i] = mix(strain.elements[i], neutral.elements[i], settle)
        }
      } else {
        strain.copy(neutral)
      }
      shape.matrix.setFromMatrix3(strain)
      shape.matrixWorldNeedsUpdate = true
      const lift = body ? mix(body.lift / body.radius, 0.93, settle) : 0.93
      if (body?.normal) up.fromArray(body.normal)
      else up.set(0, 1, 0)
      const floor = r.grounded ? Math.max(0.05, lift * up.y) : Infinity
      // Pull the contact plane back through the strain tensor. A climbing
      // branch can have a different normal from the main banked surface.
      up.applyMatrix3(strain.transpose())
      const norm = up.length()
      shell.update(dt, r.hard > 0, spin, up, floor)
      growth = !rest && body ? body.radius : mix(growth, r.radius, 1 - Math.exp(-dt * 10))
      const pulse = 1 - shell.squeeze + settle * 0.027 * Math.sin(t * 3.35)
      const width = growth / Math.sqrt(pulse)
      root.scale.set(width, growth * pulse, width)
      root.translateY(lift * root.scale.y)
      const smile = flight.update(dt, r, spin, root, rest ? null : camera)
      hard.value = shell.hardness

      mask.pose(t, r.vx, joy > 0 || (!r.grounded && r.vy > 1), r.hard > 0, smile, flight.age)
      for (const { child, pin, direction, length } of attachments) {
        const d = shell.support(direction)
        const clearance = floor + d * direction.dot(shell.normal)
        // The soft features fold flush as their patch rolls under the body.
        const exposed = T.MathUtils.smoothstep(clearance / norm, 0, 0.4)
        child.position.copy(pin).multiplyScalar((d + length - 0.98 - 0.235 * (1 - exposed)) / length)
      }
      const d = shell.support(stem)
      const clearance = floor + d * stem.dot(shell.normal)
      const spread = T.MathUtils.smoothstep(clearance / norm, 0.02, 0.73)
      leaves.position.copy(stem).multiplyScalar(d - 0.033 + 0.047 * spread)
      leaves.rotation.set(0.1 * Math.sin(t * 5), 0.43, 0.09 * Math.sin(t * 6))
      leaves.scale.setScalar(Math.max(0.01, spread) * (1 - shell.hardness * 0.97))
    },
  }
}
