import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { data } from '../data/steps'
import { useStore } from '../state/store'
import { S, smooth } from '../scene/anim'
import { overlay } from '../scene/overlayRegistry'
import { useStepClock } from './useStepClock'

export const GASES = [
  { key: 'benzene', en: 'Benzene', ar: 'بنزين', color: '#E5484D' },
  { key: 'toluene', en: 'Toluene', ar: 'تولوين', color: '#2F7DE1' },
  { key: 'ethylbenzene', en: 'Ethylbenzene', ar: 'إيثيل بنزين', color: '#B565D9' },
  { key: 'm_xylene', en: 'm-Xylene', ar: 'ميتا-زايلين', color: '#3FAE5A' },
  { key: 'o_xylene', en: 'o-Xylene', ar: 'أورثو-زايلين', color: '#333333' },
  { key: 'p_xylene', en: 'p-Xylene', ar: 'بارا-زايلين', color: '#E0A030' },
] as const

const NU0 = 3039.25
const NU1 = 3040.5

/* Smooth made-up absorbance shapes (illustrative only): [centre, half-width, height] Lorentzians + offset. */
const SHAPES: { peaks: [number, number, number][]; base: number }[] = [
  { peaks: [[3039.62, 0.035, 0.55], [3040.08, 0.06, 0.32], [3039.95, 0.3, 0.12]], base: 0.08 },
  { peaks: [[3039.88, 0.28, 0.42], [3040.3, 0.05, 0.22], [3039.45, 0.07, 0.16]], base: 0.1 },
  { peaks: [[3040.15, 0.35, 0.34], [3039.7, 0.09, 0.12]], base: 0.08 },
  { peaks: [[3039.48, 0.25, 0.3], [3040.0, 0.12, 0.1]], base: 0.07 },
  { peaks: [[3040.33, 0.22, 0.24], [3039.8, 0.18, 0.08]], base: 0.06 },
  { peaks: [[3039.78, 0.24, 0.28], [3040.42, 0.08, 0.1]], base: 0.06 },
]
const N = 140
const NUS = Array.from({ length: N }, (_, i) => NU0 + ((NU1 - NU0) * i) / (N - 1))
const CURVES = SHAPES.map((s) => NUS.map((nu) => s.base + s.peaks.reduce((acc, [c, w, h]) => acc + h / (1 + ((nu - c) / w) ** 2), 0)))
const TOTAL = NUS.map((_, i) => CURVES.reduce((a, c) => a + c[i], 0))
const TOTAL_MAX = Math.max(...TOTAL)

/** Panel that grows out of the computer screen in the scene. */
function GrowPanel({ t, children }: { t: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    const p = overlay.screen('monitor-screen')
    if (el && p) setOrigin({ x: p.x - el.offsetLeft + el.offsetWidth / 2, y: p.y - el.offsetTop })
  }, [])
  const k = 0.06 + 0.94 * smooth(0.15, 1.0, t)
  return (
    <div
      ref={ref}
      className="big-panel"
      data-avoid
      style={{
        transform: `translateX(-50%) scale(${k})`,
        opacity: smooth(0.05, 0.45, t),
        ['--ox' as string]: origin ? `${origin.x}px` : '80%',
        ['--oy' as string]: origin ? `${origin.y}px` : '60%',
      }}
    >
      {children}
    </div>
  )
}

