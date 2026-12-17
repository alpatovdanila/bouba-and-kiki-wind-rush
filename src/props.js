import { forkChoices } from './forks.js'
import { signArt, dashMarker } from './sign-art.js'
import { packWall } from './parcels.js'
import { finishMaterial } from './paintwork.js'
import * as T from 'three/webgpu'
import { ITEMS, OBSTACLES, groundAt, LENGTH, CHECKPOINTS } from './course.js'
import {
  vec,
  grid,
  mesh,
  oval,
  paint,
  basic,
  group,
  mix,
  cord,
  TAU,
  world,
  frame,
  shadow,
  rounded,
  combine,
  texture,
  vignette,
} from './forms.js'
import { face, friendFur } from './bouba.js'
import { winter, bedroom, farm, sky } from './level.js'

export const friends = [
  '#ff6378',
  '#a7dc23',
  '#ffb31a',
  '#fa65c5',
  '#50dcaf',
  '#f9a34a',
  '#b69bff',
  '#ff4266',
  '#ffe246',
]
// Each silhouette is cut into a table, crown, thin girdle and pavilion.
// Facets keep independent normals so they sparkle as they rock in the light.
function jewel(outline, body, shade, flash) {
  const pos = [],
    rgb = []
  const face = (a, b, c, tint) => {
    const col = new T.Color(tint)
    for (const p of [a, b, c]) {
      pos.push(...p)
      rgb.push(col.r, col.g, col.b)
    }
  }
  const ring = (size, z, dy = 0) => outline.map(([x, y]) => [x * size, y * size + dy, z])
  const outer = ring(1, 0.048),
    back = ring(0.98, -0.056),
    table = ring(0.56, 0.245, 0.042)
  for (let i = 0; i < outline.length; i++) {
    const j = (i + 1) % outline.length
    const light = outline[i][1] + outline[j][1]
    const edge = light > 0.25 ? flash : light < -0.1 ? shade : body
    face(outer[i], outer[j], table[j], edge)
    face(outer[i], table[j], table[i], i % 2 ? edge : body)
    face(table[i], table[j], [0, 0.055, 0.258], body)
    face(back[i], back[j], outer[i], shade)
    face(back[j], outer[j], outer[i], body)
    face(back[j], back[i], [0, 0, -0.31], i % 2 ? shade : body)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geometry.computeVertexNormals()
  const root = group()
  mesh(
    root,
    geometry,
    new T.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.19,
      metalness: 0.18,
      clearcoat: 0.88,
      clearcoatRoughness: 0.14,
      emissive: body,
      emissiveIntensity: 0.24,
      side: T.DoubleSide,
    }),
  )
  return root
}
function gemSet() {
  const cuts = [
    jewel(
      [
        [-0.48, 0.13],
        [-0.25, 0.4],
        [0.25, 0.4],
        [0.48, 0.13],
        [0, -0.47],
      ],
      0x18cbff,
      0x3541da,
      0xa3ffff,
    ),
    jewel(
      [
        [0, 0.55],
        [0.38, 0.05],
        [0, -0.55],
        [-0.38, 0.05],
      ],
      0xff3d84,
      0xa30a76,
      0xffdbcd,
    ),
    jewel(
      [
        [-0.23, 0.42],
        [0.23, 0.42],
        [0.4, 0.22],
        [0.4, -0.23],
        [0.21, -0.43],
        [-0.21, -0.43],
        [-0.4, -0.23],
        [-0.4, 0.22],
      ],
      0x24efa4,
      0x008683,
      0xdcff94,
    ),
    jewel(
      [
        [0, 0.54],
        [0.41, 0.2],
        [0.41, -0.2],
        [0, -0.54],
        [-0.41, -0.2],
        [-0.41, 0.2],
      ],
      0xa66aff,
      0x630ed6,
      0xffceff,
    ),
    jewel(
      [
        [-0.47, 0],
        [-0.19, 0.41],
        [0.19, 0.41],
        [0.47, 0],
        [0.22, -0.32],
        [0, -0.48],
        [-0.22, -0.32],
      ],
      0xff8420,
      0xe33825,
      0xffed78,
    ),
  ]
  const rows = new Map()
  for (const item of ITEMS)
    if (item.row && !rows.has(item.row)) rows.set(item.row, cuts[rows.size % cuts.length])
  return rows
}
export function friendModel(index, kiki = false, embossed = false) {
  const root = group()
  const g = new T.SphereGeometry(1, 24, 16),
    p = g.attributes.position
  const sides = index % 2 ? 6 : 4
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const edge = kiki
      ? 1 + 0.205 * Math.cos(7 * Math.atan2(x, y)) * (1 - z * z)
      : 1 - 0.07 * Math.cos(sides * Math.atan2(x, y)) * (1 - z * z)
    p.setXYZ(i, x * edge, y * edge, z)
  }
  g.computeVertexNormals()
  if (!kiki && !embossed) friendFur(root, g, friends[index])
  else
    mesh(
      root,
      g,
      new T.MeshPhysicalMaterial({
        color: kiki ? 0xbd52eb : friends[index],
        emissive: !kiki && index >= 7 ? friends[index] : 0x000000,
        emissiveIntensity: 0.26,
        roughness: 0.94,
        specularIntensity: 0.1,
        sheen: 0.53,
        sheenRoughness: 0.84,
        sheenColor: new T.Color(kiki ? 0xe7a6ff : friends[index]).lerp(new T.Color(0xffffff), 0.3),
      }),
    )
  const f = face(root, kiki)
  if (!kiki) {
    for (const d of [-1, 1]) {
      const sprig = oval(root, d < 0 ? 0x5abb22 : 0x9de628, 0.18 * d, 0.98, 0, 0.3, 0.133, 0.16)
      sprig.rotation.z = d * 0.72
    }
  }
  f.root.rotation.x = -0.14
  root.scale.setScalar(kiki ? 0.83 : 0.68 * 1.1)
  return { root, face: f }
}
function goldPrize(proto) {
  const g = group()
  oval(g, paint(0x8025ad, 0.23, { emissive: 0x5e188b }), 0, 0, -0.36, 1.04, 1.04, 0.22)
  const halo = mesh(
    g,
    new T.TorusGeometry(1.05, 0.08, 12, 56),
    paint(0xffaf03, 0.24, { metalness: 0.4, emissive: 0xc67604 }),
  )
  for (let i = 0; i < 10; i++) {
    const ray = mesh(
      halo,
      new T.ConeGeometry(0.29, 0.64, 10),
      paint(0xffc122, 0.38, { emissive: 0xff9a00, emissiveIntensity: 0.75 }),
      1.12 * Math.sin((i * TAU) / 10),
      1.12 * Math.cos((i * TAU) / 10),
      -0.17,
    )
    ray.rotation.z = (-i * TAU) / 10
  }
  const b = proto.clone()
  b.scale.setScalar(1.76)
  b.rotation.z = 0.04
  g.add(b)
  return g
}

