import { Vector3 } from 'three/webgpu'
import { world } from './path.js'
import { ITEMS, OBSTACLES } from './course.js'
import { guideLayout } from './props.js'
import './onboarding.css'

const key = 'wind-rush.onboarding.v1'
const transition = 0.25
const ease = (t) => t * t * (3 - 2 * t)

// The first manual lip is after the plane. The two signposts come just
// before the breakable wall, with the path decision on the far side.
export function onboarding(sound, touch, clearInput) {
  try {
    if (localStorage.getItem(key) === '1') return
  } catch {}
  const friend = ITEMS.find((i) => i.id === 'friend0')
  const wall = OBSTACLES.find((o) => o.id === 'orchardWall')
  const [boards, height] = guideLayout[0]
  const target = (s, x, y, rx, ry = rx) => ({ point: world(s, x, y), rx, ry })
  const jump = touch ? '↑' : 'Space',
    dash = touch ? '⚡' : 'Shift'
  const lessons = [
    { id: 'controls', at: 6, title: 'How to roll', controls: true },
    {
      id: 'friend',
      at: friend.s - 28,
      title: 'Pick up friends to complete the level.',
      spots: [target(friend.s, friend.x, friend.y, 1.52)],
    },
    { id: 'gap', at: 396, title: 'Jump over gaps.', action: jump, spots: [target(434, 0, 1.15, 8.25, 4)] },
    {
      id: 'signs',
      at: boards - 47,
      title: 'Signs show what lies ahead. Choose your path.',
      spots: [-1, 1].map((side) => target(boards - 0.85, side * 7.45, height, 4.65, 3.38)),
    },
    {
      id: 'barrier',
      at: wall.s - 33,
      title: 'Dash to break barriers.',
      action: dash,
      spots: [target(wall.s, wall.x, wall.y + wall.height / 2, wall.width * 0.66, wall.height * 0.92)],
    },
  ]
  const overlay = document.createElement('div')
  overlay.id = 'lesson'
  overlay.hidden = true
  overlay.innerHTML = `
    <svg class="spotlight" aria-hidden="true">
      <defs>
        <g id="focusPoints"><ellipse/><ellipse/></g>
        <mask id="lessonMask" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
          <rect width="100%" height="100%" fill="white"/>
          <use href="#focusPoints" fill="black"/>
        </mask>
      </defs>
      <rect width="100%" height="100%" fill="#160d32" fill-opacity=".72" mask="url(#lessonMask)"/>
      <use href="#focusPoints" fill="none" stroke="#35194b" stroke-width="8"/>
      <use href="#focusPoints" fill="none" stroke="#ffed76" stroke-width="4"/>
    </svg>
    <div class="lessonCard" role="dialog" aria-modal="true" aria-labelledby="lessonTitle">
      <div class="lessonSteps" aria-hidden="true">${'<i></i>'.repeat(lessons.length)}</div>
      <div id="lessonTitle"></div>
      <div class="lessonKeys">
        <span><kbd>←</kbd><kbd>→</kbd> Steer</span>
        <span><kbd>${jump}</kbd> Jump</span>
        <span><kbd>${dash}</kbd> Dash</span>
        <small>Jump twice for a double jump. Hold to glide.</small>
      </div>
      <button id="lessonGo" type="button" class="primary">${touch ? 'Tap to continue' : 'Press <kbd>Space</kbd> to continue'}<svg aria-hidden="true"><use href="#play"/></svg></button>
    </div>`
  document.body.append(overlay)
  const card = overlay.querySelector('.lessonCard')
  const go = overlay.querySelector('#lessonGo')
  const holes = overlay.querySelectorAll('ellipse')
  const title = overlay.querySelector('#lessonTitle')
  const point = new Vector3()
  const heroSpot = { point: new Vector3(), rx: 1.55, ry: 1.55 }
  const avatar = [heroSpot]
  let index = 0,
    elapsed = 0,
    phase = '',
    dirty = false
  const markDirty = () => {
    dirty = true
  }
  window.addEventListener('resize', markDirty)
  function change(next) {
    phase = overlay.dataset.phase = next
    elapsed = 0
    go.disabled = next !== 'held'
  }
  function hide() {
    change('')
    overlay.hidden = true
    sound.duck(false)
    if (index === lessons.length) window.removeEventListener('resize', markDirty)
  }
  function resume() {
    if (phase !== 'held') return
    go.blur()
    change('out')
    sound.duck(false)
  }
  go.addEventListener('click', resume)
  function start(step) {
    clearInput()
    change('in')
    overlay.dataset.step = step.id
    title.innerHTML = (step.action ? '<kbd>' + step.action + '</kbd> ' : '') + step.title
    overlay.querySelector('.lessonKeys').hidden = !step.controls
    overlay
      .querySelectorAll('i')
      .forEach((el, i) => (el.className = i === index ? 'here' : i < index ? 'past' : ''))
    overlay.hidden = false
    sound.duck(true)
  }
  return {
    reset() {
      if (phase === 'out' || (phase === 'held' && index === lessons.length - 1)) index++
      if (phase) hide()
    },
    get blocking() {
      return phase === 'held' || phase === 'in'
    },
    resume,
    // Use real time for the transition. A stopped simulation must still
    // be able to accelerate out of the pause on the next key press.
    advance(run, dt) {
      const step = lessons[index]
      if (!step) return 1
      if (!phase) {
        if (run.s < step.at || run.crash || run.respawn) return 1
        start(step)
      }
      if (phase === 'held') return 0
      elapsed = Math.min(transition, elapsed + dt)
      const fade = ease(elapsed / transition)
      const opacity = phase === 'in' ? fade : 1 - fade
      overlay.style.opacity = opacity
      if (elapsed >= transition) {
        if (phase === 'out') {
          index++
          hide()
        } else {
          change('held')
          if (index === lessons.length - 1) {
            try {
              localStorage.setItem(key, '1')
            } catch {}
          }
        }
      }
      return 1 - opacity
    },
    get frozen() {
      return phase === 'held' && !dirty
    },
    // Project the same world coordinates as the renderer, after camera
    // roll, FOV, bank and follow have all been applied. Use CSS pixels.
    place(camera, pose) {
      if (!phase) return
      dirty = false
      const step = lessons[index],
        w = innerWidth,
        h = innerHeight
      if (step.controls) heroSpot.point.copy(world(pose.s, pose.x, pose.y + pose.radius))
      const spots = step.spots || avatar
      let top = h,
        bottom = 0
      for (let i = 0; i < holes.length; i++) {
        const hole = holes[i],
          spot = spots[i]
        hole.style.display = spot ? '' : 'none'
        if (!spot) continue
        point.copy(spot.point).applyMatrix4(camera.matrixWorldInverse)
        const pixels = (h * camera.projectionMatrix.elements[5]) / (-2 * point.z)
        point.applyMatrix4(camera.projectionMatrix)
        const x = (1 + point.x) * w * 0.5,
          y = (1 - point.y) * h * 0.5
        const min = Math.min(w, h) * 0.062
        const rx = Math.max(spot.rx * pixels, min, 23),
          ry = Math.max(spot.ry * pixels, min, 23)
        hole.setAttribute('cx', x)
        hole.setAttribute('cy', y)
        hole.setAttribute('rx', rx)
        hole.setAttribute('ry', ry)
        top = Math.min(y - ry, top)
        bottom = Math.max(y + ry, bottom)
      }
      // Keep the player visible as well. A phone has more room above
      // the spotlight. A wide viewport has space alongside the runner.
      const cardHeight = card.offsetHeight
      const above = step.controls || (w < h && top > cardHeight + 42)
      const center = above ? top / 2 : (h + bottom) / 2
      const side = !above && card.offsetWidth < w * 0.41
      card.style.left = side ? '25%' : '50%'
      card.style.top = Math.max(cardHeight / 2 + 18, Math.min(h - cardHeight / 2 - 18, center)) + 'px'
    },
  }
}
