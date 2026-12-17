import * as T from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { frame, grid, mesh, mix, paint, texture, world, TAU } from './forms.js'

// Keep the rings round in metres on both the broad run-ups and narrow fork.
function canvas(width, length) {
  return texture(1024, (c, w) => {
    c.scale(w / width, w / length)
    const g = c.createLinearGradient(0, 0, width, 0)
    for (const [t, tint] of [
      [0, '#ac1138'],
      [0.09, '#f12442'],
      [0.5, '#ff4445'],
      [0.91, '#f12442'],
      [1, '#ac1138'],
    ])
      g.addColorStop(t, tint)
    c.fillStyle = g
    c.fillRect(0, 0, width, length)
    const count = Math.max(1, Math.floor(length / width))
    const radius = Math.min(length / count, width) * 0.41
    for (let i = 0; i < count; i++) {
      for (const [size, tint, weight] of [
        [1.01, '#be113d', 0.123],
        [1, '#fff3cf', 0.091],
        [0.88, '#ffcd37', 0.044],
        [0.25, '#fff3cf', 0.055],
      ]) {
        c.beginPath()
        c.strokeStyle = tint
        c.lineWidth = radius * weight
        c.arc(width / 2, ((i + 0.5) * length) / count, radius * size, 0, TAU)
        c.stroke()
      }
    }
    c.strokeStyle = '#fff3d4bd'
    c.lineCap = 'round'
    c.lineWidth = 0.029
    c.setLineDash([0.11, 0.064])
    c.strokeRect(0.19, 0.19, width - 0.38, length - 0.38)
  })
}

