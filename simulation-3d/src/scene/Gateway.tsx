import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3 } from 'three'
import { B, C, Tube, type V3 } from './prims'
import { glow, M } from './materials'
import { textPlate } from './textures'
import { Laptop } from './EtmaOffice'
import { Anchor, Label } from './Labels'
import { S } from './anim'
import { store } from '../state/store'

/* Everything here is in analyser-shelter local coordinates. */
export const GATEWAY_LOCAL: V3 = [1.55, 1.45, -1.9]
export const DESK_LOCAL: V3 = [2.15, 0.13, -1.25]

const DATA_STEPS = [S.gateway, S.laptop, S.system]
const deskMat = new MeshStandardMaterial({ color: '#c9a77c', roughness: 0.6 })
const gwBody = new MeshStandardMaterial({ color: '#2b3036', metalness: 0.4, roughness: 0.45 })
const gwStrip = new MeshStandardMaterial({ color: '#0E2A3B' })

/** Cable: sensor computer -> gateway. Then the gateway's encrypted 4G/5G link, drawn as an arc to the laptop. */
const CABLE: V3[] = [
  [0.74, 1.0, -1.2],
  [0.95, 0.92, -1.55],
  [1.25, 1.2, -1.86],
  [1.42, 1.42, -1.87],
]
const LINK: V3[] = [
  [1.66, 1.82, -1.86],
  [1.95, 2.25, -1.65],
  [2.2, 1.85, -1.4],
  [2.15, 1.12, -1.26],
]

function Packets({ pts, n, speed, color, k = 2.6, size = 0.012 }: { pts: V3[]; n: number; speed: number; color: string; k?: number; size?: number }) {
  const curve = useMemo(() => new CatmullRomCurve3(pts.map((p) => new Vector3(...p)), false, 'centripetal'), [pts])
  const refs = useRef<(Mesh | null)[]>([])
  const mat = useMemo(() => new MeshBasicMaterial({ color: glow(color, k), toneMapped: false }), [color, k])
  useFrame(() => {
    const on = DATA_STEPS.includes(store.get().step)
    const t = performance.now() / 1000
    refs.current.forEach((m, i) => {
      if (!m) return
      m.visible = on
      if (!on) return
      const u = (t * speed + i / n) % 1
      m.position.copy(curve.getPointAt(u))
      m.scale.setScalar(0.6 + Math.sin(u * Math.PI) * 0.6)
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
          <boxGeometry args={[size, size, size]} />
        </mesh>
      ))}
    </group>
  )
}

/** Expanding rings around the gateway antennas while data is being sent. */
function RadioRings() {
  const refs = useRef<(Mesh | null)[]>([])
  const mat = useMemo(() => new MeshBasicMaterial({ color: glow('#8FC2A6', 1.6), transparent: true, opacity: 0.6, toneMapped: false, depthWrite: false }), [])
  useFrame(() => {
    const on = DATA_STEPS.includes(store.get().step)
    const t = performance.now() / 1000
    refs.current.forEach((m, i) => {
      if (!m) return
      m.visible = on
      const u = (t * 0.6 + i / 3) % 1
      m.scale.setScalar(0.4 + u * 2.2)
      ;(m.material as MeshBasicMaterial).opacity = 0.6 * (1 - u)
    })
  })
  return (
    <group position={[GATEWAY_LOCAL[0] + 0.1, GATEWAY_LOCAL[1] + 0.33, GATEWAY_LOCAL[2] + 0.05]}>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(m) => {
            refs.current[i] = m
          }}
          material={mat.clone()}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <torusGeometry args={[0.08, 0.004, 6, 32]} />
        </mesh>
      ))}
    </group>
  )
}

