// Capture the real scene and HUD using the game clock at 60 fps. No audio.
import { chromium } from 'playwright-core'
import { replayPage } from './replay-page.mjs'
import { createServer } from 'vite'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { summit } from '../tests/winter-controls.js'
import { twist, barn } from '../tests/extra-controls.js'
const level = process.argv[2] || 'orchard'
process.env.WIND_RUSH_LEVEL = level
const { routes } = await import('../tests/controls.js')
const { DT, flybyScale } = await import('../src/run.js')
const { FRIENDS } = await import('../src/course.js')
const script = { orchard: routes.harvest, winter: summit, bedroom: twist, farm: barn }[level]
const name = level === 'orchard' ? 'Wind-Rush' : level
const fps = 60
const server = await createServer({
  configFile: false,
  cacheDir: 'node_modules/.vite-capture-' + level,
  server: { port: 5199, hmr: false, watch: null },
})
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
const page = await replayPage(browser, { viewport: { width: 1280, height: 720 } })
page.on('pageerror', console.error)
const ff = spawn(
  process.env.FFMPEG || 'ffmpeg',
  [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-f',
    'image2pipe',
    '-vcodec',
    'mjpeg',
    '-framerate',
    String(fps),
    '-i',
    'pipe:0',
    '-an',
    '-vcodec',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '20',
    '-maxrate',
    '9800k',
    '-bufsize',
    '19600k',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    `review/${name}.mp4`,
  ],
  { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true },
)
const exit = once(ff, 'exit')
try {
  await page.addInitScript(() => {
    const request = window.requestAnimationFrame.bind(window)
    let next,
      now = 0
    window.requestAnimationFrame = (fn) => {
      if (fn.name !== 'tick') return request(fn)
      next = fn
      if (!now) now = performance.now()
      return -1
    }
    window.gameFrame = (step) => {
      now += step
      next(now)
      const { s, x, score, friends, chickens, rare, time, falls, checkpoint, respawn } = window.__run()
      return { s, x, score, friends, chickens, rare, time, falls, checkpoint, respawn, mode: window.__mode() }
    }
  })
  await page.goto(server.resolvedUrls.local[0] + '?level=' + level)
  await page.waitForFunction(() => window.__mode?.() === 'ready')
  await page.click('#sound')
  let pending = 0,
    index = 0,
    turn,
    frame = 0,
    tick = 0
  let run = { mode: 'ready' }
  const capture = async () => {
    const shot = await page.screenshot({ type: 'jpeg', quality: 94 })
    if (!ff.stdin.write(shot)) await once(ff.stdin, 'drain')
    frame++
  }
  for (let i = 0; i < fps * 1.25; i++) {
    await page.evaluate((dt) => window.gameFrame(dt), 1000 / fps)
    await capture()
  }
  await page.keyboard.press('Space')
  run = { s: 0, mode: 'running' }
  // Submit exactly one simulation tick per update. This keeps input timing
  // reproducible even when the game clock slows down during the flyby.
  while (run.mode === 'running' && tick < 13200) {
    if (turn && tick >= turn.stop) {
      await page.keyboard.up(turn.key)
      turn = null
    }
    while (script[index]?.[0] <= run.s) {
      const [, action, length] = script[index++]
      const key = { left: 'a', right: 'd', jump: 'Space', dash: 'Shift' }[action]
      if (action === 'left' || action === 'right') {
        if (turn) await page.keyboard.up(turn.key)
        turn = { key, stop: tick + length }
        await page.keyboard.down(key)
      } else await page.keyboard.press(key)
    }
    const dt = (DT * 1.0000001) / flybyScale(run)
    run = await page.evaluate((dt) => window.gameFrame(dt), dt * 1000)
    if (run.falls) throw Error('Missed input ' + JSON.stringify(run))
    if (tick % 660 === 0) console.log(frame, run.s.toFixed(2), run.score)
    pending += dt
    if (pending >= 1 / fps) {
      pending -= 1 / fps
      await capture()
    }
    tick++
  }
  console.log(run)
  assert.ok(run.friends.length === FRIENDS && run.mode === 'outro')
  assert.equal(run.rare, level === 'orchard')
  for (let i = 0, ending = 0; i < fps * 15; i++) {
    run = await page.evaluate((dt) => window.gameFrame(dt), 1000 / fps)
    await capture()
    if (run.mode === 'result' && ++ending > fps * 1.9) break
  }
  assert.equal(run.mode, 'result')
} finally {
  ff.stdin.end()
  await browser.close()
  await server.close()
  assert.equal((await exit)[0], 0)
}