export function trampolines(yarn) {
  const steel = paint(0xebf7ff, 0.23, { metalness: 0.74, side: T.DoubleSide })
  const gold = paint(0xffb521, 0.29, { metalness: 0.31, side: T.DoubleSide })
  const rim = new T.MeshPhysicalMaterial({
    color: 0xff293a,
    roughness: 0.31,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
    side: T.DoubleSide,
  })
  const tray = paint(0x362763, 0.42, { side: T.DoubleSide })
  const mats = new Map()
  return (parent, road, start, route) => {
    const { end, sample } = road
    const { left, right } = sample(start)
    const length = end - start
    const margin = 1.04
    const width = right - left - 2 * margin
    const moving = []
    // Sample every component in the local road frame. In particular, the
    // last jump is so steep that a world-Y displacement barely moves the bed.
    function piece(nx, ny, surface) {
      const weights = []
      const geometry = grid(nx, ny, (u, v) => {
        const [s, cross, height, travel, uv] = surface(u, v)
        // A flared approach changes width along the springs. Keep their
        // endpoints registered to the physical edges of the bed.
        const bounds = sample(s)
        const x = mix(bounds.left, bounds.right, (cross - left) / (right - left))
        if (travel !== undefined) {
          const n = frame(s, route).up.multiplyScalar(travel)
          weights.push(s, x, n.x, n.y, n.z)
        }
        return [world(s, x, bounds.y + height, route), null, uv]
      })
      if (weights.length) geometry.setAttribute('spring', new T.Float32BufferAttribute(weights, 5))
      return geometry
    }
    function assemble(material, parts) {
      const geo = parts.length === 1 ? parts[0] : mergeGeometries(parts)
      const spring = geo.attributes.spring
      if (spring) {
        geo.deleteAttribute('spring')
        geo.attributes.position.setUsage(T.DynamicDrawUsage)
        geo.attributes.normal.setUsage(T.DynamicDrawUsage)
        moving.push({ geo, weights: spring.array, base: geo.attributes.position.array.slice() })
      }
      const m = mesh(parent, geo, material)
      if (material === steel) m.userData.reflectors = true
    }
    const deck = (u) => mix(left + margin, right - margin, u)
    const along = (v) => mix(start, end, v)
    const steps = Math.ceil(length * 2.4)
    const key = width + '/' + length
    if (!mats.has(key)) {
      const normalMap = yarn.normalMap.clone()
      normalMap.repeat.set(width * 1.7, length * 1.7)
      mats.set(
        key,
        paint(0xffffff, 0.68, {
          map: canvas(width, length),
          normalMap,
          normalScale: new T.Vector2(0.13, 0.13),
        }),
      )
    }
    assemble(mats.get(key), [piece(24, steps, (u, v) => [along(v), deck(u), 0.024, 1, [u, v]])])
    const pan = [piece(4, steps, (u, v) => [along(v), mix(right, left, u), -0.65])]
    const tubing = [],
      cords = [],
      coils = []
    for (const d of [-1, 1]) {
      const edge = (inset) => (d < 0 ? left : right) - d * inset
      pan.push(piece(1, steps, (u, v) => [along(v), edge(0), -0.65 * (d > 0 ? u : 1 - u)]))
      tubing.push(
        piece(8, steps, (u, v) => [
          along(v),
          edge(0.103 + 0.218 * Math.cos(TAU * u)),
          d * 0.21 * Math.sin(TAU * u),
        ]),
      )
      cords.push(
        piece(6, steps, (u, v) => [
          along(v),
          edge(margin + 0.095 * Math.cos(TAU * u)),
          d * 0.08 * Math.sin(TAU * u),
          1,
        ]),
      )
      const lip = d < 0 ? start : end
      for (const x of [left + 0.103, right - 0.103]) {
        tubing.push(
          piece(8, 1, (u, v) => [lip, x + v * 0.218 * Math.cos(TAU * u), d * v * 0.21 * Math.sin(TAU * u)]),
        )
      }
      tubing.push(
        piece(12, 8, (u, v) => [
          lip - d * (0.13 + 0.13 * Math.cos(v * TAU)),
          mix(left, right, u),
          d * 0.082 * Math.sin(v * TAU),
        ]),
      )
      pan.push(piece(4, 1, (u, v) => [lip, mix(left, right, u), -0.65 * (d > 0 ? v : 1 - v)]))
      // True helical springs span the open channel between the rolled
      // hem and the fixed frame. Their free ends follow the moving fabric.
      const count = Math.round(length / 0.61)
      for (let i = 0; i < count; i++) {
        const center = along((i + 0.5) / count)
        coils.push(
          piece(24, 4, (u, v) => {
            const turn = u * TAU * 4
            const r = 0.115 + 0.031 * Math.cos(v * TAU)
            return [
              center + r * Math.cos(turn),
              edge(mix(0.24, margin, u) + 0.031 * Math.sin(v * TAU)),
              0.005 + r * Math.sin(turn),
              u,
            ]
          }),
        )
      }
    }
    assemble(tray, pan)
    assemble(rim, tubing)
    assemble(gold, cords)
    assemble(steel, coils)
    let active = false
    return (run) => {
      const near = (!route || run.route === route) && run.s >= start - 1 && run.s <= end + 32
      const travel = near ? (road.surface === 'soft' ? run.compression : run.takeoffTravel) || 0 : 0
      if (Math.abs(travel) < 0.001 && !active) return
      active = !!travel
      for (const { geo, weights, base } of moving) {
        const p = geo.attributes.position
        for (let i = 0; i < p.count; i++) {
          const j = i * 3,
            k = i * 5
          const ds = weights[k] - Math.min(end, run.s)
          const dx = weights[k + 1] - run.x
          const push = travel * (0.32 + 0.68 * Math.exp(-0.29 * (dx * dx + ds * ds)))
          p.setXYZ(
            i,
            base[j] - weights[k + 2] * push,
            base[j + 1] - weights[k + 3] * push,
            base[j + 2] - weights[k + 4] * push,
          )
        }
        p.needsUpdate = true
        geo.computeVertexNormals()
      }
    }
  }
}