const timber = paint(bedroom ? 0x2167c8 : 0xab5b31),
  rope = paint(bedroom ? 0xffc723 : 0xffd77f)
function post(parent, p, height, scale = 1) {
  const g = group(parent)
  g.position.copy(p)
  mesh(g, new T.CylinderGeometry(0.156 * scale, 0.19 * scale, height, 14), timber, 0, height * 0.5, 0)
  for (const a of [0.2, height - 0.26, height - 0.16]) {
    mesh(g, new T.TorusGeometry(0.181 * scale, 0.044 * scale, 6, 16), rope, 0, a, 0).rotation.x = Math.PI / 2
  }
  oval(g, 0xe85827, 0, height + 0.025, 0, 0.195 * scale, 0.13 * scale, 0.195 * scale)
  if (bedroom) {
    for (const [a, radius, color] of [
      [0.18, 0.48, 0x2858a1],
      [0.42, 0.37, 0xffb716],
      [0.6, 0.29, 0xfff5cc],
    ]) {
      mesh(g, new T.CylinderGeometry(radius * scale * 0.92, radius * scale, 0.25, 16), color, 0, a)
    }
    oval(g, 0xffcd31, 0, height + 0.19, 0, 0.29 * scale)
  }
  return g
}
function pennants(parent, s, y, half) {
  const curve = (t) =>
    vec(mix(-half, half, t), y - 1.11 * Math.sin(t * Math.PI), 0.17 * Math.sin(t * Math.PI))
  cord(
    parent,
    0xf5c584,
    Array.from({ length: 12 }, (_, i) => curve(i / 11)),
    0.04,
  )
  const palette = winter
    ? [0xf43356, 0xfff8d4, 0x12bda2, 0x73c5ff, 0xffcc30]
    : [0xff4356, 0xffca26, 0x12d8b6, 0xff6233, 0xfff4bf, 0x7471ed]
  const count = sky ? 15 : Math.max(15, Math.round(2 * half))
  for (let i = 0; i < count; i++) {
    mesh(
      parent,
      grid(3, 5, (u, v) => {
        const p = curve((i + 0.5 + 0.45 * (2 * u - 1) * (1 - v)) / count)
        p.y -= v * (0.85 + 0.22 * Math.sin(i))
        p.z += v * 0.29 * Math.cos(i) + 0.053 * Math.sin(v * 6 + u * 2)
        return [p]
      }),
      paint(palette[i % palette.length], 0.56, { side: T.DoubleSide }),
    )
  }
}

