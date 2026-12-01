import { useEffect, useRef, useSyncExternalStore } from 'react'
import { overlay } from '../scene/overlayRegistry'
import { STEPS } from '../data/steps'
import { store, useStore } from '../state/store'

function hotspotContent(id: string) {
  const it = overlay.items().get(id)
  if (!it || it.hotspotIndex === undefined) return null
  const step = it.steps[0]
  return STEPS[step]?.hotspots?.[it.hotspotIndex] ?? null
}

/** HTML layer for 3D-anchored labels (with leader lines) and hotspot dots. Positions are written by OverlayProjector. */
export function OverlayLayer() {
  useSyncExternalStore(overlay.subscribe, overlay.version)
  const items = [...overlay.items().values()].filter((i) => i.kind !== 'anchor')
  const labels = items.filter((i) => i.kind === 'label')
  const hotspots = items.filter((i) => i.kind === 'hotspot')
  return (
    <div className="overlay">
      <svg>
        {labels.map((it) => (
          <g key={it.id}>
            <line
              className="leader"
              style={{ visibility: 'hidden' }}
              ref={(el) => {
                const x = overlay.items().get(it.id)
                if (x) x.line = el
              }}
            />
            <circle
              className="leader-tip"
              r={3.2}
              style={{ visibility: 'hidden' }}
              ref={(el) => {
                const x = overlay.items().get(it.id)
                if (x) x.tip = el
              }}
            />
          </g>
        ))}
      </svg>
      {labels.map((it) => (
        <div key={it.id} className={'label3d' + (it.sub ? ' two' : '')} ref={(el) => overlay.bindEl(it.id, el)}>
          {it.text}
          {it.sub && (
            <span className="label-sub" dir="rtl" lang="ar">
              {it.sub}
            </span>
          )}
        </div>
      ))}
      {hotspots.map((it) => {
        const c = hotspotContent(it.id)
        if (!c) return null
        return (
          <button
            key={it.id}
            className="hotspot"
            ref={(el) => overlay.bindEl(it.id, el)}
            onClick={(e) => {
              const cur = store.get().hotspot
              store.set({ hotspot: cur === it.id ? null : it.id })
              ;(e.currentTarget as HTMLButtonElement).blur()
            }}
            aria-label={`${c.label_en} — ${c.label_ar}`}
          >
            <span className="hs-dot" />
            <span className="hs-tag">
              {c.label_en} · <span dir="rtl">{c.label_ar}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function HotspotCard() {
  const id = useStore((s) => s.hotspot)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!id) return
    let raf = 0
    const place = () => {
      const el = ref.current
      const p = overlay.screen(id)
      if (el && p) {
        const w = el.offsetWidth
        const h = el.offsetHeight
        const W = window.innerWidth
        const H = window.innerHeight
        let x = p.x + 24
        if (x + w > W - 380) x = p.x - w - 24
        let y = p.y - h / 2
        x = Math.max(12, Math.min(W - w - 12, x))
        y = Math.max(76, Math.min(H - h - 12, y))
        el.style.left = `${x}px`
        el.style.top = `${y}px`
      }
      raf = requestAnimationFrame(place)
    }
    raf = requestAnimationFrame(place)
    return () => cancelAnimationFrame(raf)
  }, [id])

  if (!id) return null
  const c = hotspotContent(id)
  if (!c) return null
  return (
    <div className="hs-card" ref={ref} data-avoid role="dialog" aria-label={c.label_en}>
      <button className="hs-close" onClick={() => store.set({ hotspot: null })} aria-label="Close">
        ×
      </button>
      <h5>
        <span>{c.label_en}</span>
        <span className="ar">{c.label_ar}</span>
      </h5>
      <p className="ar" lang="ar" dir="rtl">
        {c.text_ar}
      </p>
      <p>{c.text_en}</p>
    </div>
  )
}
