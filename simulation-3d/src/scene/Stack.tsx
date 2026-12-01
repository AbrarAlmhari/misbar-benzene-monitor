import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, Group, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Vector3 } from 'three'
import { B, C } from './prims'
import { COLORS, M } from './materials'
import { DuctRun } from './Duct'
import { Label } from './Labels'
import { S } from './anim'
import { store, useStore } from '../state/store'
import { IS_A } from '../config'

export const STACK_X = 26.2
export const STACK_H = 25
/** Wind blows toward +x +z (toward the village). */
export const WIND = new Vector3(0.77, 0, 0.64).normalize()

const bandRed = new MeshStandardMaterial({ color: '#c8372d', roughness: 0.6 })
const bandWhite = new MeshStandardMaterial({ color: '#f2efe8', roughness: 0.6 })
const stackMat = new MeshStandardMaterial({ color: '#c4c6c3', metalness: 0.45, roughness: 0.5 })
const motorMat = new MeshStandardMaterial({ color: '#2f5f86', metalness: 0.4, roughness: 0.45 })

function Fan() {
  const impeller = useRef<Group>(null)
  useFrame((_, dt) => {
    if (impeller.current) impeller.current.rotation.z -= dt * 6
  })
  return (
    <group position={[23.4, 0, 0]}>
      <B p={[0, 0.15, 0]} s={[3.2, 0.3, 2.4]} m={M.placeholderLight} cast={false} />
      <B p={[0, 0.4, 0]} s={[2.8, 0.2, 2.0]} m={M.skid} />
      {/* scroll housing (axis along z) */}
      <C p={[0, 1.85, 0.1]} rad={1.25} h={0.9} axis="z" seg={40} m={M.galvanised} />
      <B p={[0.75, 2.75, 0.1]} s={[0.95, 1.1, 0.9]} m={M.galvanised} />
      <group ref={impeller} position={[0, 1.85, 0.57]}>
        <C p={[0, 0, 0]} rad={0.5} h={0.04} axis="z" seg={24} m={M.stainlessDark} />
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <B key={k} p={[Math.cos((k * Math.PI) / 3) * 0.32, Math.sin((k * Math.PI) / 3) * 0.32, 0.02]} r={[0, 0, (k * Math.PI) / 3]} s={[0.3, 0.06, 0.04]} m={M.stainlessDark} />
        ))}
      </group>
      {/* motor */}
      <C p={[0, 1.85, -0.85]} rad={0.42} h={0.8} axis="z" seg={24} m={motorMat} />
      <B p={[0, 1.3, -0.85]} s={[0.7, 0.3, 0.7]} m={M.skid} />
      {/* outlet up and across into the stack */}
      <DuctRun a={[0.75, 3.3, 0.1]} b={[0.75, 4.2, 0.1]} size={0.8} />
      <DuctRun a={[0.35, 4.2, 0.1]} b={[STACK_X - 23.4 - 0.55, 4.2, 0.1]} size={0.8} />
    </group>
  )
}

