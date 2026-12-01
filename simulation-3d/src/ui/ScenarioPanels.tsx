import { useMemo } from 'react'
import { data } from '../data/steps'
import { useStore } from '../state/store'
import { S } from '../scene/anim'
import { COLORS } from '../scene/materials'
import { IS_A, IS_B, NEW_STORY } from '../config'
import { useStepClock } from './useStepClock'
import './scenario.css'

/* Side cards and the comparison panel for the two new scenarios (?scenario=a / ?scenario=b). */

function SiteCard() {
  return (
    <div className="widget sc-site" data-avoid style={{ width: 330 }}>
      <div className="sc-pin">📍</div>
      <div>
        <b>{data.meta.site_en}</b>
        <span className="ar">{data.meta.site_ar}</span>
        <small>
          Prevailing north-westerly wind (Shamal) · a real industrial city; the plant, people and distances are illustrative
          <span className="ar">الرياح الشمالية الغربية السائدة (الشمال) · المدينة الصناعية حقيقية، والمصنع والأشخاص والمسافات توضيحية</span>
        </small>
      </div>
    </div>
  )
}

function YardRisk() {
  return (
    <div className="widget risk" data-avoid style={{ width: 340 }}>
      <div className="risk-head">
        <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
          <path d="M24 6c-7 0-12 5-12 12v9l-4 6h32l-4-6v-9c0-7-5-12-12-12z" fill="#fbe3df" stroke="#B23A2F" strokeWidth="3" strokeLinejoin="round" />
          <path d="M19 37a5 5 0 0 0 10 0" fill="none" stroke="#B23A2F" strokeWidth="3" />
          <line x1="7" y1="7" x2="41" y2="41" stroke="#B23A2F" strokeWidth="4" strokeLinecap="round" />
        </svg>
        <div>
          <b>Nothing warns the yard crew</b>
          <span className="ar">لا شيء ينبّه عمّال الساحة</span>
        </div>
      </div>
      <ul className="risk-list">
        <li>
          No smell at these levels
          <span className="ar">لا رائحة تنبّه عند هذه التراكيز</span>
        </li>
        <li>
          High levels: headache, dizziness, drowsiness
          <span className="ar">التراكيز العالية: صداع ودوار ونعاس</span>
        </li>
        <li>
          Benzene causes leukaemia — <b>no safe level</b> (WHO)
          <span className="ar">البنزين مسرطن ولا مستوى آمن له</span>
        </li>
        <li>
          The plant's records still say “treated air”
          <span className="ar">سجلات المصنع ما زالت تقول «هواء معالج»</span>
        </li>
      </ul>
    </div>
  )
}

function HomesNote() {
  return (
    <div className="widget risk" data-avoid style={{ width: 320 }}>
      <div className="risk-head">
        <div>
          <b>The neighbours are exposed too</b>
          <span className="ar">الجيران معرّضون أيضًا</span>
        </div>
      </div>
      <ul className="risk-list">
        <li>
          Calm, stable air keeps the plume low over the homes
          <span className="ar">الهواء الساكن يُبقي العمود منخفضًا فوق البيوت</span>
        </li>
        <li>
          Children and the elderly are the most sensitive
          <span className="ar">الأطفال وكبار السن الأكثر تأثرًا</span>
        </li>
      </ul>
    </div>
  )
}

function PermitCard() {
  return (
    <div className="widget sc-permit" data-avoid style={{ width: 350 }}>
      <h4>
        <span>Environmental permit</span>
        <span className="ar">تصريح بيئي</span>
      </h4>
      <dl>
        <dt>Issued by · الجهة</dt>
        <dd>
          National Center for Environmental Compliance (NCEC)
          <span className="ar">المركز الوطني للرقابة على الالتزام البيئي</span>
        </dd>
        <dt>Stack VOC limit · حد VOC في المدخنة</dt>
        <dd>
          <b>20 mg/m³</b> <span className="illus-tag">illustrative · توضيحي</span>
        </dd>
        <dt>Proof of compliance · إثبات الالتزام</dt>
        <dd>
          Periodic stack test by an accredited lab
          <span className="ar">اختبار دوري للمدخنة بمختبر معتمد</span>
        </dd>
      </dl>
    </div>
  )
}

