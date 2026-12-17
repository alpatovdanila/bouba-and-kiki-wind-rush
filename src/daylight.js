import * as T from 'three/webgpu'
import { mix, positionWorld, uniform } from 'three/tsl'
import { vec } from './forms.js'
import { level, bedroom, winter, farm } from './level.js'
import { world } from './path.js'

const skyDirection = vec(-0.75, 0.88, -0.45).normalize()
const rad = Math.PI / 180

// Opaque PCF shadows only sample depth. WebGPU still binds a colour
// attachment for this pass, so give it one channel instead of four.
class DepthShadow extends T.ShadowNode {
  setupRenderTarget(shadow, builder) {
    const target = super.setupRenderTarget(shadow, builder)
    const { renderer } = builder
    if (renderer.backend.isWebGPUBackend && !renderer.shadowMap.transmitted)
      target.shadowMap.texture.format = T.RedFormat
    return target
  }
}

// Sliding the sun can require another bake mid-race. Include every static
// island in that one depth pass, even sections culled by the chase camera.
class CourseShadow extends DepthShadow {
  renderShadow(frame) {
    const hidden = []
    frame.scene.traverse((obj) => {
      if (!obj.layers.isEnabled(2)) return
      for (let o = obj; o; o = o.parent)
        if (!o.visible) {
          o.visible = true
          hidden.push(o)
        }
    })
    try {
      super.renderShadow(frame)
    } finally {
      for (const obj of hidden) obj.visible = false
    }
  }
}

// Low-frequency blue skylight and reflected ground colour, with a bright
// horizon for the enamel and metal. This map supplies indirect PBR lighting.
// Direct sunlight and the shadows it casts are evaluated separately.
function skyLight() {
  const w = 256,
    h = 128
  const pixels = new Uint16Array(w * h * 4)
  const [ground, horizon, zenith] = {
    orchard: [
      [0.24, 0.156, 0.17],
      [0.48, 0.62, 0.85],
      [0.16, 0.33, 0.79],
    ],
    winter: [
      [0.55, 0.65, 0.79],
      [0.57, 0.79, 1],
      [0.12, 0.33, 0.94],
    ],
    bedroom: [
      [0.26, 0.14, 0.1],
      [0.3, 0.24, 0.34],
      [0.12, 0.15, 0.32],
    ],
    farm: [
      [0.36, 0.205, 0.083],
      [0.87, 0.669, 0.47],
      [0.16, 0.355, 0.74],
    ],
  }[level].map((rgb) => new T.Color(...rgb))
  const c = new T.Color()
  for (let i = 0; i < h; i++) {
    const latitude = Math.PI * ((i + 0.5) / h - 0.5)
    const y = Math.sin(latitude)
    if (y < 0) c.copy(horizon).lerp(ground, Math.min(1, -y * 2.9))
    else c.copy(horizon).lerp(zenith, Math.sqrt(y))
    for (let j = 0; j < w; j++) {
      const a = 2 * Math.PI * ((j + 0.5) / w - 0.5)
      const dir = vec(Math.cos(a) * Math.cos(latitude), y, Math.sin(a) * Math.cos(latitude))
      const lobe = Math.max(0, skyDirection.dot(dir))
      // Long, pale rectangular highlights from a four-pane window opposite
      // the amber lamplight. Both are reflected in the enamel and brass.
      const pane =
        bedroom &&
        dir.x > 0.88 &&
        y > -0.08 &&
        y < 0.39 &&
        Math.abs(y - 0.15) > 0.017 &&
        Math.abs(dir.z) < 0.29 &&
        Math.abs(dir.z) > 0.017
          ? 3.9
          : 0
      const halo = bedroom ? 1.65 * lobe ** 7 + 11 * lobe ** 74 : 0.74 * lobe ** 7 + 7 * lobe ** 110
      const k = (i * w + j) * 4
      pixels[k] = T.DataUtils.toHalfFloat(c.r + halo + pane * 0.34)
      pixels[k + 1] = T.DataUtils.toHalfFloat(
        c.g + (bedroom ? 0.57 : winter ? 0.94 : 0.78) * halo + pane * 0.58,
      )
      pixels[k + 2] = T.DataUtils.toHalfFloat(c.b + (bedroom ? 0.22 : winter ? 0.95 : 0.51) * halo + pane)
      pixels[k + 3] = T.DataUtils.toHalfFloat(1)
    }
  }
  const env = new T.DataTexture(pixels, w, h, T.RGBAFormat, T.HalfFloatType)
  env.mapping = T.EquirectangularReflectionMapping
  env.magFilter = env.minFilter = T.LinearFilter
  env.needsUpdate = true
  return env
}

