// Real-time input test. Only steering uses distance. Jump and dash timing
// starts when the HUD publishes a bright prompt, before the next screen paint.
import { chromium } from 'playwright-core'
import { replayPage } from './replay-page.mjs'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { playSteering, steering } from '../tests/controls.js'
import { DT } from '../src/run.js'

const mixed = process.argv.includes('--mixed')
const server = await createServer({
  cacheDir: mixed ? 'node_modules/.vite-mixed' : 'node_modules/.vite-reaction',
  server: { port: 5196, watch: null, hmr: false },
})
await server.listen()

// On mixed routes the early steer overlaps a dash. Replay exact key holds
// and prompt delays to separate a missed physics tick from browser jitter.
// The game still handles every key, update, contact and rendered frame.
async function replay(page, route) {
  await page.addInitScript(
    ({ pulses, tickLength }) => {
      const raf = window.requestAnimationFrame.bind(window)
      const emit = (code, down) =>
        window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }))
      let prev,
        clock,
        index = 0,
        release,
        key,
        last = '',
        pending,
        due
      window.presses = []
      window.requestAnimationFrame = (callback) =>
        raf((t) => {
          if (prev !== t) {
            clock = window.__mode?.() === 'running' ? clock + tickLength * 1000 + 1e-7 : t
            prev = t
            if (window.__mode?.() === 'running') {
              const { s, time } = __run()
              const tick = Math.round(time / tickLength)
              if (key && tick >= release) {
                emit(key, false)
                key = ''
              }
              if (s >= pulses[index]?.[0]) {
                const [, dir, duration] = pulses[index++]
                key = dir === 'left' ? 'KeyA' : 'KeyD'
                emit(key, true)
                release = tick + duration
              }
              const cue = document.querySelector('#advice.now')?.textContent || ''
              if (cue && cue !== last) {
                const gold = cue === 'Jump!' && s >= 1500 && s < 1530
                due = tick + Math.round((gold ? 0.19 : 0.25) / tickLength)
                pending = { cue, tick, from: s.toFixed(2) }
              }
              last = cue
              if (pending && tick >= due) {
                const code = pending.cue.startsWith('Jump') ? 'Space' : 'ShiftLeft'
                presses.push({ ...pending, ticks: tick - pending.tick, pressedAt: s.toFixed(2) })
                emit(code, true)
                emit(code, false)
                pending = null
              }
            }
          }
          callback(clock)
        })
    },
    { pulses: steering[route], tickLength: DT },
  )
}

async function play(side) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const page = await replayPage(browser, { viewport: { width: 1440, height: 850 } })
    await page.addInitScript(() => localStorage.setItem('wind-rush.practice', '1'))
    if (mixed) await replay(page, side)
    await page.goto(server.resolvedUrls.local[0])
    await page.waitForFunction(() => window.__mode?.() === 'ready')
    assert.equal(await page.locator('#practice').isChecked(), true)
    if (!mixed)
      await page.evaluate((side) => {
        const advice = document.querySelector('#advice')
        let last = '',
          takeoffs = 0,
          pending
        window.presses = []
        new MutationObserver(() => {
          const cue = advice.matches('.now') ? advice.textContent : ''
          if (cue === last) return
          last = cue
          if (!cue) return
          if (cue === 'Jump!') takeoffs++
          const key = cue.startsWith('Jump') ? 'Space' : 'Shift'
          const delay = side === 'left' && cue === 'Jump!' && takeoffs === 2 ? 190 : 250
          pending = { cue, key, delay, start: performance.now(), s: __run().s.toFixed(2) }
          // Keep the tap in the browser so the automation connection does
          // not add a separate round trip to a player's reaction delay.
          setTimeout(() => {
            const code = key === 'Space' ? 'Space' : 'ShiftLeft'
            window.dispatchEvent(new KeyboardEvent('keydown', { code }))
            window.dispatchEvent(new KeyboardEvent('keyup', { code }))
          }, delay)
        }).observe(advice, { attributes: true, childList: true })
        window.addEventListener(
          'keydown',
          (e) => {
            if (!pending || !e.code.startsWith(pending.key)) return
            const { cue, delay, start, s } = pending
            presses.push({
              cue,
              delay,
              measured: +(performance.now() - start).toFixed(1),
              from: s,
              pressedAt: __run().s.toFixed(2),
            })
            pending = null
          },
          true,
        )
      }, side)
    await page.keyboard.press('Space')
    if (!mixed) await playSteering(page, side)
    await page.waitForFunction(() => __run().done || __run().falls, null, { timeout: 150000 })
    const { presses, ...result } = await page.evaluate(() => {
      const { s, time, score, friends, gems, rare, broken, falls, done } = __run()
      return { presses, s, time, score, friends, gems, rare, broken: [...broken], falls, done }
    })
    console.log(side, result)
    console.table(presses)
    assert.ok(result.done && result.falls === 0)
    assert.equal(result.rare, side === 'left' || side === 'harvest')
    assert.equal(result.friends.length, mixed ? 7 : side === 'left' ? 4 : 5)
    assert.equal(result.friends.includes('friend2'), side !== 'left')
    assert.ok(result.friends.includes('friend5'))
    assert.equal(result.friends.includes('friend6'), side !== 'left')
    assert.equal(result.score, result.gems + result.friends.length * 50 + Number(result.rare) * 100)
    assert.deepEqual(
      result.broken,
      side === 'left' ? ['orchardWall', 'finishWall'] : ['orchardWall', 'wall', 'finishWall'],
    )
    assert.equal(presses.length, { left: 8, right: 5, weave: 7, harvest: 9 }[side])
  } finally {
    await browser.close()
  }
}
try {
  const routes = mixed ? ['weave', 'harvest'] : ['left', 'right']
  await Promise.all(routes.map(play))
} finally {
  await server.close()
}