function garland(parent, height, half, finish) {
  const curve = (t) => vec((2 * t - 1) * half, height - 1.01 * Math.sin(Math.PI * t), 0.21)
  cord(
    parent,
    0x075546,
    Array.from({ length: 19 }, (_, i) => curve(i / 18)),
    0.23,
  )
  const colors = [0xf0273c, 0xffbf22, 0x42c8ee, 0xffea65]
  const leaf = new T.SphereGeometry(1, 10, 7)
  for (let i = 0; i <= 42; i++) {
    const t = i / 42
    const p = curve(t)
    for (const sign of [-1, 1]) {
      // Alternating depth keeps the sprays distinct under the snow.
      const twig = mesh(parent, leaf, [0x11855d, 0x1da362, 0x0b7455][(i + 1 + sign) % 3])
      twig.position.copy(p).add(vec(0, sign * 0.14, 0.12 + (i % 2) * 0.055))
      twig.rotation.z = (t < 0.5 ? 1 : -1) * sign * 0.62
      twig.scale.set(0.39, 0.14, 0.155)
    }
    if (!(i % 2)) {
      const snow = mesh(parent, leaf, 0xe7fbff, p.x, p.y + 0.29, p.z)
      snow.scale.set(0.45, i % 4 ? 0.16 : 0.24, 0.32)
    }
    if (i % 3) continue
    const drop = finish && i % 6 === 0 ? 0.82 : 0.37
    const y = p.y - drop
    mesh(parent, new T.CylinderGeometry(0.026, 0.026, drop, 7), 0xffdc5d, p.x, y + drop / 2, 0.5)
    oval(parent, colors[(i / 3) % 4], p.x, y - 0.16, 0.51, 0.175, 0.211, 0.175)
    oval(parent, 0xfffada, p.x - 0.063, y - 0.086, 0.652, 0.044)
    oval(parent, 0xffcf38, p.x, y + 0.048, 0.51, 0.084, 0.058, 0.084)
  }
}

function titleSign(finish) {
  const map = texture(1536, (ctx, n) => {
    ctx.scale(n / 1500, n / 510)
    ctx.lineJoin = 'round'
    ctx.textAlign = 'center'
    ctx.translate(750, 0)
    ctx.transform(1, -0.027, -0.095, 1, 18, 0)
    function headline(str, sz, x, y, top, bot, stroke) {
      ctx.font = sz + 'px "Lilita One"'
      const grad = ctx.createLinearGradient(0, y - sz * 0.65, 0, y)
      grad.addColorStop(0, top)
      grad.addColorStop(0.59, top)
      grad.addColorStop(0.61, bot)
      grad.addColorStop(1, bot)
      ctx.strokeStyle = '#fffeeb'
      ctx.lineWidth = stroke + 20
      ctx.strokeText(str, x, y + 14)
      ctx.strokeStyle = '#391b52'
      ctx.lineWidth = stroke
      ctx.strokeText(str, x, y + 14)
      ctx.strokeText(str, x, y)
      ctx.fillStyle = grad
      ctx.fillText(str, x, y)
    }
    if (finish) headline('FINISH!', 311, 0, 390, '#fff78c', '#ffbe22', 49)
    else {
      headline('WIND', 245, -284, 401, '#aaffff', '#32c5ff', 39)
      headline('RUSH', 245, 303, 401, '#fffc93', '#ffb713', 39)
      headline('BOUBA & KIKI', 108, -14, 175, '#fffef2', '#ffa5e9', 31)
    }
  })
  const m = mesh(
    null,
    new T.PlaneGeometry(11, 3.85),
    basic(0xffffff, { map, transparent: true, alphaTest: 0.16, fog: finish }),
  )
  return m
}

function raceBanner(parent, y, half) {
  const pos = (u, v) =>
    vec(
      mix(-half, half, u),
      y + 0.2 - v * 1.48 - 0.36 * Math.sin(Math.PI * u),
      0.16 * Math.sin(TAU * u) + 0.1 * v * Math.cos(TAU * u * 3),
    )
  for (const v of [0, 1]) {
    cord(
      parent,
      0x183e83,
      Array.from({ length: 22 }, (_, i) => pos(i / 21, v)),
      0.069,
      50,
    )
  }
  const count = Math.round((2 * half) / 0.74)
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < 2; j++) {
      const tile = grid(2, 1, (u, v) => [pos((i + u) / count, (j + v) / 2)], true)
      mesh(parent, tile, (i + j) % 2 ? 0xf32e36 : 0xfff9f2)
    }
  }
}

function banners(scene, section, lod) {
  const portals = []
  // Keep the checker strip but omit overhead pennants where the two
  // signboards would otherwise disappear behind the flags and poles.
  const open = farm ? [297, 1390, 2749] : winter ? [3000, 3672] : bedroom ? [2180] : [480, 1390]
  for (const s of [13, ...CHECKPOINTS, LENGTH]) {
    if (open.includes(s)) continue
    const floor = groundAt(s, 0)
    const span = sky ? 5.85 : floor.right - 0.15
    const g = group(scene)
    g.position.copy(world(s, 0, floor?.y ?? 0))
    g.quaternion.copy(frame(s).rot)
    section(g, s - 2, s + 2, 235)
    const sign = s === 13 || s === LENGTH
    const h = sign ? 6.7 : farm && s === 2582 ? 10.5 : 7.25
    const structure = group(g)
    for (const d of [-1, 1]) {
      const m = post(structure, vec(span * d, -0.1, 0), h + 0.22, 1.38)
      for (let j = 0; j < 3; j++) {
        mesh(
          m,
          new T.CylinderGeometry(0.256, 0.261, 0.31, 16),
          j % 2 ? 0xfff7cc : 0xf44748,
          0,
          h - 0.84 - j * 0.35,
          0,
        )
      }
    }
    if (bedroom && sign) {
      const flags = group(g)
      raceBanner(flags, h, span)
      combine(flags, true)
    } else if (winter && sign) garland(structure, h - 0.52, span, s === LENGTH)
    else pennants(structure, s, h, span)
    if (sign) {
      const label = titleSign(s === LENGTH)
      label.position.set(0, h + 0.25, 0.52)
      g.add(label)
    }
    const arch = combine(structure, true)
    arch.geometry = lod(arch.geometry, sign ? 0.33 : 0.24)
    portals.push({ banner: g, s })
  }
  return (s) => {
    for (const { banner, s: pos } of portals) banner.visible &&= s < pos + 2.35
  }
}

