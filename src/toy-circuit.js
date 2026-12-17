import * as T from 'three/webgpu'
import { uv, vec2 } from 'three/tsl'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  grid,
  mesh,
  group,
  world,
  frame,
  texture,
  combine,
  vec,
  shadow,
  TAU,
  mix,
  instances,
} from './forms.js'
import { metricUV, tactile } from './toy-grain.js'
import { toyRaces } from './toy-race.js'
import { rounded } from './toy-lod.js'

// Each motor has its own moulded slot, separated from the playable lane
// by the rolled safety rail. Mirror the two kits for the return circuit.
function slotCoat(round) {
  const map = texture(
    512,
    (g, n) => {
      g.fillStyle = round === 1 ? '#2367d8' : '#723bcc'
      g.fillRect(0, 0, n, n)
      for (const x of [0, 1]) {
        g.save()
        if (x) {
          g.translate(n, 0)
          g.scale(-1, 1)
        }
        for (const [a, b, color] of [
          [0, 52, '#172975'],
          [10, 12, '#ffc844'],
          [35, 12, '#65ecff'],
          [59, 7, '#fffada'],
          [245, 11, '#172975'],
          [235, 5, '#abc8ef'],
        ]) {
          g.fillStyle = color
          g.fillRect(a, 0, b, n)
        }
        for (let j = 0; j < 4; j++) {
          g.fillStyle = '#ffde56'
          g.fillRect(73, j * 128 + 9, 13, 72)
        }
        g.restore()
      }
      g.fillStyle = '#ffffff45'
      g.fillRect(0, 0, n, 4)
      g.fillStyle = '#1f236f'
      g.fillRect(0, n - 4, n, 4)
    },
    true,
  )
  return tactile('plastic', uv().mul(vec2(4.4, 8)), {
    map,
    roughness: 0.36,
    clearcoat: 0.49,
    clearcoatRoughness: 0.24,
    side: T.DoubleSide,
  })
}

function slot(root, { start, end, side }, sign, coat) {
  const profile = [
    [4.02, -0.16],
    [4.19, 0.02],
    [8.49, 0.02],
    [8.56, 0.52],
    [8.82, 0.52],
    [8.84, -0.74],
    [4.02, -0.74],
  ]
  const geo = grid(
    profile.length - 1,
    Math.ceil((end - start + 55) / 2.12),
    (u, v, i) => {
      const [x, y] = profile[i]
      const s = mix(start - 15, end + 40, v)
      return [world(s, 7.2 * side + sign * x, y, side), null, [(x - 4.15) / 4.4, s / 8]]
    },
    sign < 0,
  )
  const m = mesh(root, geo, coat)
  m.name = 'Slot track'
  m.layers.enable(2)
}

function marquee(text, round) {
  return texture(1024, (g, n) => {
    g.scale(1, n / 150)
    const stripe = round === 1 ? '#0c8fe1' : '#a449dc'
    g.fillStyle = '#ffbf27'
    g.fillRect(0, 0, n, 150)
    g.fillStyle = '#291857'
    g.fillRect(0, 6, n, 138)
    g.fillStyle = stripe
    g.fillRect(0, 12, n, 126)
    for (const dir of [-1, 1]) {
      g.save()
      if (dir === 1) {
        g.translate(n, 0)
        g.scale(-1, 1)
      }
      g.transform(1, 0, -0.17, 1, 7, 0)
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 6; i++) {
          g.fillStyle = (j + i) % 2 ? '#fffbd9' : '#2a1957'
          g.fillRect(i * 32 - 4, 12 + 32 * j, 32, 32)
        }
      g.restore()
    }
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = '107px "Lilita One",sans-serif'
    g.lineJoin = 'round'
    g.translate(512, 74)
    g.transform(1, 0, -0.11, 1, 0, 0)
    g.strokeStyle = '#221443'
    g.lineWidth = 16
    g.strokeText(text, 0, 5, 565)
    const gloss = g.createLinearGradient(0, -20, 0, 56)
    gloss.addColorStop(0, '#fffbe3')
    gloss.addColorStop(0.31, '#fffac9')
    gloss.addColorStop(0.33, '#ffec81')
    gloss.addColorStop(1, '#ffb61d')
    g.fillStyle = gloss
    g.fillText(text, 0, 1, 565)
  })
}

