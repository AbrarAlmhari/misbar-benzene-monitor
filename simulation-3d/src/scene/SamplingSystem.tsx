import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  Vector3,
} from 'three'
import { B, C, Tube, type V3 } from './prims'
import { COLORS, glow, M } from './materials'
import { textPlate } from './textures'
import { Label } from './Labels'
import { S } from './anim'
import { store, stepTime } from '../state/store'

/*
 * The sampling system, kept deliberately simple and readable:
 *   duct window -> probe -> sample pump -> its own colour-coded line -> selector valve -> one line into the sensor.
 * P0 samples the air before the activated-carbon filter, P1 the air after it.
 */

const DUCT_Y = 2
const HALF = 0.45
export const WIN = 0.7 // half-length of the see-through duct window
const UNIT_Z = 1.35

export const VALVE_PERIOD = 2.4
/** Which point the selector valve sends to the sensor (0 = P0, 1 = P1). */
export function activePoint(t: number, step = store.get().step) {
  if (step === S.p0) return 0
  if (step === S.p1) return 1
  return Math.floor(t / VALVE_PERIOD) % 2
}

type Point = {
  name: 'P0' | 'P1'
  x: number
  color: string
  en: string
  ar: string
  /** share of toluene / benzene / clean air in the duct at this point (roll-up scenario) */
  mix: [number, number, number]
  route: V3[]
}

const VALVE: V3 = [12.3, 0, -11.6]

export const POINTS: Point[] = [
  {
    name: 'P0',
    x: 8,
    color: '#1FA394',
    en: 'before filter',
    ar: 'قبل الفلتر',
    mix: [0.55, 0.3, 0.15],
    route: [
      [8, 0.92, UNIT_Z],
      [8, 0.55, UNIT_Z],
      [8, 0.42, 0.7],
      [8, 0.42, -4],
      [8, 0.42, -8.6],
      [8.7, 0.42, -10.1],
      [10.6, 0.42, -10.9],
      [11.55, 0.48, -11.5],
      [11.93, 0.5, -11.6],
    ],
  },
  {
    name: 'P1',
    x: 20,
    color: '#E8892A',
    en: 'after filter',
    ar: 'بعد الفلتر',
    mix: [0.04, 0.46, 0.5],
    route: [
      [20, 0.92, UNIT_Z],
      [20, 0.55, UNIT_Z],
      [20, 0.42, 0.7],
      [20, 0.42, -4],
      [20, 0.42, -8.6],
      [19.3, 0.42, -10.1],
      [16.5, 0.42, -10.6],
      [13.6, 0.42, -10.8],
      [13.05, 0.48, -11.5],
      [12.67, 0.5, -11.6],
    ],
  },
]

/** Valve -> through the shelter wall -> sensor cabinet. */
const OUT_ROUTE: V3[] = [
  [12.3, 0.95, -11.84],
  [12.3, 0.95, -12.15],
  [12.5, 0.4, -12.55],
  [12.6, 0.35, -13.6],
  [12.6, 0.35, -14.6],
  [12.85, 0.62, -15.02],
  [13.08, 0.86, -15.15],
]

const FLOW_STEPS = [S.p0, S.p1, S.sampling, S.sensorOverview, S.cavity, S.gateway, S.system]
const SHOW_GAS_STEPS = [S.p0, S.p1, S.sampling, S.system]

const GAS = [new Color(COLORS.toluene), new Color(COLORS.benzene), new Color(COLORS.clean)]
const pickGas = (mix: [number, number, number], r: number) => (r < mix[0] ? 0 : r < mix[0] + mix[1] ? 1 : 2)

const glass = new MeshPhysicalMaterial({ color: '#d9eef6', roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false, side: DoubleSide })

/* ------------------------------------------------------- see-through window --- */