// Each moulding has a round seat for a portrait and a shorter arrow tail.
// Bevel the outline as one piece so the painted rim wraps around the point.
function guideBoard(direction, portrait, height, yaw, tilt, roll) {
  const support = group()
  post(support, vec(0, -0.3, 0), height + 0.38, 1.65)
  for (let i = 0; i < 4; i++) {
    const color = i % 2 ? 0xfff6ce : 0xff5055
    mesh(support, new T.CylinderGeometry(0.318, 0.325, 0.34, 20), color, 0, 0.6 + i * 0.34)
  }
  const pivot = group(support, 0, height, 0)
  pivot.rotation.set(-tilt, yaw, roll, 'YXZ')
  const plate = group(pivot, 0, 0, 0.43)
  const rim = new T.Shape()
  rim.moveTo(0, 2.26)
  rim.bezierCurveTo(0.94, 2.26, 1.16, 1.76, 2.11, 1.76)
  rim.lineTo(3.35, 1.76)
  rim.quadraticCurveTo(3.72, 1.76, 3.95, 1.5)
  rim.lineTo(5.04, 0.31)
  rim.quadraticCurveTo(5.3, 0, 5.04, -0.31)
  rim.lineTo(3.95, -1.5)
  rim.quadraticCurveTo(3.72, -1.76, 3.35, -1.76)
  rim.lineTo(2.11, -1.76)
  rim.bezierCurveTo(1.16, -1.76, 0.94, -2.26, 0, -2.26)
  rim.absarc(0, 0, 2.26, -Math.PI / 2, -Math.PI * 1.5, true)
  function mould(shape, color, size, z, depth, bevel) {
    const g = new T.ExtrudeGeometry(shape, {
      depth,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 6,
    })
    // Turn the full moulding over for a left pointer, keeping normals outward.
    const part = mesh(plate, g, color, 0, 0, z)
    if (direction === -1) {
      part.rotation.y = Math.PI
      part.position.z += depth
    }
    part.scale.set(size, size, 1)
    return part
  }
  mould(rim, 0x482445, 1, -0.26, 0.35, 0.14)
  mould(rim, 0xfff6c6, 0.945, 0.18, 0.12, 0.072)
  mould(rim, 0x432779, 0.866, 0.32, 0.06, 0.06)
  const arrow = new T.Shape()
  arrow.moveTo(-0.15, 1.02)
  arrow.lineTo(0.68, 0.2)
  arrow.quadraticCurveTo(0.88, 0, 0.68, -0.2)
  arrow.lineTo(-0.15, -1.02)
  arrow.bezierCurveTo(-0.41, -1.26, -0.89, -0.84, -0.62, -0.52)
  arrow.lineTo(-0.17, 0)
  arrow.lineTo(-0.62, 0.52)
  arrow.bezierCurveTo(-0.89, 0.84, -0.41, 1.26, -0.15, 1.02)
  for (const [x, tint] of [
    [2.48, 0xfff39c],
    [3.64, 0xffb514],
  ]) {
    const tip = mould(arrow, tint, 0.855, 0.44, 0.11, 0.06)
    tip.position.x = x * direction
  }
  const sign = combine(support)
  sign.material.roughness = 0.43
  sign.material.color.setScalar(1.95)
  // Use the pickup's actual face and colours in relief. The shallow depth
  // keeps both eyes visible even from the far side of the banked turn.
  support.add(pivot)
  pivot.clear()
  pivot.add(portrait)
  portrait.position.set(0, -0.065, 0.97)
  return support
}

// Station, height, pitch, roll and yaw of the boards on each approach.
// The middle Orchard pair sits a little beyond the loop's tangent so it
// comes into view while there is still space to see both arrows on a phone.
export const guideLayout = farm
  ? [
      [329, 4.65, 7],
      [1422, 4.65, 7],
      [2772, 4.65, 7],
    ]
  : winter
    ? [
        [1775, 4.55, 6],
        [3019, 4.7, 7],
        [3688, 4.2, 8],
      ]
    : bedroom
      ? []
      : [
          [497, 4.7, 5],
          [903, 4.55, 10, 9, 16],
          [1410, 4.2, 8],
          [1868, 4.45, 22, -19],
          [2710, 4.2, 14],
        ]

