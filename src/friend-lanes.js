import { forkChoices } from './forks.js'
import { signArt } from './sign-art.js'
import * as T from 'three/webgpu'
import { frontFacing, select, texture as sample, uv, vec2, vec4 } from 'three/tsl'
import { ITEMS } from './course.js'
import { LOOPS } from './path.js'
import { friends } from './props.js'
import { grid, mesh, texture, world, TAU, mix } from './forms.js'
import { tactile } from './toy-grain.js'

// One portrait per friend, indexed by pickup id. The braid portraits
// precede the split. On the double loop, mark the crown of the first
// inversion so there is time to move across before the second.
const stations = [119, 268, 600, 1417, 1664, 2144, 3215, 4600]
export const laneSigns = ITEMS.filter((item) => item.type === 'friend').map((friend) => {
  const index = Number(friend.id.slice(6))
  return { friend, index, s: stations[index] }
})

// Banking can place an opposite-lane sticker just outside a narrow phone
// screen. Include it on approach, then restore the normal line of sight.
export function stickerYaw(station, x, aspect) {
  if (aspect >= 0.77) return 0
  const smooth = T.MathUtils.smoothstep
  for (const { friend, s } of laneSigns) {
    const gap = s - station
    if (gap < -10 || gap > 98 || x * friend.x >= 0) continue
    const k = smooth(gap, -10, 17) * (1 - smooth(gap, 56, 98))
    const bias = T.MathUtils.clamp(x * 0.017, -0.136, 0.136)
    return bias * k * (1 - smooth(aspect, 0.47, 0.77))
  }
  return 0
}

function badge(tint) {
  return texture(512, (g, n) => {
    g.scale(n / 512, n / 512)
    const ink = '#301643',
      cream = '#fff6d7'
    g.lineCap = 'round'
    g.lineJoin = 'round'
    function disk(x, y, a, b, c) {
      g.beginPath()
      g.ellipse(x, y, a, b, 0, 0, TAU)
      g.fillStyle = c
      g.fill()
    }
    function fill(c, outline = 0) {
      if (outline) {
        g.strokeStyle = cream
        g.lineWidth = outline * 2.19
        g.stroke()
        g.strokeStyle = ink
        g.lineWidth = outline
        g.stroke()
      }
      g.fillStyle = c
      g.fill()
    }
    // The white keyline is visible on the unlit underside of each loop.
    g.beginPath()
    g.moveTo(256, 27)
    g.lineTo(422, 114)
    g.lineTo(324, 114)
    g.lineTo(324, 171)
    g.lineTo(188, 171)
    g.lineTo(188, 114)
    g.lineTo(90, 114)
    g.closePath()
    fill('#ffdc3d', 20)
    g.beginPath()
    g.moveTo(161, 96)
    g.lineTo(256, 44)
    g.lineTo(351, 96)
    g.lineTo(256, 67)
    g.closePath()
    fill('#fffbbe')
    const c = g.createLinearGradient(0, 218, 0, 493)
    c.addColorStop(0, '#' + new T.Color(tint).lerp(new T.Color('#ffffff'), 0.29).getHexString())
    c.addColorStop(0.4, tint)
    c.addColorStop(1, '#' + new T.Color(tint).multiplyScalar(0.61).getHexString())
    g.beginPath()
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * TAU
      const r = 1 + 0.046 * Math.sin(7 * a + 0.29)
      g.lineTo(256 + 207 * Math.cos(a) * r, 355 + 126 * Math.sin(a) * r)
    }
    g.closePath()
    fill(c, 21)
    g.save()
    g.clip()
    // A wide, soft satin streak across the printed vinyl.
    const gloss = g.createLinearGradient(180, 240, 272, 394)
    gloss.addColorStop(0, '#ffffff00')
    gloss.addColorStop(0.28, '#ffffff37')
    gloss.addColorStop(0.33, '#ffffff00')
    gloss.addColorStop(0.39, '#ffffff25')
    gloss.addColorStop(0.45, '#ffffff00')
    g.fillStyle = gloss
    g.fillRect(0, 0, 512, 512)
    g.restore()
    for (const dir of [-1, 1]) {
      g.beginPath()
      g.moveTo(256, 246)
      g.bezierCurveTo(256 + dir * 12, 194, 256 + dir * 52, 170, 256 + dir * 104, 180)
      g.bezierCurveTo(256 + dir * 109, 216, 256 + dir * 77, 246, 256, 246)
      fill(dir < 0 ? '#abdf40' : '#57d445', 11)
    }
    for (const dir of [-1, 1]) {
      const x = 256 + dir * 82
      disk(x, 343, 52, 44, cream)
      disk(x - dir * 6, 344, 37, 35, ink)
      disk(x - dir * 6 - 10, 332, 12, 10, '#ffffff')
      disk(x - dir * 6 + 11, 358, 5, 4, '#e1cfff')
      disk(256 + dir * 123, 391, 29, 10, '#ff4979')
    }
    disk(256, 398, 41, 26, ink)
    disk(256, 409, 26, 11, '#ff5a71')
  })
}

