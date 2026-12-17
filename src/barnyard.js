import { loadModel } from './models.js'
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js'
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  MathUtils,
  Mesh,
  MeshPhysicalMaterial,
  MeshPhysicalNodeMaterial,
  MeshStandardNodeMaterial,
} from 'three/webgpu'
import {
  attribute,
  fwidth,
  mx_noise_vec3,
  normalLocal,
  normalViewGeometry,
  positionGeometry,
  positionLocal,
  positionViewDirection,
} from 'three/tsl'
import { frame, group, shadow, TAU, clamp, mix, world } from './forms.js'
import { ITEMS, routeAt } from './course.js'

const { sin, cos } = Math
const { smoothstep } = MathUtils

// Keep the fibres in each sculpted piece's local coordinates. Filter the
// short nap as the camera moves away to avoid sparkles on the broad flanks.
function surfaces(models) {
  const dye = attribute('color', 'vec3')
  const micro = mx_noise_vec3(positionGeometry.mul(128))
  const nap = mx_noise_vec3(positionGeometry.mul(38))
  const near = fwidth(positionGeometry).length().smoothstep(0.002, 0.029).oneMinus()
  const grain = micro.mul(near).add(nap.mul(0.45))
  const edge = normalViewGeometry.dot(positionViewDirection).clamp(0, 1).oneMinus().pow(2.6)
  const felt = new MeshPhysicalNodeMaterial({ roughness: 0.91, sheenRoughness: 0.84, sheen: 0.46 })
  felt.colorNode = dye.mul(grain.x.mul(0.37).add(1.19))
  felt.normalNode = normalViewGeometry.add(grain.mul(0.194)).normalize()
  felt.sheenNode = dye.mul(0.48).add(0.055)
  felt.emissiveNode = dye.mul(edge.mul(0.156).add(0.029))
  const pile = new MeshStandardNodeMaterial({ roughness: 0.98 })
  pile.positionNode = positionLocal.add(normalLocal.mul(0.009))
  pile.maskNode = micro.z.greaterThan(near.mul(-0.54).add(0.68))
  pile.colorNode = felt.colorNode.mul(1.07)
  pile.emissiveNode = felt.emissiveNode
  const glazed = (roughness, metalness, clearcoat) =>
    new MeshPhysicalMaterial({
      vertexColors: true,
      roughness,
      metalness,
      clearcoat,
      clearcoatRoughness: roughness * 0.76,
    })
  const brass = glazed(0.33, 0.51, 0.43)
  const enamel = glazed(0.25, 0.018, 0.5)
  const clay = glazed(0.55, 0.01, 0.2)
  const leather = glazed(0.54, 0.05, 0.09)
  models.traverse((m) => {
    if (!m.isMesh) return
    m.castShadow = m.receiveShadow = true
    if (/Bell|Rivets/.test(m.name)) m.material = brass
    else if (/Eye|Nose/.test(m.name)) m.material = enamel
    else if (/Muzzle|Udder|Horn/.test(m.name)) m.material = clay
    else if (/Hooves|Collar/.test(m.name)) m.material = leather
    else m.material = felt
  })
  for (const name of ['Cow', 'CowHead']) {
    const piece = models.getObjectByName(name)
    const fibre = new Mesh(piece.geometry, pile)
    fibre.name = 'Nap'
    fibre.castShadow = false
    piece.add(fibre)
  }
}

// Keep the painted socks, blaze, muzzle and eyes while varying the coat.
function coat(root, color) {
  const tint = new Color(color)
  const base = new Color(0xd86228)
  const c = new Color()
  root.traverse((m) => {
    if (!m.isMesh) return
    m.geometry = m.geometry.clone()
    const colors = m.geometry.getAttribute('color')
    for (let i = 0; i < colors.count; i++) {
      c.fromBufferAttribute(colors, i)
      if (c.r < 0.21 || c.g > c.r * 0.45 || c.b > c.r * 0.16) continue
      const light = c.r / base.r
      colors.setXYZ(i, tint.r * light, tint.g * light, tint.b * light)
    }
  })
}

