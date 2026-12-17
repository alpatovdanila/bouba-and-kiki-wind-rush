import { onboarding } from './onboarding.js'
import { playback } from './playback.js'
import { performanceMeter } from './performance.js'
import { reunion } from './reunion.js'
import farmMusic from './media/farm_theme.webm?url'
import roomMusic from './media/child_room_theme.webm?url'
import { level, levelName, levelNumber, loading, winter, bedroom, farm } from './level.js'
import orchardMusic from './media/sky_theme.webm?url'
import winterMusic from './media/winter_theme.webm?url'
import { graphicsPanel } from './graphics.js'
import { makeView } from './scene.js'
import { createRun, step, flybyScale, stepCatch, CATCH_TIME, DT, PACE, DASH_COOLDOWN } from './run.js'
import { hint, actionCue, LENGTH, FRIENDS, TARGET, ITEMS, groundAt, routeAt } from './course.js'
import { bank, readProgress, completion } from './progress.js'
import { Sound } from './sound.js'

const motion = playback()
const nodes = new Map()
const el = (selector) => {
  let node = nodes.get(selector)
  if (!node) {
    node = document.querySelector(selector)
    if (node) nodes.set(selector, node)
  }
  return node
}
const body = document.body
const label = (sel, value) => {
  const node = el(sel)
  if (node.textContent !== String(value)) node.textContent = value
}
const icon = (name) => '<svg><use href="#' + name + '"/></svg>'
const gemIcon = '<img src="' + import.meta.env.BASE_URL + 'gem.svg" alt="">'
const bindings =
  '<p>Steer with ← → or A and D. Press Space to jump, then again in the air. Hold jump to glide as you fall. Shift dashes on the ground or in the air.</p>'
const touchText =
  '<p>Hold the arrows to steer. Tap ↑ to jump twice. Hold to glide. Tap the lightning bolt to dash on the ground or in the air.</p>'
body.classList.toggle('winter', winter)
body.classList.toggle('farm', farm)
document.title = 'Bouba & Kiki • Wind Rush – ' + levelName
el('#game').ariaLabel = 'Wind Rush, ' + levelName
label('.eyebrow', levelNumber + '   •   ' + levelName)
label('#loading span', loading)
const currentCourse = el('.courses [data-level="' + levelNumber + '"]')
currentCourse.setAttribute('aria-current', 'page')
currentCourse.disabled = true
const next = currentCourse.nextElementSibling || el('.courses button')
el('.otherCourse').dataset.course = next.dataset.course
label('.otherCourse span', 'Next ' + next.lastChild.textContent.trim())
el('#theme').src = farm ? farmMusic : bedroom ? roomMusic : winter ? winterMusic : orchardMusic
const sound = new Sound(el('#theme'))
let save = readProgress(),
  run = createRun(save.rare)
let mode = 'loading',
  view,
  previous = 0,
  lag = 0,
  toastTime = 0,
  reopen = 0,
  endTime = 0,
  split = 0
let frameId, repaint, closing
function retire() {
  if (closing) return closing
  mode = body.dataset.mode = 'leaving'
  el('main').inert = true
  keys.clear()
  cancelAnimationFrame(frameId)
  cancelAnimationFrame(repaint)
  const current = view
  view = null
  if (import.meta.env.DEV) {
    delete window.__view
    delete window.__sound
  }
  closing = Promise.allSettled([current?.dispose(), sound.dispose()]).then((results) => {
    for (const result of results)
      if (result.status === 'rejected') console.warn('Course cleanup failed', result.reason)
  })
  return closing
}
addEventListener('pagehide', retire, { once: true })

let keys = new Set(),
  jump = false,
  dash = false
const controls = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'KeyA',
  'KeyD',
  'ShiftLeft',
  'ShiftRight',
  'Space',
  'KeyX',
  'Enter',
])
const practice = el('#practice')
try {
  practice.checked =
    (localStorage.getItem('wind-rush.practice') ?? localStorage.getItem('banana.practice')) === '1'
} catch {}
practice.onchange = () => {
  try {
    localStorage.setItem('wind-rush.practice', practice.checked ? '1' : '0')
  } catch {}
}
const prefersTouch = matchMedia('(pointer:coarse)').matches
const lesson =
  level === 'orchard'
    ? onboarding(sound, prefersTouch, () => {
        keys.clear()
        jump = dash = false
      })
    : null