function SpectrumPanel() {
  const t = useStepClock(true, 7)
  const draw = smooth(0.6, 2.0, t)
  const s = smooth(2.4, 4.2, t)
  const sumOn = smooth(3.8, 4.6, t)
  const X0 = 78
  const X1 = 735
  const Y0 = 28
  const Y1 = 350
  const yMax = 1.0 + (TOTAL_MAX * 1.12 - 1.0) * s
  const sx = (i: number) => X0 + ((X1 - X0) * i) / (N - 1)
  const sy = (v: number) => Y1 - ((Y1 - Y0) * v) / yMax

  const cum = useMemo(() => CURVES.map((_, k) => NUS.map((__, i) => CURVES.slice(0, k).reduce((a, c) => a + c[i], 0))), [])
  const paths = CURVES.map((c, k) => {
    const upper = c.map((v, i) => [sx(i), sy(v + s * cum[k][i])] as const)
    const lower = c.map((_, i) => [sx(i), sy(s * cum[k][i])] as const)
    const line = 'M' + upper.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L')
    const area = line + 'L' + [...lower].reverse().map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L') + 'Z'
    return { line, area }
  })
  const total = 'M' + TOTAL.map((v, i) => `${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join('L')
  const ticks = [3039.25, 3039.5, 3039.75, 3040.0, 3040.25, 3040.5]

  return (
    <GrowPanel t={t}>
      <div className="bp-head">
        <span className="en">Absorbance near 3.29 µm — six BTEX fingerprints overlap</span>
        <span className="ar">الامتصاص قرب 3.29 ميكرومتر — تداخل بصمات BTEX الست</span>
      </div>
      <div className="bp-note">
        <span className="illus-tag">illustrative curves · منحنيات توضيحية</span>
        <span>Laser tuned 3039.25–3040.5 cm⁻¹ by a 1 kHz current ramp</span>
      </div>
      <svg viewBox="0 0 1000 400" preserveAspectRatio="xMidYMid meet">
        {/* axes */}
        <line x1={X0} y1={Y1} x2={X1} y2={Y1} stroke="#1E2420" strokeWidth="1.5" />
        <line x1={X0} y1={Y0} x2={X0} y2={Y1} stroke="#1E2420" strokeWidth="1.5" />
        {ticks.map((nu) => {
          const x = X0 + ((X1 - X0) * (nu - NU0)) / (NU1 - NU0)
          return (
            <g key={nu}>
              <line x1={x} y1={Y1} x2={x} y2={Y1 + 6} stroke="#1E2420" />
              <line x1={x} y1={Y0} x2={x} y2={Y1} stroke="#1E2420" opacity="0.07" />
              <text x={x} y={Y1 + 22} fontSize="14" textAnchor="middle" fill="#1E2420">
                {nu.toFixed(2)}
              </text>
            </g>
          )
        })}
        <text x={(X0 + X1) / 2} y={Y1 + 44} fontSize="15" textAnchor="middle" fill="#1E2420">
          Wavenumber (cm⁻¹) · العدد الموجي
        </text>
        <text x={22} y={(Y0 + Y1) / 2} fontSize="15" textAnchor="middle" fill="#1E2420" transform={`rotate(-90 22 ${(Y0 + Y1) / 2})`}>
          Absorbance (a.u.) · الامتصاصية
        </text>
        {/* stacked layers */}
        {paths.map((p, k) => (
          <path key={'a' + k} d={p.area} fill={GASES[k].color} opacity={0.32 * s} />
        ))}
        {paths.map((p, k) => (
          <path
            key={'l' + k}
            d={p.line}
            fill="none"
            stroke={GASES[k].color}
            strokeWidth={2.2}
            pathLength={1}
            strokeDasharray="1 1"
            strokeDashoffset={1 - draw}
          />
        ))}
        <path d={total} fill="none" stroke="#1E2420" strokeWidth={5} opacity={sumOn} strokeLinejoin="round" />
        {/* legend */}
        <g transform="translate(762, 40)">
          {GASES.map((g, k) => (
            <g key={g.key} transform={`translate(0, ${k * 40})`}>
              <rect x={0} y={-9} width={22} height={6} rx={2} fill={g.color} />
              <text x={32} y={-1} fontSize="16" fill="#1E2420" fontWeight={600}>
                {g.en}
              </text>
              <text x={222} y={-1} fontSize="15" fill="#5d665f" textAnchor="end">
                {g.ar}
              </text>
            </g>
          ))}
          <g transform={`translate(0, ${6 * 40 + 8})`} opacity={sumOn}>
            <rect x={0} y={-10} width={22} height={8} rx={2} fill="#1E2420" />
            <text x={32} y={-1} fontSize="16" fill="#1E2420" fontWeight={700}>
              Measured signal
            </text>
            <text x={32} y={21} fontSize="15" fill="#5d665f">
              الإشارة المقاسة (مجموعها)
            </text>
          </g>
        </g>
      </svg>
    </GrowPanel>
  )
}

function DnnPanel() {
  const t = useStepClock(true, 8)
  const layers = [
    { x: 250, n: 8, label: '132' },
    { x: 345, n: 7, label: '64' },
    { x: 440, n: 6, label: '32' },
    { x: 535, n: 5, label: '16' },
  ]
  const outX = 640
  const cy = 190
  const spread = (n: number, gap: number) => Array.from({ length: n }, (_, i) => cy + (i - (n - 1) / 2) * gap)
  const nodeY = layers.map((l) => spread(l.n, 36))
  const outY = spread(6, 44)
  const lit = (k: number) => smooth(0.6 + k * 0.45, 0.85 + k * 0.45, t)
  const barsOn = smooth(3.3, 4.6, t)

  // input mini spectrum
  const inPath =
    'M' +
    TOTAL.filter((_, i) => i % 4 === 0)
      .map((v, i, a) => `${(28 + (150 * i) / (a.length - 1)).toFixed(1)},${(250 - (v / TOTAL_MAX) * 110).toFixed(1)}`)
      .join('L')

  const lod = data.lod_ppb
  const P1 = data.readings.carbon_P1
  const values: Record<string, number | null> = { benzene: P1.benzene, toluene: P1.toluene < lod.toluene ? null : P1.toluene, ethylbenzene: null, m_xylene: null, o_xylene: null, p_xylene: null }
  const BX0 = 712
  const BW = 44
  const BY1 = 330
  const BY0 = 60
  const vmax = 100
  const by = (v: number) => BY1 - ((BY1 - BY0) * v) / vmax

  return (
    <GrowPanel t={t}>
      <div className="bp-head">
        <span className="en">Deep neural network: one signal in, six gases out</span>
        <span className="ar">شبكة عصبية عميقة: إشارة واحدة تدخل، وستة غازات تخرج</span>
      </div>
      <div className="bp-note">
        <span>Hidden layers: 132 · 64 · 32 · 16 nodes (drawn simplified)</span>
        <span dir="rtl">الطبقات المخفية: 132 · 64 · 32 · 16 عقدة (مرسومة بشكل مبسّط)</span>
      </div>
      <svg viewBox="0 0 1000 400" preserveAspectRatio="xMidYMid meet">
        {/* input */}
        <g opacity={0.35 + 0.65 * lit(0)}>
          <rect x={18} y={120} width={170} height={150} rx={12} fill="#ffffff" stroke="#1F4D3A" strokeWidth="1.5" />
          <path d={inPath} fill="none" stroke="#1E2420" strokeWidth="3" />
          <text x={103} y={292} fontSize="15" textAnchor="middle" fill="#1E2420" fontWeight={600}>
            Input: spectrum
          </text>
          <text x={103} y={312} fontSize="14" textAnchor="middle" fill="#5d665f">
            المدخل: الطيف
          </text>
        </g>
        {/* edges */}
        {nodeY[0].map((y, j) => (
          <line key={'in' + j} x1={188} y1={195} x2={layers[0].x} y2={y} stroke="#4F8A6B" strokeWidth="1" opacity={0.12 + 0.45 * lit(0)} />
        ))}
        {layers.map((l, k) => {
          const nx = k < layers.length - 1 ? layers[k + 1].x : outX
          const ny = k < layers.length - 1 ? nodeY[k + 1] : outY
          return nodeY[k].flatMap((y, a) =>
            ny.map((y2, b) => (
              <line key={`${k}-${a}-${b}`} x1={l.x} y1={y} x2={nx} y2={y2} stroke="#4F8A6B" strokeWidth="1" opacity={0.08 + 0.32 * lit(k + 1)} />
            )),
          )
        })}
        {/* nodes */}
        {layers.map((l, k) => (
          <g key={l.x}>
            {nodeY[k].map((y, a) => (
              <circle key={a} cx={l.x} cy={y} r={11} fill={lit(k + 1) > 0.5 ? '#1F4D3A' : '#ffffff'} stroke="#1F4D3A" strokeWidth="2" />
            ))}
            <text x={l.x} y={cy + 172} fontSize="16" textAnchor="middle" fontWeight={700} fill="#1F4D3A">
              {l.label}
            </text>
          </g>
        ))}
        <text x={(layers[0].x + layers[3].x) / 2} y={cy + 196} fontSize="14" textAnchor="middle" fill="#5d665f">
          nodes per hidden layer · عدد العقد في كل طبقة
        </text>
        {GASES.map((g, i) => (
          <g key={g.key}>
            <circle cx={outX} cy={outY[i]} r={12} fill={lit(5) > 0.5 ? g.color : '#ffffff'} stroke={g.color} strokeWidth="2.5" />
            <text x={outX + 20} y={outY[i] + 5} fontSize="13" fill="#1E2420" fontWeight={600} opacity={0.4 + 0.6 * lit(5)}>
              {['B', 'T', 'EB', 'm-X', 'o-X', 'p-X'][i]}
            </text>
          </g>
        ))}
        {/* output bars with dashed LOD lines */}
        <g opacity={barsOn}>
          <line x1={BX0 - 10} y1={BY1} x2={BX0 + 6 * BW + 10} y2={BY1} stroke="#1E2420" />
          {[0, 25, 50, 75, 100].map((v) => (
            <g key={v}>
              <line x1={BX0 - 10} y1={by(v)} x2={BX0 + 6 * BW + 10} y2={by(v)} stroke="#1E2420" opacity="0.08" />
              <text x={BX0 - 14} y={by(v) + 4} fontSize="12" textAnchor="end" fill="#5d665f">
                {v}
              </text>
            </g>
          ))}
          <text x={BX0 - 14} y={BY0 - 16} fontSize="12" textAnchor="start" fill="#5d665f">
            ppb
          </text>
          {GASES.map((g, i) => {
            const x = BX0 + i * BW + 6
            const v = values[g.key]
            const L = lod[g.key]
            const h = v === null ? 0 : (BY1 - by(v)) * smooth(3.5, 4.8, t)
            return (
              <g key={g.key}>
                {v !== null ? (
                  <rect x={x} y={BY1 - h} width={BW - 12} height={h} rx={3} fill={g.color} />
                ) : (
                  <text x={x + (BW - 12) / 2} y={BY1 - 6} fontSize="11" textAnchor="middle" fill="#5d665f">
                    &lt;LOD
                  </text>
                )}
                <line x1={x - 5} y1={by(L)} x2={x + BW - 7} y2={by(L)} stroke="#1E2420" strokeWidth="2" strokeDasharray="5 3" />
                <text x={x + (BW - 12) / 2} y={by(L) - 5} fontSize="11.5" textAnchor="middle" fill="#1E2420" fontWeight={600}>
                  {L}
                </text>
                {v !== null && (
                  <text x={x + (BW - 12) / 2} y={BY1 - h - 6} fontSize="13" textAnchor="middle" fill={g.color} fontWeight={700}>
                    {v}
                  </text>
                )}
                <text x={x + (BW - 12) / 2} y={BY1 + 18} fontSize="12" textAnchor="middle" fill="#1E2420" fontWeight={600}>
                  {['B', 'T', 'EB', 'm-X', 'o-X', 'p-X'][i]}
                </text>
              </g>
            )
          })}
          <text x={BX0 + 3 * BW} y={BY1 + 40} fontSize="12.5" textAnchor="middle" fill="#1E2420">
            Sample P1 (simulated) · dashed = LOD at 10 s
          </text>
          <text x={BX0 + 3 * BW} y={BY1 + 58} fontSize="12.5" textAnchor="middle" fill="#5d665f">
            العينة P1 (محاكاة) · المتقطع = حد الكشف عند 10 ثوانٍ
          </text>
        </g>
      </svg>
    </GrowPanel>
  )
}

export function SensorPanels() {
  const step = useStore((s) => s.step)
  if (step === S.spectrum) return <SpectrumPanel key="spec" />
  if (step === S.dnn) return <DnnPanel key="dnn" />
  return null
}
