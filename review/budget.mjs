// Sample the gameplay camera on complete input replays. We batch solver ticks
// between renders, so this measures geometry and submission counts, not FPS.
// Use perf.mjs for wall-clock pacing on the same machine.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { replayPage } from './replay-page.mjs'
import { createServer } from 'vite'
import { routes } from '../tests/controls.js'
import { summit } from '../tests/winter-controls.js'
import { twist, barn } from '../tests/extra-controls.js'

const scripts = { orchard: routes.harvest, winter: summit, bedroom: twist, farm: barn }
const server = await createServer({
  cacheDir: 'node_modules/.vite-budget',
  server: { watch: null, port: 5232, hmr: false },
})
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const args = process.argv.slice(2)
  const levels = args.length ? args : Object.keys(scripts)
  for (const name of levels) {
    const page = await replayPage(browser, { viewport: { width: 1280, height: 720 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 200))
    })
    await page.goto(server.resolvedUrls.local[0] + '?level=' + name + '&stats=1')
    await page.waitForFunction(() => window.__mode?.() === 'ready', undefined, { timeout: 60000 })
    const result = await page.evaluate(async (script) => {
      const { createRun, step, DT } = await import('/src/run.js')
      const view = window.__view
      await __preview(0)
      const r = createRun()
      view.reset()
      let i = 0,
        axis = 0,
        end = 0
      const samples = []
      const stride = 17
      for (let tick = 0; !r.done && !r.falls && tick < 14200; tick++) {
        const user = {}
        while (script[i]?.[0] <= r.s) {
          const [, key, len] = script[i++]
          if (key === 'left' || key === 'right') {
            axis = key === 'left' ? -1 : 1
            end = tick + len
          } else user[key] = true
        }
        user.axis = tick < end ? axis : 0
        for (const e of step(r, user)) view.effects(e, r)
        if (tick % stride) continue
        await new Promise(requestAnimationFrame)
        view.render(r, DT * stride, 'running')
        const { triangles, shadows, calls, passes } = view.stats.data
        samples.push({ s: Math.round(r.s), triangles, shadows, calls, passes })
      }
      const pct = (key, p) =>
        Math.round(samples.map((v) => v[key]).sort((a, b) => a - b)[Math.ceil(samples.length * p) - 1])
      const over = samples.filter((v) => v.triangles > 250000)
      return {
        backend: view.renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL',
        done: r.done,
        score: r.score,
        falls: r.falls,
        frames: samples.length,
        median: pct('triangles', 0.5),
        p95: pct('triangles', 0.95),
        peak: pct('triangles', 1),
        shadowMedian: pct('shadows', 0.5),
        drawsMedian: pct('calls', 0.5),
        over: over.length,
        hotspots: over
          .sort((a, b) => b.triangles - a.triangles)
          .slice(0, 10)
          .map((v) => [v.s, Math.round(v.triangles / 1000)]),
      }
    }, scripts[name])
    console.log(name, JSON.stringify(result))
    assert.deepEqual(errors, [])
    assert.ok(result.done && result.falls === 0 && result.median > 0)
    if (result.over > result.frames * 0.05) process.exitCode = 1
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}
