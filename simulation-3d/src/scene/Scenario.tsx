import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
} from 'three'
import { B, C, Rod, Tube, type V3 } from './prims'
import { COLORS, M } from './materials'
import { Label } from './Labels'
import { S, smooth } from './anim'
import { STACK_H, STACK_X } from './Stack'
import { SHELTER_POS } from './AnalyserShelter'
import { store, stepTime, useStore } from '../state/store'
import { IS_A, IS_B, NEW_STORY } from '../config'

/*
 * Scene parts used only by the two new scenarios (?scenario=a / ?scenario=b):
 *   both : fenced plot in a MODON industrial city, gate sign, a plain label on the KAUST sensor
 *   A    : yard crew breathing the plume that comes down from the stack, residents downwind
 *   B    : NCEC permit board at the gate, an accredited lab running a one-hour stack test
 */

/* ------------------------------------------------------------------ canvas helpers --- */

const FONT = 'Tajawal, "IBM Plex Sans Arabic", Arial, sans-serif'

type Line = { text: string; size: number; weight?: number; color?: string; dir?: 'rtl' | 'ltr' }

/** Sign texture with right-to-left Arabic lines (the shared textPlate helper is left-to-right). */
function signTexture(w: number, h: number, lines: Line[], bg: string, border?: string) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
  if (border) {
    ctx.strokeStyle = border
    ctx.lineWidth = 10
    ctx.strokeRect(14, 14, w - 28, h - 28)
  }
  const total = lines.reduce((s, l) => s + l.size * 1.45, 0)
  let y = h / 2 - total / 2
  for (const l of lines) {
    ctx.font = `${l.weight ?? 600} ${l.size}px ${FONT}`
    ctx.fillStyle = l.color ?? '#0E2A3B'
    ctx.direction = l.dir ?? 'rtl'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    y += l.size * 0.72
    ctx.fillText(l.text, w / 2, y)
    y += l.size * 0.73
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

function chainLinkTexture() {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 64
  const ctx = c.getContext('2d')!
  ctx.clearRect(0, 0, 64, 64)
  ctx.strokeStyle = 'rgba(200,205,208,1)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(64, 64)
  ctx.moveTo(64, 0)
  ctx.lineTo(0, 64)
  ctx.stroke()
  const t = new CanvasTexture(c)
  t.wrapS = t.wrapT = RepeatWrapping
  t.colorSpace = SRGBColorSpace
  return t
}

/* ------------------------------------------------------------------ fence + gate --- */

export const PLOT = { x0: -90, x1: 52, z0: -30, z1: 38 }
const GATE = { x0: -46, x1: -34 } // on the z1 side, where the plant road comes in
const FENCE_H = 2.6

function FenceRun({ a, b }: { a: [number, number]; b: [number, number] }) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1])
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0])
  const mat = useMemo(() => {
    const t = chainLinkTexture()
    t.repeat.set(len / 0.6, FENCE_H / 0.6)
    return new MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.35, side: DoubleSide, metalness: 0.6, roughness: 0.5 })
  }, [len])
  const posts = Math.max(1, Math.round(len / 4))
  const mid: V3 = [(a[0] + b[0]) / 2, FENCE_H / 2, (a[1] + b[1]) / 2]
  return (
    <group>
      <mesh position={mid} rotation={[0, -ang, 0]} material={mat}>
        <planeGeometry args={[len, FENCE_H]} />
      </mesh>
      {Array.from({ length: posts + 1 }, (_, i) => i / posts).map((f) => (
        <C key={f} p={[a[0] + (b[0] - a[0]) * f, FENCE_H / 2 + 0.15, a[1] + (b[1] - a[1]) * f]} rad={0.05} h={FENCE_H + 0.3} seg={8} m={M.galvanised} cast={false} />
      ))}
      <Rod a={[a[0], FENCE_H, a[1]]} b={[b[0], FENCE_H, b[1]]} rad={0.035} m={M.galvanised} cast={false} />
      {/* barbed wire on top */}
      <Rod a={[a[0], FENCE_H + 0.3, a[1]]} b={[b[0], FENCE_H + 0.3, b[1]]} rad={0.012} m={M.stainlessDark} cast={false} />
    </group>
  )
}

