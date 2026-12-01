import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, Color, DoubleSide, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, RepeatWrapping, SRGBColorSpace } from 'three'
import { B, C } from './prims'
import { COLORS, M } from './materials'
import { textPlate } from './textures'
import { DuctRun } from './Duct'
import { Label } from './Labels'
import { S, smooth } from './anim'
import { store, stepTime, useStore } from '../state/store'

/* Activated-carbon filter (x 12..17). Inlet below the bed, outlet above it.
 * Step "carbon": fresh carbon holds both toluene and benzene.
 * Step "rollup": near saturation, toluene keeps being held but pushes benzene out. */
const CX = 14.5
const R = 2.1
const Y0 = 0.6
const Y1 = 6.4
const BED0 = 2.7
const BED1 = 4.7
const IN_Y = 2.0
const OUT_Y = 5.6
const CUT_STEPS = [S.carbon, S.rollup]

/** Saturation 0..1 shown in the roll-up step. */
export const saturation = (step: number, t: number) => (step === S.rollup ? 0.55 + 0.4 * smooth(0.5, 5, t) : step === S.carbon ? 0.15 : 0)

function carbonTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#1d1f20'
  ctx.fillRect(0, 0, 256, 256)
  let seed = 11
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 1400; i++) {
    const g = 30 + rnd() * 50
    ctx.fillStyle = `rgb(${g},${g},${g + 4})`
    ctx.beginPath()
    ctx.arc(rnd() * 256, rnd() * 256, 1.5 + rnd() * 3, 0, Math.PI * 2)
    ctx.fill()
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(4, 2)
  return t
}

const N = 300
const C_TOL = new Color(COLORS.toluene)
const C_CLEAN = new Color(COLORS.clean)
const C_BENZ = new Color(COLORS.benzene)

function BedParticles() {
  const quality = useStore((s) => s.quality)
  const mesh = useRef<InstancedMesh>(null)
  const sim = useMemo(() => {
    const t = new Float32Array(N)
    const kind = new Uint8Array(N) // 0 clean, 1 toluene, 2 benzene in, 3 benzene pushed out of the bed
    const stopAt = new Float32Array(N)
    const ox = new Float32Array(N)
    const oz = new Float32Array(N)
    const respawn = (i: number, rollup: boolean) => {
      const r = Math.random()
      if (rollup && r < 0.36) {
        kind[i] = 3
        stopAt[i] = 2
        t[i] = 0.42 + Math.random() * 0.14
      } else {
        kind[i] = r < 0.5 ? 0 : r < 0.82 ? 1 : 2
        // fresh carbon holds both gases; near saturation toluene is held, benzene slips through
        const held = kind[i] === 1 ? Math.random() < 0.95 : kind[i] === 2 ? (rollup ? false : Math.random() < 0.95) : false
        stopAt[i] = held ? 0.42 + Math.random() * 0.14 : 2
        t[i] = 0
      }
      const a = Math.random() * Math.PI * 2
      const rr = Math.sqrt(Math.random()) * (R - 0.35)
      ox[i] = Math.cos(a) * rr
      oz[i] = Math.sin(a) * rr
    }
    for (let i = 0; i < N; i++) {
      respawn(i, false)
      t[i] = Math.random() * (kind[i] === 3 ? 0.5 : 1)
    }
    return { t, kind, stopAt, ox, oz, respawn }
  }, [])
  const dummy = useMemo(() => new Object3D(), [])
  const mat = useMemo(() => new MeshBasicMaterial({ toneMapped: false }), [])
  const col = useMemo(() => new Color(), [])
  useFrame((_, dtRaw) => {
    const m = mesh.current
    if (!m) return
    const step = store.get().step
    const on = CUT_STEPS.includes(step)
    m.visible = on
    if (!on) return
    const rollup = step === S.rollup
    const dt = Math.min(dtRaw, 0.1)
    const count = quality === 'high' ? N : 150
    m.count = count
    for (let i = 0; i < count; i++) {
      const held = sim.t[i] >= sim.stopAt[i]
      sim.t[i] += dt * (held ? 0.05 : 0.16)
      if (sim.t[i] > (sim.stopAt[i] < 1 ? 1.6 : 1)) sim.respawn(i, rollup)
      const t = Math.min(sim.t[i], sim.stopAt[i])
      let x: number, y: number, z: number
      if (t < 0.2) {
        const k = t / 0.2
        x = CX - R - 0.6 + k * (0.6 + R + sim.ox[i])
        y = IN_Y
        z = sim.oz[i] * k
      } else if (t < 0.85) {
        const k = (t - 0.2) / 0.65
        x = CX + sim.ox[i]
        y = IN_Y + k * (OUT_Y - IN_Y)
        z = sim.oz[i]
      } else {
        const k = (t - 0.85) / 0.15
        x = CX + sim.ox[i] + k * (R + 0.6 - sim.ox[i])
        y = OUT_Y
        z = sim.oz[i] * (1 - k)
      }
      dummy.position.set(x, y, z)
      dummy.scale.setScalar(sim.t[i] > 1.4 ? Math.max(0.001, (1.6 - sim.t[i]) * 5) : sim.kind[i] === 3 ? 1.45 : 1)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
      col.copy(sim.kind[i] === 0 ? C_CLEAN : sim.kind[i] === 1 ? C_TOL : C_BENZ)
      m.setColorAt(i, col)
    }
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, N]} material={mat} frustumCulled={false}>
      <sphereGeometry args={[0.07, 8, 6]} />
    </instancedMesh>
  )
}