function DuctWindow({ p }: { p: Point }) {
  const gas = useRef<InstancedMesh>(null)
  const suck = useRef<InstancedMesh>(null)
  const N = 70
  const NS = 14
  const sim = useMemo(() => {
    const off = Float32Array.from({ length: N }, () => Math.random())
    const y = Float32Array.from({ length: N }, () => (Math.random() - 0.5) * 0.72)
    const z = Float32Array.from({ length: N }, () => (Math.random() - 0.5) * 0.72)
    const sOff = Float32Array.from({ length: NS }, (_, i) => i / NS)
    const sy = Float32Array.from({ length: NS }, () => (Math.random() - 0.5) * 0.6)
    const sz = Float32Array.from({ length: NS }, () => (Math.random() - 0.5) * 0.6)
    return { off, y, z, sOff, sy, sz }
  }, [])
  const mat = useMemo(() => new MeshBasicMaterial({ toneMapped: false }), [])
  const dummy = useMemo(() => new Object3D(), [])
  const colored = useRef(false)
  useFrame(() => {
    const on = SHOW_GAS_STEPS.includes(store.get().step)
    if (gas.current) gas.current.visible = on
    if (suck.current) suck.current.visible = on
    if (!on || !gas.current || !suck.current) return
    if (!colored.current) {
      for (let i = 0; i < N; i++) gas.current.setColorAt(i, GAS[pickGas(p.mix, (i * 0.618) % 1)])
      for (let i = 0; i < NS; i++) suck.current.setColorAt(i, GAS[pickGas(p.mix, (i * 0.37 + 0.1) % 1)])
      gas.current.instanceColor!.needsUpdate = true
      suck.current.instanceColor!.needsUpdate = true
      colored.current = true
    }
    const t = performance.now() / 1000
    // gas flowing along the duct (+x)
    for (let i = 0; i < N; i++) {
      const u = (sim.off[i] + t * 0.45) % 1
      dummy.position.set(p.x - WIN + u * 2 * WIN, DUCT_Y + sim.y[i], sim.z[i])
      dummy.scale.setScalar(Math.min(1, u * 8, (1 - u) * 8))
      dummy.updateMatrix()
      gas.current.setMatrixAt(i, dummy.matrix)
    }
    gas.current.instanceMatrix.needsUpdate = true
    // part of the stream bends into the probe tip
    const tip = new Vector3(p.x - 0.2, DUCT_Y, 0)
    for (let i = 0; i < NS; i++) {
      const u = (sim.sOff[i] + t * 0.7) % 1
      const k = u * u
      dummy.position.set(p.x - WIN + 0.05 + (tip.x - (p.x - WIN + 0.05)) * u, DUCT_Y + sim.sy[i] * (1 - k), sim.sz[i] * (1 - k))
      dummy.scale.setScalar(Math.min(1, u * 6, (1 - u) * 10) * 1.25)
      dummy.updateMatrix()
      suck.current.setMatrixAt(i, dummy.matrix)
    }
    suck.current.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <mesh position={[p.x, DUCT_Y, 0]} material={glass}>
        <boxGeometry args={[WIN * 2, HALF * 2, HALF * 2]} />
      </mesh>
      {/* frame: four edge rails + end rings */}
      {[
        [HALF, HALF],
        [HALF, -HALF],
        [-HALF, HALF],
        [-HALF, -HALF],
      ].map(([y, z], i) => (
        <B key={i} p={[p.x, DUCT_Y + y, z]} s={[WIN * 2, 0.05, 0.05]} m={M.stainlessDark} cast={false} />
      ))}
      {[-1, 1].map((sd) => (
        <group key={sd} position={[p.x + sd * WIN, DUCT_Y, 0]}>
          <B p={[0, HALF + 0.02, 0]} s={[0.07, 0.06, 1.0]} m={M.stainlessDark} />
          <B p={[0, -HALF - 0.02, 0]} s={[0.07, 0.06, 1.0]} m={M.stainlessDark} />
          <B p={[0, 0, HALF + 0.02]} s={[0.07, 1.0, 0.06]} m={M.stainlessDark} />
          <B p={[0, 0, -HALF - 0.02]} s={[0.07, 1.0, 0.06]} m={M.stainlessDark} />
        </group>
      ))}
      <instancedMesh ref={gas} args={[undefined, mat, N]} frustumCulled={false}>
        <sphereGeometry args={[0.024, 8, 6]} />
      </instancedMesh>
      <instancedMesh ref={suck} args={[undefined, mat, NS]} frustumCulled={false}>
        <sphereGeometry args={[0.024, 8, 6]} />
      </instancedMesh>
    </group>
  )
}

/* ------------------------------------------------------- probe + pump --- */

function SamplingStation({ p }: { p: Point }) {
  const fan = useRef<Group>(null)
  const led = useRef<Mesh>(null)
  const band = useMemo(() => new MeshStandardMaterial({ color: p.color, roughness: 0.5 }), [p.color])
  const plate = useMemo(
    () =>
      new MeshStandardMaterial({
        map: textPlate(`unit-${p.name}`, 640, 150, [{ text: `${p.name} · SAMPLE PUMP`, size: 66, weight: 800, color: '#ffffff' }], { bg: p.color, radius: 10 }),
      }),
    [p.name, p.color],
  )
  const ledOn = useMemo(() => new MeshBasicMaterial({ color: glow('#3dff7a', 2.4), toneMapped: false }), [])
  useFrame((_, dt) => {
    if (fan.current) fan.current.rotation.z -= dt * 14
    void led
  })
  const probe: V3[] = [
    [p.x - 0.2, DUCT_Y, 0],
    [p.x - 0.06, DUCT_Y, 0],
    [p.x, DUCT_Y, 0.1],
    [p.x, DUCT_Y, 0.85],
    [p.x, DUCT_Y - 0.14, 1.12],
    [p.x, 1.62, UNIT_Z - 0.04],
  ]
  return (
    <group>
      {/* probe: inlet faces the flow, then out through the duct wall and down into the pump box */}
      <Tube pts={probe} rad={0.028} m={M.stainless} seg={40} cast />
      <mesh position={[p.x - 0.215, DUCT_Y, 0]} rotation={[0, 0, Math.PI / 2]} material={M.black}>
        <cylinderGeometry args={[0.036, 0.03, 0.04, 16]} />
      </mesh>
      <C p={[p.x, DUCT_Y, HALF + 0.015]} rad={0.08} h={0.03} axis="z" seg={20} m={M.stainlessDark} />
      {/* stand */}
      <group position={[p.x, 0, UNIT_Z]}>
        <B p={[0, 0.02, 0]} s={[0.74, 0.04, 0.5]} m={M.placeholderLight} cast={false} />
        {[-0.25, 0.25].map((x) => (
          <B key={x} p={[x, 0.47, -0.05]} s={[0.05, 0.86, 0.05]} m={M.skid} />
        ))}
        {/* enclosure: solid back half, glass front so the pump is visible */}
        <B p={[0, 1.26, -0.09]} s={[0.62, 0.7, 0.18]} m={M.cabinetGrey} />
        <B p={[0, 0.94, 0.09]} s={[0.62, 0.06, 0.18]} m={M.cabinetGrey} />
        <B p={[0, 1.5, 0.09]} s={[0.62, 0.22, 0.18]} m={M.cabinetGrey} />
        {[-0.3, 0.3].map((x) => (
          <B key={x} p={[x, 1.2, 0.09]} s={[0.02, 0.46, 0.18]} m={M.cabinetGrey} />
        ))}
        <B p={[0, 1.62, 0]} s={[0.63, 0.05, 0.37]} m={band} />
        <mesh position={[0, 1.5, 0.182]} material={plate}>
          <planeGeometry args={[0.52, 0.122]} />
        </mesh>
        {/* pump: motor, pump head and a turning fan */}
        <B p={[0, 1.2, 0.0]} s={[0.58, 0.44, 0.01]} m={M.black} cast={false} />
        <C p={[-0.1, 1.17, 0.08]} rad={0.075} h={0.2} axis="x" seg={20} m={M.detectorBlue} />
        <B p={[0.1, 1.17, 0.08]} s={[0.11, 0.16, 0.15]} m={M.stainless} />
        <C p={[0.1, 1.29, 0.08]} rad={0.018} h={0.1} seg={10} m={M.tubeSteel} />
        <group ref={fan} position={[-0.22, 1.17, 0.08]} rotation={[0, Math.PI / 2, 0]}>
          {[0, 1, 2].map((k) => (
            <B key={k} r={[0, 0, (k * Math.PI * 2) / 3]} p={[0, 0, 0]} s={[0.13, 0.03, 0.008]} m={band} cast={false} />
          ))}
        </group>
        <mesh position={[0, 1.2, 0.178]} material={glass}>
          <planeGeometry args={[0.58, 0.46]} />
        </mesh>
        <mesh ref={led} position={[0.25, 1.0, 0.18]} material={ledOn}>
          <sphereGeometry args={[0.018, 10, 8]} />
        </mesh>
      </group>
    </group>
  )
}

/* ------------------------------------------------------- lines + beads --- */

function useCurve(pts: V3[]) {
  return useMemo(() => new CatmullRomCurve3(pts.map((q) => new Vector3(...q)), false, 'centripetal'), [pts])
}

function Beads({ pts, color, speed = 1.7, size = 0.05, colorFn }: { pts: V3[]; color: string; speed?: number; size?: number; colorFn?: () => string }) {
  const curve = useCurve(pts)
  const len = useMemo(() => curve.getLength(), [curve])
  const n = Math.max(4, Math.round(len / 0.9))
  const refs = useRef<(Mesh | null)[]>([])
  const mat = useMemo(() => new MeshBasicMaterial({ color: glow(color, 1.8), toneMapped: false }), [color])
  const tmp = useMemo(() => new Color(), [])
  useFrame(() => {
    const step = store.get().step
    const on = FLOW_STEPS.includes(step)
    const t = performance.now() / 1000
    if (colorFn) mat.color.copy(tmp.set(colorFn()).multiplyScalar(1.8))
    refs.current.forEach((m, i) => {
      if (!m) return
      m.visible = on
      if (!on) return
      const u = ((t * speed) / len + i / n) % 1
      m.position.copy(curve.getPointAt(u))
    })
  })
  return (
    <group>
      {Array.from({ length: n }, (_, i) => (
        <mesh
          key={i}
          ref={(m) => {
            refs.current[i] = m
          }}
          material={mat}
          visible={false}
        >
          <sphereGeometry args={[size, 10, 8]} />
        </mesh>
      ))}
    </group>
  )
}

function LineSupports({ pts }: { pts: V3[] }) {
  const curve = useCurve(pts)
  const posts = useMemo(() => {
    const out: V3[] = []
    const len = curve.getLength()
    for (let d = 1.2; d < len - 1.2; d += 2.4) {
      const q = curve.getPointAt(d / len)
      if (q.y < 0.6) out.push([q.x, q.y, q.z])
    }
    return out
  }, [curve])
  return (
    <group>
      {posts.map((q, i) => (
        <group key={i} position={[q[0], 0, q[2]]}>
          <B p={[0, (q[1] - 0.04) / 2, 0]} s={[0.04, q[1] - 0.04, 0.04]} m={M.stainlessDark} cast={false} />
          <B p={[0, 0.015, 0]} s={[0.18, 0.03, 0.18]} m={M.placeholderLight} cast={false} />
        </group>
      ))}
    </group>
  )
}

function SampleLine({ p }: { p: Point }) {
  const jacket = useMemo(() => new MeshStandardMaterial({ color: p.color, roughness: 0.55 }), [p.color])
  return (
    <group>
      <Tube pts={p.route} rad={0.032} m={jacket} seg={180} />
      <LineSupports pts={p.route} />
      <Beads pts={p.route} color={p.color} />
    </group>
  )
}

/* ------------------------------------------------------- selector valve --- */

function SelectorValve() {
  const pointer = useRef<Group>(null)
  const leds = useRef<(Mesh | null)[]>([])
  const face = useMemo(
    () =>
      new MeshStandardMaterial({
        map: textPlate(
          'valve-face-2',
          512,
          420,
          [
            { text: 'SELECTOR VALVE', size: 50, weight: 800, color: '#ffffff' },
            { text: 'dilution 1:200 · purge', size: 34, weight: 500, color: '#b9c6d3' },
            { text: ' ', size: 60 },
            { text: 'P0              P1', size: 56, weight: 800, color: '#ffffff' },
          ],
          { bg: '#0E2A3B', radius: 14 },
        ),
      }),
    [],
  )
  const off = useMemo(() => new MeshStandardMaterial({ color: '#1d2a33' }), [])
  const on = useMemo(() => POINTS.map((p) => new MeshBasicMaterial({ color: glow(p.color, 2.6), toneMapped: false })), [])
  useFrame(() => {
    const a = activePoint(stepTime())
    leds.current.forEach((m, i) => m && (m.material = i === a ? on[i] : off))
    if (pointer.current) {
      const target = a === 0 ? 0.7 : -0.7
      pointer.current.rotation.z += (target - pointer.current.rotation.z) * 0.15
    }
  })
  return (
    <group position={VALVE}>
      <B p={[0, 0.06, 0]} s={[0.86, 0.12, 0.56]} m={M.placeholderLight} cast={false} />
      <B p={[0, 0.66, 0]} s={[0.7, 1.08, 0.45]} m={M.cabinetGrey} />
      <mesh position={[0, 0.8, 0.227]} material={face}>
        <planeGeometry args={[0.6, 0.49]} />
      </mesh>
      {[-0.17, 0.17].map((x, i) => (
        <mesh
          key={x}
          ref={(m) => {
            leds.current[i] = m
          }}
          position={[x, 0.6, 0.235]}
          material={off}
        >
          <sphereGeometry args={[0.032, 12, 8]} />
        </mesh>
      ))}
      {/* rotary pointer shows which line goes to the sensor */}
      <C p={[0, 0.66, 0.235]} rad={0.05} h={0.02} axis="z" seg={20} m={M.black} />
      <group ref={pointer} position={[0, 0.66, 0.25]}>
        <B p={[0, 0.06, 0]} s={[0.025, 0.12, 0.012]} m={M.safetyYellow} cast={false} />
      </group>
      {/* inlet stubs */}
      <C p={[-0.38, 0.5, 0]} rad={0.04} h={0.06} axis="x" seg={14} m={M.stainlessDark} />
      <C p={[0.38, 0.5, 0]} rad={0.04} h={0.06} axis="x" seg={14} m={M.stainlessDark} />
    </group>
  )
}

/* ------------------------------------------------------- everything --- */

export function SamplingSystem() {
  const outJacket = useMemo(() => new MeshStandardMaterial({ color: '#8a97a3', roughness: 0.5 }), [])
  const activeColor = () => POINTS[activePoint(stepTime())].color
  return (
    <group>
      {POINTS.map((p) => (
        <group key={p.name}>
          <DuctWindow p={p} />
          <SamplingStation p={p} />
          <SampleLine p={p} />
        </group>
      ))}
      <SelectorValve />
      <Tube pts={OUT_ROUTE} rad={0.032} m={outJacket} seg={80} />
      <Beads pts={OUT_ROUTE} color="#ffffff" colorFn={activeColor} speed={1.2} size={0.045} />

      {/* close-up labels */}
      {POINTS.map((p) => {
        const st = p.name === 'P0' ? S.p0 : S.p1
        return (
          <group key={p.name}>
            <Label id={`sp-probe-${p.name}`} position={[p.x - 0.2, DUCT_Y + 0.06, 0]} steps={[st]} text="Probe: air is drawn in here" sub="المسبار: هنا يُسحب الهواء" prefer={[-90, -80]} priority={7} />
            <Label id={`sp-pump-${p.name}`} position={[p.x + 0.31, 1.45, UNIT_Z + 0.1]} steps={[st]} text="Sample pump" sub="مضخة سحب العينة" prefer={[110, -10]} priority={6} />
            <Label id={`sp-line-${p.name}`} position={[p.x, 0.45, -1.6]} steps={[st]} text={`${p.name} line → selector valve → sensor`} sub={`خط ${p.name} ← صمام الاختيار ← الحساس`} prefer={[90, 40]} priority={5} />
            <Label id={`sp-name-${p.name}`} position={[p.x, 1.66, UNIT_Z]} steps={[S.sampling]} text={`${p.name} · ${p.en}`} sub={p.ar} prefer={[0, -70]} priority={6} />
          </group>
        )
      })}
      <Label id="sp-valve" position={[VALVE[0], 1.2, VALVE[2] + 0.2]} steps={[S.sampling]} text="Selector valve: one line at a time → sensor" sub="صمام الاختيار: خط واحد في كل مرة ← الحساس" prefer={[-40, -90]} priority={7} />
    </group>
  )
}
