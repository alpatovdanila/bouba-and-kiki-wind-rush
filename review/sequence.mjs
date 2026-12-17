// Drive the four keyboard scripts on real animation frames in one page.
// Inject input immediately before the key state is sampled so a dropped
// display frame cannot lose a tap. No simulation or clock overrides.
import { chromium } from 'playwright-core'
import { replayPage } from './replay-page.mjs'
import { createServer } from 'vite'
import { routes } from '../tests/controls.js'
import { summit } from '../tests/winter-controls.js'
import { toyRaces } from '../src/toy-race.js'
import { twist, barn, reverse } from '../tests/extra-controls.js'
import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const width = Number(process.env.WIDTH || 3840)
const height = Number(process.env.HEIGHT || Math.round((width * 9) / 16))
const openings = Number(process.env.OPENINGS || 0)
const race = process.env.RACE
const order = race ? ['bedroom'] : (process.env.ORDER || 'orchard winter bedroom farm').split(' ')
const scripts = { orchard: routes.harvest, winter: summit, bedroom: twist, farm: barn }
if (race) {
  // Retain every dash on the second drive, omit steering only on race lanes.
  scripts.bedroom =
    race === 'straight'
      ? reverse.filter(([s, , hold]) => !hold || !toyRaces.some(({ start, end }) => s >= start && s < end))
      : reverse
}
const marker = "while (lag >= DT && mode === 'running') {"
const server = await createServer({
  cacheDir: 'node_modules/.vite-sequence',
  server: { watch: null, port: 5238, hmr: false },
  plugins: [
    {
      name: 'replay-input',
      enforce: 'pre',
      transform(code, id) {
        if (!id.endsWith('/src/main.js')) return
        assert.ok(code.includes(marker))
        return code.replace(marker, marker + ' window.driveKeys(run.s);')
      },
    },
  ],
})
await server.listen()
const browser = await chromium.launch({
  channel: 'chrome',
  ignoreDefaultArgs: ['--disable-back-forward-cache'],
  args: ['--enable-precise-memory-info'],
})
let monitor
const output = { width, height, levels: [], gpu: [], events: [] }
const started = Date.now()
if (process.env.NVIDIA) {
  monitor = spawn(
    'nvidia-smi',
    ['--query-gpu=memory.used,utilization.gpu', '--format=csv,noheader,nounits', '-lms', '1000'],
    { windowsHide: true },
  )
  monitor.stdout.on('data', (d) => {
    for (const row of String(d).trim().split('\n')) {
      const values = row.split(',').map(Number)
      if (values.length === 2 && values.every(Number.isFinite))
        output.gpu.push([Date.now() - started, ...values])
    }
  })
}
const save = () =>
  writeFileSync('review/sequence-' + (process.env.TAG || 'current') + '.json', JSON.stringify(output))
