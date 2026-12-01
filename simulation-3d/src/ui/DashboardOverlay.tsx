import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { data } from '../data/steps'
import { store, useStore } from '../state/store'
import { S } from '../scene/anim'
import { DASHBOARD_URL } from '../config'
import { useStepClock } from './useStepClock'
import './misbar-app.css'

/*
 * The facility dashboard of the MISBAR web app (static/app.js -> sensorBlock), rebuilt with the
 * app's own stylesheet and wording so the simulation ends inside the real interface.
 * Values are the simulated roll-up scenario from the project documents
 * (benzene 45 -> 90 ppb before/after the carbon filter, toluene removal 98.3 %).
 */

const B0 = data.readings.carbon_P0.benzene
const B1 = data.readings.carbon_P1.benzene
const T0 = data.readings.carbon_P0.toluene
const T1 = data.readings.carbon_P1.toluene
const THR = 8.3
const dB = B1 - B0
const tolRem = ((T0 - T1) / T0) * 100
const ci = dB / (T0 - T1)

type St = 'green' | 'yellow' | 'red' | 'purple'
const ST_LABEL: Record<St, string> = { green: 'أخضر', yellow: 'أصفر · إنذار مبكر', red: 'أحمر', purple: 'بنفسجي · طوارئ' }
// verdict messages, word for word from the app
const MSG: Record<St, string> = {
  green: 'الجهاز يشيل البنزين بشكل سليم.',
  yellow: 'إنذار مبكر: الكربون قريب يتشبع أو البنزين بعد الجهاز بدأ يرتفع.',
  red: 'البنزين بعد الجهاز أعلى من قبله. تم فتح بلاغ عند المنشأة وETMA.',
  purple: 'طوارئ: الجهاز ما يعالج الهواء. طبقوا خطة الطوارئ وبلّغوا المركز الوطني فورًا.',
}

const LOGO = (
  <svg width="30" height="30" viewBox="0 0 240 240" aria-hidden="true">
    <polygon points="120,36 192.7,78 192.7,162 120,204 47.3,162 47.3,78" fill="none" stroke="#F3EFE6" strokeWidth="14" />
    <circle cx="120" cy="120" r="40" fill="none" stroke="#6FC1B3" strokeWidth="12" />
    <line x1="234" y1="120" x2="166" y2="120" stroke="#E9A65C" strokeWidth="12" />
    <circle cx="120" cy="120" r="13" fill="#E9A65C" />
    <path d="M74 120 H58 L50 94 L42 146 L34 120 H6" fill="none" stroke="#E9A65C" strokeWidth="10" />
  </svg>
)

const Badge = ({ st, label }: { st: string; label: string }) => <span className={`b b-${st}`}>{label}</span>

// 48 hourly points: carbon fresh (P1 near zero) until the benzene front reaches the outlet, then roll-up
const N = 48
const hourly = Array.from({ length: N }, (_, i) => {
  const b0 = B0 + Math.sin(i * 1.3) * 3 + Math.cos(i * 0.4) * 2
  const ramp = 1 / (1 + Math.exp(-(i - 40) / 2.2))
  const b1 = 2.5 + Math.sin(i * 0.9) * 0.8 + ramp * (B1 - 2.5)
  const status = b1 - b0 > THR ? (i >= 45 ? 'red' : 'yellow') : 'green'
  return { b0, b1, status }
})

function Chart({ upTo }: { upTo: number }) {
  const W = 760
  const H = 300
  const p = { l: 44, r: 10, t: 10, b: 24 }
  const n = Math.max(2, Math.min(N, upTo))
  const ymax = 100
  const X = (i: number) => p.l + (i / (N - 1)) * (W - p.l - p.r)
  const Y = (v: number) => H - p.b - (v / ymax) * (H - p.t - p.b)
  const col: Record<string, string> = { red: '#B23A2F', yellow: '#d9a400' }
  const line = (k: 'b0' | 'b1') => hourly.slice(0, n).map((h, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(h[k]).toFixed(1)).join('')
  const bw = (W - p.l - p.r) / N
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ direction: 'ltr', width: '100%', height: '100%' }}>
      {hourly.slice(0, n).map((h, i) => (col[h.status] ? <rect key={i} x={X(i) - bw / 2} y={p.t} width={bw + 1} height={H - p.t - p.b} fill={col[h.status]} opacity={0.12} /> : null))}
      {[0, 0.25, 0.5, 0.75, 1].map((f) => (
        <g key={f}>
          <line x1={p.l} x2={W - p.r} y1={Y(ymax * f)} y2={Y(ymax * f)} stroke="#E2DACB" />
          <text x={p.l - 6} y={Y(ymax * f) + 4} fontSize="11" fill="#5d6b74" textAnchor="end">
            {Math.round(ymax * f)}
          </text>
        </g>
      ))}
      {[0, 8, 16, 24, 32, 40].map((i) => (
        <text key={i} x={X(i)} y={H - 6} fontSize="11" fill="#5d6b74" textAnchor="middle">
          {['11-21 00', '11-21 08', '11-21 16', '11-22 00', '11-22 08', '11-22 16'][i / 8]}
        </text>
      ))}
      <path d={line('b0')} fill="none" stroke="#2A7369" strokeWidth="2" />
      <path d={line('b1')} fill="none" stroke="#D9822B" strokeWidth="2.4" />
    </svg>
  )
}