function arch(root, s, spec, finish, checks) {
  const { side, round } = spec
  const gate = group(root)
  gate.position.copy(world(s, 7.2 * side, 0, side))
  gate.quaternion.copy(frame(s, side).rot)
  const frameParts = group(gate)
  const navy = 0x291e60
  for (const d of [-1, 1]) {
    rounded(frameParts, navy, 8.74 * d, 4.52, 0, 0.68, 9.25, 1.18, 0.27)
    rounded(frameParts, 0xffbb29, 8.74 * d, 0.68, 0, 1.18, 2, 1.72, 0.38)
    for (let i = 0; i < 3; i++)
      rounded(frameParts, 0x57ecff, 8.74 * d, 2.21 + i * 2.35, 0, 0.8, 0.44, 1.28, 0.17)
  }
  rounded(frameParts, navy, 0, 9.34, 0, 19.1, 3.24, 1.32, 0.56)
  const body = combine(frameParts)
  body.material = tactile('plastic', uv(), { vertexColors: true, roughness: 0.35, clearcoat: 0.45 })
  body.geometry = metricUV(body.geometry)
  const map = marquee(finish ? 'FINISH' : round === 1 ? 'START' : 'REMATCH', round)
  const sign = tactile('plastic', uv().mul(vec2(17.3, 2.52)), {
    map,
    emissiveMap: map,
    emissive: 0xffffff,
    emissiveIntensity: 0.42,
    roughness: 0.52,
  })
  mesh(gate, new T.PlaneGeometry(17.3, 2.52), sign, 0, 9.34, 0.69)
  const bulbs = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xff9f14, emissiveIntensity: 1.04 })
  const lenses = []
  for (const d of [-1, 1])
    for (let i = 0; i < 3; i++) lenses.push({ p: vec(d * 8.74, 3.25 + 1.18 * i, 0.57) })
  const lights = instances(gate, new T.SphereGeometry(0.31, 10, 7), bulbs, lenses, false)
  const line = grid(4, 3, (u, v) => [
    world(s + 1.42 * (v - 0.5), 7.2 * side + 17 * (u - 0.5), 0.053, side),
    null,
    [u * 12, v],
  ])
  mesh(root, line, checks)
  return (run, camera) => {
    const gap = s - run.s
    // Hide the arch only while the chase camera itself passes through.
    // Other braids can still see the toy hardware from across the room.
    gate.visible = run.route !== side || gap > -1.8 || gap < -22
    lights.visible = camera.position.distanceToSquared(gate.position) < 158 ** 2
    bulbs.emissive.setHex(finish ? 0xffbe18 : gap > 35 ? 0xff074b : gap > 19 ? 0xff9900 : 0x00ff74)
  }
}

function hardware(root, spec, assets) {
  const { start, end, side } = spec
  const beams = [],
    tabs = []
  for (let s = start - 12; s < end + 39; s += 24) {
    const r = new T.Euler().setFromQuaternion(frame(s, side).rot)
    beams.push({ r, p: world(s, 7.2 * side, -1.03, side) })
    for (const d of [-1, 1]) tabs.push({ r, p: world(s, 7.2 * side + d * 8.78, 0.09, side) })
  }
  for (const [items, color, w, h, d] of [
    [beams, 0x302368, 17.4, 0.78, 1.52],
    [tabs, 0xffcb35, 0.49, 1.22, 1.34],
  ]) {
    const material = tactile('plastic', uv(), { color, roughness: 0.34, clearcoat: 0.32 })
    const geo = metricUV(new RoundedBoxGeometry(w, h, d, 1, 0.17))
    const far = metricUV(new T.BoxGeometry(w, h, d))
    assets.detail.batch(instances(root, geo, material, items), [geo, far], [0.077])
  }
}

