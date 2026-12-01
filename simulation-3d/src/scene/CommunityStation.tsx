import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, MeshStandardMaterial } from 'three'
import { B, C, Rod } from './prims'
import { M } from './materials'
import { textPlate } from './textures'
import { Label } from './Labels'
import { S, smooth } from './anim'
import { WIND } from './Stack'
import { store, stepTime } from '../state/store'

export const STATION_POS: [number, number, number] = [190, 0, 130]
const MAST_H = 10

const solarMat = new MeshStandardMaterial({ color: '#1d2f4a', metalness: 0.6, roughness: 0.25 })
const fenceMat = new MeshStandardMaterial({ color: '#9aa1a6', metalness: 0.5, roughness: 0.5 })

/** Angle (about +y) that makes a +x-pointing arrow point downwind, toward the village. */
const DOWNWIND = Math.atan2(-WIND.z, WIND.x)

export function CommunityStation() {
  const cups = useRef<Group>(null)
  const vane = useRef<Group>(null)
  const sign = useMemo(
    () =>
      new MeshStandardMaterial({
        map: textPlate('station-sign', 1024, 200, [
          { text: 'Community air station', size: 78, weight: 700, color: '#ffffff' },
          { text: 'محطة مراقبة الهواء المجتمعية', size: 60, weight: 600, color: '#dff0e6' },
        ], { bg: '#0E2A3B', radius: 12 }),
      }),
    [],
  )
  useFrame((_, dt) => {
    if (cups.current) cups.current.rotation.y += dt * 5
    if (vane.current) {
      const step = store.get().step
      // the vane swings round to point at the village while the plume arrives
      const k = step === S.village ? smooth(0.8, 3.5, stepTime()) : step > S.village ? 1 : 0
      vane.current.rotation.y = DOWNWIND + (1 - k) * 1.6 + Math.sin(performance.now() / 900) * 0.04
    }
  })
  return (
    <group position={STATION_POS}>
      <B p={[0, 0.1, 0]} s={[7, 0.2, 6]} m={M.placeholderLight} cast={false} />
      {/* shelter */}
      <B p={[0, 1.45, 0]} s={[3, 2.5, 2.4]} m={M.white} />
      <B p={[0, 2.75, 0]} s={[3.2, 0.12, 2.6]} m={M.cabinetGrey} />
      <B p={[0.7, 1.2, 1.21]} s={[0.9, 1.9, 0.04]} m={M.cabinetGrey} cast={false} />
      <mesh position={[-0.55, 2.2, 1.215]} material={sign}>
        <planeGeometry args={[1.7, 0.33]} />
      </mesh>
      <B p={[-1.51, 1.9, 0]} s={[0.04, 0.5, 0.9]} m={M.cabinetDark} cast={false} />
      {/* roof inlet with rain cap */}
      <C p={[-0.6, 3.25, -0.4]} rad={0.05} h={0.9} seg={10} m={M.tubeSteel} />
      <C p={[-0.6, 3.75, -0.4]} rad={0.16} rad2={0.02} h={0.18} seg={14} m={M.tubeSteel} />
      {/* solar panel on a tilted frame */}
      <group position={[0.4, 2.85, 0.2]}>
        <B p={[0, 0.25, 0]} s={[0.06, 0.5, 0.06]} m={fenceMat} />
        <mesh position={[0, 0.55, 0]} rotation={[-0.45, 0, 0]} material={solarMat} castShadow>
          <boxGeometry args={[1.6, 0.04, 1.0]} />
        </mesh>
      </group>
      {/* 10 m mast */}
      <group position={[2.6, 0, -0.6]}>
        <C p={[0, MAST_H / 2 + 0.2, 0]} rad={0.07} rad2={0.05} h={MAST_H} seg={10} m={M.post} />
        <Rod a={[0, 0.2, 0]} b={[1.6, 0.2, 1.2]} rad={0.01} m={fenceMat} seg={4} />
        <Rod a={[0, MAST_H * 0.6, 0]} b={[1.6, 0.2, 1.2]} rad={0.01} m={fenceMat} seg={4} cast={false} />
        <Rod a={[0, MAST_H * 0.6, 0]} b={[-1.6, 0.2, 1.0]} rad={0.01} m={fenceMat} seg={4} cast={false} />
        {/* cup anemometer */}
        <group ref={cups} position={[0, MAST_H + 0.45, 0]}>
          <C p={[0, -0.1, 0]} rad={0.04} h={0.25} seg={10} m={M.black} />
          {[0, 1, 2].map((k) => {
            const a = (k * Math.PI * 2) / 3
            return (
              <group key={k} rotation={[0, a, 0]}>
                <Rod a={[0, 0, 0]} b={[0.32, 0, 0]} rad={0.012} m={M.black} seg={6} />
                <mesh position={[0.34, 0, 0.04]} rotation={[0, 0, 0]} material={M.black} castShadow>
                  <sphereGeometry args={[0.07, 12, 8, 0, Math.PI]} />
                </mesh>
              </group>
            )
          })}
        </group>
        {/* wind vane on a side arm */}
        <B p={[0.25, MAST_H - 0.2, 0]} s={[0.5, 0.04, 0.04]} m={M.post} />
        <group ref={vane} position={[0.5, MAST_H, 0]}>
          <C p={[0, -0.12, 0]} rad={0.02} h={0.24} seg={8} m={M.black} />
          <Rod a={[-0.35, 0, 0]} b={[0.3, 0, 0]} rad={0.012} m={M.black} seg={6} />
          <mesh position={[0.36, 0, 0]} rotation={[0, 0, -Math.PI / 2]} material={M.emergencyRed}>
            <coneGeometry args={[0.05, 0.14, 10]} />
          </mesh>
          <B p={[-0.33, 0.05, 0]} s={[0.18, 0.16, 0.012]} m={M.black} />
        </group>
      </group>
      {/* fence */}
      {[-3.4, 3.4].map((z) => (
        <B key={z} p={[0, 0.7, z * 0.85]} s={[6.8, 1.2, 0.03]} m={fenceMat} cast={false} />
      ))}
      <Label
        id="station"
        position={[0, 3.6, 0]}
        steps={[S.overview, S.village]}
        text="Community air station"
        sub="محطة مراقبة الهواء المجتمعية"
        prefer={[-60, -60]}
        priority={6}
      />
    </group>
  )
}