function forkGuides(scene, section, gold) {
  if (bedroom) return () => {}
  const guides = forkChoices.flat().map(({ side, kind, reward, index: fork }) => {
    const [s, height, pitch, roll = 0, curve = 0] = guideLayout[fork]
    const yaw = curve - side * (farm ? 17 : 15)
    const portrait = group()
    if (kind === 'rare') {
      const prize = gold.clone()
      prize.scale.setScalar(1.25)
      portrait.add(prize)
    } else if (kind === 'friend') {
      const index = Number(reward.id.slice(6))
      const { root, face } = friendModel(index, false, true)
      root.scale.set(1.72, 1.72, 0.85)
      face.root.rotation.x = 0
      face.pose(1, side * 4, true)
      portrait.add(root)
      const hidden = []
      root.traverse((part) => {
        if (!part.visible) hidden.push(part)
      })
      for (const part of hidden) part.removeFromParent()
      const relief = combine(portrait)
      relief.material.roughness = 0.49
      relief.material.color.setScalar(1.96)
    } else {
      const print = basic(0xffffff, { map: signArt(kind), alphaTest: 0.42 })
      mesh(portrait, new T.PlaneGeometry(3.43, 3.43), print, 0, 0.06, 0.02)
    }
    const rad = Math.PI / 180
    const guide = guideBoard(side, portrait, height, yaw * rad, pitch * rad, roll * rad)
    const x = side * (sky ? (s < 500 || s > 2700 ? 6.35 : 5.85) : groundAt(s, 0).right - 0.2)
    guide.name = 'Fork guide ' + (reward?.id ?? kind)
    guide.position.copy(world(s, x, groundAt(s, x)?.y ?? groundAt(s, 0)?.y ?? 0))
    guide.quaternion.copy(frame(s, x).rot)
    scene.add(guide)
    section(guide, s - 2, s + 2)
    return { s, guide }
  })
  return (s) => {
    for (const { guide, s: marker } of guides) guide.visible &&= s > marker - 205 && s < marker + 2.6
  }
}

// Moulded letters with open counters keep the alphabet readable from the
// chase camera, even when individual blocks spin away after a dash.
function alphabetBlock(letter, color) {
  const g = group()
  rounded(g, color, 0, 0, 0, 1.24, 1.14, 1.04, 0.116)
  rounded(g, 0xfff0cc, 0, 0, 0.48, 1.03, 0.94, 0.136, 0.066)
  const ink = new T.Shape()
  if (letter === 'A') {
    ink.moveTo(-0.334, -0.339)
    ink.lineTo(-0.116, 0.331)
    ink.lineTo(0.116, 0.331)
    ink.lineTo(0.334, -0.339)
    ink.lineTo(0.168, -0.339)
    ink.lineTo(0.126, -0.192)
    ink.lineTo(-0.126, -0.192)
    ink.lineTo(-0.168, -0.339)
    ink.closePath()
    const hole = new T.Path()
    hole.moveTo(0, 0.208)
    hole.lineTo(-0.095, -0.08)
    hole.lineTo(0.095, -0.08)
    hole.closePath()
    ink.holes.push(hole)
  } else if (letter === 'B') {
    ink.moveTo(-0.26, 0.34)
    ink.lineTo(0.038, 0.34)
    ink.bezierCurveTo(0.326, 0.34, 0.318, 0.078, 0.178, 0.03)
    ink.bezierCurveTo(0.384, -0.025, 0.322, -0.34, 0.061, -0.34)
    ink.lineTo(-0.26, -0.34)
    ink.closePath()
    for (const [y, x] of [
      [0.161, 0.175],
      [-0.145, 0.22],
    ]) {
      const hole = new T.Path()
      hole.moveTo(-0.112, y - 0.091)
      hole.lineTo(0, y - 0.091)
      hole.bezierCurveTo(x, y - 0.095, x, y + 0.091, 0, y + 0.091)
      hole.lineTo(-0.112, y + 0.091)
      hole.closePath()
      ink.holes.push(hole)
    }
  } else {
    ink.moveTo(0.288, 0.231)
    ink.bezierCurveTo(0.147, 0.443, -0.314, 0.39, -0.314, 0)
    ink.bezierCurveTo(-0.314, -0.39, 0.147, -0.443, 0.288, -0.231)
    ink.lineTo(0.178, -0.124)
    ink.bezierCurveTo(0.075, -0.245, -0.145, -0.242, -0.145, 0)
    ink.bezierCurveTo(-0.145, 0.242, 0.075, 0.245, 0.178, 0.124)
    ink.closePath()
  }
  const type = new T.ExtrudeGeometry(ink, {
    depth: 0.044,
    bevelThickness: 0.016,
    bevelSize: 0.013,
    bevelSegments: 2,
    curveSegments: 7,
  })
  mesh(g, type, color, 0, 0, 0.545)
  const block = combine(g)
  block.geometry.scale(1 / 1.24, 1 / 1.14, 0.81)
  block.material = finishMaterial('enamel', true, true)
  return block
}

