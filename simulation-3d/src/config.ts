// Address of the real MISBAR web app. Leave empty until it exists; the
// "Open MISBAR Dashboard" button then explains that it is not connected yet.
// Set it here, or at build time with:  VITE_MISBAR_URL=https://... npm run build
// (the local prototype runs at http://127.0.0.1:8000 when started with run_windows.bat)
export const DASHBOARD_URL: string = (import.meta.env.VITE_MISBAR_URL as string | undefined) ?? ''

const params = new URLSearchParams(window.location.search)

export const URL_STEP = params.has('step') ? Number(params.get('step')) : 0
export const URL_AUTOPLAY = params.get('autoplay') === '1'
export const URL_QUALITY = params.get('quality') as 'high' | 'low' | null
export const SHOTS_MODE = params.get('shots') === '1'
export const AUTOPLAY_MS = 7000
/**
 * Which story to tell (?scenario=a or ?scenario=b). Without the parameter the original walkthrough runs.
 *  a: the people around the plant — workers in the yard and homes downwind breathe the stack air
 *  b: the permit view — an NCEC stack limit, an occasional lab stack test, and MISBAR's 5-minute readings
 */
const sc = (params.get('scenario') ?? '').toLowerCase()
export const SCENARIO: 'original' | 'a' | 'b' = sc === 'a' || sc === 'b' ? sc : 'original'
export const IS_A = SCENARIO === 'a'
export const IS_B = SCENARIO === 'b'
/** true in both new scenarios (shared changes: no indoor breathing, fenced site, sensor not explained) */
export const NEW_STORY = IS_A || IS_B
