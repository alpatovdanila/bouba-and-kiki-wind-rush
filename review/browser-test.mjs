import { chromium } from 'playwright-core'
import { replayPage } from './replay-page.mjs'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { playSteering } from '../tests/controls.js'
import { LENGTH, FRIENDS, TARGET } from '../src/course.js'
import { PACE } from '../src/run.js'

const server = await createServer({
  cacheDir: 'node_modules/.vite-browser-tests',
  server: { port: 5194, watch: null, hmr: false },
})
await server.listen()
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await replayPage(browser, { viewport: { width: 1440, height: 850 } })
const errors = []
const shot = (name) => page.screenshot({ path: 'review/browser-' + name + '.png' })
const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('wind-rush.sky-orchard.v1')))
const ready = () => page.waitForFunction(() => window.__run && window.__mode() === 'ready')
const both = !process.argv[2]
const routes = both ? ['left', 'right'] : process.argv[2] === 'retry' ? [] : [process.argv[2]]
let best = 0
page.on('pageerror', (e) => {
  errors.push(e)
  console.error(e.message)
})
page.on('console', (m) => {
  if (['warning', 'error'].includes(m.type())) console.log(m.text().slice(0, 400))
})
async function retry() {
  await ready()
  await page.keyboard.press('Space')
  for (const wall of [false, true]) {
    const title = wall ? 'BONK!' : 'WHOOPS!'
    const label = wall ? 'crates' : 'ledge'
    if (wall) {
      await page.waitForFunction(() => __run().s >= 420)
      await page.keyboard.down('Space')
      await page.waitForFunction(() => __run().gliding || __run().s > 480)
      assert.equal(await page.evaluate(() => __run().gliding), true)
      await shot('glide')
      await page.keyboard.up('Space')
      await page.waitForFunction(() => __run().s >= 500)
      assert.equal(await page.evaluate(() => __run().gliding), false)
    }
    await page.waitForFunction(() => __run().crash?.age >= 0.5)
    assert.equal(await page.locator('#crash strong').innerText(), title)
    const crash = await page.evaluate(() => {
      const { s, y, speed, vy, checkpoint, saved, crash, falls } = __run()
      return { s, y, speed, vy, checkpoint, saved: saved.score, reason: crash.reason, falls }
    })
    console.log(label, crash)
    assert.equal(crash.checkpoint, wall ? 480 : 0)
    assert.equal(crash.falls, wall ? 2 : 1)
    assert.ok(wall ? crash.speed < 0 : crash.vy < 0)
    await shot('retry-' + label)
    await page.waitForFunction(() => document.querySelector('#iris.active'))
    await page.waitForFunction(() => !__run().respawn)
    const restart = await page.evaluate(() => {
      const { s, score, hard, dash, jumps } = __run()
      return { s, score, hard, dash, jumps }
    })
    assert.ok(restart.s >= crash.checkpoint && restart.s < crash.checkpoint + 4)
    assert.equal(restart.score, crash.saved)
    assert.equal(restart.hard + restart.dash + restart.jumps, 0)
  }
  await page.keyboard.press('r')
  await ready()
  assert.equal(await save(), null)
  assert.equal(errors.length, 0)
}

