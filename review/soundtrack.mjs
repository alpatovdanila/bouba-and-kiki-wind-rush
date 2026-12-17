import { preview } from 'vite'
import { chromium } from 'playwright-core'
import { replayPage } from './replay-page.mjs'
import assert from 'node:assert/strict'

// Listen to the level track's gain node independently of the effects bus.
// Only levels and playhead positions are recorded.
const server = await preview({ preview: { port: 5194 } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await replayPage(browser, { viewport: { width: 1080, height: 640 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    const connect = MediaElementAudioSourceNode.prototype.connect
    MediaElementAudioSourceNode.prototype.connect = function (node, ...args) {
      const analyser = this.context.createAnalyser()
      node.connect(analyser)
      const data = new Float32Array(analyser.fftSize)
      window.themePeak = () => {
        analyser.getFloatTimeDomainData(data)
        return Math.max(...data.map(Math.abs))
      }
      window.themeBus = node
      return connect.call(this, node, ...args)
    }
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector('body[data-mode="ready"]')
  const state = () =>
    page.locator('#theme').evaluate((a) => ({
      time: a.currentTime,
      rate: a.playbackRate,
      paused: a.paused,
      length: a.duration,
      loop: a.loop,
      gain: window.themeBus?.gain.value,
      peak: window.themePeak?.(),
    }))
  assert.equal((await state()).paused, true)
  await page.click('#go')
  await page.waitForFunction(() => window.themePeak?.() > 0.002, undefined, { timeout: 8500 })
  const playing = await state()
  console.log('Playing', playing)
  assert.ok(playing.loop && playing.length > 150 && !playing.paused)
  await page.keyboard.press('Escape')
  const paused = await state()
  await page.waitForTimeout(300)
  assert.ok(paused.paused && (await state()).time === paused.time)
  await page.click('#resume')
  await page.waitForFunction((t) => document.querySelector('#theme').currentTime > t + 0.1, paused.time)
  await page.click('#sound')
  const muted = await state()
  assert.ok(muted.paused)
  await page.click('#sound')
  await page.waitForFunction(() => window.themePeak() > 0.002)
  assert.ok((await state()).time > muted.time)
  await page.waitForFunction(() => document.querySelector('#theme').playbackRate < 0.72)
  const flyby = await state()
  console.log('Flyby', flyby)
  assert.ok(!flyby.paused && flyby.time > muted.time)
  await page.waitForSelector('#crash strong')
  await page.waitForTimeout(240)
  const crash = await state()
  assert.equal(crash.rate, 1)
  console.log('During a missed jump', crash)
  assert.ok(!crash.paused && crash.gain < 0.2 && crash.time > muted.time)
  await page.waitForSelector('#crash', { state: 'hidden' })
  await page.waitForTimeout(370)
  const resumed = await state()
  assert.ok(!resumed.paused && resumed.gain > 0.35 && resumed.time > crash.time)
  await page.locator('#theme').evaluate((a) => {
    a.currentTime = a.duration - 0.33
  })
  await page.waitForFunction(() => document.querySelector('#theme').currentTime < 1)
  await page.keyboard.press('r')
  const stop = await state()
  assert.equal(stop.paused, true)
  assert.equal(stop.time, 0)
  // Switch courses through the title menu. Exercise the exact media URL
  // selected by the production build and check its decoded signal.
  let roomURL
  for (const [level, file] of [
    ['02', 'winter_theme'],
    ['03', 'child_room_theme'],
    ['04', 'farm_theme'],
  ]) {
    await page.click('[data-level="' + level + '"]')
    await page.waitForSelector('body[data-mode="ready"]')
    const url = await page.locator('#theme').evaluate((a) => a.src)
    assert.ok(url.includes(file), url)
    if (level === '03') roomURL = url
    if (level === '04') assert.notEqual(url, roomURL)
    await page.click('#go')
    await page.waitForFunction(() => window.themePeak?.() > 0.002, undefined, { timeout: 8500 })
    const playing = await state()
    assert.ok(playing.loop && playing.time > 0 && playing.rate === 1 && !playing.paused)
    await page.keyboard.press('r')
    console.log('Playing', level, file, playing.length)
  }
  assert.deepEqual(errors, [])
  console.log('Music pause, resume, mute, retry, loop and title reset passed')
} finally {
  await browser.close()
  await server.close()
}
