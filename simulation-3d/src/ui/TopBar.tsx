import { CHAPTER_AR, data, LAST_STEP, STEPS } from '../data/steps'
import { store, useStore } from '../state/store'
import { QualityToggle } from './QualityToggle'

const pad = (n: number) => String(n).padStart(2, '0')

function PlayButton() {
  const on = useStore((s) => s.autoplay)
  return (
    <button
      className={'tool-btn play' + (on ? ' on' : '')}
      onClick={(e) => {
        if (!on && store.get().step >= LAST_STEP) store.goto(0)
        store.set({ autoplay: !on })
        ;(e.currentTarget as HTMLButtonElement).blur()
      }}
      title="Play the whole journey automatically"
    >
      {on ? '❚❚ Pause' : '▶ Play journey'}
    </button>
  )
}

export function TopBar() {
  const step = useStore((s) => s.step)
  const s = STEPS[step]
  return (
    <header className="topbar" data-avoid>
      <div className="brand">
        <img src="./logo/misbar_logo_horizontal.png" alt="مِسبار | MISBAR" />
        <div>
          <div className="brand-chapter">
            {s.chapter} · {CHAPTER_AR[s.chapter] ?? ''}
          </div>
        </div>
      </div>
      <div className="progress">
        <div className="dots" role="tablist" aria-label="Steps">
          {STEPS.map((st) => (
            <button
              key={st.n}
              className={'dot' + (st.n === step ? ' current' : st.n < step ? ' done' : '')}
              title={`${pad(st.n)} · ${st.title_en}`}
              aria-label={`Step ${st.n}: ${st.title_en}`}
              onClick={(e) => {
                store.goto(st.n)
                ;(e.currentTarget as HTMLButtonElement).blur()
              }}
            />
          ))}
        </div>
        <span className="counter">
          {pad(step)} / {pad(LAST_STEP)}
        </span>
      </div>
      <div className="sim-badge" role="note">
        <span>
          <b>{data.meta.badge_en.split(' — ')[0]}</b> — {data.meta.badge_en.split(' — ').slice(1).join(' — ')}
        </span>
        <span className="ar">{data.meta.badge_ar}</span>
      </div>
      <div className="tools">
        <PlayButton />
        <button className="tool-btn" onClick={(e) => (store.resetView(), (e.currentTarget as HTMLButtonElement).blur())} title="Reset view">
          ⟲ Reset view
        </button>
        <QualityToggle />
      </div>
    </header>
  )
}
