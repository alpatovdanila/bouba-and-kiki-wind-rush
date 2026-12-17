import * as T from 'three/webgpu'
import { uv, vec2 } from 'three/tsl'
import { metricUV, tactile } from './toy-grain.js'
import { random, TAU, vec, texture, grid, mesh, group, basic, cord, combine } from './forms.js'
import { rounded } from './toy-lod.js'

// The landscape, twinkling sky and windowpane use different depth cues. The
// lamp reflections follow the position of the observer relative to the glass.
const width = 784,
  height = 376
const rand = random(1442)

function skyline() {
  return texture(1536, (g, n) => {
    g.scale(n / width, n / height)
    const sky = g.createLinearGradient(0, 0, 0, height)
    for (const [t, h] of [
      [0, '#080e36'],
      [0.33, '#19387d'],
      [0.61, '#596fce'],
      [0.78, '#b685cd'],
      [1, '#ffbbaa'],
    ])
      sky.addColorStop(t, h)
    g.fillStyle = sky
    g.fillRect(0, 0, width, height)
    function disk(x, y, r, color) {
      g.beginPath()
      g.arc(x, y, r, 0, TAU)
      g.fillStyle = color
      g.fill()
    }
    for (let i = 0; i < 472; i++) {
      const x = rand() * width,
        y = rand() * height * 0.73
      const r = 0.24 + rand() ** 5 * 1.72
      disk(x, y, r, i % 3 ? '#e4faff' : '#ffeabe')
      if (r > 1.3) {
        disk(x, y, 3.8 * r, '#a2bbff29')
        g.fillStyle = '#cee7ffa7'
        g.fillRect(x - 3 * r, y - 0.32, 6 * r, 0.64)
        g.fillRect(x - 0.36, y - 4 * r, 0.72, 8 * r)
      }
    }
    const x = 139,
      y = 175,
      r = 31
    const glow = g.createRadialGradient(x, y, 39, x, y, 181)
    glow.addColorStop(0, '#edfdff89')
    glow.addColorStop(0.31, '#75bcff5b')
    glow.addColorStop(1, '#4981ff00')
    disk(x, y, 181, glow)
    disk(x, y, r, '#ffffee')
    for (let i = 0; i < 34; i++) {
      const angle = rand() * TAU,
        d = Math.sqrt(rand()) * r * 0.81
      disk(x + d * Math.cos(angle), y + d * Math.sin(angle), 1 + rand() ** 2 * 6.3, '#aec8e624')
    }
    for (let j = 0; j < 4; j++) {
      g.fillStyle = ['#6864aa', '#473e83', '#302e6b', '#171b48'][j]
      g.beginPath()
      g.moveTo(0, height)
      for (let k = 0; k <= width; k += 2) {
        const h = 251 + j * 25 + Math.cos(k * 0.019 + j * 2) * 16 + Math.sin(k * 0.043 - j) * 7
        g.lineTo(k, h)
      }
      g.lineTo(width, height)
      g.fill()
    }
    for (let i = 0; i < 23; i++) {
      const x = i * 36 + rand() * 12
      const y = 275 + rand() * 55
      const w = 17 + rand() * 13
      g.fillStyle = i % 2 ? '#222456' : '#1f1843'
      g.fillRect(x - w, y, w * 2, height - y)
      g.beginPath()
      g.moveTo(x - w - 2, y + 2)
      g.lineTo(x, y - w)
      g.lineTo(x + w + 2, y + 2)
      g.fill()
      g.fillRect(x + 0.41 * w, y - w, 0.25 * w, w)
      for (let j = -1; j < 2; j++)
        for (let row = 0; row < 3; row++) {
          g.fillStyle = rand() > 0.42 ? '#ffc981' : '#393469'
          g.fillRect(x + j * w * 0.54 - 2, y + 4 + row * 14, 5, 7)
        }
    }
    for (let i = 0; i < 52; i++) {
      const x = rand() * width,
        r = 10 + rand() * 20,
        h = 305 + rand() * 62
      for (let j = 0; j < 3; j++) {
        g.beginPath()
        g.moveTo(x, h + j * r * 0.66)
        g.lineTo(x - r, h + j * r * 0.66 + r * 1.98)
        g.lineTo(x + r, h + j * r * 0.66 + r * 1.98)
        g.fillStyle = '#131b39'
        g.fill()
      }
    }
  })
}

