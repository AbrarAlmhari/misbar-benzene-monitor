import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Vector3 } from 'three'
import { C, S as Sph } from './prims'
import { COLORS } from './materials'
import { Label } from './Labels'
import { S } from './anim'
import { store, useStore } from '../state/store'
import { NEW_STORY } from '../config'

/* Factory workers breathing the vapour that escapes at the vessels and the drum-filling station. */

type W = { pos: [number, number, number]; rot: number; source: [number, number, number] }
export const WORKERS: W[] = [
  { pos: [-29.7, 0, 10.7], rot: 0.45, source: [-32, 3.0, 9.1] }, // drum filling
  { pos: [-44.6, 4.04, 1.5], rot: 1.9, source: [-40, 4.0, 3.2] }, // on the walkway by vessel 3
  { pos: [-56.5, 0, 6.8], rot: 2.6, source: [-60, 3.9, 4.6] }, // beside vessel 1
]
const HEAD_Y = 1.62

// the new scenarios leave the indoor breathing out (the story is about the stack air outside)
const STEPS = NEW_STORY ? [] : [S.factory, S.workers]
const vest = new MeshStandardMaterial({ color: '#f07f1e', roughness: 0.6 })
const coverall = new MeshStandardMaterial({ color: '#33506a', roughness: 0.75 })
const skin = new MeshStandardMaterial({ color: '#c99a73', roughness: 0.7 })
const helmet = new MeshStandardMaterial({ color: '#f2c230', roughness: 0.4 })
const boots = new MeshStandardMaterial({ color: '#222', roughness: 0.8 })

