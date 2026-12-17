import { landing } from './reunion.js'
import * as T from 'three/webgpu'
import { winter } from './level.js'
import { worldInto } from './path.js'
import {
  vec,
  random,
  world,
  frame,
  mesh,
  basic,
  group,
  TAU,
  grid,
  texture,
  vignette,
  clamp,
} from './forms.js'

// Instanced effects share geometry and a single transform upload per batch.
function batch(scene, geo, mat, capacity) {
  const part = new T.InstancedMesh(geo, mat, capacity)
  const pose = new T.Object3D()
  const color = new T.Color()
  part.count = 0
  part.frustumCulled = false
  scene.add(part)
  return {
    add(p, c, x, y = x, z = x, rotation = 0, tilt = 0, yaw = 0, facing) {
      if (part.count >= capacity || x < 0.0001) return
      pose.position.copy(p)
      if (facing) {
        pose.quaternion.copy(facing)
        pose.rotateZ(rotation)
      } else pose.rotation.set(tilt, yaw, rotation, 'YXZ')
      pose.scale.set(x, y, z)
      pose.updateMatrix()
      part.setMatrixAt(part.count, pose.matrix)
      part.setColorAt(part.count++, color.set(c))
    },
    begin() {
      part.count = 0
    },
    end() {
      part.visible = part.count > 0
      part.instanceMatrix.needsUpdate = true
      if (part.instanceColor) part.instanceColor.needsUpdate = true
    },
  }
}

function star() {
  const shape = new T.Shape()
  shape.moveTo(0, 1.52)
  for (const [a, b, x, y] of [
    [0.08, 0.12, 1, 0],
    [0.08, -0.12, 0, -1.52],
    [-0.08, -0.12, -1, 0],
    [-0.08, 0.12, 0, 1.52],
  ])
    shape.quadraticCurveTo(a, b, x, y)
  return new T.ShapeGeometry(shape, 4)
}

