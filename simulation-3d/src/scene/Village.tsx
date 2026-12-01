import { useMemo } from 'react'
import { MeshStandardMaterial } from 'three'
import { B, C } from './prims'
import { M } from './materials'
import { Palms } from './Ground'
import { Label } from './Labels'
import { S } from './anim'

const WALLS = ['#efe7d6', '#f3ece0', '#e7dcc6', '#f6f1e6', '#e9e0cd'].map((c) => new MeshStandardMaterial({ color: c, roughness: 0.9 }))
const trim = new MeshStandardMaterial({ color: '#c9b48e', roughness: 0.9 })
const windowMat = new MeshStandardMaterial({ color: '#3f5562', roughness: 0.3, metalness: 0.2 })
const doorMat = new MeshStandardMaterial({ color: '#6b4a2e', roughness: 0.7 })
const domeMat = new MeshStandardMaterial({ color: '#4f8a6b', roughness: 0.5, metalness: 0.2 })
const lane = new MeshStandardMaterial({ color: '#c9b38a', roughness: 1 })

type House = { x: number; z: number; w: number; d: number; h: number; m: number; storeys: number; rot: number }

function useHouses(): House[] {
  return useMemo(() => {
    const out: House[] = []
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        if (row === 3 && col === 2) continue // mosque plot
        const storeys = rnd() > 0.7 ? 2 : 1
        out.push({
          x: 210 + col * 22 + rnd() * 5,
          z: 150 + row * 21 + rnd() * 4,
          w: 9 + rnd() * 4,
          d: 8 + rnd() * 3,
          h: storeys === 2 ? 6.6 : 3.6,
          m: Math.floor(rnd() * WALLS.length),
          storeys,
          rot: (rnd() - 0.5) * 0.08,
        })
      }
    }
    return out
  }, [])
}

function HouseMesh({ h }: { h: House }) {
  const wall = WALLS[h.m]
  const winRows = h.storeys === 2 ? [1.6, 4.8] : [1.6]
  return (
    <group position={[h.x, 0, h.z]} rotation={[0, h.rot, 0]}>
      <B p={[0, h.h / 2, 0]} s={[h.w, h.h, h.d]} m={wall} />
      {/* parapet band */}
      <B p={[0, h.h + 0.3, 0]} s={[h.w + 0.1, 0.6, h.d + 0.1]} m={trim} />
      <B p={[0, h.h + 0.31, 0]} s={[h.w - 0.4, 0.62, h.d - 0.4]} m={wall} cast={false} />
      {/* windows + door on the street side (-z) */}
      {winRows.map((y) =>
        [-h.w / 3, h.w / 3].map((x) => <B key={`${x}${y}`} p={[x, y, -h.d / 2 - 0.02]} s={[1.1, 1.2, 0.06]} m={windowMat} cast={false} />),
      )}
      <B p={[0, 1.1, -h.d / 2 - 0.03]} s={[1.2, 2.2, 0.08]} m={doorMat} cast={false} />
      {/* rooftop water tank and AC unit */}
      <C p={[h.w / 2 - 1.2, h.h + 0.9, h.d / 2 - 1.2]} rad={0.55} h={1.1} seg={14} m={M.white} />
      <B p={[-h.w / 2 + 1, h.h + 0.45, 0]} s={[0.9, 0.6, 0.7]} m={M.cabinetGrey} />
    </group>
  )
}

function Mosque() {
  return (
    <group position={[256, 0, 216]}>
      <B p={[0, 0.15, 0]} s={[18, 0.3, 16]} m={trim} cast={false} />
      <B p={[0, 3, 0]} s={[13, 6, 11]} m={WALLS[3]} />
      <B p={[0, 6.25, 0]} s={[13.2, 0.5, 11.2]} m={trim} />
      <C p={[0, 7.1, 0]} rad={3.1} h={1.2} seg={32} m={WALLS[3]} />
      <mesh position={[0, 7.7, 0]} material={domeMat} castShadow>
        <sphereGeometry args={[3.1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <C p={[0, 11.1, 0]} rad={0.06} h={0.9} seg={8} m={M.gold} />
      {/* arched windows (simplified) */}
      {[-4, -1.3, 1.3, 4].map((x) => (
        <B key={x} p={[x, 3, -5.52]} s={[1.2, 2.6, 0.06]} m={windowMat} cast={false} />
      ))}
      <B p={[0, 2, -5.53]} s={[1.6, 4, 0.08]} m={doorMat} cast={false} />
      {/* minaret */}
      <group position={[8, 0, -5]}>
        <C p={[0, 7, 0]} rad={1.0} rad2={0.85} h={14} seg={16} m={WALLS[3]} />
        <C p={[0, 12.5, 0]} rad={1.35} h={0.4} seg={16} m={trim} />
        <C p={[0, 15, 0]} rad={0.7} h={2.2} seg={16} m={WALLS[3]} />
        <mesh position={[0, 16.1, 0]} material={domeMat} castShadow>
          <coneGeometry args={[0.8, 1.6, 16]} />
        </mesh>
      </group>
    </group>
  )
}

const VILLAGE_PALMS: [number, number, number?][] = [
  [203, 142, 1.1],
  [226, 143, 0.95],
  [248, 141, 1.05],
  [270, 143, 1],
  [292, 146, 1.1],
  [205, 186, 1],
  [236, 192, 1.1],
  [282, 188, 0.95],
  [300, 170, 1.05],
  [214, 228, 1],
  [242, 232, 1.1],
  [276, 232, 0.9],
  [298, 214, 1.05],
  [196, 160, 1],
  [198, 210, 1.1],
]

export function Village() {
  const houses = useHouses()
  return (
    <group>
      {/* sand lanes */}
      {[160, 181, 202, 223].map((z) => (
        <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[255, 0.012, z - 10.5]} material={lane}>
          <planeGeometry args={[110, 4]} />
        </mesh>
      ))}
      {houses.map((h, i) => (
        <HouseMesh key={i} h={h} />
      ))}
      <Mosque />
      <Palms points={VILLAGE_PALMS} />
      <Label id="v-village" position={[250, 9, 185]} steps={[S.overview, S.village]} text="Village" sub="القرية" prefer={[0, -70]} priority={5} />
    </group>
  )
}