function StackTestCard() {
  const t = useStepClock(true, 8)
  const done = t > 2.2
  return (
    <div className="widget sc-test" data-avoid style={{ width: 330 }}>
      <h4>
        <span>Stack test report</span>
        <span className="ar">تقرير اختبار المدخنة</span>
      </h4>
      <div className="sc-test-row">
        <span>Duration · المدة</span>
        <b>≈ 1 hour · ساعة تقريبًا</b>
      </div>
      <div className="sc-test-row">
        <span>Measures · يقيس</span>
        <b>Total VOC (FID) · مجموع VOC</b>
      </div>
      <div className="sc-test-row">
        <span>Result · النتيجة</span>
        <b>{done ? '11 mg/m³' : '…'}</b>
      </div>
      <div className="sc-test-row">
        <span>Limit · الحد</span>
        <b>20 mg/m³</b>
      </div>
      <div className={'sc-pass' + (done ? ' on' : '')}>✓ PASS · ناجح</div>
      <small className="sc-fine">
        One hour on one day. Benzene is not reported on its own.
        <span className="ar">ساعة واحدة في يوم واحد، والبنزين لا يظهر وحده.</span>
      </small>
    </div>
  )
}

/** Cards that sit in the left column (rendered inside SideNotes). */
export function ScenarioNotes({ step }: { step: number }) {
  if (!NEW_STORY) return null
  return (
    <>
      {step === S.overview && <SiteCard />}
      {IS_A && step === S.yard && <YardRisk />}
      {IS_A && step === S.village && <HomesNote />}
      {IS_B && step === S.permit && <PermitCard />}
      {IS_B && step === S.stackTest && <StackTestCard />}
    </>
  )
}

/* ------------------------------------------------------------------ B: one snapshot vs every 5 minutes --- */

const DAYS = 90
const TEST_DAY = 18
const ROLL_DAY = 62
const PTS = 900

function series() {
  let seed = 11
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5
  const b0 = data.readings.carbon_P0.benzene
  const b1 = data.readings.carbon_P1.benzene
  return Array.from({ length: PTS }, (_, i) => {
    const d = (i / (PTS - 1)) * DAYS
    const day = Math.sin(d * Math.PI * 2) * 4
    const p0 = b0 + day + rnd() * 9
    const ramp = 1 / (1 + Math.exp(-(d - (ROLL_DAY + 1.5)) / 0.7))
    const p1 = Math.max(0.5, 2.5 + rnd() * 2.2 + ramp * (b1 - 2.5 + rnd() * 10))
    return { d, p0, p1 }
  })
}