export function DashboardOverlay() {
  const step = useStore((s) => s.step)
  const on = step === S.dashboard
  const t = useStepClock(on, 20)
  const [note, setNote] = useState(false)
  const [zoom, setZoom] = useState(1)
  const box = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  // scale the app page so all of it fits the free area (it is laid out for a full browser window)
  useLayoutEffect(() => {
    if (!on) return
    const fit = () => {
      const b = box.current
      const c = inner.current
      if (!b || !c) return
      const natural = c.getBoundingClientRect().height / zoom
      const z = Math.max(0.5, Math.min(1, b.clientHeight / natural))
      if (Math.abs(z - zoom) > 0.01) setZoom(z)
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  })
  useEffect(() => undefined, [])
  if (!on) return null

  // the latest cycles arrive one by one: green -> yellow -> red (3 cycles in a row)
  const st: St = t < 2.2 ? 'green' : t < 4.4 ? 'yellow' : 'red'
  const upTo = st === 'green' ? 39 : st === 'yellow' ? 44 : N
  const run = st === 'green' ? 0 : st === 'yellow' ? 1 : 3
  const last = hourly[upTo - 1]
  const lb0 = st === 'red' ? B0 : last.b0
  const lb1 = st === 'red' ? B1 : last.b1
  const ai = st === 'green' ? { rul: 'أكثر من 4 أيام', p: 0.08 } : st === 'yellow' ? { rul: '≈ 22 ساعة', p: 0.96 } : { rul: 'بدأ الحين', p: 0.99 }

  const open = () => {
    if (DASHBOARD_URL) window.open(DASHBOARD_URL, '_blank', 'noopener')
    else setNote(true)
  }

  return (
    <div className="mb-app full" data-avoid>
      <div className="mb-strip" dir="ltr">
        <span>
          MISBAR web app interface · <b>simulated data</b> · واجهة تطبيق مِسبار ببيانات محاكاة
        </span>
        <button className="mb-back" onClick={() => store.back()}>
          ← 3D · العودة للجولة
        </button>
        <button className="mb-open" onClick={open}>
          Open MISBAR Dashboard
          <small>افتح لوحة مِسبار</small>
        </button>
      </div>
      {note && (
        <div className="mb-note" dir="ltr" onClick={() => setNote(false)}>
          No live app address is set. Start the MISBAR app (run_windows.bat → http://127.0.0.1:8000) and set <code>DASHBOARD_URL</code> in{' '}
          <code>src/config.ts</code>. · لم يُضبط عنوان التطبيق بعد.
        </div>
      )}
      <div className="mb-scroll" ref={box}>
        <div className="mbx" dir="rtl" lang="ar" style={{ zoom }} ref={inner}>
          <div className="top">
            <span className="brand">
              {LOGO}
              <span>
                مِسبار<small>نظام التحقق من أجهزة معالجة الهواء</small>
              </span>
            </span>
            <span className="sim">بيانات محاكاة</span>
            <span className="sp" />
            <span className="who">
              مهندسة البيئة (أ) · مهندس بيئة
              <br />
              مصنع دهانات (أ) — منشأة تجريبية (F-0001)
            </span>
            <button className="iconbtn" title="التنبيهات">
              🔔{st !== 'green' && <span className="dot">{st === 'red' ? 2 : 1}</span>}
            </button>
            <button className="iconbtn">كلمة المرور</button>
            <button className="iconbtn">خروج</button>
          </div>
          <div className="shell">
            <nav className="side">
              {['لوحة المنشأة', 'البلاغات', 'بيانات المنشأة', 'التقارير', 'التنبيهات'].map((x, i) => (
                <a key={x} className={i === 0 ? 'on' : ''}>
                  {x}
                </a>
              ))}
            </nav>
            <main className="main">
              <h1>لوحة المنشأة: مصنع دهانات (أ) — منشأة تجريبية</h1>

              {st === 'red' && (
                <div className="card mb-cases" style={{ border: '2px solid var(--red)', marginBottom: 14 }}>
                  <h2>بلاغات مفتوحة</h2>
                  <table>
                    <tbody>
                      <tr>
                        <th>الرقم</th>
                        <th>المستوى</th>
                        <th>الحالة</th>
                        <th>الملخص</th>
                        <th>وصل إلى</th>
                      </tr>
                      <tr>
                        <td className="mono">C-0001</td>
                        <td>
                          <Badge st="red" label="أحمر" />
                        </td>
                        <td>
                          <Badge st="open" label="مفتوح" />
                        </td>
                        <td>البنزين بعد الفلتر أعلى من قبله 3 دورات متتالية (+{dB} ppb)</td>
                        <td>مهندسة البيئة، مسؤول السلامة، منسق ETMA</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
              <div className="card" style={{ marginBottom: 14 }}>
                <div className="row">
                  <h2 style={{ margin: 0 }}>الجهاز MSB-001</h2>
                  <span className="sub" style={{ margin: 0 }}>
                    يراقب: فلتر الكربون بعد خط التعبئة (حاوية كربون نشط)
                  </span>
                  <span className="right sub" style={{ margin: 0 }}>
                    آخر قراءة: 2026-11-22 23:55 · التخفيف 1:200
                  </span>
                </div>
                <div className={`verdict v-${st}`} style={{ marginTop: 10 }} key={st}>
                  <Badge st={st} label={ST_LABEL[st]} />
                  <span className="big">{MSG[st]}</span>
                  <span className="right">
                    <button className="btn sec">بدء تبديل الكربون</button>
                  </span>
                </div>
                <div className="grid gmain">
                  <div>
                    <div className="legend">
                      <span style={{ ['--c' as string]: '#2A7369' }}>بنزين قبل الجهاز (P0)</span>
                      <span style={{ ['--c' as string]: '#D9822B' }}>بنزين بعد الجهاز (P1)</span>
                      <span style={{ ['--c' as string]: '#B23A2F' }}>ساعات الأحمر</span>
                      <span style={{ ['--c' as string]: '#d9a400' }}>ساعات الأصفر</span>
                    </div>
                    <div className="fig">
                      <Chart upTo={upTo} />
                    </div>
                    <p className="sub" style={{ fontSize: 13 }}>
                      متوسط كل ساعة، جزء بالمليار عند الحساس. قيمة المدخنة = القيمة × 200.
                    </p>
                  </div>
                  <div className="grid" style={{ alignContent: 'start' }}>
                    <div className="card" style={{ border: '2px solid var(--org)' }}>
                      <h3>الذكاء الاصطناعي</h3>
                      <div className="kpi">
                        <div className="v">{ai.rul}</div>
                        <div className="l">متبقي تقريبًا قبل roll-up</div>
                      </div>
                      <div style={{ marginTop: 8 }} className="l">
                        احتمال الأحمر خلال 24 ساعة: <b>{Math.round(ai.p * 100)}%</b> (الحد 27%)
                      </div>
                      <div className="meter">
                        <i style={{ width: `${ai.p * 100}%` }} />
                      </div>
                    </div>
                    <div className="card">
                      <h3>خطوات التحليل لآخر دورة</h3>
                      <div className="steps">
                        <div className="step">
                          <div>
                            <b>الجودة</b>
                            <small>القراءة صالحة</small>
                          </div>
                          <Badge st="green" label="صالحة" />
                        </div>
                        <div className="step">
                          <div>
                            <b>المقارنة</b>
                            <small>
                              بعد − قبل = {(lb1 - lb0).toFixed(1)} ppb (الحد {THR})
                            </small>
                          </div>
                          <Badge st={lb1 - lb0 > THR ? 'red' : 'green'} label={lb1 - lb0 > THR ? 'أعلى' : 'طبيعي'} />
                        </div>
                        <div className="step">
                          <div>
                            <b>التفسير</b>
                            <small>
                              إزالة التولوين {tolRem.toFixed(1)}% · مؤشر التحول {st === 'green' ? '—' : ci.toFixed(3)}
                            </small>
                          </div>
                          <Badge st={st === 'green' ? 'green' : 'yellow'} label={st === 'green' ? 'لا' : 'تحول'} />
                        </div>
                        <div className="step">
                          <div>
                            <b>التكرار</b>
                            <small>{run} من 3 دورات متتالية فوق الحد</small>
                          </div>
                          <Badge st={st} label={ST_LABEL[st]} />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="grid g4" style={{ marginTop: 12 }}>
                  <div className="card kpi">
                    <div className="v">{lb0.toFixed(1)}</div>
                    <div className="l">بنزين قبل (ppb)</div>
                  </div>
                  <div className="card kpi">
                    <div className="v" style={{ color: lb1 > lb0 ? 'var(--red)' : undefined }}>
                      {lb1.toFixed(1)}
                    </div>
                    <div className="l">بنزين بعد (ppb)</div>
                  </div>
                  <div className="card kpi">
                    <div className="v" dir="ltr" style={{ textAlign: 'right' }}>{st === 'green' ? '94%' : st === 'yellow' ? '53%' : `${Math.round(((B0 - B1) / B0) * 100)}%`}</div>
                    <div className="l">إزالة البنزين آخر 24 ساعة</div>
                  </div>
                  <div className="card kpi">
                    <div className="v">{tolRem.toFixed(1)}%</div>
                    <div className="l">إزالة التولوين (اللي يشوفه اختبار المجموع)</div>
                  </div>
                </div>
              </div>
            </main>
          </div>
        </div>
      </div>
    </div>
  )
}
