import { IS_A } from '../config'

/** One camera view per step id: where the camera sits and what it looks at (world metres). */
export type CameraView = { pos: [number, number, number]; target: [number, number, number] }

export const cameraViews: Record<string, CameraView> = {
  intro: { pos: [-95, 95, 165], target: [60, 0, 55] },
  overview: { pos: [-60, 165, 262], target: [104, 0, 84] },
  factory: { pos: [-52, 14, 52], target: [-65, 3.4, 15] },
  workers: { pos: [-25.4, 2.5, 14.6], target: [-30.6, 1.5, 9.6] },
  p0: { pos: [10.7, 3.0, 4.9], target: [8.0, 1.5, 0.5] },
  pco_outside: { pos: [-8.6, 4.9, 9.6], target: [-0.3, 1.85, 0.2] },
  pco_inside: { pos: [-3.3, 2.75, 4.7], target: [-0.1, 1.95, 0] },
  byproduct: { pos: [-0.6, 2.75, 4.6], target: [1.4, 1.95, 0] },
  p1: { pos: [17.3, 3.0, 4.9], target: [20.0, 1.5, 0.5] },
  p2: { pos: [11, 8.5, 21], target: [17.5, 3.6, 0.5] },
  carbon: { pos: [10.2, 6.8, 14.5], target: [14.6, 3.5, 0.4] },
  rollup: { pos: [10.2, 6.8, 14.5], target: [14.6, 3.5, 0.4] },
  sampling: { pos: [13, 22, 7.5], target: [14, 0, -6.6] },
  sensor_overview: { pos: [13.72, 2.12, -13.45], target: [13.98, 1.1, -14.85] },
  cavity: { pos: [13.468, 1.114, -14.628], target: [13.503, 1.079, -14.71] },
  spectrum: { pos: [13.75, 1.55, -13.75], target: [14.4, 1.15, -15] },
  dnn: { pos: [13.75, 1.55, -13.75], target: [14.4, 1.15, -15] },
  gateway: { pos: [14.75, 1.95, -12.95], target: [15.35, 1.3, -15.45] },
  system: { pos: [-6, 19, 28], target: [12, 1, -5] },
  village: IS_A ? { pos: [219.5, 4.2, 133.6], target: [209.4, 1.3, 146.2] } : { pos: [126, 42, 186], target: [196, 9, 138] },
  etma: { pos: [319.4, 2.6, 103.2], target: [320, 1.35, 110] },
  laptop: { pos: [16.15, 1.32, -14.5], target: [16.15, 1, -15.25] },
  dashboard: { pos: [16.15, 1.06, -14.93], target: [16.15, 1.03, -15.25] },
  // scenario A
  stack_release: { pos: [4, 24, 44], target: [33, 15, 7] },
  yard_workers: { pos: [30.2, 3.4, 24.5], target: [39.6, 1.6, 12.6] },
  // scenario B
  permit: { pos: [-22.4, 2.7, 47.5], target: [-25, 2.3, 39.2] },
  line_b: { pos: [-10, 52, 84], target: [-6, 6, 2] },
  stack_test: { pos: [49, 11.5, 28], target: [29.5, 9, 2] },
  compare: { pos: [70, 46, 96], target: [10, 6, 0] },
}