function hurdle(g, { width, height, s }, lod) {
  const bays = Math.max(2, Math.round(width / 3.8))
  const pitch = (width - 0.32) / bays
  const field = farm && s >= 2300 && s < 2850
  const ivory = 0xfff9df
  const red = field ? paint(0xff1436) : null
  if (field) red.color.multiplyScalar(1.85)
  for (let i = 0; i <= bays; i++) {
    const x = (i - bays / 2) * pitch
    rounded(g, field ? 0x9b163e : 0x924329, x, height * 0.44, 0, 0.296, height * 0.94, 0.36, 0.056)
    rounded(g, field ? ivory : 0xffb345, x, height - 0.104, 0, 0.33, 0.208, 0.399, 0.073)
    if (field && (i === 0 || i === bays)) {
      // Mark the jump's two ends even where the grain grows above the rail.
      const direction = i === 0 ? 1 : -1
      const pole = group(g, x, height, 0)
      mesh(pole, new T.CylinderGeometry(0.055, 0.069, 1.68, 10), ivory, 0, 0.79, 0)
      oval(pole, red, 0, 1.64, 0, 0.113)
      const flag = grid(
        6,
        2,
        (u, v) => {
          const notch = u === 1 && v === 0.5 ? 0.29 : 0
          return [
            vec(direction * (0.05 + 1.3 * u - notch), 1.48 - 0.88 * v - 0.13 * u, 0.12 * Math.sin(u * TAU)),
          ]
        },
        direction === 1,
      )
      mesh(pole, flag, red)
    }
    for (const a of [0.31, 0.72]) {
      const y = height * a + (field && a > 0.5 ? 0.094 : 0)
      if (i < bays) {
        const tint = field ? (a > 0.5 ? red : ivory) : 0xe18034
        rounded(g, tint, x + pitch / 2, y, 0.17, pitch - 0.015, field ? 0.42 : 0.32, 0.159, 0.053)
        if (!field) rounded(g, 0xffe6a3, x + pitch / 2, y + 0.113, 0.248, pitch - 0.067, 0.055, 0.028, 0.014)
      }
      oval(g, 0x613231, x, y, 0.258, 0.063, 0.063, 0.039)
    }
    if (i === bays) continue
    // The paint and braces distinguish a low timber hurdle from a crate stack.
    const brace = group(g, x + pitch / 2, height * 0.515, 0.258)
    rounded(brace, field ? 0xb71437 : 0xd74b2c, 0, 0, 0.051, pitch * 0.73, 0.24, 0.132, 0.04).rotation.z =
      (i % 2 === 0 ? -1 : 1) * Math.atan2(height * 0.41, pitch * 0.68)
    for (const d of [-1, 1]) {
      if (field) {
        rounded(g, ivory, x + pitch / 2 + d * pitch * 0.265, height * 0.8, 0.17, 0.83, 0.443, 0.18, 0.053)
      } else {
        rounded(
          g,
          0xfff0c6,
          x + pitch / 2 + d * pitch * 0.306,
          height * 0.72,
          0.26,
          0.29,
          0.315,
          0.064,
          0.023,
        )
      }
    }
  }
  const fence = combine(g)
  fence.geometry = lod(fence.geometry, 0.24)
  fence.material = finishMaterial('wood')
}

