import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PointLight,
  Shape,
} from 'three'
import { B, C, Rod, Tube } from './prims'
import { COLORS, M } from './materials'
import { flameDiamondTexture, textPlate } from './textures'
import { DuctRun } from './Duct'
import { Hotspot, Label } from './Labels'
import { S } from './anim'
import { store, useStore } from '../state/store'

/* Paint plant: x -70..-25, z -20..20, 10 m high, saw-tooth roof; the +z wall is cut away. */
const X0 = -70
const X1 = -25
const Z0 = -20
const Z1 = 20
const H = 10

export const VESSELS: [number, number][] = [
  [-60, 4],
  [-50, 4],
  [-40, 4],
]
const VESSEL_R = 1.6
const VESSEL_TOP = 4.0
const HOOD_Y0 = 5.8
const HOOD_Y1 = 7.0
const COLLECTOR_Y = 8.9

const FACTORY_STEPS = [S.factory]

const wallMat = new MeshStandardMaterial({ color: '#e8dfcc', roughness: 0.85 })
const cutMat = new MeshStandardMaterial({ color: '#d39b78', roughness: 0.8 })
const roofMat = new MeshStandardMaterial({ color: '#c9ccc9', metalness: 0.35, roughness: 0.55, side: DoubleSide })
const glazingMat = new MeshStandardMaterial({ color: '#9fc3d6', metalness: 0.2, roughness: 0.15, emissive: '#30505e', emissiveIntensity: 0.3 })
const floorMat = new MeshStandardMaterial({ color: '#b9b5ab', roughness: 0.9 })
const paintMat = new MeshStandardMaterial({ color: '#7d9fbf', roughness: 0.3, metalness: 0.0 })
const motorMat = new MeshStandardMaterial({ color: '#2f5f86', metalness: 0.4, roughness: 0.45 })
const drumMat = new MeshStandardMaterial({ color: '#2a5d9a', metalness: 0.35, roughness: 0.45 })
const railMat = new MeshStandardMaterial({ color: '#e0b42c', metalness: 0.2, roughness: 0.6 })

