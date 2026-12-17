import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { replayPage } from './replay-page.mjs'
import { createServer } from 'vite'

// Use real file-change notifications without rewriting project files.
const server = await createServer({
  mode: 'playtest',
  cacheDir: 'node_modules/.vite-playtest-check',
  server: { port: 5219 },
})
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  assert.equal(server.config.server.hmr, false)
  assert.equal(server.config.server.ws, false)
  const page = await replayPage(browser, { viewport: { width: 832, height: 468 } })
  const errors = []
  let navigations = 0
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('framenavigated', () => navigations++)
  await page.goto(server.resolvedUrls.local[0] + '?level=bedroom')
  await page.waitForSelector('body[data-mode="ready"]')
  await page.click('#go')
  await page.waitForFunction(() => window.__run?.().s > 5)
  const before = await page.evaluate(() => __run().s)
  for (const name of ['src/level.js', 'src/style.css', 'index.html', 'public/bedroom.glb']) {
    server.watcher.emit('change', resolve(name))
  }
  await page.waitForTimeout(1700)
  assert.equal(navigations, 1)
  assert.equal(await page.evaluate(() => __mode()), 'running')
  assert.ok((await page.evaluate(() => __run().s)) > before)
  assert.deepEqual(errors, [])
  console.log('Playtest run continued through JS, CSS, HTML and asset changes')
} finally {
  await browser.close()
  await server.close()
}
