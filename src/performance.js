// Count actual submissions, including instance counts and draw ranges.
// Measure intervals on the animation clock, independent of game time and
// the slow motion flyby. Leave renderer instrumentation off by default.
export function performanceMeter(view) {
  const box = document.getElementById('performance')
  const toggle = document.getElementById('showPerformance')
  const output = box.querySelector('pre')
  const plot = box.querySelector('canvas').getContext('2d')
  const { renderer } = view
  const info = renderer.info
  const update = info.update
  const data = { triangles: 0, shadows: 0, calls: 0, passes: 0, fps: 0, p95: 0, peak: 0, stalls: 0, frame: 0 }
  const capacity = 120
  const samples = new Float32Array(capacity)
  const sorted = new Float32Array(capacity)
  const key = 'wind-rush.stats'
  const requested = new URLSearchParams(location.search).get('stats')
  let enabled = false,
    last = 0,
    cursor = 0,
    count = 0,
    painted = 0
  let stored = false
  try {
    stored = localStorage.getItem(key) === '1'
  } catch {}
  const format = (n) => Math.round(n / 1000) + 'k'

  function measure(object, n, instances) {
    const target = renderer.getRenderTarget()
    const amount = (n * instances) / 3
    if (target === view.draw.renderTarget) {
      data.calls++
      if (object.isMesh || object.isSprite) data.triangles += amount
    } else if (target?.depthTexture?.isDepthTexture && (object.isMesh || object.isSprite))
      data.shadows += amount
    data.passes++
    update.call(this, object, n, instances)
  }
  function show(on, persist = false) {
    enabled = toggle.checked = on
    box.hidden = !on
    info.update = on ? measure : update
    last = count = cursor = painted = 0
    data.peak = data.stalls = 0
    if (persist)
      try {
        localStorage.setItem(key, on ? '1' : '0')
      } catch {}
  }
  const listeners = new AbortController()
  const { signal } = listeners
  toggle.addEventListener('change', () => show(toggle.checked, true), { signal })
  addEventListener(
    'keydown',
    (e) => {
      if (e.code !== 'F3' || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return
      e.preventDefault()
      show(!enabled, true)
    },
    { signal },
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      last = 0
    },
    { signal },
  )
  show(requested === null ? stored : requested !== '0')
  function draw(now) {
    let sum = 0
    plot.clearRect(0, 0, 240, 38)
    for (let i = 0; i < count; i++) {
      const dt = samples[(cursor - count + i + capacity) % capacity]
      sorted[i] = dt
      sum += dt
      plot.fillStyle = dt > 33.5 ? '#ff8b89' : dt > 18 ? '#ffda77' : '#81f1de'
      const h = Math.min(38, Math.max(1, dt * 0.8))
      plot.fillRect(2 * (capacity - count + i), 38 - h, 1.65, h)
    }
    plot.fillStyle = '#fffa'
    plot.fillRect(0, 24, 240, 1)
    sorted.subarray(0, count).sort()
    data.frame = sum / count
    data.fps = 1000 / data.frame
    data.p95 = sorted[Math.ceil(count * 0.95) - 1]
    const gpu = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2'
    output.textContent =
      Math.round(data.fps) +
      ' FPS   ' +
      gpu +
      '  ' +
      renderer.domElement.width +
      '×' +
      renderer.domElement.height +
      '\n' +
      data.frame.toFixed(1) +
      ' ms avg   ' +
      data.p95.toFixed(1) +
      ' ms p95\n' +
      Math.round(data.peak) +
      ' ms peak   ' +
      data.stalls +
      ' over 33 ms\n' +
      format(data.triangles) +
      ' view   ' +
      format(data.shadows) +
      ' shadow tris\n' +
      data.calls +
      ' view draws   ' +
      data.passes +
      ' total'
    box.classList.toggle('over', data.triangles > 250000)
    painted = now
  }
  return {
    data,
    dispose() {
      listeners.abort()
      info.update = update
    },
    begin() {
      if (enabled) data.triangles = data.shadows = data.calls = data.passes = 0
    },
    end(now) {
      if (!enabled) return
      const dt = now - last
      if (last && dt > 0) {
        data.peak = Math.max(data.peak, dt)
        if (dt > 33.5) data.stalls++
        samples[cursor] = dt
        cursor = (cursor + 1) % capacity
        count = Math.min(capacity, count + 1)
        if (now - painted > 333) draw(now)
      }
      last = now
    },
    reset() {
      last = count = cursor = painted = data.peak = data.stalls = 0
    },
    pause() {
      last = 0
    },
    get enabled() {
      return enabled
    },
  }
}
