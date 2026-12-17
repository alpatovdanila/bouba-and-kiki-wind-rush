// Run real Web Audio nodes on the same poses and events as gameplay. Only
// sample levels and names are inspected. No recording or system audio needed.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { replayPage } from './replay-page.mjs'
import { createServer } from 'vite'
const server = await createServer({
  cacheDir: 'node_modules/.vite-sfx',
  server: { watch: null, port: 5236, hmr: false },
})
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
try {
  for (const level of ['orchard', 'winter', 'bedroom', 'farm']) {
    const page = await replayPage(browser, { viewport: { width: 960, height: 540 } })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error' || m.text().includes('decode effect')) errors.push(m.text())
    })
    await page.goto(server.resolvedUrls.local[0] + '?level=' + level)
    await page.locator('#studio-intro').click()
    await page.waitForFunction(() => window.__mode?.() === 'ready', undefined, { timeout: 60000 })
    const result = await page.evaluate(async (level) => {
      const { clips } = await import('/src/sound.js')
      const { groundAt, routeAt } = await import('/src/course.js')
      const sound = __sound
      const sources = new Set()
      const lookup = new Map(Object.entries(sound.samples).map(([name, v]) => [v.buffer, name]))
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        const name = lookup.get(this.buffer)
        if (name) sources.add(name)
        return start.apply(this, args)
      }
      await __preview(0)
      sound.unlock()
      sound.mode = 'running'
      const peak = sound.context.createAnalyser()
      sound.master.connect(peak)
      const data = new Float32Array(peak.fftSize)
      const wait = (ms) => new Promise((r) => setTimeout(r, ms))
      sound.play('gem')
      await wait(60)
      peak.getFloatTimeDomainData(data)
      const signal = Math.max(...data.map(Math.abs))
      for (const cue of [
        'click',
        'start',
        'land',
        'jump',
        'double',
        'turbo',
        'dash',
        'bounce',
        'friend',
        'rare',
        'kiki',
        'break',
        'checkpoint',
        'respawn',
        'rail',
        'finish',
      ]) {
        sound.play(cue, 1, { impact: 9, side: 1 })
      }
      if (level === 'winter' || level === 'orchard') sound.play('kick')
      if (level === 'farm') {
        const random = Math.random
        for (const value of [0.05, 0.91]) {
          Math.random = () => value
          sound.lastHen = -Infinity
          sound.play('chicken')
        }
        Math.random = random
      }
      const pose = __run()
      function at(s, x = 0, extra = {}) {
        const floor = groundAt(s, x)
        Object.assign(pose, {
          s,
          x,
          y: floor?.y ?? 0,
          launchY: floor?.y ?? 0,
          grounded: !!floor,
          surface: floor?.surface ?? 'air',
          route: routeAt(s, x),
          speed: 60,
          time: s / 66,
          ...extra,
        })
        sound.field.begin(true)
        __view.render(pose, 0.1, 'running')
        sound.mixMotion(pose)
      }
      if (level === 'orchard' || level === 'winter') {
        const mid = level === 'orchard' ? 254 : 366
        const t = level === 'orchard' ? 5.267 : 6.67
        for (const offset of [-0.65, 0, 0.65]) at(mid + offset * 55, 0, { time: (t + offset) / 1.1 })
      } else if (level === 'bedroom') {
        sound.play('brake', 0, { loss: 22 })
        for (let s = 0; s < 635; s += 31) at(s)
        at(770, 7, { toyRace: { opponents: [775, 779], round: 1, state: 'racing', elapsed: 0.06 } })
        if (!sound.loops.has('red') || !sound.loops.has('blue')) throw Error('Missing race engines')
      } else {
        for (const [s, x] of [
          [4, 0],
          [695, 5],
          [730, 5],
          [770, 5],
          [1850, -5],
          [1900, -5],
          [1935, 5],
          [1960, 5],
          [2322, 0],
          [2344, 0],
          [2370, 0],
          [3850, 0],
          [3930, 0],
        ])
          at(s, x)
      }
      const active = sound.loops.size
      sound.setMode('paused')
      await wait(220)
      peak.getFloatTimeDomainData(data)
      return {
        decoded: lookup.size,
        count: clips.length,
        used: sources.size,
        missing: clips.filter((c) => !sources.has(c)),
        active,
        paused: sound.loops.size,
        signal,
        quiet: Math.max(...data.map(Math.abs)),
      }
    }, level)
    console.log(level, result)
    if (
      result.missing.length ||
      result.count !== result.decoded ||
      result.signal < 0.001 ||
      result.quiet > 0.0001 ||
      result.paused
    )
      errors.push(level + ' ' + JSON.stringify(result))
    await page.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
