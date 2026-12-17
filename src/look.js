import { level, bedroom } from './level.js'

// Angles measured clockwise from the start straight, and up from the horizon.
const original = {
  sun: 4.25,
  sky: 0.73,
  azimuth: -59.03624346792648,
  elevation: 45.17493298507547,
  softness: 1,
  occlusion: 0.63,
  haze: 1,
  bloom: 0.28,
  exposure: 0,
  contrast: 1,
  saturation: 1,
  warmth: 0,
  vignette: 0.31,
}
const orchard = {
  ...original,
  sun: 4.5,
  sky: 0.53,
  azimuth: -65,
  elevation: 41,
  softness: 1.2,
  occlusion: 0.76,
  bloom: 0.21,
  contrast: 1.065,
  saturation: 1.025,
  warmth: 0.09,
  vignette: 0.38,
}
const courseLooks = {
  bedroom: {
    sun: 2.5,
    sky: 0.46,
    azimuth: 34,
    elevation: 29,
    softness: 1.75,
    occlusion: 0.52,
    haze: 0.67,
    bloom: 0.2,
    exposure: 0.1,
    contrast: 1.04,
    saturation: 1.02,
    warmth: 0.1,
    vignette: 0.56,
  },
  farm: {
    sun: 3.75,
    sky: 0.74,
    azimuth: -29,
    elevation: 21,
    softness: 2.25,
    occlusion: 0.42,
    haze: 1.16,
    bloom: 0.12,
    exposure: 0,
    contrast: 1.075,
    saturation: 1.025,
    warmth: 0.27,
    vignette: 0.46,
  },
  winter: {
    sun: 3.2,
    sky: 0.65,
    azimuth: 42,
    elevation: 64,
    softness: 1.15,
    occlusion: 0.5,
    haze: 1.04,
    bloom: 0.09,
    exposure: -0.15,
    contrast: 1.075,
    saturation: 1.04,
    warmth: -0.1,
    vignette: 0.37,
  },
  orchard: {
    sun: 2.95,
    sky: 0.72,
    azimuth: 22,
    elevation: 28,
    softness: 2.05,
    occlusion: 0.14,
    haze: 1.09,
    bloom: 0.01,
    exposure: -0.1,
    contrast: 1.155,
    saturation: 1.08,
    warmth: 0.33,
    vignette: 0.89,
  },
}

export const profiles = {
  Default: courseLooks[level],
  'Sunlit Orchard': orchard,
  'Golden Hour': {
    ...orchard,
    azimuth: -42,
    elevation: 22,
    sky: 0.63,
    sun: 5.25,
    softness: 1.45,
    haze: 1.14,
    bloom: 0.35,
    exposure: 0.1,
    warmth: 0.52,
    saturation: 1.07,
  },
  'Cool Breeze': {
    ...orchard,
    azimuth: 53,
    elevation: 51,
    sky: 0.75,
    sun: 3.85,
    softness: 1.6,
    occlusion: 0.68,
    haze: 1.18,
    bloom: 0.24,
    warmth: -0.35,
    contrast: 1.035,
    saturation: 0.92,
    vignette: 0.28,
  },
  Original: original,
}
const storageKey = 'wind-rush.look.v1' + (level === 'orchard' ? '' : '.' + level)
const custom = 'My look'
// Field, label, min, max and step. Use the same bounds for saved values.
const ranges = [
  ['sun', bedroom ? 'Moonlight' : 'Sun intensity', 0, 8, 0.05],
  ['sky', 'Sky fill', 0, 1.6, 0.01],
  ['azimuth', bedroom ? 'Moon direction' : 'Sun direction', -180, 180, 1],
  ['elevation', bedroom ? 'Moon height' : 'Sun height', 10, 85, 1],
  ['softness', 'Softness', 0.1, 3, 0.05],
  ['occlusion', 'Occlusion', 0, 1, 0.01],
  ['haze', 'Haze', 0, 2, 0.01],
  ['bloom', 'Bloom', 0, 1, 0.01],
  ['exposure', 'Exposure', -2, 2, 0.05],
  ['contrast', 'Contrast', 0.65, 1.45, 0.005],
  ['saturation', 'Saturation', 0, 1.6, 0.005],
  ['warmth', 'Warmth', -1, 1, 0.01],
  ['vignette', 'Vignette', 0, 1, 0.01],
]
export function readLook() {
  let data
  try {
    data = JSON.parse(localStorage.getItem(storageKey))
  } catch {}
  const name = Object.hasOwn(profiles, data?.name) ? data.name : 'Default'
  const saved = {}
  for (const [key, , min, max] of ranges) {
    const value = data?.saved?.[key]
    if (!Number.isFinite(value) || value < min || value > max) return { name, saved: null }
    saved[key] = value
  }
  return { name: data.name === custom ? custom : name, saved }
}
export const selectedLook = ({ name, saved }) => (name === custom ? saved : profiles[name])

export function tuneLook(form, view, redraw) {
  const state = readLook()
  const select = form.elements.profile
  const compare = form.querySelector('#compare')
  const sliders = form.querySelector('#sliders')
  const fields = []
  const mine = new Option(custom, custom)
  mine.disabled = !state.saved
  select.append(...Object.keys(profiles).map((name) => new Option(name, name)), mine)
  let comparing = false
  function apply() {
    select.value = state.name
    compare.ariaPressed = String(comparing)
    compare.textContent = comparing ? 'Back to edit' : 'See original'
    const look = selectedLook(state)
    for (const { key, input, output, step } of fields) {
      const value = look[key]
      input.value = value
      output.textContent =
        step === 1
          ? Math.round(value) + '°'
          : value.toFixed(step < 0.01 ? 3 : 2) + (key === 'exposure' ? ' EV' : '')
    }
    view.setLook(comparing ? original : look)
    redraw()
  }
  function save() {
    comparing = false
    try {
      localStorage.setItem(storageKey, JSON.stringify(state))
    } catch {}
    apply()
  }
  for (const [key, title, min, max, step] of ranges) {
    const label = document.createElement('label')
    const input = document.createElement('input')
    const output = document.createElement('span')
    Object.assign(input, { type: 'range', name: key, min, max, step })
    input.setAttribute('aria-label', title)
    label.append(title, input, output)
    sliders.append(label)
    fields.push({ key, input, output, step })
    input.oninput = () => {
      state.saved = { ...selectedLook(state), [key]: input.valueAsNumber }
      state.name = custom
      mine.disabled = false
      save()
    }
  }
  select.onchange = () => {
    state.name = select.value
    save()
  }
  compare.onclick = () => {
    comparing = !comparing
    apply()
  }
  apply()
  return () => {
    if (comparing) {
      comparing = false
      apply()
    }
  }
}
