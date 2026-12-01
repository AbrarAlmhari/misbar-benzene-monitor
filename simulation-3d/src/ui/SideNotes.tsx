import { useStore } from '../state/store'
import { ageing, cavityProgress, effectivePath, S } from '../scene/anim'
import { COLORS } from '../scene/materials'
import { useStepClock } from './useStepClock'
import { activePoint } from '../scene/SamplingSystem'
import { saturation } from '../scene/CarbonStage'
import { NEW_STORY } from '../config'
import { ScenarioNotes } from './ScenarioPanels'

const PCO_STEPS = [S.pcoOutside, S.pcoInside, S.byproduct]
const SENSOR_STEPS = [S.sensorOverview, S.cavity, S.spectrum, S.dnn, S.gateway]

function ParticleLegend({ showBenzene }: { showBenzene: boolean }) {
  return (
    <div className="pill legend" data-avoid>
      <span className="legend-row">
        <span className="swatch" style={{ background: COLORS.toluene }} /> Toluene <span className="ar">· تولوين</span>
      </span>
      <span className="legend-row">
        <span className="swatch" style={{ background: COLORS.clean }} /> Clean air (CO₂ + H₂O) <span className="ar">· هواء نظيف</span>
      </span>
      {showBenzene && (
        <span className="legend-row">
          <span className="swatch" style={{ background: COLORS.benzene }} /> Benzene <span className="ar">· بنزين</span>
        </span>
      )}
    </div>
  )
}