async function play(route) {
  await ready()
  assert.match(await page.title(), /Wind Rush/)
  await page.waitForTimeout(1200)
  console.log(
    await page.evaluate((pace) => {
      const r = __view.renderer
      const adapter = r.backend.adapter?.info || {}
      window.samples = []
      window.responses = []
      window.loop = []
      let press
      window.addEventListener(
        'keydown',
        (e) => {
          if (__mode() !== 'running' || !['Space', 'KeyA', 'KeyD', 'ShiftLeft'].includes(e.code)) return
          const { jumps, vx, time } = __run()
          press = { code: e.code, before: performance.now(), jumps, vx, time }
        },
        true,
      )
      let before
      const sample = (t) => {
        if (before && __mode() === 'running') samples.push(t - before)
        const run = __run()
        if (__mode() === 'running' && run.s >= 1216 && run.s < 1388) {
          const q = __view.camera.quaternion
          loop.push({ s: run.s, upY: 1 - 2 * (q.x ** 2 + q.z ** 2), speed: run.speed * pace })
        }
        before = t
        if (press) {
          const hit =
            press.code === 'Space'
              ? run.jumps > press.jumps
              : press.code.startsWith('Shift')
                ? run.dash > 0
                : (run.vx - press.vx) * (press.code === 'KeyA' ? -1 : 1) > 0
          if (hit && run.time > press.time) {
            responses.push([press.code, +(performance.now() - press.before).toFixed(1)])
            press = null
          }
        }
        requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
      return [
        r.backend.constructor.name,
        adapter.vendor,
        adapter.architecture,
        r.info.render.calls,
        r.info.render.triangles,
      ]
    }, PACE),
  )
  const state = () =>
    page.evaluate(() => {
      const { s, x, y, jumps, time, falls, respawn, score, friends, rare, gems, done, hard, dash } = __run()
      return {
        s,
        x,
        y,
        jumps,
        time,
        falls,
        respawn,
        score,
        friends,
        rare,
        gems,
        done,
        hard,
        dash,
        mode: __mode(),
      }
    })
  const wait = async (s) => {
    await page.waitForFunction((s) => __run().s >= s || __run().falls, s, { timeout: 30000 })
    const data = await state()
    if (data.falls) console.log('Fall:', data)
    assert.equal(data.falls, 0)
    console.log(
      data.s.toFixed(2),
      data.x.toFixed(2),
      data.y.toFixed(2),
      data.jumps,
      data.time.toFixed(2),
      data.score,
    )
  }
  const hasGold = both && route === 'right'
  assert.equal((await state()).score, hasGold ? 100 : 0)
  await shot(route + '-start')
  await page.locator('#menu').click()
  assert.equal((await state()).mode, 'help')
  const practice = page.locator('#practice')
  assert.equal(await practice.isChecked(), hasGold)
  await shot(route + '-help')
  await page.locator('#resume').click()
  await page.keyboard.press('Space')
  await wait(100)
  await shot(route + '-descent')
  await wait(265)
  assert.equal(await page.evaluate(() => __run().grounded), false)
  await shot(route + '-flight')
  await wait(300)
  await page.keyboard.press('Escape')
  const paused = await state()
  assert.equal(paused.mode, 'paused')
  await shot(route + '-pause')
  await page.waitForTimeout(300)
  assert.deepEqual(await state(), paused)
  await page.locator('#resume').click()
  await wait(392)
  await shot(route + '-jump')
  await wait(420)
  assert.equal(await page.locator('#advice').innerText(), hasGold ? 'Jump!' : '')
  await page.keyboard.press('Space')
  await wait(424)
  assert.equal((await state()).jumps, 1)
  const steerKeys = playSteering(page, route)
  // Keep the initiating assertion visible if a failed run closes the page
  // while a steering key is still held.
  steerKeys.catch(() => {})
  await wait(493)
  await page.keyboard.press('Shift')
  await wait(516)
  assert.ok(await page.evaluate(() => __run().broken.has('orchardWall')))
  await wait(608)
  await shot(route + '-fork')
  if (route === 'left') {
    await wait(668)
    await shot('squeeze')
    await wait(948)
    await shot('puck')
    await wait(1040)
    await shot('ice')
    await wait(1200)
    assert.ok((await state()).friends.includes('friend3'))
  } else {
    assert.ok((await state()).hard > 0)
    await wait(652)
    await page.keyboard.press('Shift')
    await wait(660)
    assert.ok((await state()).dash > 0)
    await wait(1060)
    await shot('bounce')
  }
  for (const s of [1220, 1260, 1302, 1344, 1388]) {
    await wait(s)
    await shot(route + '-loop-' + s)
  }
  const loop = await page.evaluate(() => window.loop)
  const crest = loop.reduce((a, b) => (a.upY < b.upY ? a : b))
  const speeds = loop.map(({ speed }) => speed)
  console.log('Loop', { crest, low: Math.min(...speeds), high: Math.max(...speeds) })
  assert.ok(crest.upY < -0.8, 'Chase camera did not invert in the loop')
  if (route === 'left') {
    await wait(1500)
    await shot('high-road')
    await wait(1524.2)
    await page.keyboard.press('Space')
    await wait(1559)
    await page.keyboard.press('Space')
    await wait(1571.4)
    await page.keyboard.press('Shift')
    await wait(1584)
    await shot('air-dash')
    await wait(1652)
    assert.ok((await state()).rare)
    await wait(2035.2)
    await page.keyboard.press('Space')
    await wait(2064)
    await page.keyboard.press('Space')
  } else {
    await wait(1556)
    await page.keyboard.press('Space')
  }
  await wait(2241)
  await page.keyboard.press('Shift')
  await wait(2290)
  assert.ok(await page.evaluate(() => __run().broken.has('finishWall')))
  await shot(route + '-crates')
  await wait(2312)
  assert.equal(await page.evaluate(() => __run().checkpoint), 2310)
  await wait(2390)
  await shot(route + '-ascent')
  await wait(2490)
  assert.equal(await page.evaluate(() => __run().grounded), false)
  await shot(route + '-sky-jump')
  await wait(2535)
  assert.equal((await state()).friends.at(-1), 'friend5')
  await shot(route + '-apex')
  await wait(2600)
  await shot(route + '-dive')
  await wait(2756)
  assert.equal(await page.evaluate(() => __run().checkpoint), 2686)
  await wait(2800)
  await shot(route + '-ribbon')
  await wait(LENGTH - 40)
  assert.equal((await state()).friends.includes('friend6'), route === 'right')
  await steerKeys
  await shot(route + '-finish')
  await page.waitForFunction(() => __run().done)
  assert.equal((await state()).mode, 'outro')
  await page.waitForTimeout(600)
  await shot(route + '-catch')
  await page.waitForTimeout(2430)
  await shot(route + '-split')
  await page.waitForTimeout(route === 'left' ? 2750 : 2180)
  await shot(route + '-outro')
  await page.waitForFunction(() => __mode() === 'result')
  const finish = await state()
  assert.equal(finish.falls, 0)
  assert.equal(await page.evaluate(() => __run().caught), true)
  assert.equal(await page.locator('#gems').textContent(), String(finish.gems))
  const record = await save()
  best = Math.max(best, finish.score)
  console.log('Finish', finish, record)
  assert.equal(finish.friends.length, route === 'left' ? 4 : 5)
  assert.equal(finish.friends.includes('friend2'), route === 'right')
  assert.equal(finish.score, finish.gems + finish.friends.length * 50 + Number(finish.rare) * 100)
  assert.equal(record.best, best)
  assert.equal(record.clears, hasGold ? 2 : 1)
  assert.equal(record.rare, finish.rare)
  assert.equal(record.friends.length, hasGold ? FRIENDS : finish.friends.length)
  const soloRight = Math.floor(((250 + Math.min(record.gems, TARGET)) * 100) / (TARGET + FRIENDS * 50 + 100))
  const expected = hasGold ? '100%' : route === 'left' ? '71%' : soloRight + '%'
  const text = await page.locator('#record').innerText()
  console.log(text)
  assert.ok(text.includes(expected))
  assert.equal(await page.locator('#summary .row b').last().innerText(), String(finish.score))
  await shot(route)
  await page.keyboard.press('r')
  console.log('Restart', await state())
  assert.equal((await state()).s, 0)
  assert.equal((await state()).score, record.rare ? 100 : 0)
  assert.equal(errors.length, 0)
  console.log(
    await page.evaluate(() => {
      const times = (window.samples || []).sort((a, b) => a - b)
      return {
        responses: window.responses,
        frames: times.length,
        fps: (times.length * 1000) / times.reduce((a, b) => a + b, 0),
        p50: times[Math.floor(times.length * 0.5)],
        p95: times[Math.floor(times.length * 0.95)],
        p99: times[Math.floor(times.length * 0.99)],
        max: times.at(-1),
      }
    }),
  )
  await page.reload()
  await ready()
  assert.deepEqual(await save(), record)
  assert.equal((await state()).score, record.rare ? 100 : 0)
  await page.locator('#menu').click()
  assert.equal(await page.locator('#record').innerText(), text)
  await shot(route + '-reloaded')
  if (both && route === 'left') {
    await practice.check()
    await page.reload()
    await ready()
    assert.equal(await practice.isChecked(), true)
    assert.deepEqual(await save(), record)
    await page.locator('#menu').click()
  }
  await page.locator('#resume').click()
}
try {
  await page.goto(server.resolvedUrls.local[0])
  if (both || process.argv[2] === 'retry') await retry()
  for (const route of routes) await play(route)
} catch (e) {
  await shot('failure')
  throw e
} finally {
  await browser.close()
  await server.close()
}
