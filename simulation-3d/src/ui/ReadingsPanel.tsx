import { useEffect, useState } from 'react'
import { data, STEPS, type Reading } from '../data/steps'
import { store, useStore } from '../state/store'
import { COLORS } from '../scene/materials'
import { S } from '../scene/anim'

const POINT_NAMES: Record<string, { en: string; ar: string }> = {
  P0: { en: 'P0 · before PCO', ar: 'P0 · قبل وحدة PCO' },
  P1: { en: 'P1 · after PCO', ar: 'P1 · بعد وحدة PCO' },
  P2: { en: 'P2 · after extra stage', ar: 'P2 · بعد المرحلة الإضافية' },
  carbon_P0: { en: 'P0 · before carbon filter', ar: 'P0 · قبل الفلتر' },
  carbon_P1: { en: 'P1 · after carbon filter', ar: 'P1 · بعد الفلتر' },
  village_normal: { en: 'Village · normal air', ar: 'القرية · هواء عادي' },
  village_plume: { en: 'Village · plume arrives', ar: 'القرية · وصول العمود الدخاني' },
}

const LOD_B = data.lod_ppb.benzene

export const ChipReview = () => (
  <span className="chip amber">
    <span>Possible increase — review</span>
    <span className="ar">زيادة محتملة — تستدعي المراجعة</span>
  </span>
)
export const ChipBelowLod = () => (
  <span className="chip grey">
    <span>Below detection limit — inconclusive</span>
    <span className="ar">أقل من حد الكشف — غير حاسم</span>
  </span>
)

function niceMax(v: number) {
  const steps = [20, 40, 50, 100, 150, 200, 250, 300]
  return steps.find((s) => s >= v * 1.08) ?? v * 1.1
}

function Bar({ name, nameAr, value, color, max, lod, alert }: { name: string; nameAr: string; value: number; color: string; max: number; lod?: number; alert?: boolean }) {
  return (
    <div className="bar-line">
      <span className="bar-name">
        <span>{name}</span>
        <span className="ar">{nameAr}</span>
      </span>
      <span className="bar-track">
        <span className="bar-fill" style={{ width: `${(value / max) * 100}%`, background: color }} />
        {lod !== undefined && <span className="lod" style={{ left: `${(lod / max) * 100}%` }} title={`LOD ${lod} ppb`} />}
      </span>
      <span className={'bar-val' + (alert ? ' alert' : '')}>{Math.round(value)} ppb</span>
    </div>
  )
}

export function ReadingsPanel() {
  const step = useStore((s) => s.step)
  const points = STEPS[step].show_readings
  const [phase, setPhase] = useState(1)
  useEffect(() => {
    setPhase(0)
    const id = window.setTimeout(() => setPhase(1), 450)
    return () => window.clearTimeout(id)
  }, [step])
  if (!points) return null

  const big = step === S.result
  const readings = points.map((p) => data.readings[p])
  const max = niceMax(Math.max(...readings.flatMap((r) => [r.toluene, r.benzene])))
  const ref = readings[0]
  // the newest point in this step animates from the previous point's values
  const newest = points.length - 1

  const prevPoints = STEPS[store.get().prevStep]?.show_readings ?? []
  const isNewRow = !prevPoints.includes(points[newest])
  const rowValue = (i: number): Reading => {
    if (i === newest && i > 0 && phase === 0 && isNewRow && step !== S.result) return readings[i - 1]
    return readings[i]
  }

  const p0 = data.readings.P0
  const p1 = data.readings.P1
  const deltaB = p1.benzene - p0.benzene
  const tolDrop = Math.round((1 - p1.toluene / p0.toluene) * 100)

  return (
    <aside className={'readings' + (big ? ' big' : '')} data-avoid key={big ? 'big' : 'small'}>
      <div className="r-head">
        <span className="en">{big ? 'MISBAR comparison' : 'Readings'}</span>
        <span className="ar">{big ? 'مقارنة مِسبار' : 'القراءات'}</span>
      </div>
      <div className="r-sub">
        <span>Simulated teaching values · ppb</span>
        <span dir="rtl">قيم محاكاة · جزء في المليار</span>
      </div>
      <div className="r-rows">
      {points.map((p, i) => {
        const v = rowValue(i)
        const final = readings[i]
        const below = final.benzene < LOD_B
        const increase = i > 0 && !below && final.benzene > ref.benzene
        return (
          <div className="r-row" key={p}>
            <div className="r-row-title">
              <span>{POINT_NAMES[p]?.en ?? p}</span>
              <span className="ar">{POINT_NAMES[p]?.ar ?? ''}</span>
            </div>
            <Bar name="Toluene" nameAr="تولوين" value={v.toluene} color={COLORS.toluene} max={max} />
            <Bar name="Benzene" nameAr="بنزين" value={v.benzene} color={COLORS.benzene} max={max} lod={LOD_B} alert={increase && phase === 1} />
            {phase === 1 && below && <ChipBelowLod />}
            {phase === 1 && increase && <ChipReview />}
          </div>
        )
      })}
      </div>
      <div className="r-foot">
        <span className="lodkey" />
        <span>
          Benzene detection limit (LOD) {LOD_B} ppb · <span dir="rtl">حد كشف البنزين</span>
        </span>
      </div>
      {big && (
        <div className="verdict">
          <ChipReview />
          <p>
            Reason: +{deltaB} ppb benzene ({p0.benzene} → {p1.benzene} ppb, P0 → P1), above uncertainty, above LOD. Toluene −{tolDrop}%.
          </p>
          <p className="ar">
            السبب: زيادة البنزين بمقدار {deltaB}+ جزءًا في المليار (من {p0.benzene} إلى {p1.benzene})، أعلى من هامش عدم اليقين وأعلى من حد الكشف. التولوين −{tolDrop}%.
          </p>
        </div>
      )}
    </aside>
  )
}
