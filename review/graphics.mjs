import { chromium } from 'playwright-core'
import { replayPage } from './replay-page.mjs'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
const server = await createServer({
  cacheDir: 'node_modules/.vite-display',
  server: { port: 5192, watch: null, hmr: false },
})
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  for (const fallback of [false, true]) {
    const page = await replayPage(browser, { viewport: { width: 1088, height: 612 }, deviceScaleFactor: 1.25 })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 300))
    })
    if (fallback)
      await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    const wait = async () => {
      await page.waitForFunction(() => window.__mode?.() === 'ready', undefined, { timeout: 35000 })
      await page.waitForTimeout(260)
    }
    await page.goto(server.resolvedUrls.local[0])
    await wait()
    const state = () =>
      page.evaluate(() => {
        const { draw, renderer, scene, graphics } = __view
        return {
          backend: renderer.backend.constructor.name,
          actual: [draw.renderTarget.width, draw.renderTarget.height],
          samples: draw.renderTarget.samples,
          shadow: scene.children.find((m) => m.isDirectionalLight).shadow.map.width,
          fog: scene.fog.density,
          graphics: { ...graphics },
        }
      })
    console.log(await state())
    await page.click('#graphics')
    const option = (name, v) => page.selectOption('#display [name=' + name + ']', String(v))
    await option('samples', 0)
    await page.waitForFunction(() => __view.draw.renderTarget.samples === 0)
    assert.equal((await state()).samples, 0)
    await option('distance', 650)
    await option('scale', 2)
    await option('shadows', 4096)
    await page.waitForTimeout(500)
    console.log(
      await page.evaluate(() => [
        __mode(),
        __view.renderer.info.render.frameCalls,
        document.querySelector('#display output').textContent,
        __view.renderer.domElement.width,
        __view.renderer.getPixelRatio(),
      ]),
    )
    let changed = await state()
    console.log(changed, errors.slice(0, 3))
    assert.deepEqual(changed.actual, [2720, 1530])
    assert.equal(changed.shadow, 4096)
    assert.equal(changed.fog, (1.77 * 1.09) / 650)
    assert.match(await page.textContent('#display output'), /2720 × 1530/)
    await page.screenshot({ path: 'review/settings-' + fallback + '.png' })
    await page.check('#showPerformance')
    await page.click('#detailTab')
    await option('track', 1.75)
    await option('detail', 1.6)
    await option('plants', 1.5)
    await option('glow', 0)
    await option('ao', 0)
    await page.waitForFunction(() => __view.graphics.glow === 0 && __view.graphics.ao === 0)
    await page.screenshot({ path: 'review/detail-' + fallback + '.png' })
    changed = await state()
    assert.equal(changed.graphics.track, 1.75)
    assert.equal(changed.graphics.detail, 1.6)
    assert.equal(changed.graphics.plants, 1.5)
    await page.click('#lightTab')
    await page.screenshot({ path: 'review/grade-' + fallback + '.png' })
    const readLook = () =>
      page.evaluate(() => {
        const { scene, look } = __view
        const light = scene.children.find((o) => o.isDirectionalLight)
        return {
          look,
          sky: scene.environmentIntensity,
          sun: light.intensity,
          dir: light.position.clone().sub(light.target.position).normalize().toArray(),
        }
      })
    const before = await readLook()
    assert.equal(await page.inputValue('[name=profile]'), 'Default')
    assert.deepEqual(before.look, {
      sun: 2.95,
      sky: 0.72,
      azimuth: 22,
      elevation: 28,
      softness: 2.05,
      occlusion: 0.14,
      haze: 1.09,
      bloom: 0.01,
      exposure: -0.1,
      contrast: 1.155,
      saturation: 1.08,
      warmth: 0.33,
      vignette: 0.89,
    })
    // Observe the actual shadow passes, including actors normally culled at this point on the track.
    await page.evaluate(() => {
      const { scene } = __view
      window.bakes = []
      const original = scene.onBeforeRender
      scene.onBeforeRender = function (renderer, scene, camera, ...args) {
        if (camera.isOrthographicCamera && camera.layers.isEnabled(2)) {
          let meshes = 0,
            visible = 0
          scene.traverse((o) => {
            if (o.isMesh && o.layers.isEnabled(2)) meshes++
          })
          scene.traverseVisible((o) => {
            if (o.isMesh && o.layers.isEnabled(2)) visible++
          })
          window.bakes.push({ meshes, visible })
        }
        return original.call(this, renderer, scene, camera, ...args)
      }
    })
    const adjust = async (k, value) => {
      await page.locator('#display input[name=' + k + ']').evaluate((input, v) => {
        input.value = v
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }, value)
      await page.waitForTimeout(125)
    }
    await option('profile', 'Golden Hour')
    await page.waitForTimeout(300)
    await page.screenshot({ path: 'review/golden-' + fallback + '.png' })
    assert.notDeepEqual((await readLook()).dir, before.dir)
    const projected = await page.evaluate(() => window.bakes)
    assert.equal(projected.length, 1)
    assert.ok(projected[0].meshes > 100)
    assert.equal(projected[0].meshes, projected[0].visible)
    await adjust('sky', 0)
    assert.equal((await readLook()).sky, 0)
    await page.screenshot({ path: 'review/no-fill-' + fallback + '.png' })
    await adjust('sun', 3.65)
    await adjust('azimuth', 88)
    await adjust('elevation', 34)
    await adjust('exposure', 0.15)
    await adjust('haze', 1.09)
    await adjust('sky', 0.52)
    await adjust('contrast', 1.08)
    await adjust('warmth', 0.07)
    await adjust('saturation', 1.12)
    const custom = await readLook()
    assert.equal(custom.sun, 3.65)
    assert.equal(
      await page.evaluate(() => window.bakes.length),
      3,
      'only angle edits should bake the shadow map',
    )
    assert.ok(custom.dir[0] > 0.8)
    await page.screenshot({ path: 'review/custom-' + fallback + '.png' })
    await page.click('#compare')
    await page.waitForTimeout(250)
    assert.equal((await readLook()).sky, 0.73)
    await page.screenshot({ path: 'review/original-' + fallback + '.png' })
    await page.click('#compare')
    await page.waitForTimeout(250)
    assert.deepEqual(await readLook(), custom)
    await option('profile', 'Cool Breeze')
    await page.waitForTimeout(250)
    await option('profile', 'My look')
    await page.waitForTimeout(250)
    assert.deepEqual(await readLook(), custom)
    await page.keyboard.press('Escape')
    await page.reload()
    await wait()
    assert.deepEqual(await state(), changed)
    await page.waitForFunction(() => __view.stats.data.fps > 0 && __view.stats.data.triangles > 0)
    await page.keyboard.press('F3')
    assert.ok(await page.locator('#performance').isHidden())
    assert.deepEqual(await readLook(), custom)
    await page.keyboard.press('g')
    await page.waitForSelector('#tuning', { state: 'visible' })
    await option('profile', 'Default')
    await page.waitForTimeout(250)
    assert.deepEqual(await readLook(), before)
    if (!fallback) {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.waitForTimeout(300)
      await page.screenshot({ path: 'review/grade-mobile.png' })
      await page.setViewportSize({ width: 1088, height: 612 })
    }
    await page.keyboard.press('g')
    await page.click('#go')
    await page.waitForFunction(() => __run().s > 5)
    await page.click('#graphics')
    const s = await page.evaluate(() => __run().s)
    await page.click('#defaults')
    await page.waitForTimeout(200)
    assert.equal(await page.evaluate(() => __run().s), s)
    assert.equal((await state()).samples, 4)
    await page.click('#display .primary')
    await page.waitForFunction((s) => __run().s > s, s, { timeout: 3000 })
    await page.keyboard.press('g')
    const paused = await page.evaluate(() => __run().s)
    await adjust('azimuth', 65)
    await adjust('softness', 1.65)
    await page.waitForTimeout(250)
    assert.equal(await page.evaluate(() => __run().s), paused)
    await page.click('#compare')
    await page.click('#display .primary')
    await page.waitForFunction((s) => __run().s > s, paused, { timeout: 3000 })
    assert.equal((await readLook()).look.azimuth, 65)
    await page.click('#menu')
    await page.click('#pauseGraphics')
    await option('samples', 0)
    await option('samples', 4)
    await page.click('#display .primary')
    assert.equal(await page.evaluate(() => __mode()), 'paused')
    await page.click('#resume')
    await page.waitForTimeout(380)
    console.log('After live switches', await state(), errors.slice(0, 4))
    assert.equal(errors.length, 0)
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}
