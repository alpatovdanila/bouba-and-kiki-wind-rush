import { tuneLook } from './look.js'

// Render scale is relative to physical pixels, including OS display scaling.
const storageKey = 'wind-rush.graphics.v1'
const choices = {
  scale: [0.5, 0.75, 1, 1.25, 1.5, 2],
  samples: [0, 4],
  distance: [300, 500, 650],
  shadows: [1024, 2048, 4096],
  detail: [0.7, 1, 1.6, 2.6],
  plants: [0.7, 1, 1.5, 2.2],
  track: [0.6, 1, 1.75, 3],
  ao: [0, 1, 2, 3],
  glow: [0, 1],
}

export function defaults() {
  const physicalPixels = innerWidth * innerHeight * devicePixelRatio ** 2
  // Leave native high-DPI screens at full resolution. Use the extra headroom
  // on smaller desktop views to supersample fine textures and silhouettes.
  const scale =
    matchMedia('(pointer:coarse)').matches || physicalPixels > 4500000
      ? 1
      : physicalPixels > 2100000
        ? 1.25
        : 1.5
  return { scale, samples: 4, distance: 500, shadows: 2048, detail: 1, plants: 1, track: 1, ao: 2, glow: 1 }
}

export function preferences() {
  const values = defaults()
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey))
    for (const [k, list] of Object.entries(choices)) {
      if (list.includes(saved?.[k])) values[k] = saved[k]
    }
  } catch {}
  return values
}

export function bufferRatio(scale) {
  // Bound allocation of the multisampled HDR, depth and post-process buffers.
  // Always report the actual size to the player when that budget is reached.
  return Math.min(
    devicePixelRatio * scale,
    Math.sqrt(16000000 / (innerWidth * innerHeight)),
    8192 / Math.max(innerWidth, innerHeight),
  )
}

export function graphicsPanel(view, freeze, unfreeze, redraw) {
  const panel = document.querySelector('#display')
  const form = panel.querySelector('form')
  const current = view.graphics
  const report = () => {
    const { width, height } = view.renderer.domElement
    const backend = view.renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2'
    const limit = bufferRatio(current.scale) < devicePixelRatio * current.scale
    form.elements.resolution.textContent =
      backend + '  ·  ' + width + ' × ' + height + (limit ? '  ·  limit' : '')
  }
  const sync = () => {
    for (const k of Object.keys(choices)) form.elements[k].value = String(current[k])
    report()
  }
  function apply() {
    view.configure()
    redraw()
    report()
    try {
      localStorage.setItem(storageKey, JSON.stringify(current))
    } catch {}
  }
  form.addEventListener('change', (event) => {
    const { name, value } = event.target
    if (!choices[name]?.includes(Number(value))) return
    current[name] = Number(value)
    apply()
  })
  form.querySelector('#defaults').onclick = () => {
    Object.assign(current, defaults())
    sync()
    apply()
  }
  const stopComparing = tuneLook(form, view, redraw)
  const quality = form.querySelector('#qualityTab')
  const light = form.querySelector('#lightTab')
  const detail = form.querySelector('#detailTab')
  function tab(tuning, models = false) {
    stopComparing()
    panel.classList.toggle('tuning', tuning)
    quality.ariaPressed = String(!tuning && !models)
    detail.ariaPressed = String(models)
    form.querySelector('#detail').hidden = !models
    light.ariaPressed = String(tuning)
    form.querySelector('#quality').hidden = tuning || models
    form.querySelector('#defaults').hidden = tuning
    form.querySelector('#tuning').hidden = form.querySelector('#compare').hidden = !tuning
    panel.scrollTop = 0
    form.querySelector('#tuning').scrollTop = 0
  }
  detail.onclick = () => tab(false, true)
  quality.onclick = () => tab(false)
  light.onclick = () => tab(true)
  function open(tuning) {
    freeze()
    sync()
    tab(tuning)
    panel.showModal()
    if (tuning) form.elements.profile.focus({ preventScroll: true })
  }
  document.querySelector('#graphics').onclick = document.querySelector('#pauseGraphics').onclick = () =>
    open(false)
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyG' || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    if (!panel.open) open(true)
    else if (!panel.classList.contains('tuning')) tab(true)
    else panel.close()
  })
  panel.addEventListener('close', () => {
    stopComparing()
    unfreeze()
  })
  window.addEventListener('resize', () => {
    if (panel.open) {
      redraw()
      report()
    }
  })
}
