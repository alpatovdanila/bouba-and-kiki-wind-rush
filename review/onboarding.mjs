// Real input and real time. Run with TOUCH=1 for portrait and PREFIX=phone
// for review/lesson-phone-controls.png, etc. Each new page starts fresh.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const steps = ['controls', 'friend', 'gap', 'signs', 'barrier']
const touch = process.env.TOUCH === '1'
const prefix = process.env.PREFIX ? process.env.PREFIX.replace(/[^\w-]/g, '') + '-' : ''
const viewport = touch ? { width: 393, height: 852 } : { width: 1366, height: 768 }
const server = await createServer({
  cacheDir: 'node_modules/.vite-onboarding',
  server: { port: 5240, strictPort: true, hmr: false, watch: null },
})
const errors = []
let browser

async function click(page, selector) {
  const button = page.locator(selector)
  if (touch) await button.tap()
  else await button.click()
}

async function ready(page) {
  await click(page, '#studio-intro')
  await page.waitForFunction(() => window.__mode?.() === 'ready', undefined, { timeout: 90000 })
  assert.equal(await page.locator('#lesson:not([hidden])').count(), 0)
}

async function fresh(level) {
  const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    window.tutorialOnEntry = localStorage.getItem('wind-rush.onboarding.v1')
  })
  await page.goto(server.resolvedUrls.local[0] + '?level=' + level, { waitUntil: 'domcontentloaded' })
  await ready(page)
  assert.equal(await page.evaluate(() => window.tutorialOnEntry), null)
  assert.equal(await page.locator('#lesson[hidden]').count(), Number(level === 'orchard'))
  return page
}

async function observe(page) {
  // Observe short transitions in the document so screenshots and automation
  // round trips cannot miss a phase or an accidental jump on dismissal.
  await page.evaluate(() => {
    const lesson = document.querySelector('#lesson')
    const log = (window.lessonLog = { phases: [], jumps: [] })
    const observer = new MutationObserver(() => {
      const { step, phase } = lesson.dataset
      if (!phase || lesson.hidden) return
      const key = step + '/' + phase
      if (key !== log.phases.at(-1)) log.phases.push(key)
    })
    if (lesson)
      observer.observe(lesson, { attributes: true, attributeFilter: ['hidden', 'data-step', 'data-phase'] })
    let jumps = 0
    function sample() {
      const r = __run()
      if (r.jumps > jumps) log.jumps.push(r.s)
      jumps = r.jumps
      if (r.s < 520 && !r.falls) requestAnimationFrame(sample)
      else observer.disconnect()
    }
    requestAnimationFrame(sample)
  })
}

const state = (page) =>
  page.evaluate(() => {
    const { s, time, falls, friends, broken } = __run()
    const lesson = document.querySelector('#lesson')
    const theme = document.querySelector('#theme')
    return {
      s,
      time,
      falls,
      friends,
      wall: broken.has('orchardWall'),
      mode: document.body.dataset.mode,
      hidden: lesson?.hidden ?? true,
      step: lesson?.dataset.step,
      phase: lesson?.dataset.phase,
      gain: __sound.music?.gain.value,
      paused: theme.paused,
      playhead: theme.currentTime,
    }
  })

async function lesson(page, name) {
  await page.waitForFunction(() => {
    const el = document.querySelector('#lesson')
    return __run().falls || (!el.hidden && el.dataset.phase === 'held')
  })
  const a = await state(page)
  assert.equal(a.falls, 0)
  assert.equal(a.step, name)
  assert.equal(a.mode, 'running')
  await page.waitForTimeout(400)
  const b = await state(page)
  assert.deepEqual([b.mode, b.step, b.phase, b.hidden], ['running', name, 'held', false])
  assert.deepEqual([b.time, b.s], [a.time, a.s], 'Movement during ' + name)
  assert.ok(!b.paused && b.playhead > a.playhead, 'Music stopped during ' + name)
  assert.ok(Math.abs(b.gain - 0.11) < 0.04, 'Held music gain ' + b.gain)
  await page.screenshot({ path: 'review/lesson-' + prefix + name + '.png' })
  console.log(name, 'held at', b.s.toFixed(2), 'm, music gain', b.gain.toFixed(3))
  if (touch || name === 'friend') await click(page, '#lessonGo')
  else await page.keyboard.press('Space')
  await page.waitForFunction((s) => document.querySelector('#lesson').hidden && __run().s > s, b.s)
  const resumed = await state(page)
  assert.ok(!resumed.paused && resumed.gain > 0.33, 'Resumed music gain ' + resumed.gain)
}

async function reach(page, station, code) {
  await page.waitForFunction((s) => {
    const r = __run()
    return r.s >= s || r.falls || !!document.querySelector('#lesson:not([hidden])')
  }, station)
  const current = await state(page)
  assert.equal(current.falls, 0, 'Wipeout before ' + station)
  assert.equal(current.hidden, true, 'Unexpected lesson at ' + current.s)
  assert.equal(current.mode, 'running')
  if (code) {
    if (touch) await click(page, '[data-key="' + code + '"]')
    else await page.keyboard.press(code)
  }
  return current
}

async function orchard(page, first) {
  await observe(page)
  await click(page, '#go')
  if (first) for (const name of steps.slice(0, 3)) await lesson(page, name)
  await reach(page, 411, 'Space')
  if (first) for (const name of steps.slice(3)) await lesson(page, name)
  await reach(page, 490, 'ShiftLeft')
  const finish = await reach(page, 520)
  assert.ok(finish.friends.includes('friend0') && finish.wall)
  const log = await page.evaluate(() => window.lessonLog)
  const phases = steps.flatMap((step) => ['in', 'held', 'out'].map((phase) => step + '/' + phase))
  assert.deepEqual(log.phases, first ? phases : [])
  assert.equal(log.jumps.length, 1, 'Unexpected jump stations ' + log.jumps)
  assert.ok(log.jumps[0] >= 411 && log.jumps[0] < 432)
  assert.equal(await page.evaluate(() => localStorage.getItem('wind-rush.onboarding.v1')), '1')
  console.log('Orchard passed', finish.s.toFixed(1), 'm, jump at', log.jumps[0].toFixed(1))
}

try {
  await server.listen()
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await fresh('orchard')
  await orchard(page, true)
  await page.keyboard.press('r')
  await page.waitForSelector('body[data-mode="ready"]')
  await orchard(page, false)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await ready(page)
  assert.equal(await page.locator('#lesson').count(), 0)
  assert.equal(await page.evaluate(() => window.tutorialOnEntry), '1')
  await orchard(page, false)
  await page.close()
  const winter = await fresh('winter')
  await click(winter, '#go')
  await reach(winter, 150)
  assert.deepEqual(errors, [])
  console.log('First-run lessons, restart, reload and fresh winter passed', viewport)
} finally {
  await browser?.close()
  await server.close()
}
