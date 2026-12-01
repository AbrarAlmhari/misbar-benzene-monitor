import { store, useStore } from '../state/store'

export function QualityToggle() {
  const q = useStore((s) => s.quality)
  return (
    <div className="quality" role="group" aria-label="Quality">
      {(['high', 'low'] as const).map((v) => (
        <button
          key={v}
          className={q === v ? 'on' : ''}
          onClick={(e) => {
            store.set({ quality: v, qualityLocked: true })
            ;(e.currentTarget as HTMLButtonElement).blur()
          }}
        >
          {v === 'high' ? 'High' : 'Low'}
        </button>
      ))}
    </div>
  )
}