// Two equal-length links connect each shoulder or hip to a foot. During
// stance the foot moves back at the ground speed. During the swing it
// follows an arc with a soft landing. Fore and hind joints bend oppositely.
function stride(body, name, length) {
  const hind = body.getObjectByName(name + 'HindNear')
  const rest = hind.position.y - (name === 'Pony' ? 0.07 : 0.06)
  const limbs = body.children
    .filter((child) => child.name.includes('Hind') || child.name.includes('Fore'))
    .map((upper) => {
      const knee = upper.name.includes('Fore') ? 1 : -1
      const delay = (upper.name.includes('Near') ? 0.14 : 0) + (knee > 0 ? 0 : 0.43)
      return { upper, lower: upper.children[0], delay, knee }
    })
  const contact = 0.27
  return (cycles) => {
    const bounce = length * 0.095 * cos(TAU * (cycles - 0.9))
    body.position.y = bounce
    for (const { upper, lower, delay, knee } of limbs) {
      const phase = (cycles + delay) % 1
      const swing = Math.max(0, (phase - contact) / (1 - contact))
      const trail = phase < contact ? 0.5 - phase / contact : smoothstep(swing, 0, 1) - 0.5
      const dx = trail * 1.36 * length
      const dy = rest + bounce - length * 0.7 * sin(Math.PI * swing) ** 2
      const flex = Math.acos(clamp(Math.hypot(dx, dy) / (2 * length), 0, 1))
      upper.rotation.z = Math.atan2(dx, dy) + knee * flex
      lower.rotation.z = -2 * knee * flex
    }
  }
}