function Chimney() {
  const bands = [STACK_H - 0.75, STACK_H - 2.25]
  return (
    <group position={[STACK_X, 0, 0]}>
      <B p={[0, 0.25, 0]} s={[2.6, 0.5, 2.6]} m={M.placeholderLight} />
      <C p={[0, STACK_H / 2, 0]} rad={0.75} rad2={0.58} h={STACK_H} seg={32} m={stackMat} />
      {bands.map((y, i) => (
        <C key={y} p={[0, y, 0]} rad={0.6 + 0.004} h={0.75} seg={32} m={i % 2 ? bandWhite : bandRed} cast={false} />
      ))}
      <C p={[0, STACK_H - 1.5, 0]} rad={0.6 + 0.003} h={0.75} seg={32} m={bandWhite} cast={false} />
      {/* sampling platform with railing */}
      <C p={[0, 16, 0]} rad={1.5} h={0.1} seg={32} m={M.stainlessDark} />
      <mesh position={[0, 17, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.safetyYellow}>
        <torusGeometry args={[1.5, 0.035, 6, 40]} />
      </mesh>
      {Array.from({ length: 10 }, (_, k) => (k * Math.PI * 2) / 10).map((a) => (
        <B key={a} p={[Math.cos(a) * 1.5, 16.5, Math.sin(a) * 1.5]} s={[0.05, 1.0, 0.05]} m={M.safetyYellow} cast={false} />
      ))}
      {/* ladder */}
      {[-0.22, 0.22].map((dx) => (
        <B key={dx} p={[dx, 8.2, -0.82]} s={[0.05, 16, 0.05]} m={M.stainlessDark} cast={false} />
      ))}
      {Array.from({ length: 40 }, (_, i) => 0.4 + i * 0.4).map((y) => (
        <B key={y} p={[0, y, -0.82]} s={[0.44, 0.03, 0.03]} m={M.stainlessDark} cast={false} />
      ))}
      <C p={[0, STACK_H - 0.05, 0]} rad={0.62} h={0.12} seg={32} m={M.stainlessDark} />
    </group>
  )
}

/* ------------------------------------------------------------------ plume --- */

const NP = 760
const PLUME_LEN = 255
const PLUME_STEPS = [S.intro, S.overview, S.system, S.stackRelease, S.yard, S.village, S.line, S.stackTest, S.compare]

/** Position along the plume centreline at distance s (m) from the stack top. */
export function plumePoint(s: number, out: Vector3) {
  // scenario A: a stable, low-mixing day — the plume sinks and reaches the homes near ground level
  const y = IS_A ? Math.max(2.2, STACK_H + 6 * (1 - Math.exp(-s / 22)) - 0.112 * s) : STACK_H + 8 * (1 - Math.exp(-s / 22)) - 0.085 * s
  return out.set(STACK_X + WIND.x * s, y, WIND.z * s)
}

function Plume() {
  const quality = useStore((s) => s.quality)
  const mesh = useRef<InstancedMesh>(null)
  const sim = useMemo(() => {
    const s = new Float32Array(NP)
    const a = new Float32Array(NP)
    const r = new Float32Array(NP)
    const kind = new Uint8Array(NP)
    for (let i = 0; i < NP; i++) {
      s[i] = Math.random() * PLUME_LEN
      a[i] = Math.random() * Math.PI * 2
      r[i] = Math.sqrt(Math.random())
      const q = Math.random()
      // scenario A shows the roll-up plume: much more benzene (red) than the original teaching plume
      kind[i] = IS_A ? (q < 0.04 ? 1 : q < 0.3 ? 2 : 0) : q < 0.06 ? 1 : q < 0.1 ? 2 : 0
    }
    return { s, a, r, kind }
  }, [])
  const dummy = useMemo(() => new Object3D(), [])
  const p = useMemo(() => new Vector3(), [])
  const mat = useMemo(() => new MeshBasicMaterial({ transparent: true, opacity: 0.24, depthWrite: false, toneMapped: false }), [])
  const cols = useMemo(() => [new Color('#f4f1ea'), new Color(COLORS.toluene), new Color(COLORS.benzene)], [])
  const colorsSet = useRef(false)
  // side vector for the spread (horizontal, perpendicular to the wind)
  const side = useMemo(() => new Vector3(-WIND.z, 0, WIND.x), [])

  useFrame((state, dtRaw) => {
    const m = mesh.current
    if (!m) return
    const cam = state.camera.position
    const on = PLUME_STEPS.includes(store.get().step)
    m.visible = on
    if (!on) return
    if (!colorsSet.current) {
      for (let i = 0; i < NP; i++) m.setColorAt(i, cols[sim.kind[i]])
      if (m.instanceColor) m.instanceColor.needsUpdate = true
      colorsSet.current = true
    }
    const dt = Math.min(dtRaw, 0.1)
    const count = quality === 'high' ? NP : 320
    m.count = count
    const t = state.clock.elapsedTime
    for (let i = 0; i < count; i++) {
      sim.s[i] += dt * (3.5 + sim.r[i] * 1.5)
      if (sim.s[i] > PLUME_LEN) sim.s[i] -= PLUME_LEN
      const s = sim.s[i]
      plumePoint(s, p)
      const spread = 0.3 + 0.032 * s
      const ang = sim.a[i] + t * 0.15
      const rr = sim.r[i] * spread
      p.addScaledVector(side, Math.cos(ang) * rr)
      p.y += Math.sin(ang) * rr * 0.55
      dummy.position.copy(p)
      const size = (0.22 + 0.0075 * s) * (sim.kind[i] ? 0.75 : 1)
      const fadeIn = Math.min(1, s / 4)
      const fadeOut = Math.min(1, (PLUME_LEN - s) / 30)
      // particles right next to the camera shrink, so close-ups are not covered by one big blob
      const near = Math.min(1, p.distanceTo(cam) / 16)
      dummy.scale.setScalar(Math.max(0.001, size * fadeIn * fadeOut * near * near))
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, NP]} material={mat} frustumCulled={false} renderOrder={2}>
      <sphereGeometry args={[1, 10, 8]} />
    </instancedMesh>
  )
}

export function Stack() {
  return (
    <group>
      <Fan />
      <Chimney />
      <Plume />
      <Label id="stack" position={[STACK_X, STACK_H + 0.5, 0]} steps={[S.p2]} text="Exhaust fan and 25 m stack" prefer={[60, -40]} />
    </group>
  )
}
