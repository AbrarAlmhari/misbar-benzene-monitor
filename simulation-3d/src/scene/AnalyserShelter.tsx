import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, MeshBasicMaterial, MeshStandardMaterial, PointLight, SpotLight } from 'three'
import { B } from './prims'
import { M } from './materials'
import { textPlate } from './textures'
import { LaserSensor } from './LaserSensor'
import { GatewayAndLaptop } from './Gateway'
import { S } from './anim'
import { store } from '../state/store'

export const SHELTER_POS: [number, number, number] = [14, 0, -14]
export const CABINET_LOCAL: [number, number, number] = [-0.5, 0.13, -1.15]

const SENSOR_STEPS = [S.sampling, S.sensorOverview, S.cavity, S.spectrum, S.dnn, S.gateway, S.laptop, S.dashboard]

/** Small analyser cabin that houses the laser BTEX sensor. */
export function AnalyserShelter() {
  const front = useRef<Group>(null)
  const lights = useRef<(PointLight | SpotLight | null)[]>([])
  const wallMat = useMemo(() => {
    const m = M.wall.clone()
    m.transparent = true
    return m
  }, [])
  const sign = useMemo(
    () =>
      new MeshStandardMaterial({
        map: textPlate('shelter-sign', 900, 140, [{ text: 'ANALYSER SHELTER', size: 74, weight: 700, color: '#ffffff' }], { bg: '#0E2A3B', radius: 10 }),
      }),
    [],
  )
  const panel = useMemo(() => new MeshBasicMaterial({ color: '#fff7e8', toneMapped: true }), [])

  useFrame((_, dt) => {
    const step = store.get().step
    const inside = SENSOR_STEPS.includes(step) && step !== S.sampling
    const target = inside ? 0 : 1
    wallMat.opacity += (target - wallMat.opacity) * Math.min(1, dt * 4)
    wallMat.depthWrite = wallMat.opacity > 0.95
    if (front.current) front.current.visible = wallMat.opacity > 0.02
    const lit = inside || step === S.sampling
    lights.current.forEach((l, i) => l && (l.intensity = lit ? (i === 0 ? 3.5 : 4) : 0))
  })

  const Wd = 6
  const Dp = 4
  const Ht = 2.8
  const t = 0.1
  const spotTarget = useMemo(() => {
    const g = new Group()
    g.position.set(CABINET_LOCAL[0] + 0.3, 0.9, CABINET_LOCAL[2] + 0.5)
    return g
  }, [])
  return (
    <group position={SHELTER_POS}>
      <B p={[0, 0.06, 0]} s={[Wd + 0.4, 0.12, Dp + 0.4]} m={M.placeholderLight} />
      <B p={[0, 0.125, 0]} s={[Wd - 0.1, 0.01, Dp - 0.1]} m={M.floor} cast={false} />
      {/* walls */}
      <B p={[0, Ht / 2, -Dp / 2]} s={[Wd, Ht, t]} m={M.wall} />
      <B p={[-Wd / 2, Ht / 2, 0]} s={[t, Ht, Dp]} m={M.wall} />
      <B p={[Wd / 2, Ht / 2, 0]} s={[t, Ht, Dp]} m={M.wall} />
      <B p={[0, Ht + 0.08, 0]} s={[Wd + 0.4, 0.16, Dp + 0.4]} m={M.wall} />
      {/* ceiling light panel */}
      <mesh position={[-0.2, Ht - 0.01, -0.6]} rotation={[Math.PI / 2, 0, 0]} material={panel}>
        <planeGeometry args={[1.2, 0.4]} />
      </mesh>
      {/* AC unit and vent on the right wall */}
      <B p={[Wd / 2 + 0.2, 1.9, 0.6]} s={[0.35, 0.6, 0.9]} m={M.cabinetGrey} />
      <B p={[Wd / 2 - 0.06, 1.2, -1.2]} s={[0.02, 0.2, 0.2]} m={M.cabinetDark} />
      {/* front wall with door (fades when we look inside) */}
      <group ref={front}>
        <B p={[-1.75, Ht / 2, Dp / 2]} s={[2.5, Ht, t]} m={wallMat} />
        <B p={[1.95, Ht / 2, Dp / 2]} s={[2.1, Ht, t]} m={wallMat} />
        <B p={[0.15, 2.45, Dp / 2]} s={[1.1, 0.7, t]} m={wallMat} />
        <B p={[0.15, 1.05, Dp / 2 + 0.03]} s={[1.0, 2.1, 0.05]} m={M.cabinetDark} />
        <mesh position={[-1.75, 2.35, Dp / 2 + 0.056]} material={sign}>
          <planeGeometry args={[1.8, 0.28]} />
        </mesh>
      </group>
      {/* interior lighting */}
      <pointLight
        ref={(l) => {
          lights.current[0] = l
        }}
        position={[-0.2, 2.5, -0.4]}
        color="#fff2de"
        intensity={3.5}
        distance={9}
        decay={1.6}
      />
      <primitive object={spotTarget} />
      <spotLight
        ref={(l) => {
          lights.current[1] = l
        }}
        position={[CABINET_LOCAL[0] + 0.1, 2.5, CABINET_LOCAL[2] + 1.5]}
        target={spotTarget}
        angle={0.55}
        penumbra={0.7}
        color="#fffaf0"
        intensity={4}
        distance={6}
        decay={1.4}
      />
      <group position={CABINET_LOCAL}>
        <LaserSensor />
      </group>
      <GatewayAndLaptop />
    </group>
  )
}
