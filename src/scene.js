import { reunion, landing } from './reunion.js'
import { farmAssets, farmWorld } from './farm-world.js'
import { farmTrack } from './farm-track.js'
import { barnyard } from './barnyard.js'
import { LOOPS } from './path.js'
import { bedroomAssets, bedroomWorld } from './bedroom-world.js'
import { bedroomTrack } from './bedroom-track.js'
import { stickerYaw } from './friend-lanes.js'
import { winter, bedroom, farm, level } from './level.js'
import * as T from 'three/webgpu'
import { flybyScale } from './run.js'
import { pass, screenUV, vec3, vec4, uniform, Fn, If } from 'three/tsl'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { ao } from 'three/addons/tsl/display/GTAONode.js'
import { preferences, bufferRatio } from './graphics.js'
import { readLook, selectedLook } from './look.js'
import { daylight } from './daylight.js'
import { wind } from './wind.js'
import { catcher } from './catcher.js'
import { flyby } from './flyby.js'
import { avatar } from './bouba.js'
import { effects, grove } from './effects.js'
import { groundAt, FRIENDS, LENGTH, routeAt } from './course.js'
import { buildTrack } from './track.js'
import { winterAssets, winterWorld } from './winter-world.js'
import { orchard, skyWorld } from './islands.js'
import { loadParcels } from './parcels.js'
import { gameProps, guideLayout, friendModel } from './props.js'
import { world, frame, mix, clamp, vec, shadow } from './forms.js'