function brocade() {
  return texture(1536, (g, size) => {
    const w = 512
    g.scale(size / w, size / w)
    g.fillStyle = '#23348c'
    g.fillRect(0, 0, w, w)
    for (let j = 0; j < 12; j++)
      for (let i = 0; i < 5; i++) {
        const x = 48 + (i + ((j % 2) - 0.5) * 0.49) * 102,
          y = 24 + j * 42
        g.beginPath()
        for (let k = 0; k < 10; k++) {
          const a = (TAU * k) / 10
          const r = (k % 2 ? 0.46 : 1) * (9 + 4 * Math.sin(j + i * 2))
          g.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r * 0.59)
        }
        g.closePath()
        g.fillStyle = (j + i) % 3 ? '#92acfe' : '#fed79d'
        g.fill()
      }
    g.fillStyle = '#f9b575'
    for (const u of [0, 0.03, 0.96, 0.991]) g.fillRect(u * w, 0, w * 0.009, w)
    for (const v of [0.947, 0.988, 0.013]) g.fillRect(0, v * w, w, w * 0.007)
    for (let i = 0; i < 512; i += 2) {
      g.fillStyle = '#f3cdff13'
      g.fillRect(i, 0, 0.7, 512)
      g.fillStyle = '#2d064820'
      g.fillRect(0, i, 512, 0.8)
    }
  })
}