function SawToothRoof() {
  const geom = useMemo(() => {
    const s = new Shape()
    s.moveTo(0, 0)
    s.lineTo(7.5, 0)
    s.lineTo(7.5, 2.4)
    s.lineTo(0, 0)
    const g = new ExtrudeGeometry(s, { depth: Z1 - Z0, bevelEnabled: false })
    g.translate(0, 0, Z0)
    return g
  }, [])
  const teeth = Array.from({ length: 6 }, (_, i) => X0 + i * 7.5)
  return (
    <group>
      <B p={[(X0 + X1) / 2, H + 0.15, 0]} s={[X1 - X0, 0.3, Z1 - Z0]} m={roofMat} />
      {teeth.map((x) => (
        <group key={x}>
          <mesh geometry={geom} position={[x, H + 0.3, 0]} material={roofMat} castShadow receiveShadow />
          <mesh position={[x + 7.45, H + 0.3 + 1.2, 0]} rotation={[0, Math.PI / 2, 0]} material={glazingMat}>
            <planeGeometry args={[Z1 - Z0 - 0.6, 2.0]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Shell() {
  const sign = useMemo(
    () =>
      new MeshStandardMaterial({
        map: textPlate('plant-sign', 1024, 160, [{ text: 'PAINT PLANT', size: 96, weight: 700, color: '#ffffff' }], { bg: '#0E2A3B', radius: 12 }),
      }),
    [],
  )
  const cols = Array.from({ length: 7 }, (_, i) => X0 + i * 7.5)
  return (
    <group>
      <B p={[(X0 + X1) / 2, 0.03, 0]} s={[X1 - X0, 0.06, Z1 - Z0]} m={floorMat} cast={false} />
      {/* back and side walls */}
      <B p={[(X0 + X1) / 2, H / 2, Z0]} s={[X1 - X0, H, 0.3]} m={wallMat} />
      <B p={[X0, H / 2, 0]} s={[0.3, H, Z1 - Z0]} m={wallMat} />
      <B p={[X1, H / 2, 0]} s={[0.3, H, Z1 - Z0]} m={wallMat} />
      {/* cut-away front: columns, fascia and a knee wall, cut faces in terracotta */}
      {cols.map((x) => (
        <B key={x} p={[x, H / 2, Z1]} s={[0.4, H, 0.4]} m={M.cabinetGrey} />
      ))}
      <B p={[(X0 + X1) / 2, H - 0.6, Z1]} s={[X1 - X0, 1.2, 0.3]} m={wallMat} />
      <B p={[(X0 + X1) / 2, H - 1.17, Z1 + 0.16]} s={[X1 - X0, 0.08, 0.02]} m={cutMat} cast={false} />
      <B p={[(X0 + X1) / 2, 0.5, Z1]} s={[X1 - X0, 1.0, 0.3]} m={wallMat} />
      <B p={[(X0 + X1) / 2, 1.0, Z1]} s={[X1 - X0, 0.04, 0.32]} m={cutMat} cast={false} />
      <B p={[X0 + 0.16, H / 2, Z1 - 0.2]} s={[0.04, H, 0.4]} m={cutMat} cast={false} />
      <B p={[X1 - 0.16, H / 2, Z1 - 0.2]} s={[0.04, H, 0.4]} m={cutMat} cast={false} />
      <mesh position={[(X0 + X1) / 2, H - 0.6, Z1 + 0.18]} material={sign}>
        <planeGeometry args={[7.2, 1.12]} />
      </mesh>
      {/* loading door on the right wall */}
      <B p={[X1 + 0.17, 2.4, 10]} s={[0.05, 4.8, 5]} m={M.cabinetDark} />
      <SawToothRoof />
    </group>
  )
}

function Vessel({ x, z, index }: { x: number; z: number; index: number }) {
  const shaft = useRef<Group>(null)
  useFrame((_, dt) => {
    if (shaft.current) shaft.current.rotation.y += dt * (2.4 + index * 0.3)
  })
  const legs = [0, 1, 2, 3].map((k) => [Math.cos((k * Math.PI) / 2 + Math.PI / 4) * 1.25, Math.sin((k * Math.PI) / 2 + Math.PI / 4) * 1.25])
  return (
    <group position={[x, 0, z]}>
      {legs.map(([lx, lz], i) => (
        <C key={i} p={[lx, 0.45, lz]} rad={0.09} h={0.9} seg={8} m={M.stainlessDark} />
      ))}
      <C p={[0, 0.85, 0]} rad={VESSEL_R * 0.92} rad2={VESSEL_R} h={0.2} seg={32} m={M.stainless} />
      <C p={[0, 2.45, 0]} rad={VESSEL_R} h={3.1} seg={36} m={M.stainless} open />
      <mesh position={[0, 2.45, 0]} material={M.stainlessInner}>
        <cylinderGeometry args={[VESSEL_R - 0.03, VESSEL_R - 0.03, 3.1, 36, 1, true]} />
      </mesh>
      <mesh position={[0, VESSEL_TOP, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.stainlessDark} castShadow>
        <torusGeometry args={[VESSEL_R, 0.05, 8, 40]} />
      </mesh>
      {/* paint surface */}
      <mesh position={[0, 3.55, 0]} rotation={[-Math.PI / 2, 0, 0]} material={paintMat}>
        <circleGeometry args={[VESSEL_R - 0.04, 36]} />
      </mesh>
      {/* agitator bridge + motor + rotating shaft */}
      <B p={[0, VESSEL_TOP + 0.12, 0]} s={[VESSEL_R * 2 + 0.2, 0.2, 0.3]} m={M.skid} />
      <C p={[0, VESSEL_TOP + 0.45, 0]} rad={0.3} h={0.45} seg={16} m={M.stainlessDark} />
      <C p={[0, VESSEL_TOP + 0.95, 0]} rad={0.32} h={0.6} seg={20} m={motorMat} />
      <C p={[0, VESSEL_TOP + 1.3, 0]} rad={0.2} h={0.12} seg={16} m={M.black} />
      <group ref={shaft} position={[0, 0, 0]}>
        <C p={[0, 3.75, 0]} rad={0.05} h={0.65} seg={10} m={M.post} />
        <B p={[0, 3.95, 0]} s={[0.36, 0.08, 0.08]} m={M.safetyYellow} />
        <B p={[0, 3.62, 0]} s={[0.9, 0.04, 0.16]} m={M.stainlessDark} />
      </group>
      {/* bottom outlet valve */}
      <C p={[0.9, 0.6, 0.9]} rad={0.06} h={0.3} seg={8} m={M.stainlessDark} />
    </group>
  )
}

function Hood({ x, z }: { x: number; z: number }) {
  const geom = useMemo(() => {
    const g = new CylinderGeometry(0.5, 2.25, HOOD_Y1 - HOOD_Y0, 4, 1, true)
    g.rotateY(Math.PI / 4)
    return g
  }, [])
  const mat = useMemo(() => {
    const m = M.galvanised.clone()
    m.side = DoubleSide
    m.flatShading = true
    return m
  }, [])
  return (
    <group>
      <mesh geometry={geom} material={mat} position={[x, (HOOD_Y0 + HOOD_Y1) / 2, z]} castShadow />
      <DuctRun a={[x, HOOD_Y1, z]} b={[x, COLLECTOR_Y, z]} size={0.62} cast={false} />
      <DuctRun a={[x, COLLECTOR_Y, z + 0.31]} b={[x, COLLECTOR_Y, 0]} size={0.62} cast={false} />
    </group>
  )
}

function DrumStation() {
  return (
    <group position={[-32, 0, 9]}>
      {/* roller conveyor */}
      {[-0.55, 0.55].map((z) => (
        <B key={z} p={[0, 0.55, z]} s={[6, 0.12, 0.08]} m={M.stainlessDark} />
      ))}
      {Array.from({ length: 13 }, (_, i) => -2.9 + i * 0.48).map((x) => (
        <C key={x} p={[x, 0.6, 0]} rad={0.05} h={1.1} axis="z" seg={8} m={M.post} cast={false} />
      ))}
      {[-2.8, 0, 2.8].map((x) => (
        <B key={x} p={[x, 0.27, 0]} s={[0.1, 0.55, 1.1]} m={M.stainlessDark} />
      ))}
      {/* drums */}
      {[-2.2, -1.4, 1.2, 2.0].map((x) => (
        <group key={x}>
          <C p={[x, 1.1, 0]} rad={0.29} h={0.88} seg={20} m={drumMat} />
          {[0.8, 1.4].map((y) => (
            <mesh key={y} position={[x, y, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.stainlessDark}>
              <torusGeometry args={[0.295, 0.015, 6, 20]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* filling gantry and lance */}
      <B p={[0, 1.8, -0.9]} s={[0.18, 3.6, 0.18]} m={M.skid} />
      <B p={[0, 3.4, -0.4]} s={[0.18, 0.18, 1.2]} m={M.skid} />
      <C p={[0, 2.6, 0]} rad={0.07} h={1.4} seg={10} m={M.stainless} />
      <B p={[0, 3.3, 0]} s={[0.3, 0.3, 0.3]} m={M.stainlessDark} />
      {/* scale platform + control box */}
      <B p={[0, 0.66, 0]} s={[0.9, 0.06, 0.9]} m={M.stainlessDark} />
      <B p={[1.0, 1.4, -1.0]} s={[0.4, 0.5, 0.2]} m={M.cabinetGrey} />
      {/* product line from vessel 3 */}
      <Tube
        pts={[
          [-7.1, 0.6, -4.1],
          [-6.5, 0.25, -3.0],
          [-3.0, 0.25, -1.5],
          [-0.6, 0.25, -1.1],
          [-0.1, 2.4, -0.95],
          [0, 3.25, -0.6],
        ]}
        rad={0.05}
        m={M.stainlessDark}
      />
    </group>
  )
}

function Walkway() {
  return (
    <group>
      <B p={[-50, 4.0, 1.5]} s={[26, 0.08, 1.2]} m={M.stainlessDark} />
      {Array.from({ length: 9 }, (_, i) => -62 + i * 3).map((x) => (
        <B key={x} p={[x, 2.0, 0.95]} s={[0.12, 4.0, 0.12]} m={M.skid} />
      ))}
      <B p={[-50, 5.05, 0.9]} s={[26, 0.06, 0.06]} m={railMat} />
      <B p={[-50, 4.55, 0.9]} s={[26, 0.05, 0.05]} m={railMat} />
      {Array.from({ length: 14 }, (_, i) => -62.5 + i * 2).map((x) => (
        <B key={x} p={[x, 4.55, 0.9]} s={[0.05, 1.0, 0.05]} m={railMat} />
      ))}
    </group>
  )
}

function ToluTank() {
  const flame = useMemo(() => new MeshStandardMaterial({ map: flameDiamondTexture(), transparent: true, alphaTest: 0.3 }), [])
  const label = useMemo(
    () =>
      new MeshStandardMaterial({
        map: textPlate('toluene', 1024, 200, [{ text: 'TOLUENE', size: 150, weight: 700, color: '#1E2420' }], { bg: '#ffffff', radius: 4 }),
      }),
    [],
  )
  return (
    <group position={[-80, 0, 28]}>
      {/* bund wall */}
      <B p={[0, 0.35, -3.4]} s={[14, 0.7, 0.25]} m={M.placeholderLight} />
      <B p={[0, 0.35, 3.4]} s={[14, 0.7, 0.25]} m={M.placeholderLight} />
      <B p={[-7, 0.35, 0]} s={[0.25, 0.7, 7]} m={M.placeholderLight} />
      <B p={[7, 0.35, 0]} s={[0.25, 0.7, 7]} m={M.placeholderLight} />
      <B p={[0, 0.04, 0]} s={[14, 0.08, 7]} m={M.placeholderLight} cast={false} />
      {/* saddles */}
      {[-3, 3].map((x) => (
        <B key={x} p={[x, 0.7, 0]} s={[0.5, 1.4, 3.4]} m={M.placeholder} />
      ))}
      <C p={[0, 3.0, 0]} rad={2.2} h={9} axis="x" seg={36} m={M.white} />
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[sd * 4.5, 3.0, 0]} scale={[0.45, 1, 1]} material={M.white} castShadow>
          <sphereGeometry args={[2.2, 28, 18, sd > 0 ? 0 : Math.PI, Math.PI]} />
        </mesh>
      ))}
      {/* manway, vent, ladder */}
      <C p={[1.5, 5.3, 0]} rad={0.35} h={0.3} seg={16} m={M.white} />
      <C p={[-2, 5.6, 0]} rad={0.08} h={0.9} seg={8} m={M.stainlessDark} />
      <C p={[-2, 6.1, 0]} rad={0.18} h={0.12} seg={12} m={M.stainlessDark} />
      {[-0.25, 0.25].map((dz) => (
        <B key={dz} p={[3.8, 2.7, 2.3 + dz]} s={[0.05, 5.2, 0.05]} m={M.stainlessDark} />
      ))}
      {Array.from({ length: 12 }, (_, i) => 0.4 + i * 0.4).map((y) => (
        <B key={y} p={[3.8, y, 2.3]} s={[0.04, 0.04, 0.5]} m={M.stainlessDark} cast={false} />
      ))}
      {/* markings on the side facing the plant road (+z) */}
      <mesh position={[1.4, 3.1, 2.205]} material={label}>
        <planeGeometry args={[4.2, 0.82]} />
      </mesh>
      <mesh position={[-1.9, 3.1, 2.21]} material={flame}>
        <planeGeometry args={[1.5, 1.5]} />
      </mesh>
      {/* supply line to the plant */}
      <Tube
        pts={[
          [4.5, 1.0, -1.0],
          [6.5, 0.4, -2.0],
          [9.5, 0.4, -6.0],
          [10.1, 0.4, -8.2],
        ]}
        rad={0.08}
        m={M.stainlessDark}
      />
    </group>
  )
}

/* ------------------------------------------------- toluene vapour rising --- */

const PER_VESSEL = 140

function VapourParticles() {
  const quality = useStore((s) => s.quality)
  const mesh = useRef<InstancedMesh>(null)
  const n = PER_VESSEL * VESSELS.length
  const sim = useMemo(() => {
    const t = new Float32Array(n)
    const a = new Float32Array(n)
    const r = new Float32Array(n)
    const sp = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      t[i] = Math.random()
      a[i] = Math.random() * Math.PI * 2
      r[i] = Math.sqrt(Math.random()) * (VESSEL_R - 0.15)
      sp[i] = 0.12 + Math.random() * 0.08
    }
    return { t, a, r, sp }
  }, [n])
  const dummy = useMemo(() => new Object3D(), [])
  const mat = useMemo(() => new MeshBasicMaterial({ color: new Color(COLORS.toluene), toneMapped: false, transparent: true, opacity: 0.9 }), [])
  useFrame((state, dtRaw) => {
    const m = mesh.current
    if (!m) return
    const on = FACTORY_STEPS.includes(store.get().step) || store.get().step === S.intro || store.get().step === S.overview || store.get().step === S.system
    m.visible = on
    if (!on) return
    const dt = Math.min(dtRaw, 0.1)
    const count = quality === 'high' ? n : Math.floor(n / 2)
    m.count = count
    const time = state.clock.elapsedTime
    for (let i = 0; i < count; i++) {
      sim.t[i] += sim.sp[i] * dt
      if (sim.t[i] > 1) sim.t[i] -= 1
      const v = VESSELS[i % VESSELS.length]
      const t = sim.t[i]
      // rise from the paint surface (y 3.6) into the hood throat (y 7.0), converging towards the axis
      const y = 3.6 + t * (HOOD_Y1 + 0.3 - 3.6)
      const conv = 1 - Math.pow(Math.max(0, (y - HOOD_Y0 + 0.8) / (HOOD_Y1 - HOOD_Y0 + 1.1)), 1.5)
      const rr = sim.r[i] * Math.max(0.12, Math.min(1, conv)) * (1 + 0.15 * Math.sin(time + i))
      const ang = sim.a[i] + t * 1.8
      dummy.position.set(v[0] + Math.cos(ang) * rr, y, v[1] + Math.sin(ang) * rr)
      dummy.scale.setScalar(Math.max(0.001, Math.min(1, t * 8, (1 - t) * 10)) * 0.75)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, n]} material={mat} frustumCulled={false}>
      <sphereGeometry args={[0.1, 8, 6]} />
    </instancedMesh>
  )
}

export function Factory() {
  const lights = useRef<(PointLight | null)[]>([])
  useFrame(() => {
    const on = FACTORY_STEPS.includes(store.get().step) || store.get().step === S.workers
    lights.current.forEach((l) => l && (l.intensity = on ? 70 : 0))
  })
  return (
    <group>
      <Shell />
      {VESSELS.map(([x, z], i) => (
        <group key={x}>
          <Vessel x={x} z={z} index={i} />
          <Hood x={x} z={z} />
        </group>
      ))}
      {/* collector duct under the roof, leaving through the right wall into the main exhaust */}
      <DuctRun a={[-61, COLLECTOR_Y, 0]} b={[-25, COLLECTOR_Y, 0]} cast={false} />
      <Walkway />
      <DrumStation />
      <ToluTank />
      <VapourParticles />
      {[-58, -42].map((x, i) => (
        <pointLight
          key={x}
          ref={(l) => {
            lights.current[i] = l
          }}
          position={[x, 8.6, 9]}
          color="#fff1dc"
          intensity={0}
          distance={30}
          decay={1.5}
        />
      ))}
      {/* fixed overhead rods to give the hoods visible hangers */}
      {VESSELS.map(([x, z]) => (
        <Rod key={x} a={[x - 1.6, HOOD_Y1 - 0.4, z]} b={[x - 1.6, H, z]} rad={0.03} m={M.stainlessDark} seg={6} />
      ))}
      <Label id="f-vessel" position={[-50, VESSEL_TOP + 1.6, 4]} steps={FACTORY_STEPS} text="Mixing vessel with agitator" prefer={[-30, -120]} />
      <Label id="f-hood" position={[-40, HOOD_Y1 - 0.4, 6]} steps={FACTORY_STEPS} text="Extraction hood" prefer={[60, -80]} />
      <Label id="f-duct" position={[-30, COLLECTOR_Y, 0]} steps={FACTORY_STEPS} text="To main exhaust duct" prefer={[60, -60]} />
      <Label id="f-drums" position={[-32, 1.6, 9]} steps={FACTORY_STEPS} text="Drum filling" prefer={[60, 40]} />
      <Label id="f-tank" position={[-80, 5.4, 28]} steps={FACTORY_STEPS} text="Toluene storage tank" prefer={[-40, -80]} />
      <Hotspot id="hs-toluene" index={0} position={[-60, 5.3, 4.6]} steps={FACTORY_STEPS} />
    </group>
  )
}