export async function makeView(canvas, loading = () => {}) {
  const renderer = new T.WebGPURenderer({
    canvas,
    antialias: false, // Multisample the world pass only. The output quad needs one sample.
    alpha: false,
    powerPreference: 'high-performance',
  })
  await renderer.init()
  loading(16)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 1.02
  const scene = new T.Scene()
  // Update visible roots once, before both the near sun pass and colour pass.
  // The initial bake below still sees every object, including distant islands.
  const graphics = preferences()
  const camera = new T.PerspectiveCamera(51, 1, 0.08, bedroom ? 2180 : 780)
  camera.userData.graphics = graphics
  let warming = true,
    imagePass
  const resize = () => {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    const ratio = bufferRatio(graphics.scale)
    // The hidden fly-through only needs to compile the real materials,
    // upload meshes and bake shadows. Keep its temporary targets small.
    const longest = Math.max(innerWidth, innerHeight)
    renderer.setDrawingBufferSize(innerWidth, innerHeight, warming ? Math.min(ratio, 960 / longest) : ratio)
    // Bloom is a low-frequency blur. Reserve full resolution for the world.
    imagePass?.glare?.setResolutionScale(Math.min(0.5, 960 / Math.max(canvas.width, canvas.height)))
  }
  resize()
  window.addEventListener('resize', resize)
  scene.fog = new T.FogExp2(0xbde9ff, 0.0036)
  const { sun, aim, direction, setLighting } = daylight(scene)
  const sections = []
  // Test in world space so the upper deck and the loop remain visible when
  // nearby, even when their route distances are hundreds of metres apart.
  function section(root, start, end, range = Infinity) {
    const samples = [world(end)]
    for (let i = start; i < end; i += 32) {
      samples.push(world(i))
      if (routeAt(i, 0)) samples.push(world(i, -5), world(i, 5))
    }
    sections.push({ root, samples, range })
  }
  const [loadAssets, buildWorld, buildRoad] = {
    orchard: [orchard, skyWorld, buildTrack],
    winter: [winterAssets, winterWorld, buildTrack],
    bedroom: [bedroomAssets, bedroomWorld, bedroomTrack],
    farm: [farmAssets, farmWorld, farmTrack],
  }[level]
  const [assets, plane, parcels] = await Promise.all([
    loadAssets(),
    bedroom || farm ? null : flyby(scene),
    loadParcels(),
  ])
  loading(33)
  const sky = buildWorld(scene, assets, section)
  const forest = level === 'orchard' ? grove(scene, assets, section) : null
  const track = await buildRoad(scene, assets, section)
  for (const { root } of sections)
    root.traverse((m) => {
      if (
        m.isMesh &&
        m.castShadow &&
        !m.isInstancedMesh &&
        m.geometry.attributes.position?.usage !== T.DynamicDrawUsage
      )
        m.layers.enable(2)
    })
  loading(45)
  const animals = farm ? await barnyard(scene, section) : null
  const props = gameProps(scene, section, parcels, assets.lod)
  // On a phone the opposite lane can leave the frame on Orchard's two
  // banked turns and at loop exit. Aim partway between the two signs.
  const approach =
    level === 'orchard' ? guideLayout.slice(1, 4).map(([s, h]) => ({ s, center: world(s, 0, h) })) : []
  const sight = vec()
  const fromCamera = new T.Quaternion()
  const fx = effects(scene)
  const breeze = wind(scene, camera)
  const hero = avatar(scene)
  const shade = shadow(scene, 3.2, 2.5, 0.65)
  const catchNet = catcher(scene)
  const gang = Array.from({ length: FRIENDS }, (_, i) => {
    const f = friendModel(i)
    scene.add(f.root)
    f.sh = shadow(scene, 2.2, 1.6, 0.47)
    return f
  })
  // Multisampled and single-sample depth require different bindings in
  // WebGPU. Rebuild the dependent passes together when that choice changes.
  const slow = uniform(0)
  const grade = {
    bloom: uniform(0),
    occlusion: uniform(0),
    vignette: uniform(0),
    contrast: uniform(1),
    exposure: uniform(1),
    saturation: uniform(1),
    warmth: uniform(0),
  }
  let look = selectedLook(readLook())
  function setLook(next) {
    look = next
    setLighting(look)
    for (const [key, node] of Object.entries(grade))
      node.value = key === 'exposure' ? 2 ** look.exposure : look[key]
  }
  function pipeline() {
    const post = new T.RenderPipeline(renderer)
    const draw = pass(scene, camera, {
      samples: graphics.samples,
      storeMultisampledColorBuffer: false,
      storeMultisampledDepthBuffer: !!graphics.ao,
    })
    const image = draw.getTextureNode('output')
    const { ao: quality, glow } = graphics
    const ambient = quality ? ao(draw.getTextureNode('depth'), null, camera) : null
    if (ambient) {
      ambient.resolutionScale = [0, 0.38, 0.58, 0.84][quality]
      ambient.radius.value = 1.02
      ambient.thickness.value = 1.1
      ambient.samples.value = [0, 6, 10, 16][quality]
    }
    const occlusion = ambient ? ambient.getTextureNode().r.oneMinus().mul(grade.occlusion).oneMinus() : 1
    const glare = glow ? bloom(image, grade.bloom, 0.53, 1.07) : null
    const uv = screenUV.sub(0.5)
    const vignette = uv.dot(uv).mul(grade.vignette).oneMinus()
    // A separate shutter effect only during the slow-motion flyby. The
    // protected centre keeps the crossing and the player's silhouette sharp.
    const shutter = Fn(() => {
      const out = image.rgb.toVar()
      If(slow.greaterThan(0.001), () => {
        const edge = uv.dot(uv).smoothstep(0.068, 0.27).mul(slow)
        const ray = uv.mul(edge.mul(0.078))
        const trail = vec3(0).toVar()
        for (let i = 1; i <= 9; i++) trail.addAssign(image.sample(screenUV.sub(ray.mul(i / 9))).rgb)
        out.addAssign(trail).mulAssign(0.1)
        out.mulAssign(vec3(1, 0.985, 1).sub(vec3(0.33, 0.145, 0.035).mul(edge)))
        out.addAssign(vec3(0.01, 0.107, 0.194).mul(edge))
      })
      return out
    })()
    // Grade in scene-linear light, before the neutral highlight roll-off.
    // Change contrast around middle grey using luminance to preserve hue.
    const rgb = shutter
      .mul(occlusion)
      .add(glare?.rgb ?? 0)
      .mul(vignette)
      .mul(grade.exposure)
    const luma = rgb.dot(vec3(0.2126, 0.7152, 0.0722))
    const gain = luma.max(0.0001).div(0.18).pow(grade.contrast.sub(1))
    const color = vec3(luma).add(rgb.sub(luma).mul(grade.saturation)).max(0)
    const tint = vec3(1).add(vec3(0.34, 0.026, -0.42).mul(grade.warmth))
    post.outputNode = vec4(color.mul(gain).mul(tint), 1)

    return {
      draw,
      quality,
      glow,
      glare,
      post,
      dispose() {
        post.dispose()
        ambient?.dispose()
        glare?.dispose()
        draw.dispose()
      },
    }
  }
  imagePass = pipeline()
  function configure() {
    if (
      imagePass.draw.options.samples !== graphics.samples ||
      imagePass.quality !== graphics.ao ||
      imagePass.glow !== graphics.glow
    ) {
      imagePass.dispose()
      imagePass = pipeline()
    }
    sun.shadow.mapSize.setScalar(graphics.shadows)
    setLook(look)
    resize()
  }
  loading(53)
  await new Promise(requestAnimationFrame)
  configure()
  aim(0, 0, 0)
  // Render one real receiver on the static layer to populate the cache,
  // while all islands, houses, bridges and track sections are still present.
  camera.layers.set(2)
  camera.position.copy(world(0, 0, 4))
  camera.lookAt(world(10))
  imagePass.post.render()
  camera.layers.set(0)
  scene.matrixWorldAutoUpdate = false
  let t = 0,
    x = 0,
    height = 0,
    zoom = 0,
    pressure = 0,
    base = 0,
    intro = 0,
    lastFov = NaN
  const reset = () => {
    fx.clear()
    hero.reset()
    x = height = zoom = pressure = base = 0
    intro = 0
  }
  function render(run, dt, mode, endTime = 0) {
    view.stats?.begin()
    t += dt
    const s = run.s
    const side = run.route || routeAt(s, run.x)
    const road = frame(s, side)
    const distance = graphics.distance
    for (const { root, samples, range } of sections) {
      const bound = (Math.min(range, distance) + 17) ** 2
      let i = 0
      while (i < samples.length && road.center.distanceToSquared(samples[i]) >= bound) i++
      root.visible = i < samples.length
    }
    const finish = run.done && endTime >= 0,
      ready = mode === 'ready'
    const end = clamp(endTime / 1.26, 0, 1)
    const pan = end * end * (3 - 2 * end)
    const heroX = mix(run.x, 0, pan)
    const target = world(s, heroX, run.y, side)
    hero.root.position.copy(target)
    hero.root.quaternion.copy(road.rot)
    hero.root.rotateY(0.16 * pan)
    const party = finish ? reunion(run, endTime) : null
    const shown = Math.min(run.friends.length, party?.shown ?? 0)
    const state = finish
      ? { ...run, vx: 0, hard: 0, dash: 0, radius: 0.82 * Math.cbrt(1 + 0.6 * (run.friends.length - shown)) }
      : run.done
        ? { ...run, done: false }
        : run
    const floor = groundAt(s, heroX, side)
    shade.visible = !!floor && run.y >= floor.y - 0.15 && !(run.crash && !run.crash.obstacle)
    if (floor) {
      shade.position.copy(world(s, heroX, floor.y + (floor.shadowHeight ?? 0.045) - run.compression, side))
      shade.quaternion.copy(road.rot)
      shade.rotateX(-Math.PI / 2 + Math.atan2(-(run.body?.normal?.[2] || 0), run.body?.normal?.[1] || 1))
      shade.material.opacity = 0.64 / (1 + Math.max(0, run.y - floor.y) * 0.5)
      shade.scale.setScalar(state.radius / 0.82)
    }
    catchNet(s, run.x, Math.max(0, s - LENGTH - 11), t)
    forest?.(s, t)
    const afternoon = bedroom
      ? 0.39
      : farm
        ? 0.28
        : winter
          ? 0.12
          : T.MathUtils.smoothstep(s, 1388, 1486) * (1 - T.MathUtils.smoothstep(s, 1726, 1820))
    scene.fog.color.setRGB(0.51 + 0.47 * afternoon, 0.816 - 0.075 * afternoon, 1 - 0.346 * afternoon)
    const follow = (a, b, k) => mix(a, b, 1 - Math.exp(-dt * k))
    // Pivot about the grade, not the top of a jump. Keep the runner low in
    // frame on both climbs and descents, leaving the landing in plain sight.
    x = ready ? 0 : follow(x, heroX, 10)
    base = ready ? 0 : follow(base, run.grounded ? Math.max(0, run.y) : run.launchY, 9)
    const altitude = Math.max(0, run.y - base)
    height = ready ? 0 : follow(height, altitude * 0.51 + Math.max(0, altitude - 4) * 0.43, 7)
    pressure = follow(pressure, clamp(run.load - 1, -1, 4), 9)
    const pace = run.physics?.velocity.length() ?? run.speed
    zoom = follow(zoom, ready ? 0 : T.MathUtils.smoothstep(pace, 30, 78), 6.5)
    intro = ready ? 0 : Math.min(1, intro + dt * 1.65)
    const chase = intro * intro * (3 - 2 * intro)
    const mobile = Math.max(0, 1.38 - camera.aspect)
    const loop = Math.max(
      0,
      ...LOOPS.map(
        ({ start, end }) =>
          T.MathUtils.smoothstep(s, start - 30, start + 14) *
          (1 - T.MathUtils.smoothstep(s, end - 14, end + 32)),
      ),
    )
    const open = winter || farm ? clamp(((groundAt(s, 0)?.right ?? 8) - (farm ? 10 : 8)) / 24, 0, 1) : 0
    const back =
      2.8 * open +
      mix(9.1, 9.5 + 1.6 * (state.radius - 0.82), chase) +
      mobile * 3 +
      zoom * 0.52 -
      loop * (2.95 + mobile * 2.9)
    const viewY =
      3.5 * open + mix(4.37, 5.48 + 1.6 * (state.radius - 0.82), chase) + mobile * 0.9 + loop * 0.38
    const skyLeap =
      bedroom || farm
        ? 0
        : winter
          ? T.MathUtils.smoothstep(s, 2490, 2560) * (1 - T.MathUtils.smoothstep(s, 2710, 2810)) +
            T.MathUtils.smoothstep(s, 5570, 5640) * (1 - T.MathUtils.smoothstep(s, 5800, 5908))
          : T.MathUtils.smoothstep(s, 2390, 2450) * (1 - T.MathUtils.smoothstep(s, 2600, 2675))
    const flight =
      bedroom || farm
        ? 0
        : winter
          ? T.MathUtils.smoothstep(s, 270, 324) * (1 - T.MathUtils.smoothstep(s, 377, 443))
          : T.MathUtils.smoothstep(s, 176, 223) * (1 - T.MathUtils.smoothstep(s, 261, 315))
    const basis = road.rot.clone()
    // Unwind part of the banking so the horizon still gives a sense of tilt.
    const roll = road.bank * 0.34
    basis.multiply(new T.Quaternion().setFromAxisAngle(vec(0, 0, 1), roll))
    const tilt = mix(
      0.195 - mobile * 0.041,
      Math.atan2(viewY - state.radius, back) - 0.205 - mobile * 0.06,
      chase,
    )
    const pivot = world(s, x, height + base - pressure * 0.075, side)
    const arm = vec(
      0,
      viewY + 3.4 * flight + skyLeap * 4,
      back + flight * 2.35 + skyLeap * 4.6,
    ).applyQuaternion(basis)
    camera.position.copy(pivot).add(arm)
    camera.quaternion.copy(basis)
    camera.rotateY(-road.curve * 3.2 + (bedroom ? stickerYaw(s, x, camera.aspect) : 0))
    let widen = 0
    if (camera.aspect < 0.8 && !run.crash) {
      const smooth = T.MathUtils.smoothstep
      for (const { s: station, center } of approach) {
        const gap = station - s
        if (gap < -10 || gap > 88) continue
        sight.subVectors(center, camera.position).applyQuaternion(fromCamera.copy(camera.quaternion).invert())
        const weight =
          (1 - smooth(camera.aspect, 0.46, 0.8)) *
          smooth(gap, -10, 20) *
          (1 - smooth(gap, 46, 88)) *
          smooth(-sight.z, 7, 24)
        const turn = clamp(Math.atan2(-sight.x, -sight.z), -0.21, 0.21) * weight
        // A small orbit around the runner keeps Bouba in the lower centre.
        camera.translateX(turn * back * 0.32)
        camera.rotateY(turn)
        widen = weight * 6
      }
    }
    camera.rotateX(-tilt - 0.183 * flight - 0.132 * skyLeap)
    camera.rotateZ(-run.vx * 0.0034 * (1 - pan))
    if (finish) {
      // Ease into a wider angle for the whole party.
      const look = camera.position.clone().add(camera.getWorldDirection(vec()).multiplyScalar(back))
      camera.position.lerp(
        world(
          s,
          1.5,
          run.chickens.length ? 4.1 + Math.max(0, run.chickens.length - 11) * 0.19 : 2.18,
        ).addScaledVector(
          road.forward,
          (run.chickens.length ? -10.7 - Math.max(0, run.chickens.length - 11) * 0.15 : -9.5) - mobile * 5.9,
        ),
        pan,
      )
      look.lerp(world(s, 0, 1.44), pan)
      camera.lookAt(look)
    }
    camera.fov = 51 + chase * 4 + mobile * 14 + open * 4 + zoom * 13.5 + loop * 8 + pressure * 0.46 + widen
    if (run.crash) {
      const t = run.crash.age
      if (run.crash.obstacle) {
        const shock = Math.exp(-9 * t)
        camera.translateX(0.26 * shock * Math.sin(t * 90))
        camera.rotateZ(0.069 * shock * Math.sin(t * 52))
        camera.fov -= T.MathUtils.smoothstep(t, 0.04, 0.62) * 5
      } else {
        const angle = T.MathUtils.smoothstep(t, 0, 0.7)
        camera.position.addScaledVector(road.forward, -clamp(s - run.crash.origin, -3, 18) + angle * 1.6)
        const look = camera.position.clone().add(camera.getWorldDirection(vec()).multiplyScalar(back))
        const missed = run.physics.center.clone().addScaledVector(road.up, 2.7)
        look.lerp(missed, angle)
        camera.up.copy(road.up)
        camera.lookAt(look)
        camera.up.set(0, 1, 0)
      }
    }
    if (camera.fov !== lastFov) {
      camera.updateProjectionMatrix()
      lastFov = camera.fov
    }
    camera.updateMatrixWorld()
    track(run, t, distance, camera)
    props(run, t, dt, camera)
    animals?.(
      run,
      t,
      dt,
      (id) => {
        if (!party) return
        const i = run.chickens.indexOf(id)
        const index = run.friends.length + i
        if (i < 0 || index >= party.shown) return
        const k = party.progress(index)
        const travel = Math.sin((k * Math.PI) / 2)
        const { x: off, forward } = landing(run, index)
        const row = s + forward * travel
        return {
          position: world(row, off * travel, 0.54 + Math.sin(k * Math.PI) * 2.12),
          shadowPosition: world(row, off * travel, 0.049),
          quaternion: road.rot,
          progress: k,
          scale: 0.67 * Math.min(1, k * 3),
        }
      },
      camera,
    )
    hero.update(dt, t, state, ready || finish, camera)
    fx.update(run, t, dt, mode === 'running', camera)
    gang.forEach((f, i) => {
      const index = run.friends.indexOf('friend' + i)
      f.sh.visible = f.root.visible = finish && index >= 0 && index < shown
      if (!f.root.visible) return
      const { x: offset, forward } = landing(run, index)
      const k = party.progress(index)
      const travel = k * (1.55 - 0.55 * k)
      const airborne = 4 * k * (1 - k)
      const settled = Math.max(0, party.age(index) - 0.61)
      const impact = Math.exp(-9 * settled) * Math.sin(24 * settled)
      const pulse = 1 + 0.1 * Math.sin(k * 2 * Math.PI) - 0.27 * impact + 0.026 * Math.sin(t * 5 + i)
      const grow = T.MathUtils.smoothstep(k, 0, 0.24)
      const size = 0.725 * grow
      f.root.scale.set(size / Math.sqrt(pulse), size * pulse, size / Math.sqrt(pulse))
      const ss = s + forward * travel
      const xx = mix(heroX, offset, travel)
      const height = mix(run.y + state.radius, 0.706 * pulse, k) + airborne * (1.78 + 0.1 * Math.abs(offset))
      f.root.position.copy(world(ss, xx, height))
      // Local +Z carries the smile. Face the lens even on rotated stages.
      f.root.up.copy(road.up)
      f.root.lookAt(camera.position)
      f.root.rotateX(0.14)
      f.root.rotateZ(-Math.sign(offset) * airborne * 0.32 + Math.sin(t * 5 + i) * 0.075)
      f.sh.position.copy(world(ss, xx, 0.049))
      f.sh.quaternion.copy(road.rot)
      f.sh.rotateX(-Math.PI / 2)
      f.sh.scale.setScalar(grow * (1 - 0.35 * airborne))
      f.sh.material.opacity = 0.49 * grow * (1 - 0.78 * airborne)
      f.face.pose(t + i, 0, true)
    })
    slow.value = (1 - flybyScale(run)) / 0.55
    breeze(run, t, dt, mode === 'running')
    plane?.(run, camera)
    sky(t, camera, s, distance, direction)
    scene.fog.density = ((bedroom ? 0.57 : 1.77) * look.haze) / distance
    aim(s, x, afternoon, side)
    for (const root of scene.children) if (root.visible) root.updateMatrixWorld()
    imagePass.post.render()
  }
  const view = {
    renderer,
    scene,
    hero,
    camera,
    render,
    reset,
    finishWarmup() {
      warming = false
      resize()
    },
    async dispose() {
      window.removeEventListener('resize', resize)
      view.stats?.dispose()
      try {
        imagePass.dispose()
        scene.environment?.dispose()
        scene.clear()
      } finally {
        const gpu = renderer.backend.isWebGPUBackend
        // Three owns this device. Its async dispose releases both internal
        // frame loops, all tracked GPU resources and the device itself.
        await renderer.dispose()
        if (gpu) canvas.getContext('webgpu')?.unconfigure()
        else canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
      }
    },
    effects: fx.burst,
    graphics,
    configure,
    setLook,
    get look() {
      return look
    },
    get draw() {
      return imagePass.draw
    },
  }
  return view
}