function Worker({ w }: { w: W }) {
  return (
    <group position={w.pos} rotation={[0, w.rot, 0]}>
      {[-0.1, 0.1].map((x) => (
        <group key={x}>
          <C p={[x, 0.45, 0]} rad={0.075} rad2={0.085} h={0.84} seg={10} m={coverall} />
          <mesh position={[x, 0.05, 0.04]} material={boots} castShadow>
            <boxGeometry args={[0.13, 0.1, 0.26]} />
          </mesh>
        </group>
      ))}
      <C p={[0, 1.18, 0]} rad={0.21} rad2={0.18} h={0.62} seg={14} m={vest} />
      <mesh position={[0, 1.18, 0]} material={coverall}>
        <cylinderGeometry args={[0.215, 0.2, 0.06, 14]} />
      </mesh>
      {[-0.26, 0.26].map((x) => (
        <mesh key={x} position={[x, 1.15, 0.05]} rotation={[0.35, 0, x > 0 ? -0.1 : 0.1]} material={coverall} castShadow>
          <capsuleGeometry args={[0.055, 0.48, 4, 8]} />
        </mesh>
      ))}
      <C p={[0, 1.52, 0]} rad={0.06} h={0.1} seg={10} m={skin} />
      <Sph p={[0, HEAD_Y + 0.02, 0]} rad={0.115} m={skin} seg={16} />
      <mesh position={[0, HEAD_Y + 0.09, 0]} material={helmet} castShadow>
        <sphereGeometry args={[0.13, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh position={[0, HEAD_Y + 0.085, 0.03]} material={helmet}>
        <cylinderGeometry args={[0.16, 0.16, 0.015, 18]} />
      </mesh>
    </group>
  )
}

const PER = 70
const C_TOL = new Color(COLORS.toluene)
const C_BENZ = new Color(COLORS.benzene)

/** Vapour drifting from the leak points into each worker's breathing zone. */
function BreathingVapour() {
  const quality = useStore((s) => s.quality)
  const mesh = useRef<InstancedMesh>(null)
  const n = PER * WORKERS.length
  const sim = useMemo(() => {
    const t = new Float32Array(n)
    const sp = new Float32Array(n)
    const off = Array.from({ length: n }, () => new Vector3((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.5))
    for (let i = 0; i < n; i++) {
      t[i] = Math.random()
      sp[i] = 0.18 + Math.random() * 0.12
    }
    return { t, sp, off }
  }, [n])
  const dummy = useMemo(() => new Object3D(), [])
  const a = useMemo(() => new Vector3(), [])
  const b = useMemo(() => new Vector3(), [])
  const mat = useMemo(() => new MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.9 }), [])
  const colored = useRef(false)
  useFrame((_, dtRaw) => {
    const m = mesh.current
    if (!m) return
    const on = STEPS.includes(store.get().step)
    m.visible = on
    if (!on) return
    if (!colored.current) {
      // about one particle in three is benzene: the air holds both gases
      for (let i = 0; i < n; i++) m.setColorAt(i, Math.floor(i / WORKERS.length) % 3 === 0 ? C_BENZ : C_TOL)
      if (m.instanceColor) m.instanceColor.needsUpdate = true
      colored.current = true
    }
    const dt = Math.min(dtRaw, 0.1)
    const count = quality === 'high' ? n : Math.floor(n / 2)
    m.count = count
    for (let i = 0; i < count; i++) {
      sim.t[i] = (sim.t[i] + sim.sp[i] * dt) % 1
      const w = WORKERS[i % WORKERS.length]
      a.set(...w.source)
      // breathing zone: just in front of the face
      b.set(w.pos[0] + Math.sin(w.rot) * 0.25, w.pos[1] + HEAD_Y, w.pos[2] + Math.cos(w.rot) * 0.25)
      const u = sim.t[i]
      const k = u * u * (3 - 2 * u)
      dummy.position.lerpVectors(a, b, k).addScaledVector(sim.off[i], 1 - k * 0.8)
      dummy.position.y += Math.sin(u * Math.PI) * 0.35
      dummy.scale.setScalar(Math.max(0.001, Math.min(1, u * 6, (1 - u) * 6)) * 0.85)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, n]} material={mat} frustumCulled={false}>
      <sphereGeometry args={[0.045, 8, 6]} />
    </instancedMesh>
  )
}

/** Red pulsing halo around the heads in the workers step. */
function BreathHalos() {
  const refs = useRef<(Mesh | null)[]>([])
  const mat = useMemo(() => new MeshBasicMaterial({ color: '#C8372D', transparent: true, opacity: 0.25, depthWrite: false }), [])
  useFrame(() => {
    const on = store.get().step === S.workers
    const k = 0.5 + 0.5 * Math.sin(performance.now() / 380)
    mat.opacity = 0.12 + 0.18 * k
    refs.current.forEach((m) => {
      if (!m) return
      m.visible = on
      m.scale.setScalar(1 + 0.15 * k)
    })
  })
  return (
    <group>
      {WORKERS.map((w, i) => (
        <mesh
          key={i}
          ref={(m) => {
            refs.current[i] = m
          }}
          position={[w.pos[0], w.pos[1] + HEAD_Y + 0.02, w.pos[2]]}
          material={mat}
          visible={false}
        >
          <sphereGeometry args={[0.32, 18, 12]} />
        </mesh>
      ))}
    </group>
  )
}

export function Workers() {
  return (
    <group>
      {WORKERS.map((w, i) => (
        <Worker key={i} w={w} />
      ))}
      <BreathingVapour />
      <BreathHalos />
      <Label
        id="w-drum"
        position={[WORKERS[0].pos[0], HEAD_Y + 0.45, WORKERS[0].pos[2]]}
        steps={[S.workers]}
        text="Breathes toluene + benzene every shift"
        sub="يستنشق التولوين والبنزين كل وردية"
        prefer={[60, -70]}
        priority={7}
      />
      <Label
        id="w-walk"
        position={[WORKERS[1].pos[0], WORKERS[1].pos[1] + HEAD_Y + 0.45, WORKERS[1].pos[2]]}
        steps={[S.workers]}
        text="No alarm at the workstation"
        sub="لا يوجد إنذار في موقع العمل"
        prefer={[-50, -80]}
        priority={6}
      />
    </group>
  )
}