export function ComparePanel() {
  const step = useStore((s) => s.step)
  const on = IS_B && step === S.compare
  const t = useStepClock(on, 12)
  const pts = useMemo(series, [])
  if (!on) return null
  const W = 1000
  const H = 470
  const pad = { l: 56, r: 16, t: 34, b: 30 }
  const topH = 280
  const strip = { y0: pad.t + topH + 46, h: 90 }
  const X = (d: number) => pad.l + (d / DAYS) * (W - pad.l - pad.r)
  const Y = (v: number) => pad.t + topH - (v / 110) * topH
  const reveal = Math.min(1, Math.max(0.05, (t - 0.4) / 4.2))
  const upto = Math.floor(reveal * PTS)
  const path = (k: 'p0' | 'p1') => pts.slice(0, upto).map((p, i) => (i ? 'L' : 'M') + X(p.d).toFixed(1) + ',' + Y(p[k]).toFixed(1)).join('')
  const caught = reveal * DAYS > ROLL_DAY + 2.2
  const SY = (v: number) => strip.y0 + strip.h - (v / 30) * strip.h
  return (
    <div className="big-panel sc-compare" data-avoid>
      <div className="bp-head">
        <span className="en">One stack test vs MISBAR every 5 minutes</span>
        <span className="ar">اختبار مدخنة واحد مقابل مِسبار كل 5 دقائق</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" style={{ direction: 'ltr' }}>
        {/* roll-up band */}
        {caught && <rect x={X(ROLL_DAY + 1)} y={pad.t} width={X(DAYS) - X(ROLL_DAY + 1)} height={topH} fill="#B23A2F" opacity={0.1} />}
        {[0, 25, 50, 75, 100].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={Y(v)} y2={Y(v)} stroke="#E2DACB" />
            <text x={pad.l - 8} y={Y(v) + 4} fontSize="12" fill="#5d6b74" textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        <text x={pad.l} y={pad.t - 12} fontSize="13" fill="#0E2A3B" fontWeight="700">
          MISBAR · benzene, ppb · every 5 minutes (25,920 cycles in 90 days)
        </text>
        <path d={path('p0')} fill="none" stroke="#2A7369" strokeWidth="1.3" opacity={0.9} />
        <path d={path('p1')} fill="none" stroke={COLORS.benzene} strokeWidth="1.6" />
        {/* lab test day */}
        <line x1={X(TEST_DAY)} x2={X(TEST_DAY)} y1={pad.t} y2={strip.y0 + strip.h} stroke="#14415a" strokeDasharray="5 4" />
        <text x={X(TEST_DAY) + 6} y={pad.t + 14} fontSize="12.5" fill="#14415a" fontWeight="700">
          Stack test day
        </text>
        {caught && (
          <g>
            <circle cx={X(ROLL_DAY + 2)} cy={Y(92)} r="9" fill="#B23A2F" />
            <text x={X(ROLL_DAY + 2) - 12} y={Y(100) - 6} fontSize="13" fill="#B23A2F" fontWeight="700" textAnchor="end">
              Red alert in 15 min (3 cycles) · إنذار أحمر خلال 15 دقيقة
            </text>
          </g>
        )}
        {/* bottom strip: what the lab test sees */}
        <text x={pad.l} y={strip.y0 - 12} fontSize="13" fill="#0E2A3B" fontWeight="700">
          Stack test · total VOC, mg/m³ · one hour
        </text>
        <rect x={pad.l} y={strip.y0} width={W - pad.l - pad.r} height={strip.h} fill="#f3efe6" stroke="#E2DACB" />
        <line x1={pad.l} x2={W - pad.r} y1={SY(20)} y2={SY(20)} stroke="#B23A2F" strokeDasharray="6 4" />
        <text x={W - pad.r - 4} y={SY(20) - 5} fontSize="12" fill="#B23A2F" textAnchor="end">
          permit limit 20 (illustrative)
        </text>
        <circle cx={X(TEST_DAY)} cy={SY(11)} r="8" fill="#2a7369" />
        <text x={X(TEST_DAY) + 12} y={SY(11) + 4} fontSize="12.5" fill="#2a7369" fontWeight="700">
          11 ✓ pass
        </text>
        <text x={X(55)} y={SY(8)} fontSize="12.5" fill="#5d6b74" textAnchor="middle">
          no measurements between tests · لا قياس بين الاختبارين
        </text>
        {[0, 15, 30, 45, 60, 75, 90].map((d) => (
          <text key={d} x={X(d)} y={H - 8} fontSize="12" fill="#5d6b74" textAnchor="middle">
            day {d}
          </text>
        ))}
      </svg>
      <div className="bp-note">
        <span>
          <span className="swatch" style={{ background: '#2A7369' }} /> before the filter (P0) &nbsp; <span className="swatch" style={{ background: COLORS.benzene }} /> after the filter (P1) · simulated values
        </span>
        <span className="ar">قبل الفلتر (P0) · بعد الفلتر (P1) · قيم محاكاة</span>
      </div>
    </div>
  )
}