export function nightWindow(scene, lamps) {
  const root = group(scene, 385, 118, -986)
  const view = mesh(root, new T.PlaneGeometry(width, height), basic(0xffffff, { map: skyline(), fog: false }))
  const pane = mesh(
    root,
    view.geometry,
    tactile(
      'plastic',
      uv().mul(vec2(width, height)),
      {
        color: 0xb8daff,
        roughness: 0.083,
        metalness: 0.18,
        clearcoat: 1,
        clearcoatRoughness: 0.061,
        opacity: 0.175,
        transparent: true,
        depthWrite: false,
      },
      0.12,
    ),
    0,
    0,
    1.3,
  )
  pane.castShadow = false
  const frame = group(root)
  for (let i = -2; i <= 2; i++) {
    const x = (i * width) / 4
    rounded(frame, 0xffddb5, x, 0, 6, 13, height + 21, 13, 3)
    rounded(frame, 0xffefd3, x, 0, 11, 8, height + 21, 6, 2)
  }
  for (const y of [-height / 2, -35, height / 2]) {
    rounded(frame, 0xffe6cc, 0, y, 6, width + 16, 14, 13, 3)
    rounded(frame, 0xfff0da, 0, y, 12, width + 16, 8, 6, 1.5)
  }
  rounded(frame, 0xd18c52, 0, -height / 2 - 6, 19, width + 53, 18, 53, 4)
  rounded(frame, 0xf6c783, 0, -height / 2 + 2, 24, width + 63, 7, 59, 3.5)
  cord(
    frame,
    0x874344,
    [
      [-508, 218, 25],
      [508, 218, 25],
    ],
    4.6,
    2,
    16,
  )
  const cloth = tactile('cloth', uv().mul(vec2(371, 502)), {
    map: brocade(),
    sheen: 0.73,
    sheenColor: new T.Color('#9876e1'),
    sheenRoughness: 0.72,
    roughness: 0.84,
    vertexColors: true,
    side: T.DoubleSide,
  })
  for (const sign of [-1, 1]) {
    const folds = grid(
      60,
      18,
      (u, v) => {
        const tie = Math.sin(Math.PI * v) ** 3
        const a = TAU * (u * 6 + v * 0.19)
        const top = T.MathUtils.smoothstep(v, 0.24, 0.45)
        const behindDesk = sign === 1 ? top : 0
        const p = vec(
          sign * (width / 2 + 22 + (u - 0.5) * (173 - 109 * tie) + 37 * tie) - behindDesk * (58 + u * 52),
          213 - v * 502 + 6 * Math.cos(a) * v ** 6,
          T.MathUtils.lerp(43 + 14 * Math.sin(a) - 11 * tie, 13 + 7 * Math.sin(a), behindDesk),
        )
        return [p, new T.Color().setScalar(0.79 + 0.31 * Math.sin(a))]
      },
      sign === 1,
    )
    const curtain = mesh(root, folds, cloth)
    curtain.layers.enable(2)
    for (let i = 0; i < 7; i++) {
      mesh(
        frame,
        new T.TorusGeometry(9, 1.6, 6, 16),
        0xffbd4e,
        sign * (width / 2 - 61 + i * 28),
        218,
        27,
      ).rotation.y = Math.PI / 2
    }
    const tieX = sign * (width / 2 + 59) - (sign === 1 ? 84 : 0)
    rounded(frame, 0xffbd5a, tieX, -42, sign === 1 ? 15 : 48, 81, 21, sign === 1 ? 18 : 32, 8)
    const tassel = group(frame, tieX - 19 * sign, -48, sign === 1 ? 19 : 58)
    cord(
      tassel,
      0xffb333,
      [
        [0, 0, 0],
        [0, -27, 0],
      ],
      2,
      1,
      7,
    )
    mesh(tassel, new T.SphereGeometry(6.7, 12, 8), 0xffce42, 0, -24, 0)
    mesh(tassel, new T.CylinderGeometry(4, 11, 27, 15), 0xff8a30, 0, -40, 0)
  }
  const frameMesh = combine(frame, true)
  frameMesh.geometry = metricUV(frameMesh.geometry)
  frameMesh.material = tactile(
    'wood',
    uv(),
    { vertexColors: true, roughness: 0.54, clearcoat: 0.17, side: T.DoubleSide },
    0.84,
  )
  frameMesh.layers.enable(2)

  const image = texture(256, (g, w) => {
    const grad = g.createRadialGradient(128, 96, 23, 128, 100, 124)
    grad.addColorStop(0, '#ffca97b9')
    grad.addColorStop(1, '#ff6a0100')
    g.fillStyle = grad
    g.fillRect(0, 0, w, w)
    g.beginPath()
    g.moveTo(91, 61)
    g.lineTo(165, 61)
    g.lineTo(182, 123)
    g.lineTo(74, 123)
    g.fillStyle = '#ffddbe'
    g.fill()
    g.fillStyle = '#93c5fc77'
    g.beginPath()
    g.ellipse(128, 159, 27, 31, 0, 0, TAU)
    g.fill()
  })
  const ghosts = lamps.map(({ p, scale }) => {
    const map = image.clone()
    map.needsUpdate = true
    const lamp = mesh(
      root,
      new T.PlaneGeometry(),
      basic(0xffffff, {
        map,
        transparent: true,
        blending: T.AdditiveBlending,
        opacity: 0.23,
        depthWrite: false,
      }),
      0,
      0,
      2,
    )
    return { lamp, p: p.clone().sub(root.position), size: scale * 8.6, map }
  })
  const shafts = group(root)
  const mask = texture(128, (g, n) => {
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        g.fillStyle = 'rgba(137,180,255,' + (1 - i / n) ** 1.64 * Math.sin((j / n) * Math.PI) ** 0.83 + ')'
        g.fillRect(j, i, 1, 1)
      }
  })
  for (let i = -1.5; i < 2; i++) {
    mesh(
      shafts,
      new T.PlaneGeometry(179, 1),
      basic(0xffffff, {
        map: mask,
        opacity: 0.157,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
      }),
      (i * width) / 4,
      0,
      24,
    ).renderOrder = 1
  }
  const viewer = vec()
  return (camera, sun) => {
    const direction = sun.clone().negate()
    if (direction.z < 0.24) direction.set(-0.33, -0.46, 0.82).normalize()
    for (const [i, beam] of shafts.children.entries()) {
      beam.position.set(((i - 1.5) * width) / 4, 57, 20).addScaledVector(direction, 316)
      beam.scale.y = 632
      beam.quaternion.setFromUnitVectors(vec(0, -1, 0), direction)
    }
    viewer.copy(camera.position).sub(root.position)
    for (const { lamp, p, size, map } of ghosts) {
      const t = viewer.z / (viewer.z + p.z)
      const x = viewer.x + (p.x - viewer.x) * t
      const y = viewer.y + (p.y - viewer.y) * t
      const r = 0.5 * size * t
      const left = Math.max(x - r, -width / 2),
        right = Math.min(x + r, width / 2)
      const bottom = Math.max(y - r, -height / 2),
        top = Math.min(y + r, height / 2)
      lamp.visible = left < right && bottom < top
      if (!lamp.visible) continue
      lamp.position.set((left + right) * 0.5, (bottom + top) * 0.5, 2)
      lamp.scale.set(right - left, top - bottom, 1)
      map.offset.set((left - x + r) / (2 * r), (bottom - y + r) / (2 * r))
      map.repeat.set((right - left) / (2 * r), (top - bottom) / (2 * r))
    }
  }
}