export function CarbonStage() {
  const front = useMemo(() => {
    const m = M.stainless.clone()
    m.transparent = true
    m.side = DoubleSide
    return m
  }, [])
  const bed = useMemo(() => new MeshStandardMaterial({ map: carbonTexture(), roughness: 0.95 }), [])
  // saturated zone: a translucent band that grows up through the bed
  const satMat = useMemo(() => new MeshBasicMaterial({ color: '#2F7DE1', transparent: true, opacity: 0.35, depthWrite: false }), [])
  const satRef = useRef<Object3D>(null)
  const plate = useMemo(
    () =>
      new MeshStandardMaterial({
        map: textPlate('carbon-plate2', 1400, 220, [
          { text: 'Activated carbon filter', size: 80, weight: 700, color: '#0E2A3B' },
          { text: 'adsorption · roll-up monitoring', size: 58, weight: 500 },
        ], { bg: '#FAF8F2', border: '#0E2A3B', radius: 14 }),
        side: DoubleSide,
      }),
    [],
  )
  useFrame((_, dt) => {
    const step = store.get().step
    const cut = CUT_STEPS.includes(step)
    front.opacity += ((cut ? 0.12 : 1) - front.opacity) * Math.min(1, dt * 3)
    front.depthWrite = front.opacity > 0.95
    const s = saturation(step, stepTime())
    if (satRef.current) {
      satRef.current.visible = cut
      const h = Math.max(0.01, (BED1 - BED0) * s)
      satRef.current.scale.set(1, h, 1)
      satRef.current.position.y = BED0 + h / 2
    }
  })
  const H = Y1 - Y0
  return (
    <group>
      <C p={[CX, Y0 / 2, 0]} rad={R - 0.1} h={Y0} seg={40} m={M.stainlessDark} />
      <mesh position={[CX, Y0 + H / 2, 0]} material={M.stainless} castShadow receiveShadow>
        <cylinderGeometry args={[R, R, H, 48, 1, true, Math.PI / 2, Math.PI]} />
      </mesh>
      <mesh position={[CX, Y0 + H / 2, 0]} material={M.stainlessInner}>
        <cylinderGeometry args={[R - 0.03, R - 0.03, H, 48, 1, true, Math.PI / 2, Math.PI]} />
      </mesh>
      <mesh position={[CX, Y0 + H / 2, 0]} material={front} castShadow>
        <cylinderGeometry args={[R, R, H, 48, 1, true, -Math.PI / 2, Math.PI]} />
      </mesh>
      <mesh position={[CX, Y1, 0]} scale={[1, 0.4, 1]} material={M.stainless} castShadow>
        <sphereGeometry args={[R, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <C p={[CX, Y1 + 0.95, 0]} rad={0.25} h={0.3} seg={16} m={M.stainlessDark} />
      {[1.4, 3.5, 5.6].map((y) => (
        <mesh key={y} position={[CX, y, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.stainlessDark}>
          <torusGeometry args={[R + 0.02, 0.05, 6, 48]} />
        </mesh>
      ))}
      <C p={[CX, (BED0 + BED1) / 2, 0]} rad={R - 0.06} h={BED1 - BED0} seg={40} m={bed} />
      <mesh ref={satRef as never} position={[CX, BED0, 0]} material={satMat}>
        <cylinderGeometry args={[R - 0.04, R - 0.04, 1, 40]} />
      </mesh>
      <C p={[CX, BED0 - 0.06, 0]} rad={R - 0.05} h={0.08} seg={40} m={M.stainlessDark} />
      <C p={[CX, BED1 + 0.04, 0]} rad={R - 0.05} h={0.04} seg={40} m={M.stainlessDark} />
      <C p={[CX - R - 0.25, IN_Y, 0]} rad={0.42} h={0.5} axis="x" seg={20} m={M.stainlessDark} />
      <C p={[CX + R + 0.25, OUT_Y, 0]} rad={0.42} h={0.5} axis="x" seg={20} m={M.stainlessDark} />
      <DuctRun a={[CX + R + 0.45, OUT_Y, 0]} b={[17.6, OUT_Y, 0]} size={0.8} />
      <DuctRun a={[17.6, OUT_Y + 0.4, 0]} b={[17.6, 1.6, 0]} size={0.8} />
      {[-0.22, 0.22].map((dx) => (
        <B key={dx} p={[CX - 1.6 + dx, 3.6, -1.75]} s={[0.05, 7.0, 0.05]} m={M.skid} />
      ))}
      <mesh position={[CX + 0.2, 6.0, R * 0.71 + 0.02]} rotation={[0, 0.79, 0]} material={plate}>
        <planeGeometry args={[2.2, 0.35]} />
      </mesh>
      <BedParticles />
      <Label id="ac-filter" position={[CX, 7.0, 0]} steps={CUT_STEPS} text="Activated carbon filter" sub="فلتر الكربون النشط" prefer={[-40, -80]} priority={6} />
      <Label id="ac-p0" position={[8, 2.5, 0.2]} steps={CUT_STEPS} text="P0 · before filter" sub="قبل الفلتر" prefer={[-90, 40]} priority={5} />
      <Label id="ac-p1" position={[20, 2.5, 0.2]} steps={CUT_STEPS} text="P1 · after filter" sub="بعد الفلتر" prefer={[80, -40]} priority={5} />
      <Label id="ac-sat" position={[CX - 1.3, BED0 + 0.6, 1.3]} steps={[S.rollup]} text="Saturated zone: toluene pushes benzene out" sub="منطقة مشبعة: التولوين يطرد البنزين" prefer={[-110, 70]} priority={4} />
      <Label id="ac-ads" position={[CX - 1.3, BED0 + 0.6, 1.3]} steps={[S.carbon]} text="Carbon bed holds the gases (adsorption)" sub="الكربون يمسك الغازات (امتزاز)" prefer={[-110, 70]} priority={4} />
    </group>
  )
}