function Fence() {
  const { x0, x1, z0, z1 } = PLOT
  const sign = useMemo(
    () =>
      new MeshStandardMaterial({
        roughness: 0.6,
        map: signTexture(
          1600,
          420,
          [
            { text: 'مصنع دهانات — نموذج توضيحي', size: 120, weight: 800, color: '#ffffff' },
            { text: 'المدينة الصناعية الثانية بالدمام · مدن', size: 76, weight: 600, color: '#cfe3df' },
          ],
          '#0E2A3B',
        ),
      }),
    [],
  )
  return (
    <group>
      <FenceRun a={[x0, z0]} b={[x1, z0]} />
      <FenceRun a={[x1, z0]} b={[x1, z1]} />
      <FenceRun a={[x0, z1]} b={[x0, z0]} />
      <FenceRun a={[x0, z1]} b={[GATE.x0, z1]} />
      <FenceRun a={[GATE.x1, z1]} b={[x1, z1]} />
      {/* gate: two pillars, a sliding gate drawn open, a sign over the entrance */}
      {[GATE.x0, GATE.x1].map((x) => (
        <B key={x} p={[x, 2.3, z1]} s={[0.8, 4.6, 0.8]} m={M.wall} />
      ))}
      <mesh position={[(GATE.x0 + GATE.x1) / 2, 4.9, z1 + 0.05]} material={sign}>
        <planeGeometry args={[12.8, 3.36]} />
      </mesh>
      <B p={[(GATE.x0 + GATE.x1) / 2, 4.9, z1 - 0.05]} s={[12.8, 3.36, 0.08]} m={M.cabinetDark} />
      <B p={[GATE.x0 - 6, 1.1, z1 - 0.4]} s={[11, 2.2, 0.08]} m={M.safetyYellow} cast={false} />
      {/* guard booth */}
      <B p={[GATE.x1 + 3.5, 1.4, z1 - 2.5]} s={[3, 2.8, 2.6]} m={M.wall} />
      <B p={[GATE.x1 + 3.5, 2.9, z1 - 2.5]} s={[3.4, 0.2, 3]} m={M.cabinetGrey} />
      <Label id="sc-gate" position={[(GATE.x0 + GATE.x1) / 2, 6.8, z1]} steps={[S.overview]} text="Fenced plant plot · MODON" sub="أرض المصنع داخل السور · مدن" prefer={[-60, -60]} priority={4} />
    </group>
  )
}

/* ------------------------------------------------------------------ people --- */

type Kind = 'worker' | 'thobe' | 'abaya' | 'child'
type Rig = { root: Group | null; hips: Group | null; head: Group | null; armL: Group | null; armR: Group | null; halo: Mesh | null }
type Pose = { y: number; pitch: number; roll: number; head: number; aLx: number; aLz: number; aRx: number; aRz: number }

const coverall = new MeshStandardMaterial({ color: '#33506a', roughness: 0.75 })
const vest = new MeshStandardMaterial({ color: '#f07f1e', roughness: 0.6 })
const helmet = new MeshStandardMaterial({ color: '#f2c230', roughness: 0.4 })
const boots = new MeshStandardMaterial({ color: '#222', roughness: 0.8 })
const skin = new MeshStandardMaterial({ color: '#c99a73', roughness: 0.7 })
const thobe = new MeshStandardMaterial({ color: '#f4f2ec', roughness: 0.8 })
const shemagh = new MeshStandardMaterial({ color: '#fbfaf6', roughness: 0.85 })
const agal = new MeshStandardMaterial({ color: '#141414', roughness: 0.6 })
const abaya = new MeshStandardMaterial({ color: '#1c1c1f', roughness: 0.7 })
const labCoat = new MeshStandardMaterial({ color: '#e9eef2', roughness: 0.7 })
const haloMat = new MeshBasicMaterial({ color: '#C8372D', transparent: true, opacity: 0.2, depthWrite: false })