export function gameProps(scene, section, parcels, lod) {
  const updateBanners = banners(scene, section, lod)
  const gems = gemSet()
  const gold = goldPrize(
    jewel(
      [
        [-0.48, 0.13],
        [-0.25, 0.4],
        [0.25, 0.4],
        [0.48, 0.13],
        [0, -0.47],
      ],
      0xffbb03,
      0xff6207,
      0xfffc8f,
    ),
  )
  const updateGuides = forkGuides(scene, section, gold)
  const shine = vignette([
    [0, '#ffffffff'],
    [0.35, '#ffd56d72'],
    [1, '#ffb73a00'],
  ])
  const glint = texture(64, (c, n) => {
    c.beginPath()
    c.moveTo(32, 0)
    c.quadraticCurveTo(34, 28, n, 32)
    c.quadraticCurveTo(34, 36, 32, n)
    c.quadraticCurveTo(30, 36, 0, 32)
    c.quadraticCurveTo(30, 28, 32, 0)
    c.fillStyle = '#fffef1'
    c.fill()
  })
  const sparkle = new T.SpriteMaterial({
    map: glint,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const items = ITEMS.filter((item) => item.type !== 'chicken').map((item) => {
    const f =
      item.type === 'friend'
        ? friendModel(+item.id.slice(6))
        : item.type === 'kiki'
          ? friendModel(0, true)
          : null
    const root = f?.root ?? (item.type === 'rare' ? gold : gems.get(item.row)).clone()
    let star
    // On the wide ski slopes a friend can be more than twenty metres
    // across the piste. A few four-point glints stand out against the snow.
    let twinkles
    if (winter && (item.id === 'friend7' || item.id === 'friend8')) {
      const aura = new T.Sprite(
        new T.SpriteMaterial({
          map: shine,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      )
      aura.position.z = -1.05
      root.add(aura)
      const stars = Array.from({ length: 5 }, () => {
        const sprite = new T.Sprite(sparkle)
        root.add(sprite)
        return sprite
      })
      twinkles = (time, distance) => {
        const spread = 1 + T.MathUtils.smoothstep(distance, 8, 62) * 1.65
        aura.scale.setScalar(7.5 * spread)
        stars.forEach((g, i) => {
          const angle = 0.84 * time + (TAU * i) / stars.length
          const pulse = 0.5 + 0.5 * Math.sin(6.6 * time + 2.4 * i)
          g.position.set(Math.cos(angle) * 1.9 * spread, (1.3 + Math.sin(angle) * 1.56) * spread, 0)
          g.scale.setScalar((0.42 + pulse ** 2 * 1.03) * spread)
        })
      }
    }
    if (!f) {
      star = new T.Sprite(sparkle)
      star.position.set(0.27, 0.19, 0.175)
      root.add(star)
      if (item.type === 'rare') {
        const aura = new T.Sprite(
          new T.SpriteMaterial({
            map: shine,
            transparent: true,
            depthWrite: false,
            blending: T.AdditiveBlending,
          }),
        )
        aura.position.z = -0.66
        aura.scale.setScalar(5.2)
        root.add(aura)
      }
    }
    root.position.copy(world(item.s, item.x, item.y))
    scene.add(root)
    const floor = groundAt(item.s, item.x)
    const sh = floor ? shadow(scene, f ? 1.86 : 1.04, f ? 1.25 : 0.62, 0.33) : null
    if (sh) {
      sh.position.copy(world(item.s, item.x, floor.y + (floor.shadowHeight ?? 0.045)))
      sh.quaternion.copy(frame(item.s, item.x).rot)
      sh.rotateX(-Math.PI / 2)
    }
    return {
      item,
      root,
      f,
      sh,
      star,
      twinkles,
      pose: frame(item.s, item.x),
      rest: root.position.clone(),
      size: root.scale.x,
      merge: 0,
    }
  })
  const walls = []
  const models = parcels ?? [
    alphabetBlock('A', 0xe6273e),
    alphabetBlock('B', 0x165bdf),
    alphabetBlock('C', 0x069f72),
  ]
  const pose = new T.Object3D()
  let gate, puck, button, press, bar, pressEnd, gateEnd
  let puckSpin = 0,
    cue
  const gateLocks = []
  const buttonPosition = OBSTACLES.find((o) => o.type === 'button')
  for (const o of OBSTACLES) {
    const g = group(scene)
    g.position.copy(world(o.s, o.x, o.y))
    g.quaternion.copy(frame(o.s, o.x).rot)
    section(g, o.s - 2, o.s + 25, 245)
    if (o.type === 'wall') {
      packWall(g, o, models, walls, lod)
    } else if (o.type === 'fence') {
      hurdle(g, o, lod)
    } else if (o.type === 'puck' || o.type === 'button') {
      const isPuck = o.type === 'puck'
      const rad = o.width / 2
      const color = paint(isPuck ? 0x51417d : 0xf83849, 0.34)
      mesh(g, new T.CylinderGeometry(rad, rad, o.height, 40), color, 0, o.height / 2, 0)
      for (const k of [0.1, 0.92])
        mesh(
          g,
          new T.TorusGeometry(rad, 0.062, 8, 36),
          isPuck ? 0x83fffb : 0xffe969,
          0,
          k * o.height,
          0,
        ).rotation.x = Math.PI / 2
      if (isPuck) {
        puck = g
        cue = dashMarker(g, o.height)
        mesh(g, new T.CylinderGeometry(rad * 0.63, rad * 0.63, 0.04, 24), 0x6bfdff, 0, o.height, 0)
        if (winter) {
          // A lacquered puck with a six-spoke snowflake and white grip tape.
          const stamp = group(g)
          for (let j = 0; j < 6; j++) {
            const angle = (TAU * j) / 6
            const spoke = group(stamp)
            spoke.rotation.y = angle
            rounded(spoke, 0x453277, 0, o.height + 0.032, 0.338, 0.095, 0.032, 0.67, 0.015)
            const mark = mesh(spoke, new T.BoxGeometry(0.172, 0.35, 0.035), 0xfffbde, 0, 0.49, rad)
            mark.rotation.z = 0.38
          }
          combine(stamp)
          const line = group(scene)
          section(line, o.s - 48, buttonPosition.s, 162)
          const strip = grid(2, 34, (u, v) => [
            world(mix(o.s - 24, buttonPosition.s, v), o.x + (u - 0.5) * 0.11, 0.021),
          ])
          mesh(line, strip, 0xff4359).castShadow = false
        }
      } else button = color
    } else if (o.type === 'squeeze' || o.type === 'gate') {
      const squeeze = o.type === 'squeeze'
      const half = winter ? o.width / 2 : 3.23
      const color = winter ? (squeeze ? 0x21b9a2 : 0x4abadd) : squeeze ? 0x46c493 : 0x8770de
      const postHeight = squeeze ? o.height : 10.35
      const posts = group(g)
      for (const d of [-1, 1]) {
        rounded(posts, color, d * half, postHeight / 2, 0, 0.6, postHeight, 0.86, 0.27)
        if (!squeeze) {
          rounded(posts, 0xffcb38, d * half, postHeight - 0.12, 0, 0.86, 0.54, 1.05, 0.17)
          oval(posts, 0xfff5c1, d * half, postHeight + 0.18, 0, 0.43, 0.27, 0.54)
        }
      }
      combine(posts)
      bar = group(g)
      const h = squeeze ? 2.54 : 4.84
      rounded(bar, color, 0, h * 0.5, 0, half * 2 - 0.09, h, 0.92, 0.35)
      if (winter) {
        rounded(bar, 0xe9f9ff, 0, h, 0, 2 * half + 0.12, 0.35, 1.1, 0.166)
        for (let i = -4; i <= 4; i++) {
          const length = i % 2 ? 0.161 : 0.301
          oval(bar, 0xf6fdff, (i * (half - 0.42)) / 4, h - 0.03, 0.381, 0.41, length, 0.173)
        }
      }
      rounded(bar, squeeze ? 0x197863 : 0x453277, 0, h * 0.5, 0.405, half * 2 - 0.61, h - 0.55, 0.23, 0.33)
      const locks = group(bar)
      for (const x of winter ? [-5.5, -2.75, 0, 2.75, 5.5] : [-1.76, 0, 1.76])
        for (const sign of [-1, 1]) {
          const stripe = rounded(
            locks,
            squeeze ? 0xcaef62 : 0xffffff,
            x + (squeeze ? sign * 0.29 : 0),
            h * 0.5,
            0.55,
            0.23,
            squeeze ? 0.98 : 1.73,
            0.14,
            0.07,
          )
          stripe.rotation.z = -sign * 0.73
        }
      const lock = combine(locks)
      if (!squeeze) gateLocks.push(lock)
      if (squeeze) {
        press = g
        pressEnd = o.s + 0.5
        bar.position.y = 1.06
      } else {
        gate = bar
        gateEnd = o.s + 2
      }
    }
  }

  return (run, t, dt, camera) => {
    updateBanners(run.s)
    updateGuides(run.s)
    for (const data of items) {
      const { item, root, f, sh, star, pose, rest, size } = data
      if (f && root.visible && run.taken.has(item.id) && item.s > run.s - 18) {
        data.merge = Math.min(1, data.merge + dt * 4.8)
        root.position.copy(rest).lerp(world(run.s, run.x, run.y + run.radius), data.merge)
        root.position.y += Math.sin(data.merge * Math.PI) * 0.52
        root.scale.setScalar(size * (1 - data.merge ** 2))
        if (sh) sh.visible = false
        root.visible = data.merge < 1
        continue
      }
      const visible = item.s - run.s < (f ? 119 : 245) && item.s - run.s > -3 && !run.taken.has(item.id)
      root.visible = visible
      if (sh) sh.visible = visible
      if (!visible) continue
      if (f) {
        data.merge = 0
        root.position.copy(rest)
        root.scale.setScalar(size)
      }
      const a = t * 3 + item.s * 0.41
      data.twinkles?.(t, item.s - run.s)
      if (star) star.scale.setScalar(0.29 * Math.max(0, Math.sin(1.65 * a)) ** 4)
      root.position.copy(rest).addScaledVector(pose.up, 0.108 * Math.sin(a))
      root.quaternion.copy(pose.rot)
      root.rotateZ(0.14 * Math.sin(a))
      root.rotateY(0.42 * Math.cos(t * 2.7 + item.s * 0.2))
      if (f) f.face.pose(t + item.s, 0, Math.sin(t * 4) > 0.34)
    }
    // The contact impulse determines the speed and spread of the toppled boxes.
    for (const wall of walls) {
      const { o, boxes, pieces } = wall
      if (!pieces.parent.visible) continue
      const impact = run.impacts[o.id]
      const age = impact ? run.time - impact.time : 0
      pieces.visible = age < 1.6
      if (!pieces.visible) continue
      const near =
        !!impact ||
        camera.position.distanceToSquared(pieces.parent.position) <
          (25 * camera.userData.graphics.detail) ** 2
      pieces.material = near ? wall.material : wall.proxy.material
      pieces.geometry = near ? wall.near : wall.proxy.geometry
      pieces.frustumCulled = !impact
      if (!impact && wall.intact) continue
      wall.intact = !impact
      boxes.forEach(({ initial, scale, yaw, roll, scatter, lift, spin }, i) => {
        pose.scale.copy(scale)
        pose.position.copy(initial)
        pose.rotation.set(0, yaw, roll)
        if (impact) {
          const dx = initial.x - impact.x
          const t = Math.max(0, age - 0.009 * Math.abs(dx))
          const push = impact.impulse / (1 + 0.15 * Math.hypot(dx, initial.y - 1))
          pose.position.x += t * push * (0.54 * Math.tanh(dx) + 0.51 * scatter)
          pose.position.y += t * (push * lift - 14 * t)
          pose.position.z -= t * push * (0.93 + scatter * 0.3)
          pose.rotation.set(-t * push * 0.44, yaw + t * spin * 8, roll + t * spin * 6)
        }
        pose.updateMatrix()
        pieces.setMatrixAt(i, pose.matrix)
      })
      pieces.instanceMatrix.needsUpdate = true
    }
    if (gate) {
      gate.position.y = mix(gate.position.y, run.puck?.pressed ? 5.3 : 0, 1 - Math.exp(-dt * 12))
      for (const lock of gateLocks) lock.material.color.set(run.puck?.pressed ? 0x62ffa1 : 0xff635a)
      if (run.s > gateEnd) gate.parent.visible = false
    }
    if (button) button.color.set(run.puck?.pressed ? 0x9aff55 : 0xf83849)
    if (puck?.visible && run.puck) {
      puck.position.copy(world(run.puck.s, run.puck.x))
      puckSpin = run.puck.speed ? puckSpin + run.puck.speed * dt : 0
      puck.quaternion.copy(frame(run.puck.s, run.puck.x).rot)
      puck.rotateY(puckSpin)
      cue(run, t)
    }
    if (press) press.visible &&= run.s < pressEnd
  }
}