const party = [0x37e1bf, 0xff427c, 0xffe128, 0xff7c33, 0x68b4ff, 0xbf4aff]
export function effects(scene) {
  const rand = random(378)
  const shine = batch(scene, star(), basic(0xffffff, { side: T.DoubleSide }), 130)
  const glowMat = basic(0xffedb5, {
    map: vignette([
      [0, '#fff'],
      [0.11, '#ffffff8e'],
      [0.45, '#ffffff18'],
      [1, '#ffffff00'],
    ]),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  })
  const glows = batch(scene, new T.PlaneGeometry(1, 1), glowMat, 340)
  const confetti = batch(scene, new T.PlaneGeometry(1, 1), basic(0xffffff, { side: T.DoubleSide }), 240)
  const dust = batch(
    scene,
    new T.IcosahedronGeometry(1, 1),
    basic(0xffffff, { transparent: true, opacity: 0.57, depthWrite: false }),
    120,
  )
  const streaks = batch(
    scene,
    new T.SphereGeometry(1, 8, 6),
    basic(0xffffff, { transparent: true, opacity: 0.8, depthWrite: false }),
    90,
  )
  const batches = [glows, shine, confetti, dust, streaks]
  const snow =
    winter &&
    batch(
      scene,
      new T.PlaneGeometry(1, 1),
      basic(0xffffff, {
        map: vignette([
          [0, '#fff'],
          [0.37, '#f5ffffef'],
          [0.76, '#e1fbff77'],
          [1, '#e1fbff00'],
        ]),
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
        side: T.DoubleSide,
      }),
      650,
    )
  if (snow) batches.push(snow)
  const badge = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const a = (TAU * i) / 10,
      radius = i % 2 ? 0.54 : 1
    badge[i ? 'lineTo' : 'moveTo'](Math.sin(a) * radius, Math.cos(a) * radius)
  }
  badge.closePath()
  const starGeo = new T.ExtrudeGeometry(badge, {
    depth: 0.18,
    bevelSegments: 3,
    bevelSize: 0.093,
    bevelThickness: 0.065,
  })
  const dizzy = Array.from({ length: 5 }, (_, i) =>
    mesh(
      scene,
      starGeo,
      new T.MeshStandardMaterial({
        color: i % 2 ? 0xff9638 : 0xffe128,
        emissive: i % 2 ? 0xf45500 : 0xffbf02,
        emissiveIntensity: 0.75,
        roughness: 0.36,
      }),
    ),
  )
  const motes = Array.from({ length: winter ? 638 : 206 }, () => ({
    x: (rand() - 0.5) * 35,
    s: rand() * 43,
    h: rand() * 11,
    phase: rand() * TAU,
    r: 0.13 + rand() * 0.28,
  }))
  const particles = []
  let drift = 0
  function spawn(kind, p, v, duration, size, color, gravity = 0) {
    particles.push({ kind, p, v, life: duration, duration, size, color, gravity, a: rand() * TAU })
  }
  function burst(e, run) {
    const route = run.route || run.x
    const center = world(run.s, run.x, run.y + (run.body?.lift ?? run.radius), route)
    const { rot } = frame(run.s, route)
    if (e.type === 'fall' && e.obstacle) {
      for (let i = 0; i < 34; i++) {
        const a = (i / 34) * TAU
        const reach = rand() * 6 + 3
        const v = vec(Math.cos(a) * reach, Math.sin(a) * reach + 2, 1.4 + rand() * 2.2).applyQuaternion(rot)
        const p = center.clone().addScaledVector(v, 0.095)
        if (i % 2) spawn('shine', p, v, 0.52 + rand() * 0.28, 0.14 + rand() * 0.23, 0xffef53, 12)
        else spawn('puff', p, v.multiplyScalar(0.63), 0.28 + rand() * 0.35, 0.14 + rand() * 0.21, 0xfffaf3, 4)
      }
    }
    if (e.type === 'pop') {
      const { x, forward } = landing(run, e.index)
      const radius = 0.82 * Math.cbrt(1 + 0.6 * Math.max(0, run.friends.length - e.index))
      const origin = world(run.s, 0, run.y + radius)
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU
        const v = vec(
          0.92 * x + 3.45 * Math.sin(a),
          6 + 3.8 * Math.cos(a),
          -forward + rand() - 0.5,
        ).applyQuaternion(rot)
        const p = origin.clone().addScaledVector(v, 0.087)
        spawn('shine', p, v, 0.38 + rand() * 0.28, 0.076 + rand() * 0.109, party[i % 6], 16)
      }
    }
    if (e.type === 'gem' || e.type === 'friend' || e.type === 'kiki' || e.type === 'rare') {
      const small = e.type === 'gem'
      const count = small ? 7 : 22
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU
        const power = small ? 4 + rand() * 2 : 5 + rand() * 6
        const p = center.clone().add(
          vec(Math.sin(a), Math.cos(a), 0.31)
            .multiplyScalar(run.radius * 0.8)
            .applyQuaternion(rot),
        )
        const v = vec(Math.sin(a) * power, 1.8 + Math.cos(a) * power, run.done ? 0 : -14).applyQuaternion(rot)
        spawn(
          'shine',
          p,
          v,
          small ? 0.19 + rand() * 0.16 : 0.39 + rand() * 0.22,
          small ? 0.082 + rand() * 0.06 : 0.16 + rand() * 0.14,
          small || e.type === 'rare' ? 0xffff98 : party[i % 6],
          9,
        )
      }
    }
    if (['jump', 'double', 'land', 'bounce', 'break'].includes(e.type)) {
      for (let i = 0; i < 18; i++) {
        const a = TAU * rand()
        const p = center
          .clone()
          .add(vec(0.61 * Math.sin(a), 0.18 - run.radius, 0.61 * Math.cos(a)).applyQuaternion(rot))
        const v = vec(4 * Math.sin(a), 1.6 * rand(), 3 * Math.cos(a)).applyQuaternion(rot)
        spawn(
          'puff',
          p,
          v,
          0.25 + rand() * 0.22,
          0.08 + rand() * 0.14,
          winter || e.type === 'double' ? 0xefffff : 0xffe0b0,
          3,
        )
      }
    }
    if (e.type === 'finish') {
      for (let i = 0; i < 218; i++) {
        // Throw the paper above the catcher so the follow camera can
        // travel through the finish arch without crossing the confetti.
        const p = center
          .clone()
          .add(vec(rand() * 15 - 7.5, rand() * 8 + 1, rand() * 5 - 14).applyQuaternion(rot))
        spawn(
          'paper',
          p,
          vec(rand() * 3 - 1.5, rand() * 6, rand() * 0.65).applyQuaternion(rot),
          2 + rand() * 2.9,
          0.05 + rand() * 0.091,
          party[i % 6],
          3,
        )
      }
    }
  }
  const motePosition = vec()
  function update(run, t, dt, live, camera) {
    for (const b of batches) b.begin()
    // Keep a particle's attachment on its source road even if its local
    // x offset crosses the seam between diverging branches.
    const route = run.route || run.x
    const f = frame(run.s, route)
    for (const point of motes) {
      const offset = ((point.s - (run.s % 43) + 43) % 43) - 6
      if (snow) {
        // Wrap in a moving strip along the path. Only the falling motion
        // and a little wind shift a flake while the camera passes it.
        const height = 11 - ((point.h + t * (0.66 + point.r * 1.7)) % 11)
        const size = (0.043 + point.r ** 2 * 1.05) * clamp((offset + 6) * 0.21, 0, 1)
        worldInto(
          motePosition,
          run.s + offset,
          point.x + Math.round((run.x - point.x) / 35) * 35 + Math.sin(point.phase + t * 1.14),
          height + 0.29 * Math.sin(point.phase + t * 0.73),
          route,
        )
        snow.add(motePosition, 0xfaffff, size, size, size, 0, f.pitch - 0.24, -f.yaw)
        continue
      }
      worldInto(
        motePosition,
        run.s + offset,
        point.x + Math.sin(point.phase + t * 0.58),
        point.h + 0.31 * Math.cos(point.phase + t * 0.91),
        route,
      )
      const size = point.r * (0.64 + 0.35 * Math.sin(point.phase + 2 * t)) * clamp((offset + 6) * 0.27, 0, 1)
      glows.add(motePosition, 0xffea99, size)
    }
    for (let i = 0; i < dizzy.length; i++) {
      const m = dizzy[i]
      m.visible = !!run.crash?.obstacle
      if (!m.visible) continue
      const u = run.crash.age,
        a = u * 6.3 + (TAU * i) / dizzy.length
      const spread = run.radius * 1.14
      const p = vec(
        spread * Math.sin(a),
        run.radius + 0.52 + 0.16 * Math.sin(2 * a + u * 5),
        spread * Math.cos(a) * 0.67,
      )
      m.position.copy(p.applyQuaternion(f.rot)).add(run.physics.center)
      m.quaternion.copy(f.rot)
      m.rotateX(-0.36)
      m.rotateY(0.6 * Math.sin(a))
      m.rotateZ(a + u)
      m.scale.setScalar((i % 2 ? 0.187 : 0.235) * T.MathUtils.smoothstep(u, 0.13, 0.35))
    }
    if (live && !run.respawn) {
      drift += dt
      const interval = run.dash ? 0.012 : 0.035
      while (drift > interval) {
        drift -= interval
        if (run.dash || run.speed > 63) {
          const a = TAU * rand()
          const p = world(
            run.s,
            run.x + 1.23 * run.radius * Math.sin(a),
            run.y + run.radius * (1 + Math.cos(a)),
            route,
          )
          spawn(
            'line',
            p,
            vec(run.vx * 0.6, run.vy * 0.5, -16).applyQuaternion(f.rot),
            0.22,
            0.02 + rand() * 0.042,
            run.hard ? 0xffd675 : 0xb6ffff,
          )
        }
        if (run.grounded && (winter || (!run.dash && run.speed <= 63))) {
          const p = world(run.s - 0.36, run.x + (rand() - 0.5) * run.radius, 0.16 + run.y, route)
          const v = vec(rand() - 0.5, rand() * 0.75, rand() * 0.6).applyQuaternion(f.rot)
          spawn(
            'puff',
            p,
            v,
            0.22 + rand() * 0.16,
            0.056 + rand() * 0.074,
            winter || run.surface === 'ice' ? 0xd8ffff : 0xffe8c1,
          )
        }
      }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const q = particles[i]
      q.life -= dt
      if (q.life <= 0) {
        particles.splice(i, 1)
        continue
      }
      const u = 1 - q.life / q.duration
      const size = q.size * (1 - u * u)
      q.v.y -= q.gravity * dt
      q.p.addScaledVector(q.v, dt)
      if (q.kind === 'shine') {
        shine.add(q.p, q.color, size, size, size, q.a + u * 1.6, 0, 0, camera.quaternion)
        glows.add(q.p, 0xffffb9, size * 7, size * 7, size * 7, 0, 0, 0, camera.quaternion)
      } else if (q.kind === 'paper') {
        q.p.x += Math.cos(q.a + t * 7) * dt * 0.6
        confetti.add(q.p, q.color, size, 2.1 * size, size, u * 13 + q.a, u * 9 + q.a, u * 11)
      } else if (q.kind === 'line') {
        streaks.add(q.p, q.color, size, size, 1.62 * (1 - u), 0, run.vy * 0.039, -f.yaw - run.vx * 0.024)
      } else dust.add(q.p, q.color, size, size * 0.8, size)
    }
    for (const b of batches) b.end()
  }
  return {
    burst,
    update,
    clear() {
      particles.length = 0
      drift = 0
    },
  }
}

