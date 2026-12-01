import { useSyncExternalStore } from 'react'
import { LAST_STEP } from '../data/steps'
import { URL_AUTOPLAY, URL_QUALITY, URL_STEP } from '../config'

export type Quality = 'high' | 'low'

type State = {
  step: number
  prevStep: number
  enteredAt: number
  quality: Quality
  hotspot: string | null
  resetTick: number
  cameraMoving: boolean
  /** true once the user (or the URL) picked a quality, so auto-downgrade stays off */
  qualityLocked: boolean
  autoplay: boolean
}

const clampStep = (n: number) => Math.max(0, Math.min(LAST_STEP, Number.isFinite(n) ? Math.round(n) : 0))

let state: State = {
  step: clampStep(URL_STEP),
  prevStep: clampStep(URL_STEP),
  enteredAt: performance.now(),
  quality: URL_QUALITY ?? 'high',
  hotspot: null,
  resetTick: 0,
  cameraMoving: false,
  qualityLocked: URL_QUALITY !== null,
  autoplay: URL_AUTOPLAY,
}

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export const store = {
  get: () => state,
  set(patch: Partial<State>) {
    state = { ...state, ...patch }
    emit()
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  goto(n: number) {
    const step = clampStep(n)
    if (step === state.step) return
    state = { ...state, prevStep: state.step, step, enteredAt: performance.now(), hotspot: null }
    const url = new URL(window.location.href)
    url.searchParams.set('step', String(step))
    window.history.replaceState(null, '', url)
    emit()
  },
  next() {
    store.goto(state.step + 1)
  },
  back() {
    store.goto(state.step - 1)
  },
  resetView() {
    store.set({ resetTick: state.resetTick + 1 })
  },
}

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(store.subscribe, () => sel(state))
}

export const useStep = () => useStore((s) => s.step)

/** Seconds since the current step was entered (read inside useFrame). */
export const stepTime = () => (performance.now() - state.enteredAt) / 1000
