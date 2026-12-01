import { useLayoutEffect, useMemo, useRef } from 'react'
import { BufferGeometry, ConeGeometry, CylinderGeometry, InstancedMesh, MeshStandardMaterial, Object3D } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const asphalt = new MeshStandardMaterial({ color: '#7f7c77', roughness: 0.95 })
const kerb = new MeshStandardMaterial({ color: '#d8d2c4', roughness: 0.9 })
const lineMat = new MeshStandardMaterial({ color: '#f1ece0', roughness: 0.8 })

function Road({ x0, x1, z, w = 9 }: { x0: number; x1: number; z: number; w?: number }) {
  const len = x1 - x0
  const dashes = Math.floor(len / 8)
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(x0 + x1) / 2, 0.01, z]} material={asphalt} receiveShadow>
        <planeGeometry args={[len, w]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} rotation={[-Math.PI / 2, 0, 0]} position={[(x0 + x1) / 2, 0.015, z + s * (w / 2 + 0.3)]} material={kerb}>
          <planeGeometry args={[len, 0.6]} />
        </mesh>
      ))}
      {Array.from({ length: dashes }, (_, i) => x0 + 4 + i * 8).map((x) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.02, z]} material={lineMat}>
          <planeGeometry args={[3, 0.18]} />
        </mesh>
      ))}
    </group>
  )
}

function RoadZ({ x, z0, z1, w = 7 }: { x: number; z0: number; z1: number; w?: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.012, (z0 + z1) / 2]} material={asphalt} receiveShadow>
      <planeGeometry args={[w, z1 - z0]} />
    </mesh>
  )
}

export function Ground() {
  const sand = useMemo(() => new MeshStandardMaterial({ color: '#c4a56e', roughness: 0.95 }), [])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[120, -0.01, 80]} material={sand} receiveShadow>
        <planeGeometry args={[3000, 3000]} />
      </mesh>
      <Road x0={-110} x1={345} z={45} />
      <RoadZ x={225} z0={49.5} z1={140} />
      <RoadZ x={318} z0={49.5} z1={100} />
      <RoadZ x={-40} z0={20} z1={40.5} w={10} />
      <Palms points={SITE_PALMS} />
    </group>
  )
}

/* -------------------------------------------------------------------- palms --- */

function palmGeometries() {
  const trunkParts: BufferGeometry[] = []
  for (let i = 0; i < 6; i++) {
    const g = new CylinderGeometry(0.2 - i * 0.012, 0.24 - i * 0.012, 1.25, 7)
    g.translate(Math.sin(i * 0.35) * 0.12 * i * 0.3, 0.62 + i * 1.2, 0)
    trunkParts.push(g)
  }
  const trunk = mergeGeometries(trunkParts)!
  const frondParts: BufferGeometry[] = []
  const N = 11
  for (let k = 0; k < N; k++) {
    const g = new ConeGeometry(0.42, 3.6, 4, 1)
    g.scale(1, 1, 0.18)
    g.translate(0, 1.8, 0)
    g.rotateZ(-1.15 - (k % 3) * 0.18)
    g.rotateY((k / N) * Math.PI * 2)
    g.translate(0.45, 7.3, 0)
    frondParts.push(g)
  }
  const crown = new ConeGeometry(0.35, 0.6, 7)
  crown.translate(0.45, 7.2, 0)
  frondParts.push(crown)
  const fronds = mergeGeometries(frondParts.map((g) => g.toNonIndexed()))!
  fronds.computeVertexNormals()
  return { trunk, fronds }
}

const trunkMat = new MeshStandardMaterial({ color: '#8a6d4c', roughness: 0.95 })
const frondMat = new MeshStandardMaterial({ color: '#5b7f3a', roughness: 0.8, flatShading: true })

/** Instanced date palms. */
export function Palms({ points }: { points: [number, number, number?][] }) {
  const geo = useMemo(() => palmGeometries(), [])
  const trunks = useRef<InstancedMesh>(null)
  const fronds = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const d = new Object3D()
    points.forEach(([x, z, s = 1], i) => {
      d.position.set(x, 0, z)
      d.rotation.set(0, (x * 13.7 + z * 7.1) % (Math.PI * 2), 0)
      d.scale.setScalar(s)
      d.updateMatrix()
      trunks.current?.setMatrixAt(i, d.matrix)
      fronds.current?.setMatrixAt(i, d.matrix)
    })
    if (trunks.current) trunks.current.instanceMatrix.needsUpdate = true
    if (fronds.current) fronds.current.instanceMatrix.needsUpdate = true
  }, [points])
  return (
    <group>
      <instancedMesh ref={trunks} args={[geo.trunk, trunkMat, points.length]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={fronds} args={[geo.fronds, frondMat, points.length]} castShadow frustumCulled={false} />
    </group>
  )
}

const SITE_PALMS: [number, number, number?][] = [
  [-66, 54, 1.1],
  [-52, 54, 1],
  [-14, 54, 1.15],
  [0, 54, 1],
  [14, 54, 1.1],
  [28, 54, 0.95],
  [44, 54, 1.05],
  [-86, 40, 1],
  [70, 52, 1.1],
  [100, 52, 1],
  [130, 52, 1.1],
  [160, 52, 0.95],
  [-4, -24, 1],
  [24, -22, 1.1],
  [304, 98, 1],
  [336, 98, 1.1],
  [182, 120, 1],
]
