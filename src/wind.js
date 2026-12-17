import * as T from 'three/webgpu'
import { grid, mesh, basic, random, vec, frame, world, TAU } from './forms.js'

// A tapered slipstream follows the actual velocity, including sideways drift
// and descent, instead of pointing backwards along a fixed world axis.
export function wind(scene, camera) {
  const rand = random(743)
  const n = 7,
    segments = 12
  const lines = grid(1, n * (segments + 1) - 1, () => [vec()])
  const stream = mesh(
    scene,
    lines,
    basic(0xbaffff, {
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  stream.frustumCulled = false
  const attr = lines.attributes.position.setUsage(T.DynamicDrawUsage)
  const mask = []
  for (let i = 0; i < lines.index.count; i += 6)
    if ((i / 6) % (segments + 1) !== segments) mask.push(...lines.index.array.slice(i, i + 6))
  lines.setIndex(mask)

  // Camera space streaks keep the middle of the frame completely clear.
  scene.add(camera)
  const rays = Array.from({ length: 42 }, (_, i) => ({
    a: ((i + rand()) / 42) * TAU,
    len: 0.25 + 0.29 * rand(),
    width: 0.001 + rand() * 0.004,
    phase: rand(),
    speed: 1.55 + 1.24 * rand(),
  }))
  const edge = new T.InstancedMesh(
    grid(1, 4, (u, v) => [vec(v - 0.5, (u - 0.5) * Math.sin(Math.PI * v), 0)]),
    basic(0xc9f9ff, {
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.22,
      blending: T.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      fog: false,
    }),
    rays.length,
  )
  edge.frustumCulled = false
  edge.renderOrder = 10
  camera.add(edge)
  const pose = new T.Object3D()
  let intensity = 0
  return (run, t, dt, live) => {
    const speed = run.physics?.velocity.length() ?? run.speed
    const target = live && !run.respawn ? T.MathUtils.smoothstep(speed, 57, 71) : 0
    intensity = live ? T.MathUtils.lerp(intensity, target, 1 - Math.exp(-11 * dt)) : 0
    edge.visible = stream.visible = intensity > 0.012
    if (!stream.visible) return
    const road = frame(run.s, run.route || run.x)
    const forward = run.physics?.velocity.clone().normalize() ?? road.forward
    const up = road.right.clone().cross(forward).normalize()
    const right = forward.clone().cross(up)
    const center = run.physics?.center ?? world(run.s, run.x, run.y + run.radius)
    stream.material.opacity = intensity * 0.53
    const p = vec(),
      q = vec()
    for (let i = 0; i < n; i++) {
      const angle = Math.PI * (0.1 + (0.8 * i) / (n - 1)) + 0.15 * Math.sin(t * 7 + i)
      const phase = (t * 3.4 + i * 0.382) % 1
      const side = i % 2 ? -1 : 1
      const offset = right
        .clone()
        .multiplyScalar(side * Math.sin(angle))
        .addScaledVector(up, Math.cos(angle) * 0.84 + 0.18)
      for (let j = 0; j <= segments; j++) {
        const u = j / segments
        const lag = phase * 2.7 + u * 2.3 - 0.85
        const radius = 1.03 + 0.16 * Math.sin(1.7 * lag + 0.18 * i) + 0.088 * lag
        const width = Math.sin(Math.PI * u) * Math.sin(phase * Math.PI) * 0.046
        p.copy(center)
          .addScaledVector(forward, -lag * run.radius)
          .addScaledVector(offset, run.radius * radius)
        for (let k = 0; k < 2; k++) {
          q.copy(p).addScaledVector(offset, width * (k - 0.5))
          attr.setXYZ((i * (segments + 1) + j) * 2 + k, q.x, q.y, q.z)
        }
      }
    }
    attr.needsUpdate = true
    const half = 0.22 * Math.tan((camera.fov * Math.PI) / 360)
    edge.material.opacity = 0.29 * intensity
    rays.forEach(({ a, len, width, phase, speed }, i) => {
      const u = (t * speed + phase) % 1
      const x = Math.cos(a) * camera.aspect,
        y = Math.sin(a)
      const dist = (0.76 + 0.74 * u) / Math.max(Math.abs(Math.cos(a)), Math.abs(y))
      pose.position.set(x * dist * half, y * dist * half, -0.22)
      pose.rotation.z = Math.atan2(y, x)
      pose.scale.set(half * len * Math.hypot(x, y), half * width * Math.sin(Math.PI * u), 1)
      pose.updateMatrix()
      edge.setMatrixAt(i, pose.matrix)
    })
    edge.instanceMatrix.needsUpdate = true
  }
}