// Backlit grove leading into the first fork.
export function grove(scene, assets, section) {
  if (winter) return () => {}
  const canopy = group(scene)
  section(canopy, 482, 593, 440)
  const rand = random(79)
  const trunks = []
  const shrubs = []
  const flowers = []
  const beams = []
  const map = texture(128, (ctx, n) => {
    const g = ctx.createLinearGradient(0, 0, n, 0)
    for (const [u, a] of [
      [0, 0],
      [0.18, 0.12],
      [0.45, 0.65],
      [0.63, 0.66],
      [0.91, 0.08],
      [1, 0],
    ])
      g.addColorStop(u, 'rgba(255,244,169,' + a + ')')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, n, n)
    ctx.globalCompositeOperation = 'destination-in'
    const v = ctx.createLinearGradient(0, 0, 0, n)
    for (const [u, a] of [
      [0, 0],
      [0.32, 0.81],
      [0.85, 1],
      [1, 0.1],
    ])
      v.addColorStop(u, 'rgba(255,255,255,' + a + ')')
    ctx.fillStyle = v
    ctx.fillRect(0, 0, n, n)
  })
  for (const d of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const s = 494 + j * 16 + (d < 0 ? 0 : 3.7)
      const { rot } = frame(s, d)
      const x = d * (j < 3 ? 12.35 : 14)
      const p = world(s, x, -0.36, d)
      const scale = 2.27 + rand() * 0.61
      // Follow the bank through the grove. An upright tree on the lower
      // shoulder would sweep its crown across the line of sight to Kiki.
      const turn = () =>
        new T.Euler().setFromQuaternion(
          rot.clone().multiply(new T.Quaternion().setFromAxisAngle(vec(0, 1, 0), rand() * TAU)),
        )
      trunks.push({ p, r: turn(), scale: vec(scale, scale * 1.09, scale) })
      const knoll = mesh(canopy, new T.SphereGeometry(1, 12, 8), 0x6ab73c)
      knoll.position.copy(world(s, x, -2.94, d))
      knoll.quaternion.copy(rot)
      knoll.scale.set(6.7, 3.05, 9.6)
      for (let k = -3; k <= 3; k++) {
        const z = s + k * 1.97
        const offset = 3.25 + 0.54 * rand()
        const h = 3.05 * Math.sqrt(1 - (offset / 6.7) ** 2 - ((z - s) / 9.6) ** 2) - 2.97
        const list = k % 2 ? shrubs : flowers
        const plant = vec(-d * offset, h + 2.94, s - z)
          .applyQuaternion(rot)
          .add(knoll.position)
        list.push({ p: plant, r: turn(), scale: 1.24 + rand() * 0.81 })
      }
    }
  }
  assets.garden.add(canopy, 'Tree', trunks)
  assets.garden.add(canopy, 'BananaPlant', shrubs)
  assets.garden.add(canopy, 'Flowers', flowers)
  for (const s of [516, 532, 546, 564, 582]) {
    for (let i = 0; i < 5; i++) {
      const x = rand() * 11 - 5
      const w = i === 0 ? 7 : 1 + rand() * 2.9
      const { forward } = frame(s, x)
      const beam = mesh(
        canopy,
        grid(1, 1, (u, v) => {
          const p = world(s, x - 9 * v + (u - 0.5) * w * (1 - v * 0.65), -0.16 + v * 15, x)
          p.addScaledVector(forward, -4 * v)
          return [p]
        }),
        basic(0xffde90, {
          map,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          side: T.DoubleSide,
        }),
      )
      beams.push({ beam, s: s + rand() * 2, alpha: i === 0 ? 0.34 : 0.17 })
    }
  }
  return (s, t) => {
    if (!canopy.visible) return
    for (const { beam, s: at, alpha } of beams) {
      beam.visible = s > at - 52 && s < at + 2
      if (!beam.visible) continue
      const gust = Math.sin(t * 1.76 - at * 0.17)
      beam.position.x = 0.23 * gust
      beam.material.opacity =
        alpha * clamp((at - s + 2) / 6, 0, 1) * clamp((52 + s - at) / 15, 0, 1) * (0.87 + 0.13 * gust)
    }
  }
}