// Foreshorten the same enamel badge onto the racing surface. The upright
// copy stays readable over a crest, where the flat strip is still hidden.
function brakePrint() {
  return texture(512, (g, n) => {
    g.beginPath()
    g.roundRect(0, 0, n, n, 40)
    g.clip()
    g.fillStyle = '#211440'
    g.fillRect(0, 0, n, n)
    g.fillStyle = '#ffdb35'
    for (let x = -64; x < n; x += 87) {
      for (const y of [0, 458]) {
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x + 43, y)
        g.lineTo(x + 8, y + 54)
        g.lineTo(x - 35, y + 54)
        g.fill()
      }
    }
    const gloss = g.createLinearGradient(0, 68, 0, 444)
    gloss.addColorStop(0, '#ff6154')
    gloss.addColorStop(0.34, '#ff173b')
    gloss.addColorStop(1, '#c10031')
    g.fillStyle = gloss
    g.strokeStyle = '#ffb967'
    g.lineWidth = 8
    g.beginPath()
    g.roundRect(21, 72, 470, 368, 34)
    g.fill()
    g.stroke()
    for (const x of [51, 461]) {
      g.fillStyle = '#ff8092'
      for (let y = 110; y < 415; y += 42) g.fillRect(x - 9, y, 18, 19)
    }
    g.lineCap = 'round'
    for (const [tint, width, offset] of [
      ['#761037', 100, 8],
      ['#fff9df', 72, 0],
    ]) {
      g.lineWidth = width
      g.strokeStyle = tint
      g.beginPath()
      for (const dir of [-1, 1]) {
        g.moveTo(256 - 118 * dir, 146 + offset)
        g.lineTo(256 + 118 * dir, 366 + offset)
      }
      g.stroke()
    }
  })
}

function brakeMarker(root, side, { start, end, x, width }, map) {
  const badge = tactile('plastic', uv().mul(2.28), {
    map,
    alphaTest: 0.5,
    emissiveMap: map,
    emissive: 0xffffff,
    roughness: 0.4,
  })
  const strip = grid(3, 18, (u, v) => [world(mix(start, end, v), x + (u - 0.5) * width, 0.065, side)])
  mesh(root, strip, badge).castShadow = false
  const sign = group(root)
  const edge = 7.2 * side + 3.78 * Math.sign(x - 7.2 * side)
  sign.position.copy(world(start, edge, 0, side))
  sign.quaternion.copy(frame(start, side).rot)
  const post = group(sign)
  rounded(post, 0x291e60, 0, 1.71, 0, 0.34, 1.74, 0.39, 0.12)
  rounded(post, 0xffc326, 0, 1.21, 0, 0.54, 0.52, 0.62, 0.11)
  rounded(post, 0x291e60, 0, 3.1, 0, 2.45, 2.45, 0.52, 0.24)
  combine(post)
  mesh(sign, new T.PlaneGeometry(2.28, 2.28), badge, 0, 3.1, 0.27).castShadow = false
  return (run, t, state) => {
    sign.visible = run.route !== side || run.s < start + 2.5 || run.s > start + 23
    const age = state?.brake?.start === start ? run.time - state.brake.time : Infinity
    badge.emissiveIntensity = age < 0.4 ? 1.9 - 4 * age : 0.34 + 0.16 * Math.sin(t * 9)
  }
}

// Two little fans of red and amber sparks peel off the contact patch.
// The burst follows the roller for a fraction of a second even at full dash.
function brakeSparks(scene) {
  const colors = [0xff1649, 0xffbc22, 0xfff3a5].map((c) => new T.Color(c).multiplyScalar(2))
  const sparks = instances(
    scene,
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial(),
    Array.from({ length: 18 }, (_, i) => ({ p: vec(), c: colors[i % 3] })),
    false,
  )
  sparks.visible = sparks.frustumCulled = false
  const fleck = new T.Object3D()
  return (run) => {
    const hit = run.toyRace?.brake
    const age = hit ? run.time - hit.time : Infinity
    sparks.visible = age < 0.44 && !run.crash
    if (!sparks.visible) return
    sparks.position.copy(world(run.s, run.x, 0.14, run.route))
    sparks.quaternion.copy(frame(run.s, run.route).rot)
    for (let i = 0; i < sparks.count; i++) {
      const d = i % 2 ? -1 : 1
      const u = Math.max(0, (age - (i % 7) * 0.028) / 0.27)
      const size = 0.13 * Math.max(0, Math.sin(Math.PI * Math.min(1, u)))
      fleck.position.set(d * (run.radius * 0.48 + 1.64 * u), 4.8 * u * (1 - u), u * (3 + (i % 4)))
      fleck.rotation.set(-0.74 + u, 0.44 * d, i)
      fleck.scale.set(size, size, size * 4)
      fleck.updateMatrix()
      sparks.setMatrixAt(i, fleck.matrix)
    }
    sparks.instanceMatrix.needsUpdate = true
  }
}