function showRecord() {
  const p = completion(save)
  el('#record').innerHTML =
    '<b>' +
    p +
    '% complete</b> &nbsp; • &nbsp; Best ' +
    save.best +
    '<div><i style="width:' +
    p +
    '%"></i></div>' +
    Math.min(TARGET, save.gems) +
    '/' +
    TARGET +
    ' gems &nbsp; · &nbsp; ' +
    save.friends.length +
    '/' +
    FRIENDS +
    ' friends &nbsp; · &nbsp; ' +
    Number(save.rare) +
    '/1 gold' +
    (save.sessionOnly ? '<p>Progress is available in this tab only.</p>' : '')
}
function panel(m) {
  const result = m === 'result'
  label(
    'h1',
    result
      ? run.score < TARGET
        ? 'Almost there!'
        : completion(save) === 100
          ? levelName + ' complete!'
          : 'Finish!'
      : m === 'help'
        ? 'How to play'
        : 'Paused',
  )
  el('#resume').className = result ? 'secondary' : 'primary'
  el('.otherCourse').className = result ? 'otherCourse primary' : 'otherCourse secondary'
  label('#resume', result ? 'Race again' : m === 'help' ? 'Got it' : 'Resume')
  el('#retry').hidden = m === 'help'
  label('#retry', result ? 'Back to start' : 'Restart')
  if (result) {
    const row = (image, text, score) => '<div class="row">' + image + text + '<b>' + score + '</b></div>'
    el('#summary').innerHTML =
      row(gemIcon, run.gems + ' × 1', run.gems) +
      row(icon('friend'), run.friends.length + ' × 50', run.friends.length * 50) +
      (farm ? row(icon('hen'), run.chickens.length + ' × 50', run.chickens.length * 50) : '') +
      (run.racePoints
        ? row(icon('flag'), 'Race wins  ' + run.racePoints / 25 + ' × 25', run.racePoints)
        : '') +
      row(icon('gold'), Number(run.rare) + ' × 100', Number(run.rare) * 100) +
      row('', 'Score', run.score) +
      '<p>' +
      run.time.toFixed(2) +
      ' s &nbsp; • &nbsp; ' +
      run.falls +
      ' retries</p>' +
      (run.score < TARGET ? '<p>Reach ' + TARGET + ' points to clear ' + levelName + '.</p>' : '')
  } else {
    el('#summary').innerHTML =
      (prefersTouch ? touchText : bindings) +
      (bedroom
        ? '<p>Choose a lane by its sticker. Checkered flags lead to a three-way race. Follow the gems around the red brake pads. Beat both toy cars for 25 points.</p>'
        : farm
          ? '<p>Jump fences and dash through crates. Spilled milk is slippery. Each hen adds 50 bonus points. Follow the chicken signs to the flock and the big corral.</p>'
          : winter
            ? '<p>Slide between the presents or dash to break through. Dash the puck onto the switch to open the gate. Follow the skier for a jump through gems.</p>'
            : '<p>Dash to smash crates. Kiki makes you stiffer. Both forms fit the tunnel. On ice, hit the puck straight onto the switch.</p>') +
      '<p>Score ' +
      TARGET +
      ' points to pass. For 100%, collect all ' +
      FRIENDS +
      ' friends and gold across runs, plus ' +
      TARGET +
      ' gems in one run.</p>'
  }
  showRecord()
}
function switchTo(next) {
  mode = body.dataset.mode = next
  sound.setMode(next)
  keys.clear()
  jump = dash = false
  lag = 0
  motion.clear()
  document.activeElement?.blur()
  if (['paused', 'help', 'result'].includes(next)) panel(next)
  el('#menu').ariaLabel = next === 'ready' ? 'How to play' : 'Pause'
}
function reset(go) {
  lesson?.reset()
  run = createRun(save.rare)
  endTime = split = toastTime = 0
  view.reset()
  view.stats?.reset()
  reopen = 0
  body.classList.remove('crashed')
  el('#iris').classList.remove('active')
  label('#toast', '')
  switchTo(go ? 'running' : 'ready')
  if (go) sound.play('start')
}
function toggle() {
  if (mode === 'paused') switchTo('running')
  else if (mode === 'running') switchTo('paused')
  else if (mode === 'help') switchTo('ready')
  else if (mode === 'ready') switchTo('help')
  else if (mode === 'result') reset(true)
}
function updateHUD(dt) {
  label('#gems', run.gems)
  if (farm) label('#chickens', run.chickens.length - Math.max(0, split - run.friends.length))
  label('#friends', Math.max(0, run.friends.length - split) + '/' + FRIENDS)
  el('#medal').classList.toggle('won', run.rare)
  if (mode === 'running' || mode === 'preview') {
    toastTime -= dt
    reopen = Math.max(0, reopen - dt)
    const close = run.crash ? Math.min(1, Math.max(0, (0.32 - run.respawn) / 0.22)) : reopen / 0.26
    const iris = el('#iris')
    iris.classList.toggle('active', close > 0)
    if (close > 0) iris.style.setProperty('--gap', 87 - 91 * close + 'vmax')
    if (toastTime <= 0) label('#toast', '')
    el('#meter div').style.transform = 'scaleX(' + Math.min(1, run.s / LENGTH) + ')'
    el('#dash i').style.transform = 'scaleX(' + (1 - run.cooldown / DASH_COOLDOWN) + ')'
    if (bedroom) {
      const race = run.crash ? null : run.toyRace
      const strip = el('#toyRace')
      strip.hidden = !race
      if (race) {
        const racing = race.state === 'racing'
        const slowed = racing && race.brake && run.time - race.brake.time < 0.62
        strip.classList.toggle('slowed', !!slowed)
        const rank = ['', '1st', '2nd', '3rd'][race.place]
        const result = race.state === 'won' ? '1st   +25' : rank
        label('#toyRace b', race.state === 'staging' ? 'Get ready' : racing ? rank + ' / 3' : result)
        label(
          '#toyRace span',
          race.state === 'staging'
            ? 'Beat ' + race.goal.toFixed(2) + ' s'
            : racing
              ? slowed
                ? 'Braked!'
                : Math.ceil(race.remaining) + ' m left'
              : race.elapsed.toFixed(2) + ' s',
        )
        strip.classList.toggle('winner', race.state === 'won')
      }
    }
    el('#slow').hidden = flybyScale(run) > 0.965
    label('#velocity b', Math.round((run.physics?.velocity.length() ?? run.speed) * PACE * 3.6))
    label('#advice', practice.checked ? hint(run) : '')
    el('#advice').classList.toggle('now', practice.checked && !!actionCue(run))
    label(
      '#state',
      run.hard
        ? 'Kiki • ' + (run.hard / PACE).toFixed(1) + 's'
        : run.surface === 'milk'
          ? 'Slippery milk'
          : run.surface === 'sticky'
            ? 'Sticky!'
            : run.surface === 'ice'
              ? 'Ice'
              : run.squeeze
                ? 'Squeeze!'
                : '',
    )
  }
}
function flash(text, seconds = 0.86) {
  label('#toast', text)
  toastTime = seconds
}
function processEvent(e) {
  const reaction = e.type === 'chicken' ? 'friend' : e.type
  sound.play(e.type === 'fall' && e.obstacle ? 'crash' : e.type, run.friends.length, e)
  if (e.type === 'fall' || e.type === 'respawn') sound.setMode(e.type === 'fall' ? 'crash' : mode)
  if (e.type === 'respawn') {
    keys.clear()
    body.classList.remove('crashed')
    reopen = 0.26
    view.reset()
  }
  view.hero.react(reaction, e.impact)
  view.effects(e.type === 'chicken' ? { ...e, type: reaction } : e, run)
  switch (e.type) {
    case 'gem':
    case 'friend':
    case 'chicken':
      el('#' + e.type + 's').parentNode.animate([{ scale: 1.15 }, { scale: 1 }], {
        duration: 225,
      })
      if (e.type === 'chicken') flash('Hen joined!  +50')
      if (e.type === 'friend') flash('Friend joined!')
      if (e.type === 'gem' && e.item.index === e.item.count - 1) {
        const { row, count } = e.item
        if (ITEMS.every((i) => i.row !== row || run.taken.has(i.id))) flash(count + ' in a row!', 0.54)
      }
      break
    case 'button':
      flash('Gate open!', 0.75)
      break
    case 'kiki':
      flash('Kiki power!')
      break
    case 'rare':
      flash('Golden gem!   +100')
      break
    case 'checkpoint':
      flash('Checkpoint', 0.64)
      break
    case 'fall':
      keys.clear()
      body.classList.add('crashed')
      label('#crash strong', e.obstacle ? 'BONK!' : 'WHOOPS!')
      label('#crash span', e.reason)
      break
    case 'finish':
      save = bank(save, run)
      label('#toast', '')
      label('#separate', '')
      endTime = -CATCH_TIME
      switchTo('outro')
      break
  }
}
function animateFinish(dt) {
  endTime += dt
  if (endTime < 0) {
    lag += dt
    while (lag >= DT) {
      if (stepCatch(run)) {
        view.effects({ type: 'land' }, run)
        sound.play('bounce')
        label('#separate', 'Made it!')
      }
      lag -= DT
    }
    return
  }
  const { shown: n, finished } = reunion(run, endTime)
  if (n > split) {
    split = n
    view.hero.shell.impact(5)
    sound.play(split > run.friends.length ? 'henPop' : 'pop')
    view.effects({ type: 'pop', index: split - 1 }, run)
    const hens = split - run.friends.length
    const total =
      hens > 0 ? hens + (hens === 1 ? ' hen' : ' hens') : split + (split === 1 ? ' friend' : ' friends')
    label('#separate', '+' + split * 50 + '  •  ' + total)
    el('#separate').animate([{ scale: 1.15 }, { scale: 1 }], { duration: 260 })
  }
  if (finished) switchTo('result')
}
function tick(now) {
  if (closing) return
  const realDt = Math.max(0, Math.min(0.083, (now - previous) / 1000))
  previous = now
  if (el('#display').open) {
    view.stats.pause()
    frameId = requestAnimationFrame(tick)
    return
  }
  if (mode === 'running' && lesson?.frozen) {
    view.stats.pause()
    frameId = requestAnimationFrame(tick)
    return
  }
  const pace = mode === 'running' ? (lesson?.advance(run, realDt) ?? 1) : 1
  const dt = realDt * pace * (mode === 'running' ? flybyScale(run) : 1)
  if (mode === 'running') {
    lag += dt
    while (lag >= DT && mode === 'running') {
      const axis =
        Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'))
      motion.capture(run)
      const events = step(run, { axis, jump, dash, held: keys.has('Space') || keys.has('ArrowUp') })
      jump = dash = false
      lag -= DT
      events.forEach(processEvent)
    }
  }
  if (mode === 'outro') animateFinish(dt)
  if (mode === 'running' || mode === 'outro' || mode === 'ready') {
    updateHUD(dt)
    sound.field.begin(mode === 'running' && sound.enabled && !run.respawn && !document.hidden)
    const pose = mode === 'running' ? motion.sample(run, lag / DT) : run
    view.render(pose, dt, mode, endTime)
    if (mode === 'running') lesson?.place(view.camera, pose)
    if (pace === 0) sound.stopMotion()
    else sound.mixMotion(run, dt, flybyScale(run))
    view.stats.end(now)
  } else view.stats.pause()
  frameId = requestAnimationFrame(tick)
}
function press(code) {
  if (mode === 'running' && lesson?.blocking) {
    if (code === 'Space' || code === 'Enter') lesson.resume()
    return
  }
  if (mode === 'ready') {
    if (code === 'Enter' || code === 'Space' || code === 'ArrowUp') reset(true)
    return
  }
  if (mode === 'result' && ['Enter', 'Space'].includes(code)) {
    el('.otherCourse').click()
    return
  }
  if (mode !== 'running' || run.respawn) return
  keys.add(code)
  if (code === 'Space' || code === 'ArrowUp') jump = true
  if (code.startsWith('Shift') || code === 'KeyX') dash = true
}
function bind() {
  let beforeGraphics
  for (const button of document.querySelectorAll('.courses button,.otherCourse')) {
    button.addEventListener('click', async () => {
      if (closing) return
      const target = new URL(button.dataset.course, location.href)
      label('#loading span', 'Switching courses…')
      el('#loadSteps').value = 0
      await retire()
      try {
        sessionStorage.setItem('wind-rush.switching', target.href)
      } catch {}
      // Course selection is a change of game state. Don't retain a playable
      // page (and its entire scene) in browser history for each Next press.
      location.replace(target.href)
    })
  }
  graphicsPanel(
    view,
    () => {
      beforeGraphics = mode
      if (mode === 'running') switchTo('paused')
    },
    () => {
      if (beforeGraphics === 'running' && !document.hidden && document.hasFocus()) switchTo('running')
      document.activeElement?.blur()
    },
    () => {
      if (closing || repaint) return
      repaint = requestAnimationFrame(() => {
        repaint = null
        // A paused or help overlay uses the scene that was visible underneath.
        const sceneMode =
          beforeGraphics === 'paused' ? 'running' : beforeGraphics === 'help' ? 'ready' : beforeGraphics
        if (sceneMode) view.render(run, 0, sceneMode, endTime)
      })
    },
  )
  const pauseOnBlur = () => {
    keys.clear()
    if (mode === 'running') switchTo('paused')
  }
  addEventListener('blur', pauseOnBlur)
  document.addEventListener('visibilitychange', () => {
    if (closing) return
    if (document.hidden) pauseOnBlur()
    sound.setMode(mode)
  })
  addEventListener('keydown', (e) => {
    if (closing || el('#display').open) return
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return
    if (mode === 'running' && lesson?.blocking && e.code === 'Tab') {
      e.preventDefault()
      el('#lessonGo').focus()
      return
    }
    if (e.target instanceof HTMLButtonElement && ['Space', 'Enter'].includes(e.code)) return
    sound.unlock()
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (mode !== 'result') toggle()
      return
    }
    if (e.code === 'KeyR') {
      reset(false)
      return
    }
    if (!controls.has(e.code)) return
    e.preventDefault()
    press(e.code)
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  for (const btn of document.querySelectorAll('[data-key]')) {
    btn.onpointerdown = (e) => {
      e.preventDefault()
      btn.setPointerCapture(e.pointerId)
      press(btn.dataset.key)
    }
    btn.onlostpointercapture = () => keys.delete(btn.dataset.key)
  }
  document.addEventListener('pointerdown', () => {
    if (!closing) sound.unlock()
  })
  el('#go').onclick = () => reset(true)
  el('#menu').onclick = el('#resume').onclick = toggle
  el('#retry').onclick = () => reset(mode !== 'result')
  el('#sound').ariaPressed = String(sound.enabled)
  el('#sound').onclick = (e) => {
    sound.setEnabled(!sound.enabled)
    e.currentTarget.ariaPressed = String(sound.enabled)
    e.currentTarget.blur()
  }
  document.addEventListener('click', (e) => {
    if (closing || !e.target.closest('button:not([data-key]):not(#go),input[type=checkbox]')) return
    sound.unlock()
    sound.play('click')
  })
}

async function start() {
  await document.fonts.load('106px "Lilita One"')
  if (closing) return
  const meter = el('#loadSteps')
  meter.value = 9
  view = await makeView(el('#game'), (v) => {
    meter.value = v
  })
  if (closing) return view.dispose()
  meter.value = 62
  // Warm the actual world pass and its shadow and post pipelines before
  // showing the start button. No game state, audio or course time advances.
  await new Promise(requestAnimationFrame)
  if (closing) return
  view.render({ ...createRun(), s: 2 }, 0.61, 'running')
  view.effects({ type: 'land' }, run)
  view.effects({ type: 'friend' }, run)
  // Exercise the materials that first appear on later forks, the wheat
  // shader and the catch net on the actual colour and shadow targets.
  const stations = {
    orchard: [470, 522, 595, [977, -5], 1085, 1121, 1460, 2201, 2525, 2705],
    winter: [470, 581, 725, 1230, 1625, 1949, 2290, 2525, 3065, 3790, [3832, 5], 5585, 5693, 5729],
    bedroom: [149, 257, 566, [710, 7], 725, [825, 7], 869, 1013, 1085, 1805, 2150, [2465, -7], 4613, 4721],
    farm: [
      221,
      [509, 5],
      [653, -5],
      [761, 5],
      [1517, 5],
      [1697, 5],
      [1769, 5],
      2273,
      2309,
      2813,
      2921,
      [3235, 5],
      3893,
      4073,
      4253,
      4325,
    ],
  }
  const warmup = [4, 110, 164, 178, 235, 284, 365, 410, ...stations[level]]
  for (const [index, entry] of warmup.entries()) {
    meter.value = 62 + (34 * index) / warmup.length
    const [s, x] = Array.isArray(entry) ? entry : [entry, 0]
    await new Promise(requestAnimationFrame)
    if (closing) return
    const time = (winter ? 6.67 + (s - 366) / 66 : 5.267 + (s - 254) / 54) / PACE
    view.render(
      {
        ...createRun(),
        s,
        x,
        route: routeAt(s, x),
        time,
        // Exercise both slot cars and the first spark burst behind the loader.
        toyRace:
          bedroom && s === 825
            ? { round: 1, state: 'racing', opponents: [828, 829], brake: { time: time - 0.18 } }
            : null,
        dash: s === 110 ? 0.25 : 0,
        speed: s === 110 ? 72 : 56,
      },
      DT,
      'running',
    )
  }
  view.render({ ...createRun(), s: LENGTH + 11, done: true, friends: ['friend0'] }, DT, 'outro', 2.5)
  await new Promise(requestAnimationFrame)
  if (closing) return
  view.finishWarmup()
  view.reset()
  view.render(run, DT, 'ready')
  await view.renderer.backend.device?.queue.onSubmittedWorkDone()
  el('#loadSteps').value = 100
  await sound.ready
  if (closing) return
  sound.attach(view.camera)
  view.stats = performanceMeter(view)
  bind()
  el('main').inert = false
  switchTo('ready')
  if (import.meta.env.DEV) {
    window.__run = () => run
    window.__mode = () => mode
    window.__view = view
    window.__sound = sound
    window.__preview = async (s, x = 0, y, extra = {}) => {
      mode = 'preview'
      body.dataset.mode = 'running'
      run = createRun()
      const floor = groundAt(s, x)
      const friends = ITEMS.filter((i) => i.type === 'friend' && i.s < s)
        .slice(0, FRIENDS)
        .map((i) => i.id)
      Object.assign(run, {
        s,
        x,
        route: routeAt(s, x),
        speed: s < 390 ? 58 : 51,
        time: (winter ? 6.67 + (s - 366) / 66 : 5.267 + (s - 254) / 54) / PACE,
        y: y ?? floor?.y ?? 0,
        grounded: !!floor,
        launchY: floor?.y ?? 0,
        surface: floor?.surface ?? 'air',
        friends,
        radius: 0.82 * Math.cbrt(1 + 0.6 * friends.length),
        taken: new Set(ITEMS.filter((i) => i.s < s + 1.25).map((i) => i.id)),
        ...extra,
      })
      label('#advice', practice.checked ? hint(run) : '')
      updateHUD(0)
      for (let i = 0; i < 20; i++) {
        await new Promise(requestAnimationFrame)
        view.render(run, 0.055, 'running', extra.endTime || 0)
      }
    }
  }
  previous = performance.now()
  frameId = requestAnimationFrame(tick)
}
start().catch((e) => {
  if (closing) return
  console.error(e)
  label('#loading span', 'Could not open ' + levelName + '. Reload with hardware acceleration enabled.')
})
