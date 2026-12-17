import * as T from 'three/webgpu'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const TAU = Math.PI * 2
export const clamp = T.MathUtils.clamp
export const mix = T.MathUtils.lerp
export const vec = (x, y, z) => new T.Vector3(x, y, z)
export function random(seed = 37) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export { frame, world, landscape, yaw } from './path.js'
export const group = (parent, x = 0, y = 0, z = 0) => {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent?.add(g)
  return g
}
export const paint = (color, roughness = 0.62, opts = {}) =>
  new T.MeshStandardMaterial({ color, roughness, ...opts })
export const basic = (color, opts = {}) => new T.MeshBasicMaterial({ color, ...opts })
export function mesh(parent, geometry, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, mat?.isMaterial ? mat : paint(mat))
  m.position.set(x, y, z)
  m.castShadow = m.receiveShadow = !m.material.isMeshBasicMaterial
  parent?.add(m)
  return m
}
const ball = new T.SphereGeometry(1, 16, 10)
export function oval(parent, mat, x, y, z, w, h = w, d = w) {
  const m = mesh(parent, ball, mat, x, y, z)
  m.scale.set(w, h, d)
  return m
}
export function rounded(parent, mat, x, y, z, w, h, d, r = 0.12) {
  return mesh(parent, new RoundedBoxGeometry(w, h, d, 2, r), mat, x, y, z)
}
export function cord(parent, mat, points, r = 0.05, n = 18, edges = 8) {
  const path = new T.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : vec(...p))))
  return mesh(parent, new T.TubeGeometry(path, n, r, edges), mat)
}
// Swept profile with smooth normals. The profile supplies closed or open sections.
export function grid(nx, ny, get, reverse = false) {
  const coords = [],
    uvs = [],
    indices = [],
    colors = []
  for (let i = 0; i <= ny; i++)
    for (let j = 0; j <= nx; j++) {
      const [p, c, uv] = get(j / nx, i / ny, j, i)
      coords.push(p.x, p.y, p.z)
      if (c) colors.push(c.r, c.g, c.b)
      uvs.push(...(uv || [j / nx, i / ny]))
      const a = i * (nx + 1) + j,
        b = a + nx + 1
      if (i < ny && j < nx)
        indices.push(...(reverse ? [a, b, a + 1, b, b + 1, a + 1] : [a, a + 1, b, b, a + 1, b + 1]))
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  if (colors.length) geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.userData.grid = { nx, ny, reverse }
  geo.computeVertexNormals()
  return geo
}
export function texture(size, draw, repeat = false) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  draw(c.getContext('2d'), size)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  if (repeat) map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}
export function vignette(stops) {
  return texture(128, (ctx, n) => {
    const g = ctx.createRadialGradient(n / 2, n / 2, 1, n / 2, n / 2, n / 2)
    for (const [x, color] of stops) g.addColorStop(x, color)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, n, n)
  })
}
let shade
export function shadow(parent, w, d = w, opacity = 0.55) {
  shade ||= vignette([
    [0, '#fff'],
    [0.47, '#ffffffc0'],
    [0.8, '#ffffff33'],
    [1, '#ffffff00'],
  ])
  const m = mesh(
    parent,
    new T.PlaneGeometry(w, d),
    basic(0x48234c, {
      map: shade,
      transparent: true,
      opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  )
  m.rotation.x = -Math.PI / 2
  return m
}
// Bake static decorative parts into one draw, preserving linear albedo.
export function combine(root, double = false) {
  const parts = []
  root.updateMatrixWorld(true)
  const inverse = root.matrixWorld.clone().invert()
  root.traverse((m) => {
    if (!m.isMesh) return
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, m.matrixWorld))
    const color = m.material.color
    const values = []
    const vc = g.attributes.color
    for (let i = 0; i < g.attributes.position.count; i++) {
      values.push(
        color.r * (vc ? vc.getX(i) : 1),
        color.g * (vc ? vc.getY(i) : 1),
        color.b * (vc ? vc.getZ(i) : 1),
      )
    }
    for (const key of Object.keys(g.attributes))
      if (key !== 'position' && key !== 'normal') g.deleteAttribute(key)
    g.setAttribute('color', new T.Float32BufferAttribute(values, 3))
    parts.push(g)
  })
  if (!parts.length) return
  const g = mergeGeometries(parts)
  for (const p of parts) p.dispose()
  root.clear()
  return mesh(
    root,
    g,
    paint(0xffffff, 0.65, { vertexColors: true, side: double ? T.DoubleSide : T.FrontSide }),
  )
}
export function instances(parent, geometry, mat, transforms, shadows = true) {
  if (!transforms.length) return
  const m = new T.InstancedMesh(geometry, mat, transforms.length)
  transforms.forEach(({ p, r = 0, scale = 1, c }, i) => {
    const angles = typeof r === 'number' ? new T.Euler(0, r, 0) : r
    const size = typeof scale === 'number' ? vec(scale, scale, scale) : scale
    m.setMatrixAt(i, new T.Matrix4().compose(p, new T.Quaternion().setFromEuler(angles), size))
    if (c) m.setColorAt(i, c)
  })
  m.castShadow = shadows
  m.receiveShadow = true
  parent.add(m)
  return m
}
