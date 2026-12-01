import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CameraControls } from '@react-three/drei'
import type { PerspectiveCamera } from 'three'
import { cameraViews } from './cameraViews'
import { STEPS } from '../data/steps'
import { store, useStore } from '../state/store'
import { S } from '../scene/anim'
import { SHOTS_MODE } from '../config'
import { CAPTURE } from '../capture'

type Controls = React.ComponentRef<typeof CameraControls>

declare global {
  interface Window {
    __misbar?: Record<string, unknown>
  }
}

/** Centre of the screen area not covered by the top bar, caption, readings panel or side widgets. */
function freeAreaCentre(W: number, H: number): [number, number] {
  const rect = (sel: string) => {
    const el = document.querySelector<HTMLElement>(sel)
    if (!el) return null
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0 ? r : null
  }
  const top = rect('.topbar')?.bottom ?? 0
  const bottom = rect('.caption')?.top ?? H
  let left = 0
  let right = W
  const notes = rect('.side-notes')
  if (notes && notes.height > 220) left = notes.right
  const readings = rect('.readings')
  if (readings && !document.querySelector('.readings.big')) right = readings.left
  return [(left + right) / 2, (top + bottom) / 2]
}

/** Flies the camera to each step's view; free orbit in between; adaptive near plane for macro shots. */
export function CameraRig() {
  const ref = useRef<Controls>(null)
  const step = useStore((s) => s.step)
  const resetTick = useStore((s) => s.resetTick)
  const first = useRef(true)
  const camera = useThree((s) => s.camera) as PerspectiveCamera

  useEffect(() => {
    const c = ref.current
    if (!c) return
    const v = cameraViews[STEPS[step].id]
    const animate = !first.current
    first.current = false
    store.set({ cameraMoving: true })
    c.setLookAt(...v.pos, ...v.target, animate).then(() => store.set({ cameraMoving: false }))
  }, [step, resetTick])

  const scene = useThree((s) => s.scene)
  useEffect(() => {
    window.__misbar = { ...(window.__misbar ?? {}), controls: ref.current, scene, camera }
  }, [scene, camera])

  const offset = useRef({ x: 0, y: 0, init: false })

  useFrame(({ size }, dt) => {
    const c = ref.current
    if (!c) return
    const d = c.distance
    const near = Math.min(0.5, Math.max(0.003, d / 300))
    let dirty = false
    if (Math.abs(near - camera.near) / camera.near > 0.15) {
      camera.near = near
      camera.far = 4000
      dirty = true
    }

    // Shift the image so the step's target sits in the middle of the area the UI leaves free.
    const [tx, ty] = freeAreaCentre(size.width, size.height)
    const o = offset.current
    const k = o.init ? Math.min(1, dt * 4) : 1
    o.init = true
    const nx = o.x + (size.width / 2 - tx - o.x) * k
    const ny = o.y + (size.height / 2 - ty - o.y) * k
    if (Math.abs(nx - o.x) > 0.05 || Math.abs(ny - o.y) > 0.05 || dirty || !camera.view || camera.view.fullWidth !== size.width || camera.view.fullHeight !== size.height) {
      o.x = nx
      o.y = ny
      camera.setViewOffset(size.width, size.height, o.x, o.y, size.width, size.height)
      dirty = true
    }
    if (dirty) camera.updateProjectionMatrix()
    const s = store.get()
    if (s.step === S.intro && !s.cameraMoving && !SHOTS_MODE && c.currentAction === 0) {
      c.rotate(dt * 0.035, 0, false)
    }
  })

  return (
    <CameraControls
      ref={ref}
      makeDefault
      smoothTime={CAPTURE ? 0.55 : 0.9}
      draggingSmoothTime={0.12}
      minDistance={0.03}
      maxDistance={1400}
      maxPolarAngle={Math.PI * 0.495}
      dollyToCursor
    />
  )
}