function hubcaps() {
  const map = texture(128, (g, n) => {
    g.fillStyle = '#ffca31'
    g.fillRect(0, 0, n, n)
    g.translate(64, 64)
    g.fillStyle = '#26214e'
    g.beginPath()
    g.arc(0, 0, 56, 0, TAU)
    g.fill()
    g.fillStyle = '#fff7bd'
    for (let i = 0; i < 5; i++) {
      g.rotate(TAU / 5)
      g.fillRect(0, -6, 57, 12)
    }
    g.fillStyle = '#ffa421'
    g.beginPath()
    g.arc(0, 0, 25, 0, TAU)
    g.fill()
  })
  return new T.MeshStandardMaterial({ map, metalness: 0.34, roughness: 0.28, side: T.DoubleSide })
}

function racer(parent, model, spec, index, caps, show, lod) {
  const { start, side } = spec
  const sign = index ? 1 : -1
  const vehicle = group(parent)
  const car = model(vehicle, index ? 'Bumble' : 'Sprint')
  car.rotation.y = Math.PI / 2
  const wheels = []
  const rim = new T.CircleGeometry(0.33, 12)
  for (const x of [-1.53, 1.48])
    for (const d of [-1, 1]) wheels.push(mesh(car, rim, caps, x, 0.544, d * 1.506))
  const contact = shadow(vehicle, 3.9, 6.6, 0.66)
  contact.position.y = 0.019
  return (race, camera, t) => {
    const s = race?.opponents[index] ?? start - 10.8
    const road = frame(s, side)
    vehicle.position.copy(world(s, 7.2 * side + sign * 6.43, 0.04, side))
    vehicle.quaternion.copy(road.rot)
    const distance = camera.position.distanceTo(vehicle.position)
    vehicle.visible = distance < 182
    if (!vehicle.visible) return
    if (race) camera.userData.hear?.(index ? 'blue' : 'red', vehicle.position)
    car.position.y = 0.022 * Math.sin(t * 46 + index)
    car.rotation.x = 0.021 * Math.sin(t * 14.1 + index)
    for (const wheel of wheels) {
      wheel.visible = distance < 46
      wheel.rotation.z = -(s - start) / 0.544
    }
    show(car, lod(distance))
  }
}

export function toyCircuits(scene, assets, model, show, lod) {
  const caps = hubcaps()
  const badge = brakePrint()
  const sparks = brakeSparks(scene)
  const checks = texture(
    128,
    (g, n) => {
      g.fillStyle = '#201346'
      g.fillRect(0, 0, n, n)
      g.fillStyle = '#fffdda'
      g.fillRect(0, 0, n / 2, n / 2)
      g.fillRect(n / 2, n / 2, n / 2, n / 2)
    },
    true,
  )
  const paint = tactile('plastic', uv().mul(1.42), { map: checks, roughness: 0.46 })
  const rounds = toyRaces.map((spec) => {
    const { round, start, end, side } = spec
    const root = group(scene)
    const coat = slotCoat(round)
    for (const d of [-1, 1]) slot(root, spec, d, coat)
    hardware(root, spec, assets)
    const markers = spec.pads.map((pad) => brakeMarker(root, side, pad, badge))
    const begin = arch(root, start, spec, false, paint)
    const finish = arch(root, end, spec, true, paint)
    const cars = [0, 1].map((i) => racer(root, model, spec, i, caps, show, lod))
    const center = world((start + end) / 2, 7.2 * side, 0, side)
    return (run, t, distance, camera) => {
      root.visible = camera.position.distanceTo(center) < distance + (end - start) / 2
      if (!root.visible) return
      begin(run, camera)
      finish(run, camera)
      const state = run.toyRace?.round === round ? run.toyRace : null
      for (const marker of markers) marker(run, t, state)
      for (const car of cars) car(state, camera, t)
    }
  })
  return (run, t, distance, camera) => {
    sparks(run)
    for (const update of rounds) update(run, t, distance, camera)
  }
}