function GatewayDevice() {
  const face = useMemo(
    () =>
      new MeshStandardMaterial({
        map: textPlate('gw-face', 512, 360, [
          { text: 'MISBAR GATEWAY', size: 44, weight: 700, color: '#ffffff' },
          { text: 'time stamp · buffer · MQTT/TLS', size: 30, weight: 500, color: '#b9c6d3' },
          { text: '4G / 5G', size: 40, weight: 700, color: '#8FC2A6' },
        ], { bg: '#1c2228', radius: 10 }),
      }),
    [],
  )
  const leds = useRef<(Mesh | null)[]>([])
  const on = useMemo(() => new MeshBasicMaterial({ color: glow('#3dff7a', 2.6), toneMapped: false }), [])
  const off = useMemo(() => new MeshStandardMaterial({ color: '#203026' }), [])
  useFrame(() => {
    const t = performance.now() / 1000
    const live = DATA_STEPS.includes(store.get().step)
    leds.current.forEach((m, i) => {
      if (m) m.material = i === 0 || (live && Math.sin(t * (6 + i * 3)) > 0) ? on : off
    })
  })
  return (
    <group position={GATEWAY_LOCAL}>
      {/* DIN rail backplate */}
      <B p={[0, 0, -0.01]} s={[0.42, 0.34, 0.02]} m={M.cabinetGrey} />
      <B p={[0, 0, 0.005]} s={[0.4, 0.035, 0.012]} m={M.post} />
      <B p={[0, 0, 0.045]} s={[0.3, 0.24, 0.08]} m={gwBody} />
      <B p={[0, 0.115, 0.086]} s={[0.3, 0.012, 0.004]} m={gwStrip} cast={false} />
      <mesh position={[0, 0.01, 0.0862]} material={face}>
        <planeGeometry args={[0.27, 0.19]} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(m) => {
            leds.current[i] = m
          }}
          position={[-0.1 + i * 0.05, -0.095, 0.088]}
          material={off}
        >
          <sphereGeometry args={[0.008, 10, 8]} />
        </mesh>
      ))}
      {/* antennas */}
      {[-0.08, 0.1].map((x) => (
        <group key={x} position={[x, 0.12, 0.05]}>
          <C p={[0, 0.02, 0]} rad={0.012} h={0.04} seg={10} m={M.post} />
          <C p={[0, 0.16, 0]} rad={0.009} rad2={0.006} h={0.24} seg={10} m={M.black} />
        </group>
      ))}
      {/* power cable down the wall */}
      <Tube
        pts={[
          [0.14, -0.12, 0.03],
          [0.16, -0.4, 0.0],
          [0.17, -1.2, 0.0],
        ]}
        rad={0.006}
        m={M.cable}
      />
    </group>
  )
}

function ControlDesk() {
  return (
    <group position={DESK_LOCAL} rotation={[0, Math.PI, 0]}>
      <B p={[0, 0.73, 0]} s={[1.2, 0.04, 0.65]} m={deskMat} />
      {[-0.56, 0.56].map((x) => (
        <B key={x} p={[x, 0.36, 0]} s={[0.04, 0.72, 0.6]} m={M.cabinetDark} />
      ))}
      <Laptop />
      <C p={[0.4, 0.8, 0.1]} rad={0.04} h={0.1} seg={12} m={M.white} />
    </group>
  )
}

export function GatewayAndLaptop() {
  return (
    <group>
      <GatewayDevice />
      <RadioRings />
      <ControlDesk />
      <Tube pts={CABLE} rad={0.006} m={M.cable} />
      <Packets pts={CABLE} n={6} speed={0.55} color="#8FC2A6" />
      <Packets pts={LINK} n={7} speed={0.42} color="#ffb46b" size={0.014} />
      <Anchor id="laptop-screen-2" kind="anchor" position={[DESK_LOCAL[0], 1.03, DESK_LOCAL[2] + 0.005]} steps={[S.laptop, S.dashboard]} />
      <Label id="g-gw" position={[GATEWAY_LOCAL[0], GATEWAY_LOCAL[1] + 0.14, GATEWAY_LOCAL[2] + 0.1]} steps={[S.gateway]} text="Industrial gateway" sub="بوابة صناعية" prefer={[-40, -80]} priority={6} />
      <Label id="g-link" position={[1.95, 2.25, -1.65]} steps={[S.gateway]} text="Encrypted 4G/5G → MISBAR" sub="اتصال مشفّر ← مِسبار" prefer={[70, -40]} priority={5} />
      <Label id="g-laptop" position={[DESK_LOCAL[0] + 0.1, 1.15, DESK_LOCAL[2]]} steps={[S.gateway]} text="MISBAR laptop" sub="حاسوب مِسبار" prefer={[70, 30]} priority={5} />
      <Label id="g-sensor" position={[-0.5, 1.35, -1.0]} steps={[S.gateway]} text="Laser BTEX sensor" sub="حساس الليزر" prefer={[-60, -50]} priority={4} />
    </group>
  )
}