function Person({ kind, rig, uniform }: { kind: Kind; rig: React.MutableRefObject<Rig>; uniform?: MeshStandardMaterial }) {
  const k = kind === 'child' ? 0.68 : 1
  const robe = kind === 'abaya' ? abaya : kind === 'worker' ? coverall : thobe
  const top = kind === 'worker' ? uniform ?? vest : robe
  const set = (key: keyof Rig) => (o: Group | Mesh | null) => {
    ;(rig.current as Record<string, unknown>)[key] = o
  }
  return (
    <group ref={set('root')} scale={k}>
      {kind === 'worker' ? (
        [-0.1, 0.1].map((x) => (
          <group key={x}>
            <C p={[x, 0.46, 0]} rad={0.075} rad2={0.085} h={0.88} seg={10} m={coverall} />
            <mesh position={[x, 0.05, 0.04]} material={boots} castShadow>
              <boxGeometry args={[0.13, 0.1, 0.26]} />
            </mesh>
          </group>
        ))
      ) : (
        <C p={[0, 0.47, 0]} rad={kind === 'abaya' ? 0.3 : 0.26} rad2={0.21} h={0.94} seg={18} m={robe} />
      )}
      <group ref={set('hips')} position={[0, 0.92, 0]}>
        <C p={[0, 0.3, 0]} rad={0.21} rad2={0.18} h={0.62} seg={14} m={top} />
        {kind === 'worker' && <C p={[0, 0.03, 0]} rad={0.215} h={0.07} seg={14} m={coverall} />}
        {[-1, 1].map((sd) => (
          <group key={sd} ref={set(sd < 0 ? 'armL' : 'armR')} position={[sd * 0.255, 0.55, 0]}>
            <mesh position={[0, -0.27, 0]} material={kind === 'worker' ? coverall : robe} castShadow>
              <capsuleGeometry args={[0.055, 0.44, 4, 8]} />
            </mesh>
            <mesh position={[0, -0.55, 0]} material={kind === 'abaya' ? skin : skin}>
              <sphereGeometry args={[0.05, 8, 6]} />
            </mesh>
          </group>
        ))}
        <group ref={set('head')} position={[0, 0.62, 0]}>
          <C p={[0, -0.02, 0]} rad={0.055} h={0.1} seg={10} m={skin} />
          <mesh position={[0, 0.1, 0]} material={kind === 'abaya' ? abaya : skin} castShadow>
            <sphereGeometry args={[0.115, 16, 12]} />
          </mesh>
          {kind === 'abaya' && (
            <mesh position={[0, 0.095, 0.02]} material={skin}>
              <sphereGeometry args={[0.1, 14, 10, -0.9, 1.8, 0.9, 1.0]} />
            </mesh>
          )}
          {kind === 'worker' && (
            <>
              <mesh position={[0, 0.17, 0]} material={helmet} castShadow>
                <sphereGeometry args={[0.13, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
              </mesh>
              <C p={[0, 0.165, 0.03]} rad={0.16} h={0.015} seg={18} m={helmet} />
            </>
          )}
          {(kind === 'thobe' || kind === 'child') && (
            <>
              <mesh position={[0, 0.13, -0.02]} material={shemagh} castShadow>
                <sphereGeometry args={[0.135, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
              </mesh>
              <C p={[0, -0.02, -0.06]} rad={0.15} rad2={0.12} h={0.26} seg={14} m={shemagh} open />
              <mesh position={[0, 0.2, -0.01]} rotation={[Math.PI / 2, 0, 0]} material={agal}>
                <torusGeometry args={[0.11, 0.016, 6, 20]} />
              </mesh>
            </>
          )}
          <mesh
            ref={(m) => {
              rig.current.halo = m
            }}
            position={[0, 0.08, 0]}
            material={haloMat}
            visible={false}
          >
            <sphereGeometry args={[0.34, 18, 12]} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

const IDLE: Pose = { y: 0, pitch: 0.02, roll: 0, head: 0, aLx: 0, aLz: 0.08, aRx: 0, aRz: -0.08 }
const mix = (a: Pose, b: Pose, k: number): Pose =>
  Object.fromEntries(Object.keys(a).map((key) => [key, a[key as keyof Pose] + (b[key as keyof Pose] - a[key as keyof Pose]) * k])) as Pose

/** Symptoms: 'cough' doubles over in bursts, 'dizzy' sways with a hand to the head, 'kneel' sinks down, 'eyes' rubs the eyes. */
type Symptom = 'cough' | 'dizzy' | 'kneel' | 'eyes'
function symptomPose(s: Symptom, t: number): Pose {
  const burst = Math.pow(Math.max(0, Math.sin(t * 7.5)), 6) * (0.6 + 0.4 * Math.sin(t * 0.9))
  switch (s) {
    case 'cough':
      return { y: 0, pitch: 0.32 + 0.3 * burst, roll: 0, head: 0.25 + 0.15 * burst, aLx: -0.35, aLz: 0.15, aRx: -2.45, aRz: 0.55 }
    case 'dizzy':
      return { y: 0, pitch: 0.12, roll: 0.14 * Math.sin(t * 1.6), head: 0.3 + 0.1 * Math.sin(t * 1.1), aLx: -2.6, aLz: 0.7, aRx: -0.5 + 0.15 * Math.sin(t * 2), aRz: -0.45 }
    case 'kneel':
      return { y: -0.42, pitch: 0.55 + 0.18 * burst, roll: 0.05, head: 0.35, aLx: -0.9, aLz: 0.1, aRx: -2.4, aRz: 0.5 }
    case 'eyes':
      return { y: 0, pitch: 0.22 + 0.15 * burst, roll: 0, head: 0.3, aLx: -2.55, aLz: 0.62, aRx: -2.55, aRz: -0.62 }
  }
}

function applyPose(r: Rig, p: Pose) {
  if (r.root) r.root.position.y = p.y
  if (r.hips) r.hips.rotation.set(p.pitch, 0, p.roll)
  if (r.head) r.head.rotation.x = p.head
  if (r.armL) r.armL.rotation.set(p.aLx, 0, p.aLz)
  if (r.armR) r.armR.rotation.set(p.aRx, 0, p.aRz)
}

type Who = { kind: Kind; pos: V3; rot: number; symptom: Symptom; delay: number; work?: 'carry' | 'wave' | 'stand' }

function useRigs(n: number) {
  return useMemo(() => Array.from({ length: n }, () => ({ current: { root: null, hips: null, head: null, armL: null, armR: null, halo: null } as Rig })), [n])
}

/** A group of people who first go about their day, then show symptoms once the plume reaches them. */
function Affected({ who, step: target }: { who: Who[]; step: number }) {
  const rigs = useRigs(who.length)
  useFrame(() => {
    const step = store.get().step
    const t = stepTime()
    const now = performance.now() / 1000
    const pulse = 0.5 + 0.5 * Math.sin(now * 5.5)
    haloMat.opacity = 0.1 + 0.16 * pulse
    who.forEach((w, i) => {
      const r = rigs[i].current
      const wt = now + i * 1.7
      let work: Pose = IDLE
      if (w.work === 'carry') work = { ...IDLE, pitch: 0.18 + 0.12 * Math.sin(wt * 2.4), aLx: -0.95 + 0.2 * Math.sin(wt * 2.4), aRx: -0.95 + 0.2 * Math.sin(wt * 2.4), aLz: 0.2, aRz: -0.2 }
      else if (w.work === 'wave') work = { ...IDLE, aRx: -2.6, aRz: -0.5 + 0.35 * Math.sin(wt * 5) }
      else work = { ...IDLE, head: 0.05 * Math.sin(wt * 0.7), aRx: -0.25 * Math.max(0, Math.sin(wt * 0.5)) }
      const k = step === target ? smooth(1.4 + w.delay, 2.6 + w.delay, t) : 0
      applyPose(r, k > 0 ? mix(work, symptomPose(w.symptom, now + i), k) : work)
      if (r.halo) {
        r.halo.visible = k > 0.3
        r.halo.scale.setScalar(1 + 0.18 * pulse)
      }
    })
  })
  return (
    <group>
      {who.map((w, i) => (
        <group key={i} position={w.pos} rotation={[0, w.rot, 0]}>
          <Person kind={w.kind} rig={rigs[i]} />
        </group>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ scenario A: yard --- */

export const YARD: V3 = [40, 0, 13]
const CREW: Who[] = [
  { kind: 'worker', pos: [37.6, 0, 12.2], rot: -0.5, symptom: 'cough', delay: 0, work: 'carry' },
  { kind: 'worker', pos: [40.4, 0, 15.6], rot: -0.9, symptom: 'dizzy', delay: 0.6, work: 'stand' },
  { kind: 'worker', pos: [42.6, 0, 11.4], rot: -0.25, symptom: 'kneel', delay: 1.4, work: 'carry' },
  { kind: 'worker', pos: [35.2, 0, 16.4], rot: -1.1, symptom: 'eyes', delay: 2.1, work: 'wave' },
]

const pailMat = new MeshStandardMaterial({ color: '#dfe6ea', metalness: 0.4, roughness: 0.4 })
const palletMat = new MeshStandardMaterial({ color: '#a07850', roughness: 0.9 })
const forkMat = new MeshStandardMaterial({ color: '#f2b705', roughness: 0.5 })

function Pallet({ p }: { p: V3 }) {
  return (
    <group position={p}>
      <B p={[0, 0.07, 0]} s={[1.2, 0.14, 1.0]} m={palletMat} />
      {[-0.4, 0, 0.4].flatMap((x) => [-0.3, 0.3].map((z) => <C key={`${x}${z}`} p={[x, 0.36, z]} rad={0.15} h={0.42} seg={14} m={pailMat} />))}
      {[-0.2, 0.2].map((x) => (
        <C key={x} p={[x, 0.78, 0]} rad={0.15} h={0.42} seg={14} m={pailMat} />
      ))}
    </group>
  )
}

function Forklift({ p, rot }: { p: V3; rot: number }) {
  return (
    <group position={p} rotation={[0, rot, 0]}>
      <B p={[0, 0.75, 0]} s={[1.2, 0.9, 2.0]} m={forkMat} />
      <B p={[0, 1.6, -0.3]} s={[1.1, 0.08, 1.2]} m={M.black} />
      {[-0.5, 0.5].map((x) => (
        <B key={x} p={[x, 1.15, -0.85]} s={[0.06, 1.0, 0.06]} m={M.black} cast={false} />
      ))}
      <B p={[0, 1.6, 1.1]} s={[1.0, 2.6, 0.12]} m={M.black} />
      {[-0.3, 0.3].map((x) => (
        <B key={x} p={[x, 0.2, 1.7]} s={[0.12, 0.06, 1.1]} m={M.stainlessDark} />
      ))}
      {[
        [-0.6, 0.7],
        [0.6, 0.7],
        [-0.6, -0.7],
        [0.6, -0.7],
      ].map(([x, z]) => (
        <C key={`${x}${z}`} p={[x, 0.3, z]} rad={0.3} h={0.25} axis="x" seg={16} m={M.rubber} />
      ))}
    </group>
  )
}

/** The plume coming down onto the yard (downwash): mostly benzene in the roll-up air. */
function Downwash() {
  const quality = useStore((s) => s.quality)
  const mesh = useRef<InstancedMesh>(null)
  const N = 900
  const sim = useMemo(() => {
    const u = new Float32Array(N)
    const sp = new Float32Array(N)
    const off = Array.from({ length: N }, () => new Vector3((Math.random() - 0.5) * 2, Math.random() - 0.5, (Math.random() - 0.5) * 2))
    for (let i = 0; i < N; i++) {
      u[i] = Math.random()
      sp[i] = 0.07 + Math.random() * 0.05
    }
    return { u, sp, off }
  }, [])
  const mat = useMemo(() => new MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }), [])
  const cols = useMemo(() => [new Color('#f4f1ea'), new Color(COLORS.toluene), new Color(COLORS.benzene)], [])
  const dummy = useMemo(() => new Object3D(), [])
  const p = useMemo(() => new Vector3(), [])
  const colored = useRef(false)
  const P0 = useMemo(() => new Vector3(STACK_X, STACK_H + 0.4, 0), [])
  const P1 = useMemo(() => new Vector3(STACK_X + 6, STACK_H + 2.5, 4), [])
  const P2 = useMemo(() => new Vector3(YARD[0] - 3, 9, YARD[2] - 3), [])
  const P3 = useMemo(() => new Vector3(YARD[0], 1.3, YARD[2]), [])
  useFrame((state, dtRaw) => {
    const m = mesh.current
    if (!m) return
    const cam = state.camera.position
    const step = store.get().step
    const on = step === S.stackRelease || step === S.yard
    m.visible = on
    if (!on) return
    if (!colored.current) {
      for (let i = 0; i < N; i++) {
        const q = (i * 0.6180339) % 1
        m.setColorAt(i, cols[q < 0.08 ? 1 : q < 0.5 ? 2 : 0])
      }
      if (m.instanceColor) m.instanceColor.needsUpdate = true
      colored.current = true
    }
    const dt = Math.min(dtRaw, 0.1)
    const count = quality === 'high' ? N : 420
    m.count = count
    for (let i = 0; i < count; i++) {
      sim.u[i] = (sim.u[i] + sim.sp[i] * dt) % 1
      const u = sim.u[i]
      const a = 1 - u
      // cubic Bezier from the stack tip down to the yard, widening as it falls
      p.set(0, 0, 0)
        .addScaledVector(P0, a * a * a)
        .addScaledVector(P1, 3 * a * a * u)
        .addScaledVector(P2, 3 * a * u * u)
        .addScaledVector(P3, u * u * u)
      const spread = 0.4 + u * 4.2
      p.addScaledVector(sim.off[i], spread)
      if (p.y < 0.4) p.y = 0.4 + Math.abs(sim.off[i].y)
      dummy.position.copy(p)
      const near = Math.min(1, p.distanceTo(cam) / 9)
      dummy.scale.setScalar(Math.max(0.001, (0.1 + u * 0.16) * Math.min(1, u * 12, (1 - u) * 10) * near))
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, N]} material={mat} frustumCulled={false} renderOrder={3}>
      <sphereGeometry args={[1, 8, 6]} />
    </instancedMesh>
  )
}

function YardScene() {
  return (
    <group>
      {/* paved loading yard */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[YARD[0], 0.02, YARD[2]]} receiveShadow>
        <planeGeometry args={[18, 14]} />
        <meshStandardMaterial color="#a9a59c" roughness={0.95} />
      </mesh>
      <Pallet p={[36.2, 0, 10.4]} />
      <Pallet p={[38.2, 0, 9.6]} />
      <Pallet p={[44.0, 0, 13.2]} />
      <Pallet p={[33.8, 0, 13.6]} />
      <Forklift p={[44.6, 0, 16.6]} rot={-2.3} />
      <Affected who={CREW} step={S.yard} />
      <Downwash />
      <Label id="a-yard" position={[YARD[0], 3.0, YARD[2] + 1]} steps={[S.yard]} text="No smell · no alarm · every shift" sub="لا رائحة · لا إنذار · كل وردية" prefer={[70, -80]} priority={7} />
      <Label id="a-yard-s" position={[YARD[0], 2.6, YARD[2]]} steps={[S.stackRelease]} text="Loading yard, downwind" sub="ساحة التحميل في اتجاه الرياح" prefer={[60, 50]} priority={5} />
      <Label id="a-tip" position={[STACK_X, STACK_H + 1.2, 0]} steps={[S.stackRelease]} text="Benzene out: 2× what went in" sub="البنزين الخارج ضعف الداخل" prefer={[-70, -60]} priority={7} />
    </group>
  )
}

/* ------------------------------------------------------------------ scenario A: homes --- */

const RESIDENTS: Who[] = [
  { kind: 'thobe', pos: [206.5, 0, 146.2], rot: 2.55, symptom: 'cough', delay: 0.2, work: 'stand' },
  { kind: 'abaya', pos: [211.4, 0, 144.2], rot: 2.4, symptom: 'eyes', delay: 0.9 },
  { kind: 'child', pos: [208.0, 0, 145.0], rot: 2.7, symptom: 'cough', delay: 0.5, work: 'wave' },
  { kind: 'thobe', pos: [212.4, 0, 145.4], rot: 2.2, symptom: 'dizzy', delay: 1.4, work: 'stand' },
]

function Homes() {
  return (
    <group>
      <Affected who={RESIDENTS} step={S.village} />
      {/* a small bench and a parked car by the first house */}
      <B p={[214.6, 0.45, 147.6]} s={[2.0, 0.12, 0.5]} m={M.wood} />
      {[-0.8, 0.8].map((x) => (
        <B key={x} p={[214.6 + x, 0.2, 147.6]} s={[0.1, 0.4, 0.45]} m={M.cabinetDark} cast={false} />
      ))}
      <group position={[203.5, 0, 157.5]} rotation={[0, 0.2, 0]}>
        <B p={[0, 0.6, 0]} s={[1.9, 0.8, 4.4]} m={M.white} />
        <B p={[0, 1.25, -0.2]} s={[1.7, 0.6, 2.4]} m={M.glass} cast={false} />
        {[
          [-0.95, 1.4],
          [0.95, 1.4],
          [-0.95, -1.4],
          [0.95, -1.4],
        ].map(([x, z]) => (
          <C key={`${x}${z}`} p={[x, 0.33, z]} rad={0.33} h={0.25} axis="x" seg={16} m={M.rubber} />
        ))}
      </group>
      <Label id="a-homes" position={[209, 2.6, 146]} steps={[S.village]} text="Homes downwind — the same air" sub="بيوت في اتجاه الرياح — الهواء نفسه" prefer={[50, -90]} priority={7} />
    </group>
  )
}

/* ------------------------------------------------------------------ scenario B: permit + stack test --- */

function PermitBoard() {
  const face = useMemo(
    () =>
      new MeshStandardMaterial({
        roughness: 0.55,
        map: signTexture(
          1400,
          980,
          [
            { text: 'تصريح بيئي — منشأة صناعية', size: 92, weight: 800, color: '#ffffff' },
            { text: 'المركز الوطني للرقابة على الالتزام البيئي', size: 62, weight: 600, color: '#cfe3df' },
            { text: 'حد VOC في المدخنة: ⁦' + '20 mg/m³' + '⁩', size: 74, weight: 700, color: '#ffd28a' },
            { text: '(قيمة توضيحية)', size: 50, weight: 500, color: '#cfe3df' },
            { text: 'الالتزام: اختبار دوري للمدخنة بمختبر معتمد', size: 58, weight: 600, color: '#ffffff' },
          ],
          '#14415a',
          '#6FC1B3',
        ),
      }),
    [],
  )
  const z = PLOT.z1 + 1.2
  return (
    <group position={[GATE.x1 + 9, 0, z]}>
      {[-1.6, 1.6].map((x) => (
        <C key={x} p={[x, 1.6, -0.05]} rad={0.07} h={3.2} seg={10} m={M.galvanised} />
      ))}
      <mesh position={[0, 2.25, 0.02]} material={face}>
        <planeGeometry args={[4.2, 2.94]} />
      </mesh>
      <B p={[0, 2.25, -0.03]} s={[4.3, 3.04, 0.06]} m={M.cabinetDark} />
      <Label id="b-permit" position={[0, 4.0, 0]} steps={[S.permit]} text="NCEC environmental permit" sub="التصريح البيئي" prefer={[-80, -60]} priority={7} />
    </group>
  )
}

function StackTest() {
  const step = useStore((s) => s.step)
  const on = step === S.stackTest || step === S.compare
  const tech = useRigs(1)
  const vanSide = useMemo(
    () =>
      new MeshStandardMaterial({
        roughness: 0.5,
        map: signTexture(
          1200,
          420,
          [
            { text: 'مختبر بيئي معتمد', size: 110, weight: 800, color: '#14415a' },
            { text: 'Accredited environmental lab · stack testing', size: 56, weight: 600, color: '#2a7369', dir: 'ltr' },
          ],
          '#f4f6f7',
        ),
      }),
    [],
  )
  useFrame(() => {
    const r = tech[0].current
    const t = performance.now() / 1000
    applyPose(r, { ...IDLE, pitch: 0.1, head: 0.15 + 0.05 * Math.sin(t), aLx: -1.1, aLz: 0.25, aRx: -1.25 + 0.05 * Math.sin(t * 2), aRz: -0.2 })
  })
  const plat = 16.05
  const probeA: V3 = [STACK_X + 1.05, plat + 1.05, 0.55]
  const probeB: V3 = [STACK_X + 0.45, plat + 1.1, 0.25]
  return (
    <group visible={on}>
      <group position={[STACK_X + 1.25, plat + 0.05, 0.75]} rotation={[0, -2.2, 0]}>
        <Person kind="worker" rig={tech[0]} uniform={labCoat} />
      </group>
      <Rod a={probeA} b={probeB} rad={0.025} m={M.stainless} />
      <B p={[STACK_X + 1.0, plat + 0.25, -0.6]} s={[0.5, 0.4, 0.35]} m={M.sensorBlue} />
      <Tube pts={[probeA, [STACK_X + 1.6, plat + 0.6, 1.1], [STACK_X + 1.9, plat - 2, 1.6], [STACK_X + 1.4, 6, -6], [25.6, 1.6, -15.6]]} rad={0.03} m={M.cable} seg={64} />
      {/* lab van at the stack base */}
      <group position={[25.4, 0, -18.4]} rotation={[0, 1.2, 0]}>
        <B p={[0, 1.35, 0]} s={[2.1, 2.3, 5.2]} m={M.white} />
        <B p={[0, 1.0, 2.9]} s={[2.0, 1.6, 0.8]} m={M.white} />
        <B p={[0, 1.55, 3.25]} s={[1.8, 0.7, 0.1]} m={M.glass} cast={false} />
        <mesh position={[1.06, 1.55, -0.3]} rotation={[0, Math.PI / 2, 0]} material={vanSide}>
          <planeGeometry args={[3.6, 1.26]} />
        </mesh>
        {[
          [-1.0, 2.2],
          [1.0, 2.2],
          [-1.0, -1.6],
          [1.0, -1.6],
        ].map(([x, z]) => (
          <C key={`${x}${z}`} p={[x, 0.36, z]} rad={0.36} h={0.26} axis="x" seg={16} m={M.rubber} />
        ))}
      </group>
      <Label id="b-tech" position={[STACK_X + 1.2, plat + 2.2, 0.8]} steps={[S.stackTest]} text="1-hour test · total VOC (FID)" sub="اختبار ساعة واحدة · مجموع VOC" prefer={[80, -60]} priority={7} />
      <Label id="b-van" position={[25.4, 3.0, -18.4]} steps={[S.stackTest]} text="Accredited lab" sub="مختبر معتمد" prefer={[70, 40]} priority={5} />
    </group>
  )
}

function LineLabels() {
  return (
    <group>
      <Label id="b-l-hood" position={[-40, 7.6, 6]} steps={[S.line]} text="1 · Extraction hoods" sub="أغطية الشفط" prefer={[-40, -70]} priority={6} />
      <Label id="b-l-ac" position={[14.6, 7.2, 0]} steps={[S.line]} text="2 · Activated-carbon filter" sub="فلتر الكربون النشط" prefer={[-20, -90]} priority={7} />
      <Label id="b-l-fan" position={[23.4, 3.6, 0]} steps={[S.line]} text="3 · Fan" sub="المروحة" prefer={[40, 70]} priority={6} />
      <Label id="b-l-stack" position={[STACK_X, STACK_H + 0.6, 0]} steps={[S.line]} text="4 · Stack (permit limit applies here)" sub="المدخنة — هنا يُطبَّق حد التصريح" prefer={[60, -50]} priority={7} />
    </group>
  )
}

/* ------------------------------------------------------------------ entry --- */

export function ScenarioScene() {
  if (!NEW_STORY) return null
  const cab: V3 = [SHELTER_POS[0] - 0.4, 1.32, SHELTER_POS[2] - 1.05]
  return (
    <group>
      <Fence />
      <Label id="n-sensor" position={cab} steps={[S.sensorOverview]} text="KAUST laser BTEX sensor (illustrative model)" sub="حساس BTEX الليزري من كاوست (نموذج توضيحي)" prefer={[-40, -110]} priority={8} />
      {IS_A && (
        <>
          <YardScene />
          <Homes />
        </>
      )}
      {IS_B && (
        <>
          <PermitBoard />
          <StackTest />
          <LineLabels />
        </>
      )}
    </group>
  )
}
