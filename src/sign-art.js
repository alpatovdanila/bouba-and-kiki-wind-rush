import { sky } from './level.js'
import * as T from 'three/webgpu'
import { texture, TAU } from './forms.js'

// A small set of screen-printed emblems shared by the road signs and
// the clear-coated Toybox stickers. No system emoji or external artwork.
const cache = new Map()
const cream = '#fff8e0',
  ink = '#331546'
export function signArt(kind, sticker = false) {
  const key = kind + sticker
  if (cache.has(key)) return cache.get(key)
  const map = texture(512, (g) => {
    g.lineJoin = g.lineCap = 'round'
    const draw = (d, c, w = 0, edge = ink) => {
      const p = new Path2D(d)
      if (w) {
        g.strokeStyle = edge
        g.lineWidth = w
        g.stroke(p)
      }
      if (c) {
        g.fillStyle = c
        g.fill(p)
      }
    }
    const circle = (x, y, r, c) => {
      g.fillStyle = c
      g.beginPath()
      g.arc(x, y, r, 0, TAU)
      g.fill()
    }
    if (sticker) {
      const arrow = 'M175 110H98L256 27 414 110H337V180H175Z'
      draw(arrow, '#ffcc2b', 43, cream)
      draw(arrow, '#ffdf3e', 21)
      draw('M197 73L256 43 315 73 256 59Z', cream)
      g.translate(256, 324)
      g.scale(0.9, 0.67)
      g.translate(-256, -256)
    }
    if (kind === 'race') {
      const cloth = 'M108 78C228 2 300 154 466 70L414 333C260 411 208 246 65 338Z'
      draw('M47 452L120 58', null, 69, cream)
      draw('M47 452L120 58', null, 40)
      draw(cloth, cream, 48, cream)
      draw(cloth, cream, 24)
      g.save()
      g.clip(new Path2D(cloth))
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 5; i++) {
          if ((i + j) % 2) continue
          const stripe = (u, v) => [108 + 71.6 * u - v * 12.6, 76 + 65.6 * v - 37 * Math.sin((u * TAU) / 5)]
          let d = ''
          for (let k = 0; k <= 8; k++) d += (k ? 'L' : 'M') + stripe(i + k / 8, j - (j ? 0 : 0.4)).join(' ')
          for (let k = 8; k >= 0; k--) d += 'L' + stripe(i + k / 8, j + 1 + (j === 3 ? 0.4 : 0)).join(' ')
          draw(d + 'Z', ink)
        }
      g.restore()
      circle(121, 49, 31, ink)
      circle(121, 49, 19, '#ffbf19')
    } else if (kind === 'hen') {
      draw(
        'M121 233Q4 184 90 132Q115 118 155 140C96 52 207 18 227 122C266 15 360 70 306 160L232 252Z',
        '#ff5250',
        46,
        cream,
      )
      draw(
        'M121 233Q4 184 90 132Q115 118 155 140C96 52 207 18 227 122C266 15 360 70 306 160L232 252Z',
        '#ff5250',
        19,
      )
      draw('M302 303C436 367 345 481 292 405Q271 383 276 352Z', '#e92944', 39, cream)
      draw('M302 303C436 367 345 481 292 405Q271 383 276 352Z', '#e92944', 17)
      draw('M66 324C55 123 331 93 367 256Q399 387 269 421C111 463 43 395 66 324Z', cream, 23)
      draw('M320 299L355 245Q438 245 473 307L359 337Z', '#ffc322', 19)
      draw('M350 298L438 305 358 312Z', '#e46c13')
      circle(259, 262, 36, ink)
      circle(248, 250, 11, 'white')
      circle(166, 318, 27, '#ff9983')
    } else if (kind === 'ski') {
      // Alpine tuck, red scarf and a pair of upturned skis.
      draw('M62 105L198 137 190 185 50 157 91 137Z', '#ff4568', 17, cream)
      draw('M50 277L251 216', null, 16, cream)
      draw('M48 174L151 211', null, 19, '#affbff')
      draw('M80 80L177 96', null, 14, cream)
      draw('M270 162L163 231 280 269 216 361', null, 88, cream)
      draw('M165 231L280 269 216 361', null, 55, '#1ea7ff')
      draw('M270 162L163 231', null, 66, '#ff4a42')
      draw('M260 173L304 219 395 175', null, 52, cream)
      circle(338, 91, 73, cream)
      circle(338, 91, 56, '#ffb317')
      draw('M330 97L397 73Q418 134 357 133Z', ink)
      draw('M352 102L385 90', null, 11, '#99fdff')
      draw('M40 435L409 291Q452 276 455 238', null, 36, cream)
      draw('M40 435L409 291Q452 276 455 238', null, 17, '#ff9323')
      draw('M99 465L439 333Q473 320 480 297', null, 24, '#bbfdff')
    } else {
      const gold = kind === 'rare'
      if (gold) {
        for (let i = 0; i < 12; i++) {
          g.translate(256, 256)
          g.rotate(TAU / 12)
          g.translate(-256, -256)
          draw('M202 81L256 12 310 81Z', '#ffbf12', 16, ink)
        }
        circle(256, 256, 203, ink)
        circle(256, 256, 186, '#ffbd12')
        circle(256, 256, 165, '#542787')
      }
      function gem(x, y, a, s, palette) {
        g.save()
        g.translate(x, y)
        g.rotate(a)
        g.scale(s, s)
        const jewel = 'M-155 -40L-79 -127 79 -127 155 -40 0 143Z'
        draw(jewel, palette[0], 38, cream)
        draw(jewel, palette[0], 16)
        draw('M-144 -40L-78 -118 -52 -40Z', palette[1])
        draw('M-144 -38H-52L0 132Z', palette[2])
        draw('M56 -38H144L0 132Z', palette[3])
        draw('M-52 -40L0 -119 56 -40Z', cream)
        draw('M-129 -133L-118 -101 -88 -87 -118 -75 -130 -42 -143 -76 -173 -87 -141 -101Z', 'white')
        g.restore()
      }
      if (gold) gem(256, 260, 0, 0.8, ['#ffbd0b', '#fff98e', '#ff8d00', '#f36307'])
      else {
        gem(151, 192, -0.31, 0.75, ['#ff5b96', '#ffd2ef', '#d22a75', '#9a1769'])
        gem(361, 203, 0.38, 0.72, ['#6cf1ad', '#bcffe4', '#00be7b', '#16819e'])
        gem(242, 306, -0.11, 1.07, ['#30dbff', '#c6feff', '#188dfa', '#4046cb'])
      }
    }
  })
  cache.set(key, map)
  return map
}

