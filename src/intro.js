// Port of Alterro's studio signature. Keep the two hand-lettered SVGs,
// five-second timing and skip controls. Load Three and the game only after the signature.
const card = document.querySelector('#studio-intro')
const goToLevel = 'wind-rush.switching'
// A restored document may have already closed its GPU device and audio
// context. Re-enter through the loader only when the old session was retired.
addEventListener('pageshow', (event) => {
  if (!event.persisted || document.body.dataset.mode !== 'leaving') return
  try {
    sessionStorage.setItem(goToLevel, location.href)
  } catch {}
  location.reload()
})
const introDone = new Promise((resolve) => {
  let timer, frame
  function finish() {
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    window.removeEventListener('keydown', skip, true)
    card.remove()
    resolve()
  }
  function skip(e) {
    if (['Escape', 'Space', 'Enter'].includes(e.code)) {
      e.preventDefault()
      e.stopImmediatePropagation()
      finish()
    }
  }
  function checkSkip() {
    let pads
    try {
      if (document.hasFocus()) pads = navigator.getGamepads?.()
    } catch {}
    if (pads?.some((p) => p?.connected && [0, 1, 9].some((i) => p.buttons[i]?.pressed))) return finish()
    frame = requestAnimationFrame(checkSkip)
  }
  try {
    const target = sessionStorage.getItem(goToLevel)
    sessionStorage.removeItem(goToLevel)
    if (target === location.href) return finish()
  } catch {}
  card.addEventListener('click', finish, { once: true })
  window.addEventListener('keydown', skip, true)
  timer = setTimeout(finish, 5000)
  frame = requestAnimationFrame(checkSkip)
})

introDone.then(async () => {
  // Show the loader for a complete paint before evaluating any game module.
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  try {
    await import('./main.js')
  } catch (error) {
    console.error(error)
    document.querySelector('#loading span').textContent = 'Could not load Wind Rush. Please reload.'
  }
})