try {
  const page = await replayPage(browser, { viewport: { width, height } })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.on('console', (m) => {
    if (m.text().includes('Course cleanup failed') || m.type() === 'error') errors.push(m.text())
    if (m.text().startsWith('MEM ') || m.type() === 'error') {
      console.log(m.text())
      output.events.push(m.text())
    }
  })
  await page.addInitScript(
    ({ scripts, quality }) => {
      const level = new URLSearchParams(location.search).get('level') || 'orchard'
      const script = scripts[level]
      if (quality) localStorage.setItem('wind-rush.graphics.v1', quality)
      const stats = (window.measurements = {
        frames: [],
        tasks: [],
        memory: [],
        pipelines: [],
        drain: [],
        ready: 0,
      })
      const signal = (action, code) => window.dispatchEvent(new KeyboardEvent(action, { code }))
      let index = 0,
        held,
        release,
        tick = 0,
        prev = 0,
        mode
      window.driveKeys = (s) => {
        if (held && tick >= release) {
          signal('keyup', held)
          held = null
        }
        while (script[index]?.[0] <= s) {
          const [, key, n] = script[index++]
          const code = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'Space', dash: 'ShiftLeft' }[key]
          if (key === 'left' || key === 'right') {
            if (held) signal('keyup', held)
            signal('keydown', code)
            held = code
            release = tick + n
          } else {
            signal('keydown', code)
            signal('keyup', code)
          }
        }
        tick++
      }
      const metrics = { textures: 0, buffers: 0, textureMB: 0, bufferMB: 0 }
      const mb = 2 ** 20
      const report = (tag) => {
        const v = window.__view
        const mem = v?.renderer.info.memory
        const sample = {
          tag,
          t: Math.round(performance.now()),
          s: Math.round(window.__run?.().s || 0),
          heap: Math.round((performance.memory?.usedJSHeapSize || 0) / mb),
          geo: mem?.geometries,
          tex: mem?.textures,
          ...metrics,
        }
        sample.textureMB = Math.round(metrics.textureMB)
        sample.bufferMB = Math.round(metrics.bufferMB)
        stats.memory.push(sample)
        return sample
      }
      if (window.GPUDevice) {
        for (const [which, cls, name] of [
          ['createTexture', GPUTexture, 'texture'],
          ['createBuffer', GPUBuffer, 'buffer'],
        ]) {
          const old = GPUDevice.prototype[which],
            drop = cls.prototype.destroy
          const sizes = new WeakMap()
          const free = (size) => {
            metrics[name + 's']--
            metrics[name + 'MB'] -= size
          }
          const final = new FinalizationRegistry(free)
          GPUDevice.prototype[which] = function (...args) {
            const v = old.apply(this, args)
            const size =
              (name === 'buffer'
                ? v.size
                : v.width *
                  v.height *
                  v.depthOrArrayLayers *
                  v.sampleCount *
                  (v.format.includes('rgba16') ? 8 : v.format.startsWith('r8') ? 1 : 4) *
                  (v.mipLevelCount > 1 ? 4 / 3 : 1)) / mb
            metrics[name + 's']++
            metrics[name + 'MB'] += size
            sizes.set(v, size)
            final.register(v, size, v)
            return v
          }
          cls.prototype.destroy = function () {
            if (sizes.has(this)) {
              free(sizes.get(this))
              sizes.delete(this)
              final.unregister(this)
            }
            return drop.call(this)
          }
        }
        for (const key of ['createRenderPipeline', 'createRenderPipelineAsync', 'createComputePipeline']) {
          const original = GPUDevice.prototype[key]
          GPUDevice.prototype[key] = function (...args) {
            if (stats.ready) stats.pipelines.push([key, performance.now(), window.__run?.().s])
            return original.apply(this, args)
          }
        }
        const destroy = GPUDevice.prototype.destroy
        GPUDevice.prototype.destroy = function () {
          stats.destroyed = true
          console.log('MEM destroy GPU ' + level)
          return destroy.call(this)
        }
      }
      new PerformanceObserver((l) => {
        for (const t of l.getEntries()) stats.tasks.push([Math.round(t.startTime), Math.round(t.duration)])
      }).observe({ type: 'longtask' })
      addEventListener('pagehide', (e) =>
        sessionStorage.setItem(
          'testhide',
          JSON.stringify({ name: level, cached: e.persisted, deviceClosed: !!stats.destroyed }),
        ),
      )
      stats.previous = JSON.parse(sessionStorage.getItem('testhide') || 'null')
      if (stats.previous) console.log('MEM previous ' + JSON.stringify(stats.previous))
      addEventListener('pageshow', (e) => console.log('MEM show ' + level + ' persisted=' + e.persisted))
      let nextSample = 0
      function frame(t) {
        const state = window.__mode?.()
        if (state === 'ready' && !stats.ready) {
          stats.ready = performance.now()
          const { renderer } = __view
          stats.backend = renderer.backend.constructor.name
          stats.size = [renderer.domElement.width, renderer.domElement.height]
          console.log('MEM ready ' + level + ' ' + JSON.stringify(report('ready')))
        }
        if (state === 'running' && !stats.start) stats.start = t
        if (state && prev && state !== 'leaving')
          stats.frames.push([+t.toFixed(2), +(t - prev).toFixed(2), state, Math.round(__run().s)])
        if (performance.now() >= nextSample || state !== mode) {
          const check = report(state || 'loading')
          const device = window.__view?.renderer.backend.device
          if (device && stats.ready) {
            const mark = performance.now()
            device.queue.onSubmittedWorkDone().then(() => {
              stats.drain.push([Math.round(t), Math.round(performance.now() - mark)])
            })
          }
          if (stats.start && stats.memory.length % 8 === 0)
            console.log(
              'MEM at ' +
                level +
                ' ' +
                Math.round((t - stats.start) / 1000) +
                's, ' +
                check.s +
                'm, ' +
                stats.frames.length +
                ' frames, queue ' +
                stats.drain.at(-1)?.[1] +
                'ms',
            )
          nextSample = performance.now() + 1000
        }
        prev = t
        mode = state
        requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    },
    { scripts, quality: process.env.QUALITY },
  )
  for (const [i, name] of order.entries()) {
    const wall = Date.now() - started
    if (!i) await page.goto(server.resolvedUrls.local[0] + '?level=' + name)
    else if (order[i - 1] === name) await page.reload()
    else if (openings) {
      await page.keyboard.press('r')
      await page.locator('[data-level="0' + (Object.keys(scripts).indexOf(name) + 1) + '"]').click()
    } else await page.locator('.otherCourse').click()
    if ((!i || order[i - 1] === name) && !process.env.INTRO) await page.locator('#studio-intro').click()
    await page.waitForURL((u) => (u.searchParams.get('level') || 'orchard') === name)
    await page.waitForFunction(() => window.__mode?.() === 'ready', undefined, { timeout: 90000 })
    await page.keyboard.press('Space')
    if (race) {
      for (const spec of toyRaces) {
        for (const { start } of spec.pads) {
          await page.waitForFunction((s) => __run().s >= s - 30, start)
          await page.screenshot({ path: 'review/race-' + race + '-' + start + '.png' })
          await page.waitForFunction((s) => __run().s >= s + 7, start)
          assert.equal(
            await page.locator('#toyRace').evaluate((n) => n.classList.contains('slowed')),
            race === 'straight',
          )
        }
        await page.waitForFunction((s) => __run().s > s, spec.end)
        const { place, elapsed } = await page.evaluate(() => __run().toyRace)
        console.log('Race', spec.round, race, place, elapsed)
        assert.equal(place === 1, race !== 'straight')
      }
    }
    if (!race)
      await page.waitForFunction(
        (seconds) => __mode() === 'result' || __run().falls > 0 || (seconds > 0 && __run().time >= seconds),
        openings,
        { timeout: 300000 },
      )

    const result = await page.evaluate(() => ({
      ...measurements,
      score: __run().score,
      falls: __run().falls,
      done: __run().done,
      friends: __run().friends.length,
    }))
    result.wall = wall
    result.name = name
    const frameTimes = (from, to) => {
      const ms = result.frames
        .filter(
          ([t, , m]) => m === 'running' && t >= result.start + 1000 * from && t < result.start + 1000 * to,
        )
        .map((row) => row[1])
        .sort((a, b) => a - b)
      return [
        ms.length,
        Math.round((1000 * ms.length) / ms.reduce((a, b) => a + b, 0)),
        ms[Math.floor(0.95 * ms.length)],
        ms.at(-1),
        ms.filter((t) => t > 33.4).length,
      ]
    }
    console.log(
      name,
      result.backend,
      result.size,
      'score',
      result.score,
      'friends',
      result.friends,
      'falls',
      result.falls,
      'time',
      Math.round((Date.now() - started - wall) / 1000),
      'fps/p95/max/stalls',
      JSON.stringify([frameTimes(0, 3), frameTimes(3, 10), frameTimes(10, 100)]),
      'pipelines',
      result.pipelines.length,
      'last',
      result.memory.at(-1),
      'GPU',
      output.gpu.at(-1),
    )
    output.levels.push(result)
    save()
    if (i && order[i - 1] !== name && output.levels[i - 1].backend === 'WebGPUBackend') {
      assert.deepEqual(result.previous, { name: order[i - 1], cached: false, deviceClosed: true })
    }
    if (!openings && !race) {
      const actions = page.locator('.courseActions')
      const nextName = await page
        .locator('.courses button')
        .nth((Object.keys(scripts).indexOf(name) + 1) % 4)
        .evaluate((el) => el.lastChild.textContent.trim())
      assert.equal(await actions.locator('button.primary').innerText(), 'Next ' + nextName)
      assert.equal(await actions.locator('button.secondary').count(), 2)
      assert.equal(await page.locator('main a').count(), 0)
      await page.locator('#modal section').screenshot({ path: 'review/finish-' + name + '.png' })
    }
    assert.equal(result.falls, 0)
    if (!openings && !race) assert.ok(result.done)
  }
  assert.deepEqual(errors, [])
} finally {
  monitor?.kill()
  save()
  await browser.close()
  await server.close()
}