function vinyl(map, width, length) {
  const ink = sample(map)
  // The unprinted backing shows through where a corner curls back.
  const paper = vec4(1, 0.83, 0.57, ink.a)
  const pigment = select(frontFacing, ink, paper)
  return tactile('plastic', uv().mul(vec2(width, length)), {
    side: T.DoubleSide,
    colorNode: pigment,
    emissiveNode: pigment.rgb.mul(0.4),
    alphaTest: 0.44,
    roughness: 0.39,
    clearcoat: 0.56,
    clearcoatRoughness: 0.26,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  })
}

function contactShadow(map) {
  const matte = texture(256, (g, n) => {
    g.filter = 'blur(3px)'
    g.drawImage(map.image, 0, 0, n, n)
    g.globalCompositeOperation = 'source-in'
    g.fillStyle = '#280831'
    g.fillRect(0, 0, n, n)
  })
  return new T.MeshBasicMaterial({ map: matte, transparent: true, opacity: 0.61, depthWrite: false })
}

export function friendLanes(patches) {
  const decals = []
  const choices = forkChoices
    .flat()
    .filter((c) => c.kind !== 'friend')
    .map(({ index, side, kind }) => ({
      s: stations[index === 0 ? 2 : 5],
      index,
      kind,
      friend: { x: side === 2 ? 0 : side * 7.2, id: 'fork' + index + '-' + kind },
    }))
  for (const { friend, index, s, kind } of [...laneSigns, ...choices]) {
    const map = kind ? signArt(kind, true) : badge(friends[index])
    const site = patches.find(({ road, start, end }) => {
      if (s < start || s >= end) return false
      const { left, right } = road.sample(s)
      return friend.x >= left && friend.x <= right
    })
    if (!site) continue
    const { road, patch } = site
    const side = { L: -1, C: 2, R: 1 }[road.id[0]] ?? 0
    const { left, right } = road.sample(s)
    const x = T.MathUtils.clamp(friend.x, -7.2, 7.2)
    const width = Math.min(5.35, 2 * (Math.min(x - left, right - x) - 0.62))
    // A low camera foreshortens paint on the flat. The inside of a loop
    // faces the viewer, so it needs considerably less lengthwise stretch.
    const loop = LOOPS.some((l) => s >= l.start && s < l.end)
    const length = width * (loop ? 1.87 : 3.46)
    const direction = x > 0 ? -1 : x < 0 ? 1 : index % 2 ? 1 : -1
    const angle = direction * (0.082 + 0.017 * (index % 3))
    const ca = Math.cos(angle),
      sa = Math.sin(angle)
    // Roll one lower cheek around a diagonal cylinder. Past 90 degrees
    // the lip turns over and exposes the pale adhesive underneath.
    function sheet(shadow) {
      return grid(shadow ? 4 : 24, Math.ceil(length * 2.35), (u, v) => {
        const dx = 0.795 * direction,
          dy = -0.607
        const dist = Math.max(0, dx * (u - 0.5) + dy * (v - 0.37) - 0.308)
        const radius = 0.066
        const bend = Math.min(dist / radius, Math.PI * 0.82)
        const shift = shadow ? 0.46 * dist : dist - radius * Math.sin(bend)
        const h = shadow ? 0.022 : 0.052 + width * radius * (1 - Math.cos(bend))
        const a = u - 0.5 - dx * shift,
          b = v - 0.5 - dy * shift
        const at = s + (ca * b - sa * a) * length - (shadow ? 0.097 : 0)
        const { y } = road.sample(at)
        const perspective = loop ? 1 : mix(0.77, 1.18, v)
        const across = Math.min(width * perspective, 2 * (Math.min(x - left, right - x) - 0.44))
        return [world(at, x + across * (ca * a + sa * b) + (shadow ? 0.048 : 0), y + h, side), null, [u, v]]
      })
    }
    const shade = mesh(patch, sheet(true), contactShadow(map))
    const decal = mesh(patch, sheet(false), vinyl(map, width, length))
    decals.push({ shade, decal, s })
    shade.name = friend.id + ' sticker shadow'
    decal.name = friend.id + ' sticker at ' + s
    shade.castShadow = shade.receiveShadow = decal.castShadow = false
  }
  // Parallel boards pass directly behind and under one another. Only
  // the approaching board should advertise a pickup to the camera.
  return (station) => {
    for (const { shade, decal, s } of decals)
      shade.visible = decal.visible = s - station < 185 && s - station > -24
  }
}
