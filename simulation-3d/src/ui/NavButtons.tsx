import { LAST_STEP } from '../data/steps'
import { store, useStore } from '../state/store'

export function NavButtons() {
  const step = useStore((s) => s.step)
  return (
    <nav className="nav" data-avoid>
      <button
        className="back"
        disabled={step === 0}
        onClick={(e) => {
          store.back()
          ;(e.currentTarget as HTMLButtonElement).blur()
        }}
      >
        ← Back
        <small lang="ar">رجوع</small>
      </button>
      <button
        className="next"
        disabled={step === LAST_STEP}
        onClick={(e) => {
          store.next()
          ;(e.currentTarget as HTMLButtonElement).blur()
        }}
      >
        Next →
        <small lang="ar">التالي</small>
      </button>
    </nav>
  )
}
