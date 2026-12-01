import type { Object3D } from 'three'

export type OverlayKind = 'label' | 'hotspot' | 'anchor'

export type OverlayItem = {
  id: string
  kind: OverlayKind
  text?: string
  sub?: string
  hotspotIndex?: number
  steps: number[]
  /** Preferred offset of the label from its anchor, in CSS px (dx, dy). */
  prefer: [number, number]
  priority: number
  obj: Object3D | null
  // runtime
  el?: HTMLElement | null
  line?: SVGLineElement | null
  tip?: SVGCircleElement | null
  w?: number
  h?: number
  sx?: number
  sy?: number
  onScreen?: boolean
}

const items = new Map<string, OverlayItem>()
let version = 0
const listeners = new Set<() => void>()
const emit = () => {
  version++
  listeners.forEach((l) => l())
}

export const overlay = {
  items: () => items,
  version: () => version,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  },
  add(item: OverlayItem) {
    const old = items.get(item.id)
    items.set(item.id, { ...item, el: old?.el, line: old?.line, tip: old?.tip })
    emit()
  },
  remove(id: string) {
    items.delete(id)
    emit()
  },
  bindEl(id: string, el: HTMLElement | null) {
    const it = items.get(id)
    if (it) {
      it.el = el
      it.w = undefined
    }
  },
  bindLine(id: string, line: SVGLineElement | null, tip: SVGCircleElement | null) {
    const it = items.get(id)
    if (it) {
      it.line = line
      it.tip = tip
    }
  },
  /** Screen position (CSS px) of an item, if it is on screen. */
  screen(id: string): { x: number; y: number } | null {
    const it = items.get(id)
    if (!it || !it.onScreen || it.sx === undefined || it.sy === undefined) return null
    return { x: it.sx, y: it.sy }
  },
}
