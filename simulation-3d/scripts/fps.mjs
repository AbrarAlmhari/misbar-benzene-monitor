// Measure frame rate per step in High and Low quality using the real GPU.
//
//   node scripts/fps.mjs              (headless, GPU via ANGLE/D3D11)
//   node scripts/fps.mjs --headed     (visible window, closest to a real presentation)
//
// Prints the GPU renderer string and the average fps over 4 s for a set of steps.

import { createServer } from 'vite'
import { chromium } from 'playwright'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const headed = process.argv.includes('--headed')
const STEPS = [0, 1, 2, 4, 5, 6, 8, 9, 10, 11, 15, 16]

const server = await createServer({ root, logLevel: 'warn', server: { port: 5197 } })
await server.listen()
const base = server.resolvedUrls.local[0]
const browser = await chromium.launch({
  headless: !headed,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'],
})

try {
  for (const quality of ['high', 'low']) {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
    await page.goto(`${base}?step=0&quality=${quality}&shots=1`)
    await page.waitForFunction(() => window.__misbar?.ready === true, null, { timeout: 120000 })
    const gpu = await page.evaluate(() => {
      const gl = document.querySelector('canvas')?.getContext('webgl2')
      const ext = gl?.getExtension('WEBGL_debug_renderer_info')
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown'
    })
    console.log(`\n${quality.toUpperCase()} quality · GPU: ${gpu}`)
    const rows = []
    for (const n of STEPS) {
      await page.evaluate((k) => window.__misbar.goto(k), n)
      await page.waitForTimeout(2500)
      const fps = await page.evaluate(
        () =>
          new Promise((res) => {
            let frames = 0
            const t0 = performance.now()
            const tick = () => {
              frames++
              if (performance.now() - t0 < 4000) requestAnimationFrame(tick)
              else res((frames * 1000) / (performance.now() - t0))
            }
            requestAnimationFrame(tick)
          }),
      )
      rows.push(`step ${String(n).padStart(2, '0')}: ${fps.toFixed(0)} fps`)
    }
    console.log(rows.join('\n'))
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}
