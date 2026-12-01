import { useLayoutEffect, useRef } from 'react'
import { STEPS } from '../data/steps'
import { useStore } from '../state/store'

export function CaptionPanel() {
  const step = useStore((s) => s.step)
  const s = STEPS[step]
  const ref = useRef<HTMLElement>(null)

  // publish the caption height so floating panels can stay clear of it
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => document.documentElement.style.setProperty('--cap-h', `${el.offsetHeight}px`)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <section className={'caption' + (s.id === 'dashboard' ? ' cap-side' : '')} data-avoid ref={ref} aria-live="polite">
      <div className="caption-inner" key={step}>
        <div className="cap-titles">
          <h2 className="en">{s.title_en}</h2>
          <h2 className="ar" lang="ar" dir="rtl">
            {s.title_ar}
          </h2>
        </div>
        <p className="cap-ar" lang="ar" dir="rtl">
          {s.caption_ar}
        </p>
        <p className="cap-en">{s.caption_en}</p>
      </div>
    </section>
  )
}
