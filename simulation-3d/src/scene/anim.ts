import { stepIndex } from '../data/steps'

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export const S = {
  intro: stepIndex('intro'),
  overview: stepIndex('overview'),
  factory: stepIndex('factory'),
  p0: stepIndex('p0'),
  pcoOutside: stepIndex('pco_outside'),
  pcoInside: stepIndex('pco_inside'),
  byproduct: stepIndex('byproduct'),
  p1: stepIndex('p1'),
  p2: stepIndex('p2'),
  sampling: stepIndex('sampling'),
  sensorOverview: stepIndex('sensor_overview'),
  cavity: stepIndex('cavity'),
  spectrum: stepIndex('spectrum'),
  dnn: stepIndex('dnn'),
  result: stepIndex('result'),
  village: stepIndex('village'),
  etma: stepIndex('etma'),
  laptop: stepIndex('laptop'),
  dashboard: stepIndex('dashboard'),
  gateway: stepIndex('gateway'),
  system: stepIndex('system'),
  carbon: stepIndex('carbon'),
  workers: stepIndex('workers'),
  rollup: stepIndex('rollup'),
  // scenario A
  stackRelease: stepIndex('stack_release'),
  yard: stepIndex('yard_workers'),
  // scenario B
  permit: stepIndex('permit'),
  line: stepIndex('line_b'),
  stackTest: stepIndex('stack_test'),
  compare: stepIndex('compare'),
}

/** Catalyst ageing 0 (fresh) .. 1 (worn) during the by-product step. */
export function ageing(step: number, t: number) {
  if (step === S.byproduct) return smooth(0.8, 6.5, t)
  if (step > S.byproduct && step <= S.p1) return 1
  return 0
}

/** Share of particles turning red after the honeycomb. */
export function redShare(step: number, t: number) {
  if (step === S.byproduct) return lerp(0.02, 0.15, ageing(step, t))
  return 0
}

/** Off-axis bounce animation progress in the cavity step. */
export const cavityProgress = (t: number) => clamp01((t - 1.0) / 6.0)

/** Effective optical path shown by the counter, in metres. */
export function effectivePath(p: number) {
  // grows from the 5 cm physical length to ~139 m (cavity gain ~2,800)
  return 0.05 * Math.pow(139 / 0.05, p)
}

/** How long each step's own animation runs (used to know when a screenshot is settled). */
export const STEP_ANIM_SECONDS: Record<number, number> = {
  [S.byproduct]: 7,
  [S.cavity]: 8.5,
  [S.spectrum]: 5,
  [S.dnn]: 6,
  [S.sensorOverview]: 2.6,
  [S.pcoInside]: 2.5,
  [S.p0]: 2,
  [S.p1]: 3,
  [S.sampling]: 3,
  [S.rollup]: 5.5,
  [S.carbon]: 2.5,
  [S.gateway]: 3,
  [S.laptop]: 2.5,
  [S.dashboard]: 6.5,
  [S.yard]: 7,
  [S.village]: 5,
  [S.stackRelease]: 3,
  [S.stackTest]: 3,
  [S.compare]: 7,
}
