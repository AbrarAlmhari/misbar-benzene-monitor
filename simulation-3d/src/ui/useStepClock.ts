import { useEffect, useState } from 'react'
import { stepTime, useStore } from '../state/store'

/** Seconds since the current step started, refreshed every animation frame while `active`. */
export function useStepClock(active: boolean, until = 12) {
  const step = useStore((s) => s.step)
  const [t, setT] = useState(0)
  useEffect(() => {
    if (!active) return
    let raf = 0
    const tick = () => {
      const v = stepTime()
      setT(v)
      if (v < until) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [active, step, until])
  return active ? t : 0
}
