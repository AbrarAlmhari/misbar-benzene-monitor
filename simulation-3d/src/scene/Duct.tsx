import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { DoubleSide, Group, MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import { B, C, Tube, type V3 } from './prims'
import { M } from './materials'
import { tagTexture } from './textures'
import { store, stepTime } from '../state/store'
import { smooth } from './anim'

const SIZE = 0.9

/** Straight rectangular galvanised duct between two points, with flanges. */
export function DuctRun({ a, b, size = SIZE, cast = true }: { a: V3; b: V3; size?: number; cast?: boolean }) {
  const { pos, len, quat, flanges } = useMemo(() => {
    const va = new Vector3(...a)
    const vb = new Vector3(...b)
    const d = vb.clone().sub(va)
    const len = d.length()
    const quat = new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), d.clone().normalize())
    const pos = va.clone().add(vb).multiplyScalar(0.5)
    const n = Math.max(1, Math.floor(len / 1.6))
    const flanges = Array.from({ length: n + 1 }, (_, i) => -len / 2 + (i * len) / n)
    return { pos, len, quat, flanges }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.join(), b.join()])
  return (
    <group position={pos} quaternion={quat}>
      <B s={[len, size, size]} m={M.galvanised} cast={cast} />
      {flanges.map((x, i) => (
        <B key={i} p={[x, 0, 0]} s={[0.06, size + 0.08, size + 0.08]} m={M.stainlessDark} cast={false} />
      ))}
    </group>
  )
}

/** Sampling port: stainless nipple, quarter-turn ball valve and a yellow tag. */
export function SamplePort({ x, y = 2, z = SIZE / 2, name, openStep }: { x: number; y?: number; z?: number; name: string; openStep: number }) {
  const lever = useRef<Group>(null)
  const tagMat = useMemo(
    () => new MeshStandardMaterial({ map: tagTexture(name), side: DoubleSide, roughness: 0.6 }),
    [name],
  )
  useFrame(() => {
    const { step } = store.get()
    const open = step > openStep ? 1 : step === openStep ? smooth(0.6, 1.4, stepTime()) : 0
    if (lever.current) lever.current.rotation.y = -(Math.PI / 2) * open
  })
  return (
    <group position={[x, y, z]}>
      {/* boss on the duct */}
      <C p={[0, 0, 0.02]} rad={0.07} h={0.04} axis="z" seg={20} m={M.stainlessDark} />
      <C p={[0, 0, 0.12]} rad={0.028} h={0.18} axis="z" seg={16} m={M.tubeSteel} />
      {/* valve body */}
      <B p={[0, 0, 0.27]} s={[0.1, 0.1, 0.12]} m={M.stainless} />
      <C p={[0, 0, 0.27]} rad={0.062} h={0.08} axis="z" seg={20} m={M.stainless} />
      <C p={[0, 0.07, 0.27]} rad={0.016} h={0.05} seg={10} m={M.stainlessDark} />
      {/* lever: closed = across the flow, open = along the tube */}
      <group ref={lever} position={[0, 0.1, 0.27]}>
        <B p={[0.11, 0, 0]} s={[0.22, 0.012, 0.03]} m={M.stainlessDark} />
        <B p={[0.19, 0, 0]} s={[0.1, 0.03, 0.04]} m={M.emergencyRed} />
      </group>
      <C p={[0, 0, 0.39]} rad={0.024} h={0.12} axis="z" seg={14} m={M.tubeSteel} />
      <C p={[0, 0, 0.46]} rad={0.032} h={0.04} axis="z" seg={6} m={M.stainlessDark} />
      {/* sample line leaving the port */}
      <Tube
        pts={[
          [0, 0, 0.48],
          [0, -0.05, 0.56],
          [0, -0.3, 0.6],
          [0, -1.0, 0.6],
          [0, -1.9, 0.6],
        ]}
        rad={0.009}
        m={M.tubeSteel}
      />
      {/* tag on a short wire */}
      <Tube
        pts={[
          [0.04, -0.05, 0.3],
          [0.07, -0.12, 0.33],
          [0.09, -0.16, 0.34],
        ]}
        rad={0.003}
        m={M.stainlessDark}
        seg={12}
      />
      <mesh position={[0.11, -0.26, 0.35]} rotation={[0, 0.1, 0.04]} material={tagMat} castShadow>
        <planeGeometry args={[0.24, 0.15]} />
      </mesh>
    </group>
  )
}
