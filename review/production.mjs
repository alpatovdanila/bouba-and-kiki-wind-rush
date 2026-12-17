import { preview } from 'vite'
import { chromium } from 'playwright-core'
import { replayPage } from './replay-page.mjs'
import assert from 'node:assert/strict'
const remote = process.env.GAME_URL
const server = remote ? null : await preview({ preview: { port: 5198 } })
try {
  for (const forceFallback of remote ? [false] : [false, true]) {
    const browser = await chromium.launch({
      channel: 'chrome',
      args: forceFallback ? ['--disable-webgpu'] : [],
    })
    try {
      const page = await replayPage(browser, { viewport: { width: 1366, height: 768 } })
      const errors = []
      page.on('pageerror', (err) => errors.push(err.message))
      page.on('response', (r) => {
        if (r.status() >= 400) errors.push([r.status(), r.url()])
      })
      page.on('console', (m) => {
        if (m.type() === 'error' || m.text().includes('Course cleanup failed'))
          errors.push(m.text().slice(0, 460))
        if (['warning', 'error'].includes(m.type())) console.log(m.text().slice(0, 460))
      })
      if (forceFallback)
        await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
      await page.goto(remote || server.resolvedUrls.local[0])
      await page.waitForSelector('body[data-mode="ready"]', { timeout: 45000 })
      await page.waitForTimeout(500)
      await page.screenshot({ path: 'review/prod-' + forceFallback + '.png' })
      await page.keyboard.press('g')
      assert.equal(await page.inputValue('[name=profile]'), 'Default')
      const values = await page
        .locator('#sliders input')
        .evaluateAll((nodes) => nodes.map((n) => n.valueAsNumber))
      assert.deepEqual(values, [2.95, 0.72, 22, 28, 2.05, 0.14, 1.09, 0.01, -0.1, 1.155, 1.08, 0.33, 0.89])
      await page.click('#display .primary')
      await page.click('#go')
      await page.waitForFunction(() => Number(document.querySelector('#gems').textContent) > 0)
      await page.keyboard.press('Escape')
      assert.equal(await page.locator('body').getAttribute('data-mode'), 'paused')
      await page.keyboard.press('r')
      for (const level of ['02', '03', '04']) {
        await page.click('[data-level="' + level + '"]')
        await page.waitForSelector('body[data-mode="ready"]', { timeout: 60000 })
        assert.equal(await page.getAttribute('.courses [aria-current]', 'data-level'), level)
        await page.click('#go')
        await page.waitForFunction(() => Number(document.querySelector('#gems').textContent) > 0)
        await page.keyboard.press('r')
      }
      assert.deepEqual(errors, [])
      console.log('All four production courses passed, forced fallback:', forceFallback)
    } finally {
      await browser.close()
    }
  }
} finally {
  await server?.close()
}