// Let the arrow tip track the puck. Keep a minimum visual size on the
// approach and remove it immediately when Bouba sends the puck away.
export function dashMarker(parent, height) {
  const map = texture(512, (g) => {
    g.lineJoin = 'round'
    const edge = (p, c, w) => {
      g.lineWidth = w
      g.strokeStyle = c
      g.stroke(p)
    }
    const tag = new Path2D(
      'M86 56H426Q480 56 480 118V194Q480 256 420 256H301V326H367L256 447 145 326H211V256H92Q32 256 32 194V118Q32 56 86 56Z',
    )
    edge(tag, cream, 45)
    edge(tag, ink, 27)
    g.fillStyle = '#ffcb1b'
    g.fill(tag)
    g.beginPath()
    g.roundRect(44, 68, 424, 177, 49)
    g.fillStyle = '#ef365b'
    g.fill()
    g.font = '141px "Lilita One"'
    g.textBaseline = 'middle'
    g.textAlign = 'center'
    g.lineWidth = 16
    g.strokeStyle = ink
    g.strokeText('DASH', 256, 160)
    g.fillStyle = cream
    g.fillText('DASH', 256, 155)
  })
  const marker = new T.Sprite(new T.SpriteMaterial({ map, fog: false, depthWrite: false, transparent: true }))
  marker.name = 'Dash puck cue'
  marker.center.set(0.5, 0.126)
  parent.add(marker)
  return (run, t) => {
    const d = run.puck.s - run.s
    marker.visible =
      (!sky || run.route === -1) && d > 0 && d < 105 && !run.puck.pressed && !run.puck.speed && !run.crash
    if (!marker.visible) return
    const size = T.MathUtils.clamp((d + 10) * 0.128, 2.38, 8.35)
    marker.scale.setScalar(size)
    marker.position.set(0, height + 0.29 + 0.1 * Math.sin(t * 7), 0)
  }
}
