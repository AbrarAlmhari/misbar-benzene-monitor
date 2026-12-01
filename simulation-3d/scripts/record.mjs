// Record the full walkthrough as a video, frame by frame (smooth, independent of machine speed).
//
//   node scripts/record.mjs                 4K (3840x2160) + a 1080p copy, 30 fps
//   node scripts/record.mjs --test          only the first 4 seconds (quick check)
//   node scripts/record.mjs --scale=1       1080p only (faster)
//   node scripts/record.mjs --scenario=a    scenario A or B (video/misbar-scenario-a-*.mp4)
//
// Output: video/misbar-walkthrough-4k.mp4 and video/misbar-walkthrough-1080p.mp4

import { createServer } from 'vite'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ffmpegPath from 'ffmpeg-static'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const TEST = args.includes('--test')
const SCALE = Number(args.find((a) => a.startsWith('--scale='))?.split('=')[1] ?? 2)
const FPS = 30
const W = 1920
const H = 1080

// The 90-second cut: seconds on screen per step. Steps not listed are skipped in the video
// (P0 and P1 close-ups; the sampling step already shows both points).
const SCENARIO = args.find((a) => a.startsWith('--scenario='))?.split('=')[1] ?? ''
const DURATIONS = {
  '': {
    intro: 4, overview: 4.5, factory: 4.5, workers: 6, carbon: 5, rollup: 7, p0: 6.5, p1: 6.5, sampling: 7,
    sensor_overview: 5, cavity: 5.5, spectrum: 4, dnn: 4.5, gateway: 5, laptop: 3.5, dashboard: 8, system: 3.5,
  },
  // A: the people around the plant
  a: {
    intro: 4, overview: 5.5, factory: 4.5, carbon: 5, rollup: 7, p0: 5.5, p1: 5.5, stack_release: 6, yard_workers: 9,
    village: 7, sampling: 6, sensor_overview: 5, gateway: 5, laptop: 3.5, dashboard: 8,
  },
  // B: the permit, the stack test and MISBAR
  b: {
    intro: 4, overview: 5, permit: 6.5, factory: 4, line_b: 5.5, carbon: 5, rollup: 7, stack_test: 7, p0: 5, p1: 5,
    sampling: 5.5, sensor_overview: 4.5, gateway: 4.5, laptop: 3.5, dashboard: 8, compare: 10,
  },
}
const DURATION = DURATIONS[SCENARIO]

const outDir = path.join(root, 'video')
await mkdir(outDir, { recursive: true })
const NAME = SCENARIO ? `misbar-scenario-${SCENARIO}` : 'misbar-walkthrough'
const big = path.join(outDir, SCALE === 1 ? `${NAME}-1080p.mp4` : `${NAME}-4k.mp4`)

const server = await createServer({ root, logLevel: 'error', server: { port: 5195 } })
await server.listen()
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: SCALE })
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
await page.goto(`${server.resolvedUrls.local[0]}?step=0&quality=high&capture=1${SCENARIO ? `&scenario=${SCENARIO}` : ''}`)
await page.waitForFunction(() => window.__misbar?.ready === true && typeof window.__misbar.frame === 'function', null, { timeout: 120000 })
const ids = JSON.parse(readFileSync(path.join(root, 'src/data', SCENARIO ? `steps_${SCENARIO}.json` : 'steps.json'), 'utf8')).steps.map((s) => s.id)
const allIds = ids.slice()
const steps = allIds.map((_, i) => i).filter((i) => DURATION[allIds[i]])
ids.splice(0, ids.length, ...steps.map((i) => allIds[i]))
const cdp = await page.context().newCDPSession(page)
await cdp.send('Animation.enable')
console.log('devicePixelRatio', await page.evaluate(() => window.devicePixelRatio))

const totalSec = TEST ? 4 : ids.reduce((a, id) => a + DURATION[id], 0)
const totalFrames = Math.round(totalSec * FPS)
console.log(`${ids.length} steps, ${totalSec}s, ${totalFrames} frames at ${W * SCALE}x${H * SCALE}`)

const ff = spawn(
  ffmpegPath,
  [
    '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-vf', `fade=in:0:${FPS},fade=out:${totalFrames - FPS}:${FPS}`,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', big,
  ],
  { stdio: ['pipe', 'inherit', 'inherit'] },
)
const write = (buf) => new Promise((res) => (ff.stdin.write(buf) ? res() : ff.stdin.once('drain', res)))

const frameMs = 1000 / FPS
// warm up: let the first view settle before frame 0
for (let i = 0; i < 20; i++) await page.evaluate((ms) => window.__misbar.frame(ms), frameMs)

let frame = 0
let stepIdx = 0
let stepEnd = Math.round(DURATION[ids[0]] * FPS)
const t0 = Date.now()
let lastRateT = Date.now()
while (frame < totalFrames) {
  if (frame >= stepEnd && stepIdx < ids.length - 1) {
    stepIdx++
    stepEnd += Math.round(DURATION[ids[stepIdx]] * FPS)
    await page.evaluate((n) => window.__misbar.goto(n), steps[stepIdx])
  }
  await page.evaluate((ms) => window.__misbar.frame(ms), frameMs)
  const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95, captureBeyondViewport: false, clip: { x: 0, y: 0, width: W, height: H, scale: SCALE } })
  await write(Buffer.from(shot.data, 'base64'))
  frame++
  // keep CSS fades/pulses in step with video time
  if (frame % 15 === 0) {
    const realPerFrame = (Date.now() - lastRateT) / 15
    lastRateT = Date.now()
    await cdp.send('Animation.setPlaybackRate', { playbackRate: Math.min(1, frameMs / Math.max(1, realPerFrame)) })
  }
  if (frame % (FPS * 10) === 0) {
    const el = (Date.now() - t0) / 1000
    console.log(`  ${(frame / FPS).toFixed(0)}s / ${totalSec}s · step ${steps[stepIdx]} (${ids[stepIdx]}) · ${(el / 60).toFixed(1)} min elapsed, ~${((el / frame) * (totalFrames - frame) / 60).toFixed(1)} min left`)
  }
}
ff.stdin.end()
await new Promise((res) => ff.on('close', res))
await browser.close()
await server.close()
console.log('saved', path.relative(root, big))

if (SCALE !== 1 && !TEST) {
  const small = path.join(outDir, `${NAME}-1080p.mp4`)
  await new Promise((res, rej) =>
    spawn(ffmpegPath, ['-y', '-loglevel', 'error', '-i', big, '-vf', 'scale=1920:1080:flags=lanczos', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', small], { stdio: 'inherit' })
      .on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg ' + c)))),
  )
  console.log('saved', path.relative(root, small))
}