export async function barnyard(scene, section) {
  const { scene: models } = await loadModel('barnyard.glb')
  await MeshoptSimplifier.ready
  const animate = []
  surfaces(models)
  // Keep the skeleton and all pivots identical at every distance. Only the
  // shared index changes, retaining the painted coat, normals and UVs.
  const cache = new WeakMap()
  function detail(body, cow = false) {
    const parts = []
    body.traverse((m) => {
      if (!m.isMesh) return
      const source = m.geometry
      let levels = cache.get(source)
      if (!levels) {
        levels = (cow ? [0.255, 0.11, 0.031] : [0.5, 0.18, 0.061]).map((r) => {
          if (!source.index || !MeshoptSimplifier.supported) return source
          const target = Math.max(24, Math.round((source.index.count * r) / 3)) * 3
          if (target >= source.index.count) return source
          // Black patches on the cow are vertex paint. Include that signal
          // when reducing geometry to keep their edges from blurring.
          const color = source.attributes.color
          const [indices] =
            cow && color
              ? MeshoptSimplifier.simplifyWithAttributes(
                  source.index.array,
                  source.attributes.position.array,
                  3,
                  Float32Array.from(color.array),
                  color.itemSize,
                  [0.09, 0.09, 0.09].map((w) => (color.normalized ? w / 255 : w)),
                  null,
                  target,
                  0.07,
                  ['Permissive', 'Prune'],
                )
              : MeshoptSimplifier.simplify(
                  source.index.array,
                  source.attributes.position.array,
                  3,
                  target,
                  0.07,
                  ['Permissive', 'Prune'],
                )
          if (!indices.length) return source
          const g = new BufferGeometry()
          for (const [name, attr] of Object.entries(source.attributes)) g.setAttribute(name, attr)
          g.setIndex(new BufferAttribute(indices, 1))
          return g
        })
        cache.set(source, levels)
      }
      parts.push({ m, levels })
    })
    return (distance) => {
      const d = cow ? distance * 0.6 : distance
      const level = d < 18 ? 0 : d < 59 ? 1 : 2
      for (const { m, levels } of parts) {
        m.geometry = levels[level]
        if (m.name === 'Nap') m.visible = level === 0
        else m.castShadow = distance < 98
      }
    }
  }
  function toy(name, start, end, size, w, depth) {
    const base = group(scene)
    base.name = name + ' at ' + start
    const turn = group(base)
    turn.scale.setScalar(size)
    const body = models.getObjectByName(name).clone()
    turn.add(body)
    body.position.set(0, 0, 0)
    const shade = shadow(turn, w, depth, 0.38)
    shade.position.y = 0.034 / size
    section(base, start, end)
    const place = (s, x, yaw, side = 0) => {
      const road = frame(s, side)
      base.position.copy(road.center).addScaledVector(road.right, x)
      base.quaternion.copy(road.rot)
      turn.rotation.y = yaw
    }
    function update(fn) {
      const level = detail(body, name === 'Cow')
      animate.push((s, t, x, camera) => {
        if (!base.visible) return
        fn(s, t, x)
        const distance = base.position.distanceTo(camera.position)
        base.visible = distance < (name === 'Cow' ? 285 : 180)
        if (base.visible) {
          camera.userData.hear?.(name, base.position)
          level(distance)
        }
      })
    }
    const head = body.getObjectByName(name + 'Head')
    const tail = body.getObjectByName(name + 'Tail')
    return { body, head, tail, shade, place, update, turn }
  }

  // At this scale the hooves stand entirely outside the road. Only the
  // face and tail move, keeping the clearance constant through the arch.
  const cow = toy('Cow', 744, 787, 7.35, 3.8, 1.94)
  cow.place(765, 5.5, 0, 1)
  // The pasture under the hooves is 1.08 metres below the flat track.
  cow.body.position.y = -1.15 / 7.35
  for (const x of [-1.189, 1.223]) {
    for (const z of [-0.475, 0.475]) {
      shadow(cow.turn, 0.57, 0.77, 0.54).position.set(x, -1.04 / 7.35, z)
    }
  }
  const bell = cow.body.getObjectByName('CowBell')
  const eyes = ['Near', 'Far'].map((side) => cow.head.getObjectByName('CowEye' + side))
  const ears = ['Near', 'Far'].map((side) => cow.head.getObjectByName('CowEar' + side))
  cow.update((s, t) => {
    const turn = smoothstep(s, 654, 765)
    cow.head.rotation.set(
      0.057 * sin(1.68 * t),
      -1.22 - 0.56 * turn,
      -0.12 - 0.22 * turn + 0.059 * sin(2.64 * t),
      'YXZ',
    )
    const blink = Math.max(0, cos(t * 2.45)) ** 150
    for (let i = 0; i < 2; i++) {
      eyes[i].scale.y = 1 - 0.944 * blink
      ears[i].rotation.x = (i ? -1 : 1) * (0.18 + 0.39 * Math.max(0, sin(t * 4.5 + i)) ** 8)
    }
    bell.rotation.x = 0.175 * sin(3.84 * t)
    bell.rotation.z = 0.115 * cos(4.09 * t)
    cow.tail.rotation.x = 0.54 * sin(t * 3.5) + 0.13 * cos(t * 7.7)
  })

  // Stagger the pairs so their silhouettes separate as Bouba catches them.
  // Position determines stride phase, even when the player is dashing.
  for (const [offset, x, size, tint] of [
    [0, -11.66, 1.78, 0x883b28],
    [16, 0.72, 1.57, 0xe9a551],
    [41, -11.8, 1.65, 0xdf5728],
    [65, 0.83, 1.87, 0x7d7293],
  ]) {
    const pony = toy('Pony', 1740, 2040, size, 3.1, 1.43)
    coat(pony.body, tint)
    const gallop = stride(pony.body, 'Pony', 0.68)
    pony.update((s, t) => {
      const along = clamp(1748 + offset + (s - 1510) * 0.36, 1770, 2016)
      const cycles = (along - 1700) / (size * 3.43)
      const phase = cycles * TAU
      pony.place(along, x + 0.2 * sin(t + offset), Math.PI / 2, -1)
      gallop(cycles)
      pony.head.rotation.z = -0.1 + 0.1 * sin(phase + 2.4)
      pony.head.rotation.y = Math.sign(x) * 0.61 * smoothstep(s - along, -85, -16)
      pony.tail.rotation.z = 0.2 * sin(phase - 1.3)
      pony.tail.rotation.y = 0.19 * cos(t * 5 + offset)
    })
  }

  const dog = toy('Dog', 3790, 4030, 1.49, 2.1, 1.23)
  const bound = stride(dog.body, 'Dog', 0.26)
  dog.update((s, t, x) => {
    const u = clamp(s - 3760, 0, 360)
    const along = 3838 + 0.3 * u + 0.65 * clamp(u - 90, 0, 123)
    const move = smoothstep(u, 0, 80)
    // At full chase speed the exaggerated bound takes about 170 ms.
    const cycles = (along - 3820) / 9.65
    const lane = mix(-7, Math.min(-3.9, Math.max(-8.1, x - 4.4)), move)
    dog.place(along, lane, (Math.PI / 2) * move, 0)
    bound(cycles)
    dog.tail.rotation.y = 0.68 * sin(17 * t)
    dog.head.rotation.y = -0.48 - 0.44 * smoothstep(s - along, -42, -4)
    dog.head.rotation.z = 0.12 * sin(TAU * cycles) + 0.07
    dog.head.rotation.x = 0.14 * sin(4 * t)
  })

  // Each chicken is a single character throughout the run. The same
  // articulated model leaves the course, joins Bouba and hops out at the net.
  const hens = ITEMS.filter((item) => item.type === 'chicken').map((item, index) => {
    const group3D = group(scene)
    group3D.name = item.id
    const turn = group(group3D)
    const body = models.getObjectByName('Hen').clone()
    const level = detail(body)
    turn.add(body)
    body.position.set(0, -0.64, 0)
    const head = body.getObjectByName('HenHead')
    const wings = ['Near', 'Far'].map((suffix) => ({
      wing: body.getObjectByName('HenWing' + suffix),
      leg: body.getObjectByName('HenLeg' + suffix),
      side: suffix === 'Near' ? 1 : -1,
    }))
    const shade = shadow(scene, 1.71, 1.33, 0.44)
    const side = routeAt(item.s, item.x)
    const origin = world(item.s, item.x, item.y, side)
    const phase = index * 2.74
    let merging = 1
    let waiting = false
    return (run, t, dt, finishGroup, camera) => {
      const result = run.done && finishGroup?.(item.id)
      const hen = run.flock[item.id]
      const beat = !result && hen ? hen.stride : t * 24 + phase
      let excitement
      group3D.visible = shade.visible = false
      if (result) {
        const { position, quaternion, scale, shadowPosition, progress } = result
        const bounce = Math.max(0, sin(t * 7.1 + phase)) ** 4
        group3D.position.copy(position)
        group3D.quaternion.copy(quaternion)
        group3D.translateY(bounce * 0.073 * progress)
        shade.position.copy(shadowPosition)
        shade.quaternion.copy(quaternion)
        group3D.scale.setScalar(1.25 * scale)
        shade.scale.setScalar(scale)
        shade.material.opacity = 0.42 * progress
        turn.rotation.y = -Math.PI / 2 + sin(phase + t * 3.2) * 0.33
        excitement = 1 - progress * (0.6 - bounce * 0.41)
        group3D.visible = shade.visible = scale > 0.001
        waiting = false
      } else if (run.taken.has(item.id)) {
        if (waiting) {
          origin.copy(group3D.position)
          merging = 0
          waiting = false
        }
        merging = Math.min(1, merging + dt / 0.225)
        if (merging >= 1 || run.done) return
        const arc = sin(merging * Math.PI)
        const player = world(run.s, run.x, run.y + run.radius, run.route)
        group3D.position.copy(origin).lerp(player, 1 - (1 - merging) ** 2)
        group3D.position.addScaledVector(frame(run.s, run.route).up, 1.29 * arc)
        group3D.scale.setScalar(1.25 * (1 - merging ** 2) * (1 + 0.17 * arc))
        turn.rotation.y = -Math.PI / 2 + arc * 0.51
        excitement = 1
        group3D.visible = true
      } else {
        const { s, x, y } = hen ?? item
        const distance = s - run.s
        waiting = distance > -5 && distance < 225 && !run.done
        if (!waiting) return
        excitement = hen ? 1 : 1 - smoothstep(distance, 8, 41)
        const road = frame(s, side)
        const ground = road.center.clone().addScaledVector(road.right, x)
        const lift = y - item.y
        group3D.position.copy(ground).addScaledVector(road.up, y)
        camera.userData.hear?.('Hen', group3D.position)
        group3D.quaternion.copy(road.rot)
        group3D.scale.setScalar(1.25)
        turn.rotation.y = hen ? hen.yaw : -Math.PI / 2 + 0.33 * sin(phase + 2.3 * t)
        shade.position.copy(ground).addScaledVector(road.up, 0.049)
        shade.quaternion.copy(road.rot)
        shade.scale.setScalar(1)
        shade.material.opacity = 0.45 - lift * 0.84
        group3D.visible = shade.visible = true
      }
      level(group3D.position.distanceTo(camera.position))
      shade.rotateX(-Math.PI / 2)
      const peck = (1 - excitement) * Math.max(0, cos(t * 5 + phase)) ** 5
      head.rotation.z = 0.18 * excitement - 0.72 * peck
      head.rotation.y = 0.27 * sin(t * 4.12 + phase)
      body.rotation.z = 0.09 * excitement * cos(beat) - 0.14 * peck - (hen && !result ? 0.18 : 0)
      for (const { wing, leg, side } of wings) {
        wing.rotation.x = -side * (0.08 + excitement * (1.34 + 0.88 * sin(beat)))
        leg.rotation.z = side * excitement * sin(beat * 0.58) - 0.32 * excitement
      }
    }
  })
  return (run, t, dt, finishGroup, camera) => {
    for (const pose of animate) pose(run.s, t, run.x, camera)
    for (const hen of hens) hen(run, t, dt, finishGroup, camera)
  }
}