export function daylight(scene) {
  scene.environment = skyLight()
  const direction = vec()
  const sun = new T.DirectionalLight(0xffedd0)
  sun.castShadow = true
  sun.layers.enable(2)
  const live = sun.shadow
  Object.assign(live.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 1, far: 240 })
  live.bias = -0.00015
  live.normalBias = 0.044
  scene.add(sun, sun.target)

  // A second orthographic projection of the SAME sun covers permanent
  // structures. Only a change of sun angle invalidates this depth map.
  const fixed = new T.DirectionalLight()
  const cache = fixed.shadow
  cache.camera.layers.set(2)
  cache.mapSize.set(8192, 4096)
  cache.normalBias = 0.16
  cache.bias = -0.000065
  cache.autoUpdate = false
  cache.needsUpdate = true
  const focus = uniform(vec())
  const fade = positionWorld.distance(focus).smoothstep(36, 50)
  const close = new DepthShadow(sun)
  const far = new CourseShadow(fixed)
  sun.shadow.shadowNode = mix(close, far, fade)
  // Fit the static camera to the island chain in light space. Its long
  // axis may project vertically when the sun moves around the course.
  const bounds = []
  function refit() {
    if (!bounds.length) {
      scene.updateMatrixWorld(true)
      scene.traverse((obj) => {
        if (!obj.isMesh || !obj.layers.isEnabled(2)) return
        const src = obj.isInstancedMesh ? obj : obj.geometry
        if (!src.boundingBox) src.computeBoundingBox()
        const { min, max } = src.boundingBox
        for (const x of [min.x, max.x])
          for (const y of [min.y, max.y])
            for (const z of [min.z, max.z]) bounds.push(vec(x, y, z).applyMatrix4(obj.matrixWorld))
      })
    }
    const right = vec(0, 1, 0).cross(direction).normalize()
    const above = direction.clone().cross(right)
    const box = new T.Box3()
    const point = vec()
    for (const p of bounds) box.expandByPoint(point.set(p.dot(right), p.dot(above), p.dot(direction)))
    box.expandByScalar(6)
    const half = box.getSize(vec()).multiplyScalar(0.5)
    const center = box.getCenter(vec())
    fixed.target.position
      .copy(right)
      .multiplyScalar(center.x)
      .addScaledVector(above, center.y)
      .addScaledVector(direction, center.z)
    fixed.position.copy(fixed.target.position).addScaledVector(direction, half.z + 1)
    fixed.target.updateMatrixWorld()
    fixed.updateMatrixWorld()
    Object.assign(cache.camera, {
      left: -half.x,
      right: half.x,
      top: half.y,
      bottom: -half.y,
      near: 1,
      far: 2 * half.z + 1,
    })
    cache.camera.updateProjectionMatrix()
    cache.needsUpdate = true
  }
  const sunRight = vec(),
    sunUp = vec()
  let azimuth, elevation
  function setLighting(look) {
    sun.intensity = look.sun
    scene.environmentIntensity = look.sky
    live.radius = ((1.88 * live.mapSize.x) / 2048) * look.softness
    cache.radius = 1.35 * look.softness
    if (look.azimuth === azimuth && look.elevation === elevation) return
    azimuth = look.azimuth
    elevation = look.elevation
    direction.setFromSphericalCoords(1, (90 - elevation) * rad, (180 - azimuth) * rad)
    scene.environmentRotation.y = (180 - azimuth) * rad - Math.atan2(skyDirection.x, skyDirection.z)
    sunRight.set(0, 1, 0).cross(direction).normalize()
    sunUp.copy(direction).cross(sunRight)
    refit()
  }
  function aim(s, x, afternoon, side = 0) {
    if (bedroom) sun.color.setRGB(0.42, 0.58, 1)
    else if (winter) sun.color.setRGB(1, 0.963, 0.9)
    else if (farm) sun.color.setRGB(1, 0.735, 0.435)
    else sun.color.setRGB(1, 0.855 - 0.13 * afternoon, 0.669 - 0.21 * afternoon)
    const look = world(s + 17, x * 0.5, 1, side)
    // Align the centre in light space to keep stationary shadows stable.
    const delta = 104 / live.mapSize.x
    for (const axis of [sunRight, sunUp]) {
      const p = look.dot(axis)
      look.addScaledVector(axis, Math.round(p / delta) * delta - p)
    }
    focus.value.copy(look)
    sun.target.position.copy(look)
    sun.position.copy(look).addScaledVector(direction, 120)
  }
  return { sun, aim, direction, setLighting }
}
