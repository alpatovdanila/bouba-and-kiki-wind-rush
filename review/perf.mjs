// Open fresh Chrome contexts and measure animation callback intervals.
// TRACE=1 records newly created Three render pipelines during gameplay.
// DELAY accepts a pre-launch delay in milliseconds. By default, start as
// soon as the game accepts Space to include first-frame compilation stalls.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { replayPage } from './replay-page.mjs'
import { createServer } from 'vite'

const server = await createServer({
  cacheDir: 'node_modules/.vite-perf',
  server: { port: 5198, watch: null, hmr: false },
})
await server.listen()
const widths = process.argv.slice(2).map(Number)
const browser = await chromium.launch({ channel: 'chrome', headless: true })

function measure(frames) {
  const ms = frames.map((r) => r.ms).sort((a, b) => a - b)
  const pct = (p) => +(ms[Math.floor(ms.length * p)] ?? NaN).toFixed(2)
  return {
    count: ms.length,
    fps: +((1000 * ms.length) / ms.reduce((a, b) => a + b, 0)).toFixed(1),
    p50: pct(0.5),
    p95: pct(0.95),
    p99: pct(0.99),
    over16: ms.filter((x) => x > 1000 / 60).length,
    max: +ms.at(-1)?.toFixed(2),
  }
}

async function test(width) {
  const page = await replayPage(browser, { viewport: { width, height: (width * 9) / 16 } })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e)
    console.error(e)
  })
  await page.goto(server.resolvedUrls.local[0] + '?stats=1')
  await page.waitForFunction(() => window.__mode?.() === 'ready')
  console.log(
    await page.evaluate(() => {
      const { renderer } = __view
      return {
        ready: Math.round(performance.now()),
        backend: renderer.backend.constructor.name,
        buffer: [renderer.domElement.width, renderer.domElement.height],
      }
    }),
  )
  if (process.env.MUTE) await page.locator('#sound').click()
  if (process.env.DELAY) await page.waitForTimeout(Number(process.env.DELAY))
  await page.evaluate((trace) => {
    const start = performance.now()
    const { renderer } = __view
    window.stats = { frames: [], tasks: [], creation: [] }
    if (trace) {
      const { backend } = renderer
      const pipeline = backend.createRenderPipeline
      backend.createRenderPipeline = function (object, ...args) {
        const mesh = object.object ?? {}
        stats.creation.push({
          s: +__run().s.toFixed(1),
          geometry: mesh.geometry?.type,
          material: object.material?.type,
          color: object.material?.color?.getHexString(),
          vertices: mesh.geometry?.attributes.position?.count,
        })
        return pipeline.call(this, object, ...args)
      }
    }
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        if (e.startTime >= start) {
          stats.tasks.push([Math.round(e.startTime - start), e.duration])
        }
    }).observe({ type: 'longtask' })
    let prev, lastS
    function record(t) {
      const { s, time } = __run()
      if (prev && time)
        stats.frames.push({
          time: +time.toFixed(3),
          from: +lastS.toFixed(1),
          to: +s.toFixed(1),
          ms: t - prev,
          calls: __view.stats.data.calls,
          triangles: __view.stats.data.triangles,
        })
      prev = t
      lastS = s
      if (time < 10) requestAnimationFrame(record)
    }
    requestAnimationFrame(record)
  }, Boolean(process.env.TRACE))
  await page.keyboard.press('Space')
  await page.waitForFunction(() => __run().s >= 420)
  await page.keyboard.press('Space')
  await page.waitForFunction(() => __run().s >= 493 || __run().falls)
  await page.keyboard.press('Shift')
  await page.waitForFunction(() => __run().time >= 10)
  const { frames, tasks, creation, falls, s } = await page.evaluate(() => {
    const { falls, s } = __run()
    return { ...window.stats, falls, s }
  })
  if (creation.length) console.table(creation)
  console.log({ width, tasks, pipelines: creation.length, ...measure(frames) })
  const marks = [0, 20, 210, 325, 360, 380, 540]
  console.table(
    marks.slice(1).map((hi, i) => {
      const lo = marks[i]
      return { lo, hi, ...measure(frames.filter((r) => r.to >= lo && r.to < hi)) }
    }),
  )
  console.table(
    frames
      .sort((a, b) => b.ms - a.ms)
      .slice(0, 8)
      .map((r) => ({ ...r, ms: +r.ms.toFixed(2) })),
  )
  assert.equal(falls, 0)
  assert.ok(s > 520)
  assert.equal(errors.length, 0)
  await page.close()
}
try {
  for (const width of widths.length ? widths : [1440, 1920]) await test(width)
} finally {
  await browser.close()
  await server.close()
}
