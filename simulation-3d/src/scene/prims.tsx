import { useMemo } from 'react'
import { CatmullRomCurve3, Quaternion, Vector3, type Material } from 'three'

export type V3 = [number, number, number]

type Common = { p?: V3; r?: V3; m: Material; cast?: boolean; recv?: boolean; name?: string }

/** Box: s = size [w, h, d]. */
export function B({ p = [0, 0, 0], r, s, m, cast = true, recv = true, name }: Common & { s: V3 }) {
  return (
    <mesh position={p} rotation={r} material={m} castShadow={cast} receiveShadow={recv} name={name}>
      <boxGeometry args={s} />
    </mesh>
  )
}

/** Cylinder along Y by default; axis 'x' | 'z' rotates it. */
export function C({
  p = [0, 0, 0],
  r,
  rad,
  rad2,
  h,
  seg = 24,
  axis = 'y',
  m,
  cast = true,
  recv = true,
  open = false,
}: Common & { rad: number; rad2?: number; h: number; seg?: number; axis?: 'x' | 'y' | 'z'; open?: boolean }) {
  const rot: V3 = r ?? (axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0])
  return (
    <mesh position={p} rotation={rot} material={m} castShadow={cast} receiveShadow={recv}>
      <cylinderGeometry args={[rad2 ?? rad, rad, h, seg, 1, open]} />
    </mesh>
  )
}

export function S({ p = [0, 0, 0], rad, m, seg = 16, cast = true }: Common & { rad: number; seg?: number }) {
  return (
    <mesh position={p} material={m} castShadow={cast}>
      <sphereGeometry args={[rad, seg, Math.max(6, Math.round(seg * 0.6))]} />
    </mesh>
  )
}

/** Cylinder spanning two points. */
export function Rod({ a, b, rad, m, seg = 12, cast = true }: { a: V3; b: V3; rad: number; m: Material; seg?: number; cast?: boolean }) {
  const { pos, quat, len } = useMemo(() => {
    const va = new Vector3(...a)
    const vb = new Vector3(...b)
    const dir = vb.clone().sub(va)
    const len = dir.length()
    const quat = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize())
    const pos = va.add(vb).multiplyScalar(0.5)
    return { pos, quat, len }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.join(), b.join()])
  return (
    <mesh position={pos} quaternion={quat} material={m} castShadow={cast}>
      <cylinderGeometry args={[rad, rad, len, seg]} />
    </mesh>
  )
}

/** Smooth tube through points (pipes, cables). */
export function Tube({ pts, rad, m, seg = 48, cast = false }: { pts: V3[]; rad: number; m: Material; seg?: number; cast?: boolean }) {
  const curve = useMemo(
    () => new CatmullRomCurve3(pts.map((q) => new Vector3(...q)), false, 'centripetal'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify(pts)],
  )
  return (
    <mesh material={m} castShadow={cast}>
      <tubeGeometry args={[curve, seg, rad, 8, false]} />
    </mesh>
  )
}
