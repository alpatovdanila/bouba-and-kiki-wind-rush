import { chromium } from 'playwright-core'
import { replayPage } from './replay-page.mjs'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
const server = await createServer({
  cacheDir: 'node_modules/.vite-touch',
  server: { port: 5197, watch: null, hmr: false },
})
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await replayPage(browser, {
    hasTouch: true,
    isMobile: true,
    viewport: { width: 393, height: 852 },
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 200))
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForFunction(() => window.__run)
  await page.waitForTimeout(500)
  for (const [w, h] of [
    [393, 852],
    [852, 393],
  ]) {
    await page.setViewportSize({ width: w, height: h })
    await page.waitForTimeout(280)
    const shot = async (n) => page.screenshot({ path: 'review/touch-' + w + '-' + n + '.png' })
    await shot('start')
    await page.locator('#graphics').tap()
    await page.locator('#lightTab').tap()
    await page.locator('input[name=sky]').tap()
    assert.equal(await page.locator('select[name=profile]').inputValue(), 'My look')
    await shot('light')
    await page.locator('#compare').tap()
    assert.equal(await page.evaluate(() => __view.look.sky), 0.73)
    await page.locator('#display .primary').tap()
    await page.waitForSelector('#display', { state: 'hidden' })
    await page.locator('#go').tap()
    await page.waitForTimeout(460)
    await page.locator('[data-key="Space"]').tap()
    await page.waitForTimeout(190)
    assert.equal(await page.evaluate(() => __run().jumps), 1)
    await shot('jump')
    await page.locator('#menu').tap()
    await shot('pause')
    assert.equal(await page.evaluate(() => __mode()), 'paused')
    await page.locator('#resume').tap()
    assert.equal(await page.evaluate(() => __mode()), 'running')
    await page.keyboard.press('r')
    assert.equal(await page.evaluate(() => __mode()), 'ready')
    console.log('Touch passed', w, h)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
