/*
 * Frame-exact capture mode (?capture=1), used by scripts/record.mjs.
 * The page clock (performance.now) only moves when the recorder advances it, and the 3D scene
 * renders one frame per call, so the video plays smoothly regardless of how long each frame takes.
 */
export const CAPTURE = new URLSearchParams(window.location.search).get('capture') === '1'

const clock = { now: 0 }
if (CAPTURE) {
  clock.now = performance.now()
  performance.now = () => clock.now
  // a clean frame for the video: no presenter controls
  document.documentElement.classList.add('capture')
}

export const captureClock = clock
