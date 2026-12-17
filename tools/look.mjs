import { chromium } from 'playwright-core'
import { replayPage } from '../review/replay-page.mjs'
import { mkdir } from 'node:fs/promises'
import { createServer } from 'vite'
const args = process.argv.slice(2)
const server = process.env.URL
  ? null
  : await createServer({
      cacheDir: 'node_modules/.vite-photo-run',
      server: { port: 5193, hmr: false, watch: null },
    })
await server?.listen()
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-webgpu', '--disable-background-timer-throttling'],
})
const page = await replayPage(browser, {
  viewport: { width: Number(process.env.WIDTH) || 1440, height: Number(process.env.HEIGHT) || 850 },
})
page.on('console', (m) => {
  if (m.type() !== 'debug') console.log(m.text().slice(0, 1200))
})
page.on('pageerror', (e) => console.log(e.stack))
try {
  await mkdir('review', { recursive: true })
  await page.goto(process.env.URL || server.resolvedUrls.local[0])
  await page.waitForFunction(() => window.__view, undefined, { timeout: 35000 })
  await page.waitForTimeout(900)
  console.log(
    await page.evaluate(() => [
      __view.renderer.backend.constructor.name,
      __view.renderer.info.render.calls,
      __view.renderer.info.render.triangles,
    ]),
  )
  for (const key of args.length ? args : ['start']) {
    if (key !== 'start') {
      const [s, x, y] = key.split(',').map(Number)
      await page.evaluate(
        ([s, x, y]) =>
          __preview(
            s,
            x || 0,
            y ?? undefined,
            s === 2911
              ? { done: true, endTime: 3.64 }
              : s === 1584
                ? { dash: 0.3, launchY: 3.8, grounded: false }
                : s === 636
                  ? { hard: 2 }
                  : {},
          ),
        [s, x, y],
      )
      await page.waitForTimeout(240)
    }
    await page.screenshot({ path: 'review/' + key + '.png' })
  }
} finally {
  await browser.close()
  await server?.close()
}
