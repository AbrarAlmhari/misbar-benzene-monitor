import { data } from '../data/steps'
import { useStore } from '../state/store'
import { COLORS } from '../scene/materials'

export function IntroCard() {
  const step = useStore((s) => s.step)
  if (step !== 0) return null
  return (
    <div className="intro-card" data-avoid>
      <img src="./logo/misbar_logo.png" alt="مِسبار | MISBAR" />
      <div className="t-ar">{data.meta.title_ar}</div>
      <div className="t-en">{data.meta.title_en}</div>
      <div className="intro-legend">
        <span className="legend-row">
          <span>
            <span className="swatch" style={{ background: COLORS.toluene }} /> Toluene
          </span>
          <span className="ar">تولوين = أزرق</span>
        </span>
        <span className="legend-row">
          <span>
            <span className="swatch" style={{ background: COLORS.benzene }} /> Benzene
          </span>
          <span className="ar">بنزين = أحمر</span>
        </span>
        <span className="legend-row">
          <span>
            <span className="swatch" style={{ background: COLORS.clean }} /> Clean air (CO₂ + H₂O)
          </span>
          <span className="ar">هواء نظيف = أبيض</span>
        </span>
      </div>
    </div>
  )
}
