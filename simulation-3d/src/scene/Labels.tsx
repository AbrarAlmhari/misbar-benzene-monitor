import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, Vector3 } from 'three'
import { overlay, type OverlayItem, type OverlayKind } from './overlayRegistry'
import { store, stepTime } from '../state/store'
import { SHOTS_MODE } from '../config'

type Vec3 = [number, number, number]

type AnchorProps = {
  id: string
  position: Vec3
  steps: number[]
  kind?: OverlayKind
  text?: string
  sub?: string
  hotspotIndex?: number
  prefer?: [number, number]
  priority?: number
}

/** Registers a point in the scene that the HTML overlay draws a label or hotspot for. */
export function Anchor({ id, position, steps, kind = 'label', text, sub, hotspotIndex, prefer = [0, -60], priority = 0 }: AnchorProps) {
  const ref = useRef<Group>(null)
  const key = steps.join(',') + '|' + prefer.join(',')
  useEffect(() => {
    overlay.add({ id, kind, text, sub, hotspotIndex, steps, prefer, priority, obj: ref.current })
    return () => overlay.remove(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, kind, text, sub, hotspotIndex, key, priority])
  return <group ref={ref} position={position} />
}

export const Label = (p: Omit<AnchorProps, 'kind'>) => <Anchor {...p} kind="label" />
export const Hotspot = ({ index, ...p }: Omit<AnchorProps, 'kind' | 'text' | 'hotspotIndex'> & { index: number }) => (
  <Anchor {...p} kind="hotspot" hotspotIndex={index} />
)

type Box = { x: number; y: number; w: number; h: number }
const overlap = (a: Box, b: Box, pad = 6) => {
  const ox = Math.min(a.x + a.w + pad, b.x + b.w) - Math.max(a.x - pad, b.x)
  const oy = Math.min(a.y + a.h + pad, b.y + b.h) - Math.max(a.y - pad, b.y)
  return ox > 0 && oy > 0 ? ox * oy : 0
}

const ANGLES = [0, 25, -25, 50, -50, 80, -80, 115, -115, 150, -150, 180]
const tmp = new Vector3()

/** Projects anchors every frame and lays out labels so they avoid each other and the UI panels. */
export function OverlayProjector() {
  useFrame(({ camera, size }) => {
    const { step } = store.get()
    const t = stepTime()
    const fade = SHOTS_MODE ? 1 : Math.min(1, Math.max(0, (t - 0.7) / 0.5))
    const W = size.width
    const H = size.height

    const avoid: Box[] = []
    document.querySelectorAll<HTMLElement>('[data-avoid]').forEach((e) => {
      if (e.dataset.hidden === '1') return
      const r = e.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) avoid.push({ x: r.left, y: r.top, w: r.width, h: r.height })
    })

    const placed: Box[] = []
    const labels: OverlayItem[] = []

    for (const it of overlay.items().values()) {
      const active = it.steps.includes(step) && !!it.obj
      if (active) {
        it.obj!.getWorldPosition(tmp)
        tmp.project(camera)
        const inFront = tmp.z < 1 && tmp.z > -1
        it.sx = (tmp.x * 0.5 + 0.5) * W
        it.sy = (-tmp.y * 0.5 + 0.5) * H
        it.onScreen = inFront && it.sx > -20 && it.sx < W + 20 && it.sy > -20 && it.sy < H + 20
      } else {
        it.onScreen = false
      }
      const el = it.el
      if (!el) continue
      if (!active || !it.onScreen || it.kind === 'anchor') {
        el.style.visibility = 'hidden'
        if (it.line) it.line.style.visibility = 'hidden'
        if (it.tip) it.tip.style.visibility = 'hidden'
        continue
      }
      if (it.w === undefined || it.w === 0) {
        it.w = el.offsetWidth
        it.h = el.offsetHeight
      }
      if (it.kind === 'hotspot') {
        el.style.visibility = 'visible'
        el.style.opacity = String(fade)
        el.style.transform = `translate(${it.sx! - 13}px, ${it.sy! - 13}px)`
        placed.push({ x: it.sx! - 14, y: it.sy! - 14, w: it.w!, h: it.h! })
      } else {
        labels.push(it)
        placed.push({ x: it.sx! - 4, y: it.sy! - 4, w: 8, h: 8 })
      }
    }

    labels.sort((a, b) => b.priority - a.priority)
    for (const it of labels) {
      const w = it.w!
      const h = it.h!
      const [pdx, pdy] = it.prefer
      const baseLen = Math.max(24, Math.hypot(pdx, pdy))
      const baseAng = Math.atan2(pdy, pdx)
      let best: Box | null = null
      let bestPenalty = Infinity
      outer: for (const extra of [0, 24, 52, 90, 135]) {
        for (const a of ANGLES) {
          const ang = baseAng + (a * Math.PI) / 180
          const r = baseLen + extra
          const ux = Math.cos(ang)
          const uy = Math.sin(ang)
          const ex = it.sx! + ux * r
          const ey = it.sy! + uy * r
          const cx = ex + ux * (w / 2)
          const cy = ey + uy * (h / 2)
          const box = { x: cx - w / 2, y: cy - h / 2, w, h }
          let penalty = 0
          if (box.x < 8 || box.y < 8 || box.x + w > W - 8 || box.y + h > H - 8) penalty += 1e6
          for (const p of placed) penalty += overlap(box, p) * 4
          for (const p of avoid) penalty += overlap(box, p, 10) * 6
          penalty += (extra + Math.abs(a)) * 0.5
          if (penalty < bestPenalty) {
            bestPenalty = penalty
            best = box
          }
          if (penalty < 200) break outer
        }
      }
      if (!best) continue
      placed.push(best)
      const el = it.el!
      el.style.visibility = 'visible'
      el.style.opacity = String(fade)
      el.style.transform = `translate(${best.x}px, ${best.y}px)`
      const nx = Math.max(best.x, Math.min(it.sx!, best.x + w))
      const ny = Math.max(best.y, Math.min(it.sy!, best.y + h))
      if (it.line) {
        it.line.style.visibility = 'visible'
        it.line.style.opacity = String(fade)
        it.line.setAttribute('x1', String(it.sx))
        it.line.setAttribute('y1', String(it.sy))
        it.line.setAttribute('x2', String(nx))
        it.line.setAttribute('y2', String(ny))
      }
      if (it.tip) {
        it.tip.style.visibility = 'visible'
        it.tip.style.opacity = String(fade)
        it.tip.setAttribute('cx', String(it.sx))
        it.tip.setAttribute('cy', String(it.sy))
      }
    }
  })
  return null
}