function AgeingGauge() {
  const t = useStepClock(true, 9)
  const a = ageing(S.byproduct, t)
  const ang = -90 + a * 180
  return (
    <div className="widget" data-avoid style={{ width: 250 }}>
      <h4>
        <span>Catalyst ageing</span>
        <span className="ar">تقادم المحفِّز</span>
      </h4>
      <svg viewBox="0 0 220 132" width="220" height="132" style={{ display: 'block', margin: '0 auto' }}>
        <defs>
          <linearGradient id="gaugeGrad" x1="0" x2="1">
            <stop offset="0" stopColor="#4F8A6B" />
            <stop offset="0.55" stopColor="#D98E04" />
            <stop offset="1" stopColor="#C8372D" />
          </linearGradient>
        </defs>
        <path d="M 22 108 A 88 88 0 0 1 198 108" fill="none" stroke="#e5e0d4" strokeWidth="16" strokeLinecap="round" />
        <path
          d="M 22 108 A 88 88 0 0 1 198 108"
          fill="none"
          stroke="url(#gaugeGrad)"
          strokeWidth="16"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${Math.max(0.5, a * 100)} 100`}
        />
        <g transform={`rotate(${ang} 110 108)`}>
          <line x1="110" y1="108" x2="110" y2="34" stroke="#1E2420" strokeWidth="4" strokeLinecap="round" />
        </g>
        <circle cx="110" cy="108" r="8" fill="#1E2420" />
        <text x="4" y="127" fontSize="12" textAnchor="start" fill="#1E2420">
          Fresh · جديد
        </text>
        <text x="216" y="127" fontSize="12" textAnchor="end" fill="#1E2420">
          Worn · مستهلك
        </text>
      </svg>
    </div>
  )
}

function SaturationGauge() {
  const t = useStepClock(true, 9)
  const a = saturation(S.rollup, t)
  const ang = -90 + a * 180
  return (
    <div className="widget" data-avoid style={{ width: 250 }}>
      <h4>
        <span>Carbon saturation</span>
        <span className="ar">تشبّع الكربون</span>
      </h4>
      <svg viewBox="0 0 220 132" width="220" height="132" style={{ display: 'block', margin: '0 auto' }}>
        <defs>
          <linearGradient id="satGrad" x1="0" x2="1">
            <stop offset="0" stopColor="#4F8A6B" />
            <stop offset="0.55" stopColor="#D98E04" />
            <stop offset="1" stopColor="#C8372D" />
          </linearGradient>
        </defs>
        <path d="M 22 108 A 88 88 0 0 1 198 108" fill="none" stroke="#e5e0d4" strokeWidth="16" strokeLinecap="round" />
        <path d="M 22 108 A 88 88 0 0 1 198 108" fill="none" stroke="url(#satGrad)" strokeWidth="16" strokeLinecap="round" pathLength={100} strokeDasharray={`${Math.max(0.5, a * 100)} 100`} />
        <g transform={`rotate(${ang} 110 108)`}>
          <line x1="110" y1="108" x2="110" y2="34" stroke="#1E2420" strokeWidth="4" strokeLinecap="round" />
        </g>
        <circle cx="110" cy="108" r="8" fill="#1E2420" />
        <text x="110" y="80" fontSize="20" fontWeight="700" textAnchor="middle" fill="#1E2420">{Math.round(a * 100)}%</text>
        <text x="4" y="127" fontSize="12" textAnchor="start" fill="#1E2420">Fresh · جديد</text>
        <text x="216" y="127" fontSize="12" textAnchor="end" fill="#1E2420">Full · مشبع</text>
      </svg>
      <div className="counter-sub">
        Benzene out &gt; benzene in = roll-up
        <span className="ar">البنزين بعد الفلتر أعلى من قبله = Roll-up</span>
      </div>
    </div>
  )
}

function WorkerRisk() {
  return (
    <div className="widget risk" data-avoid style={{ width: 330 }}>
      <div className="risk-head">
        <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
          <path d="M24 6c-7 0-12 5-12 12v9l-4 6h32l-4-6v-9c0-7-5-12-12-12z" fill="#fbe3df" stroke="#B23A2F" strokeWidth="3" strokeLinejoin="round" />
          <path d="M19 37a5 5 0 0 0 10 0" fill="none" stroke="#B23A2F" strokeWidth="3" />
          <line x1="7" y1="7" x2="41" y2="41" stroke="#B23A2F" strokeWidth="4" strokeLinecap="round" />
        </svg>
        <div>
          <b>Nothing warns the workers</b>
          <span className="ar">لا شيء ينبّه العمّال</span>
        </div>
      </div>
      <ul className="risk-list">
        <li>
          Benzene causes leukaemia — <b>no safe level</b> (WHO)
          <span className="ar">البنزين مسرطن ولا مستوى آمن له</span>
        </li>
        <li>
          Work limit 20 ppb benzene vs 20,000 ppb toluene — <b>1,000× stricter</b> (ACGIH)
          <span className="ar">حد العمل للبنزين أشد من التولوين ألف مرة</span>
        </li>
        <li>
          The plant checks total VOCs, sees them fall, and writes “treatment works”
          <span className="ar">المصنع يقيس المجموع فيراه ينخفض ويكتب «المعالجة ناجحة»</span>
        </li>
        <li className="ok">
          MISBAR alerts the engineer and safety officer within minutes
          <span className="ar">مِسبار ينبّه المهندس ومسؤول السلامة خلال دقائق</span>
        </li>
      </ul>
    </div>
  )
}

function CavityCounter() {
  const t = useStepClock(true, 9)
  const p = cavityProgress(t)
  const L = effectivePath(p)
  const text = p >= 0.999 ? '≈ 139 m' : L < 1 ? `${(L * 100).toFixed(0)} cm` : L < 10 ? `${L.toFixed(1)} m` : `${L.toFixed(0)} m`
  const hits = Math.min(11, Math.floor((p * 21) / 2 + 1e-6) + (p > 0 ? 1 : 0))
  const spots = Array.from({ length: 11 }, (_, k) => {
    // order in which the beam visits the 11 spots on one mirror
    const ang = Math.PI / 2 + k * 2 * ((2 * Math.PI * 5) / 11)
    return { x: 50 + 30 * Math.cos(ang), y: 50 - 30 * Math.sin(ang), lit: k < hits }
  })
  return (
    <div className="widget" data-avoid style={{ width: 290 }}>
      <h4>
        <span>Effective path</span>
        <span className="ar">المسار الفعّال</span>
      </h4>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ flex: 1 }}>
          <div className="counter-big">{text}</div>
          <div className="counter-sub">
            Physical cell length: 5 cm
            <span className="ar">الطول الفعلي للخلية: 5 سم</span>
          </div>
        </div>
        <svg viewBox="0 0 100 100" width="96" height="96" aria-label="Mirror face with 11 spots">
          <circle cx="50" cy="50" r="46" fill="#e7c65c" stroke="#9a7d22" strokeWidth="2" />
          <circle cx="50" cy="50" r="40" fill="#f3dd8c" />
          <circle cx="50" cy="50" r="30" fill="none" stroke="#b08a2e" strokeWidth="0.8" strokeDasharray="2 2" />
          {spots.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.lit ? 5 : 3.2} fill={s.lit ? '#FF7A1A' : '#d9c178'} stroke={s.lit ? '#fff3e0' : 'none'} strokeWidth="1.2" />
          ))}
        </svg>
      </div>
      <div className="counter-sub" style={{ marginTop: 4 }}>
        Mirror face: ring of 11 spots ({hits}/11)
        <span className="ar">سطح المرآة: حلقة من 11 بقعة</span>
      </div>
    </div>
  )
}

function ValveWidget() {
  const t = useStepClock(true, 600)
  const a = activePoint(t)
  const names = [
    ['P0', 'before filter', 'قبل الفلتر'],
    ['P1', 'after filter', 'بعد الفلتر'],
  ]
  return (
    <div className="widget" data-avoid style={{ width: 270 }}>
      <h4>
        <span>Selector valve</span>
        <span className="ar">صمام الاختيار</span>
      </h4>
      <div className="valve-rows">
        {names.map(([p, en, ar], i) => (
          <div key={p} className={'valve-row' + (i === a ? ' on' : '')}>
            <span className="valve-led" />
            <b>{p}</b>
            <span>{en}</span>
            <span className="ar">{ar}</span>
          </div>
        ))}
      </div>
      <div className="counter-sub">
        ≈ 5-min cycle: P0, purge, P1 · 10-s readings
        <span className="ar">دورة ≈ 5 دقائق: P0 ثم تنظيف ثم P1 · قراءة كل 10 ثوانٍ</span>
      </div>
    </div>
  )
}

export function SideNotes() {
  const step = useStore((s) => s.step)
  return (
    <div className="side-notes">
      {PCO_STEPS.includes(step) && (
        <div className="pill device" data-avoid>
          <b>Illustrative model</b> — PCO air-treatment unit
          <span className="ar">نموذج توضيحي — وحدة معالجة الهواء PCO</span>
        </div>
      )}
      {SENSOR_STEPS.includes(step) && (
        <div className="pill device" data-avoid style={{ maxWidth: 400 }}>
          <b>Illustrative model of a published research setup — not the actual device</b>
          <span className="ar">نموذج توضيحي لتجربة بحثية منشورة — وليس الجهاز الفعلي</span>
        </div>
      )}
      {!NEW_STORY && (step === S.sensorOverview || step === S.cavity) && (
        <div className="pill ir" data-avoid>
          Infrared is invisible — shown in colour
          <span className="ar">الأشعة تحت الحمراء غير مرئية — تظهر هنا بلون توضيحي</span>
        </div>
      )}
      {step === S.overview && (
        <div className="pill scale" data-avoid>
          Not to scale
          <span className="ar">ليس بمقياس رسم</span>
        </div>
      )}
      {(step === S.pcoInside || step === S.byproduct) && <ParticleLegend showBenzene={step === S.byproduct} />}
      {step === S.byproduct && <AgeingGauge />}
      {step === S.cavity && <CavityCounter />}
      {(step === S.sampling || step === S.p0 || step === S.p1) && <ValveWidget />}
      {(step === S.p0 || step === S.p1) && <ParticleLegend showBenzene />}
      {step === S.workers && <WorkerRisk />}
      {(step === S.carbon || step === S.rollup) && <ParticleLegend showBenzene />}
      {step === S.rollup && <SaturationGauge />}
      {(step === S.stackRelease || step === S.yard) && <ParticleLegend showBenzene />}
      <ScenarioNotes step={step} />
    </div>
  )
}
