// Screenshot every walkthrough step with headless Chromium (software WebGL).
//
//   node scripts/shots.mjs                 both sizes, all steps
//   node scripts/shots.mjs --size=1366     one size only (1366 or 1920)
//   node scripts/shots.mjs --steps=4,5,6   selected steps only
//   node scripts/shots.mjs --scenario=a    scenario A or B (shots/scenario-a/...)
//
// Output: shots/1920x1080/step-NN.png and shots/1366x768/step-NN.png

import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const arg = (name) => args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1]

const ALL_SIZES = { 1920: [1920, 1080], 1366: [1366, 768] }
const MEETING = args.includes('--meeting')
const sizes = arg('size') ? [ALL_SIZES[arg('size')]] : MEETING ? [ALL_SIZES[1920]] : [ALL_SIZES[1920], ALL_SIZES[1366]]
// named shots for presenting (run with --meeting): step -> file name
const NAMED = {
  2: '1-factory-and-airflow',
  3: '1b-workers-at-risk',
  4: '2a-activated-carbon-adsorption',
  5: '2b-activated-carbon-rollup',
  6: '3a-p0-sampling-station',
  7: '3b-p1-sampling-station',
  8: '3c-p0-p1-lines-to-sensor',
  9: '3d-kaust-laser-sensor',
  10: '3e-sensor-optical-cell',
  13: '4-gateway-and-data',
  14: '5a-laptop-misbar',
  15: '5b-misbar-dashboard',
  16: '6-complete-system',
}
const SCENARIO = arg('scenario') ?? ''
const stepsFile = SCENARIO ? `steps_${SCENARIO}.json` : 'steps.json'
const STEP_COUNT = JSON.parse(readFileSync(path.join(root, 'src/data', stepsFile), 'utf8')).steps.length
const GPU = args.includes('--gpu')
const steps = arg('steps') ? arg('steps').split(',').map(Number) : Array.from({ length: STEP_COUNT }, (_, i) => i)

const server = await createServer({ root, logLevel: 'warn', server: { port: 5199 } })
await server.listen()
const base = server.resolvedUrls.local[0]

const browser = await chromium.launch({
  args: GPU ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})

const pad = (n) => String(n).padStart(2, '0')

async function waitSettled(page, timeout = 40000) {
  const t0 = Date.now()
  while (Date.now() - t0 < timeout) {
    const ok = await page.evaluate(() => !!window.__misbar?.settled?.()).catch(() => false)
    if (ok) return true
    await page.waitForTimeout(250)
  }
  return false
}

try {
  for (const [w, h] of sizes) {
    const dir = MEETING ? path.join(root, 'shots', 'meeting') : SCENARIO ? path.join(root, 'shots', `scenario-${SCENARIO}`, `${w}x${h}`) : path.join(root, 'shots', `${w}x${h}`)
    await mkdir(dir, { recursive: true })
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
    page.on('console', (m) => {
      if (m.type() === 'error') console.log(`  [console] ${m.text()}`)
    })
    page.on('pageerror', (e) => console.log(`  [pageerror] ${e.message}`))

    await page.goto(`${base}?step=${steps[0]}&quality=high&shots=1${SCENARIO ? `&scenario=${SCENARIO}` : ''}`)
    await page.waitForFunction(() => window.__misbar?.ready === true, null, { timeout: 120000 })
    let prev = null
    for (const n of steps) {
      if (prev !== null) {
        if (n === prev + 1) await page.keyboard.press('ArrowRight')
        else await page.evaluate((k) => window.__misbar.goto(k), n)
      }
      await page.waitForFunction((k) => window.__misbar.step() === k, n)
      const ok = await waitSettled(page)
      await page.waitForTimeout(700)
      if (MEETING && !NAMED[n]) {
        prev = n
        console.log(`step ${pad(n)} ok`)
        continue
      }
      if (MEETING && NAMED[n] === '5b-misbar-dashboard') {
        // check the "Open MISBAR Dashboard" button: without a configured URL it must explain that
        await page.click('.mb-open')
        const msg = await page.waitForSelector('.mb-note', { timeout: 5000 }).then(() => 'shows "not connected yet" note').catch(() => 'NO RESPONSE')
        console.log(`  Open MISBAR Dashboard button: ${msg}`)
        await page.screenshot({ path: path.join(dir, '5c-dashboard-button-not-configured.png') })
        await page.click('.mb-note')
      }
      const file = path.join(dir, MEETING ? `${NAMED[n]}.png` : `step-${pad(n)}.png`)
      await page.screenshot({ path: file })
      const fps = await page.evaluate(() => window.__misbar?.fps ?? 0)
      console.log(`${w}x${h} step ${pad(n)} -> ${path.relative(root, file)}${ok ? '' : ' (not settled)'} · ${fps.toFixed(1)} fps (software GL)`)
      prev = n
    }
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}
