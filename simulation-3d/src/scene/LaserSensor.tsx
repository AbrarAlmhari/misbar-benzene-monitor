import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import {
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
  type Material,
} from 'three'
import { B, C, Rod, Tube, type V3 } from './prims'
import { COLORS, glow, M } from './materials'
import { breadboardTexture, monitorTexture, rackTexture, scopeTexture, textPlate } from './textures'
import { Anchor, Hotspot, Label } from './Labels'
import { cavityProgress, S, smooth } from './anim'
import { store, stepTime, useStore } from '../state/store'
import { NEW_STORY } from '../config'

/** Beam height above the breadboard (m). */
const H = 0.075
/** Ring radius of the off-axis spot pattern (7 mm circle). */
const RING = 0.0035
/** Cell axis sits one ring radius below the beam so the beam enters at the top of the ring. */
const AXIS_Y = H - RING
const CELL_Z = -0.06
const CELL_HALF = 0.025
/** Start angle of the tube half that is cut away in the cavity view (faces front/up). */
const CUT_FROM = -1.17
const LENS_X = 0.075
const DET_X = LENS_X + 0.04

const OPEN_STEPS = [S.sensorOverview, S.cavity, S.spectrum, S.dnn, S.gateway, S.laptop, S.dashboard]
// the new scenarios show the sensor without explaining its parts (the judges know how it works)
const OVERVIEW = NEW_STORY ? [] : [S.sensorOverview]

/* --------------------------------------------------------- small parts --- */

function PostStack({ x, z, top }: { x: number; z: number; top: number }) {
  // post + post holder + clamp base from the board up to `top`
  return (
    <group position={[x, 0, z]}>
      <B p={[0, 0.003, 0]} s={[0.026, 0.006, 0.05]} m={M.anodised} />
      <C p={[0, 0.006 + 0.018, 0]} rad={0.0095} h={0.036} seg={16} m={M.anodised} />
      <C p={[0, (top + 0.04) / 2, 0]} rad={0.0063} h={top - 0.04} seg={14} m={M.post} />
    </group>
  )
}

/** Kinematic mirror mount. The mirror face looks along -x of the local frame before `rotY`. */
function MirrorMount({ p, rotY, mirror = M.mirror, flip = false }: { p: V3; rotY: number; mirror?: Material; flip?: boolean }) {
  return (
    <group position={p}>
      <group rotation={[0, rotY, 0]}>
        <C p={[0, 0, 0]} rad={0.0127} h={0.006} axis="x" seg={28} m={mirror} />
        <B p={[0.008, 0, 0]} s={[0.008, 0.042, 0.042]} m={M.anodised} />
        <B p={[0.021, 0, 0]} s={[0.008, 0.042, 0.042]} m={M.anodised} />
        {[
          [0.014, 0.014],
          [-0.014, 0.014],
          [0.014, -0.014],
        ].map(([y, z], i) => (
          <C key={i} p={[0.032, y, z]} rad={0.0042} h={0.016} axis="x" seg={10} m={M.post} />
        ))}
        {flip && (
          <group>
            <C p={[0.015, -0.026, 0]} rad={0.005} h={0.05} axis="z" seg={12} m={M.post} />
            <B p={[0.015, -0.028, 0.03]} s={[0.006, 0.006, 0.02]} m={M.anodised} />
            <C p={[0.015, -0.028, 0.042]} rad={0.005} h={0.01} axis="z" seg={10} m={M.emergencyRed} />
          </group>
        )}
      </group>
      <group position={[0, -p[1], 0]}>
        <PostStack x={0} z={0} top={p[1] - 0.021} />
      </group>
    </group>
  )
}

/** Glowing beam segment. */
function Beam({ a, b, color, rad = 0.0011, k = 3 }: { a: V3; b: V3; color: string; rad?: number; k?: number }) {
  const mat = useMemo(() => new MeshBasicMaterial({ color: glow(color, k), toneMapped: false }), [color, k])
  return <Rod a={a} b={b} rad={rad} m={mat} seg={8} cast={false} />
}

/* ---------------------------------------------------------- optical parts --- */

function InterbandCascadeLaser() {
  const fins = Array.from({ length: 9 }, (_, i) => -0.032 + i * 0.008)
  return (
    <group position={[-0.235, 0, 0.12]}>
      <B p={[0, 0.006, 0]} s={[0.085, 0.012, 0.075]} m={M.copperFin} />
      {fins.map((z) => (
        <B key={z} p={[0, 0.012 + 0.022, z]} s={[0.08, 0.044, 0.0025]} m={M.copperFin} />
      ))}
      <B p={[0, 0.058, 0]} s={[0.08, 0.004, 0.07]} m={M.copperFin} />
      {/* laser package */}
      <B p={[0, H, 0]} s={[0.07, 0.034, 0.05]} m={M.gold} />
      <B p={[0.0, H + 0.018, 0]} s={[0.06, 0.003, 0.04]} m={M.anodised} />
      <C p={[0.04, H, 0]} rad={0.007} h={0.012} axis="x" seg={16} m={M.anodised} />
      {/* driver + TEC cables */}
      <Tube
        pts={[
          [-0.035, H, 0.01],
          [-0.06, H - 0.01, 0.0],
          [-0.065, 0.02, -0.06],
          [-0.06, 0.006, -0.2],
        ]}
        rad={0.0025}
        m={M.cable}
      />
      <Tube
        pts={[
          [-0.035, H - 0.008, -0.012],
          [-0.055, H - 0.02, -0.02],
          [-0.055, 0.015, -0.08],
          [-0.05, 0.006, -0.2],
        ]}
        rad={0.002}
        m={M.emergencyRed}
      />
    </group>
  )
}

function AlignmentLaser() {
  return (
    <group position={[-0.262, 0, CELL_Z]}>
      <C p={[0, H, 0]} rad={0.011} h={0.07} axis="x" seg={20} m={M.black} />
      <C p={[0.037, H, 0]} rad={0.007} h={0.006} axis="x" seg={16} m={M.post} />
      <C p={[-0.037, H, 0]} rad={0.006} h={0.006} axis="x" seg={12} m={M.post} />
      {[-0.02, 0.02].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <B p={[0, H - 0.014, 0]} s={[0.012, 0.012, 0.03]} m={M.anodised} />
          <PostStack x={0} z={0} top={H - 0.02} />
        </group>
      ))}
      <Tube
        pts={[
          [-0.04, H, 0],
          [-0.05, H - 0.02, 0.0],
          [-0.04, 0.006, -0.06],
          [-0.02, 0.006, -0.12],
        ]}
        rad={0.0018}
        m={M.cable}
      />
    </group>
  )
}

function OpticalCell({ tubeMat }: { tubeMat: Material }) {
  const mountX = CELL_HALF + 0.004 + 0.006
  return (
    <group position={[0, AXIS_Y, CELL_Z]}>
      {/* cell body: the half facing the cavity camera fades away to make a clean cutaway */}
      <mesh rotation={[0, 0, Math.PI / 2]} material={M.stainlessInner}>
        <cylinderGeometry args={[0.016, 0.016, CELL_HALF * 2, 32, 1, true, CUT_FROM + Math.PI, Math.PI]} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} material={tubeMat}>
        <cylinderGeometry args={[0.016, 0.016, CELL_HALF * 2, 32, 1, true, CUT_FROM, Math.PI]} />
      </mesh>
      {/* ZnSe mirrors (slightly yellow) + retaining rings leaving ~9 mm exposed */}
      {[-1, 1].map((sd) => (
        <group key={sd}>
          <C p={[sd * (CELL_HALF + 0.002), 0, 0]} rad={0.0127} h={0.004} axis="x" seg={32} m={M.znse} />
          <mesh position={[sd * (CELL_HALF - 0.0002), 0, 0]} rotation={[0, sd > 0 ? -Math.PI / 2 : Math.PI / 2, 0]} material={M.anodised}>
            <ringGeometry args={[0.0046, 0.0156, 32]} />
          </mesh>
          <B p={[sd * mountX, 0, 0]} s={[0.012, 0.05, 0.05]} m={M.anodised} />
          {[
            [0.017, 0.017],
            [-0.017, 0.017],
            [0.017, -0.017],
          ].map(([y, z], i) => (
            <C key={i} p={[sd * (mountX + 0.01), y, z]} rad={0.004} h={0.012} axis="x" seg={10} m={M.post} />
          ))}
          <group position={[sd * mountX, -AXIS_Y, 0]}>
            <PostStack x={0} z={0} top={AXIS_Y - 0.025} />
          </group>
        </group>
      ))}
      {/* gas inlet / exit on the bottom */}
      {[-0.014, 0.014].map((x) => (
        <C key={x} p={[x, -0.022, 0]} rad={0.0028} h={0.014} seg={10} m={M.tubeSteel} />
      ))}
      {/* small blue pressure sensor */}
      <C p={[0, 0.02, 0]} rad={0.0035} h={0.01} seg={10} m={M.tubeSteel} />
      <C p={[0, 0.03, 0]} rad={0.008} h={0.016} seg={20} m={M.sensorBlue} />
      <Tube
        pts={[
          [0, 0.038, 0],
          [0.006, 0.05, -0.01],
          [0.02, 0.05, -0.05],
          [0.05, -AXIS_Y + 0.006, -0.11],
        ]}
        rad={0.0015}
        m={M.cable}
      />
    </group>
  )
}

function Lens() {
  const mat = M.lensCaF2
  return (
    <group position={[LENS_X, AXIS_Y, CELL_Z]}>
      <C p={[0, 0, 0]} rad={0.0127} h={0.003} axis="x" seg={32} m={mat} cast={false} />
      <mesh position={[0.0015, 0, 0]} rotation={[0, 0, -Math.PI / 2]} material={mat}>
        <sphereGeometry args={[0.016, 24, 8, 0, Math.PI * 2, 0, 0.9]} />
      </mesh>
      <mesh rotation={[0, Math.PI / 2, 0]} material={M.anodised} castShadow>
        <torusGeometry args={[0.0145, 0.0032, 10, 32]} />
      </mesh>
      <group position={[0, -AXIS_Y, 0]}>
        <PostStack x={0} z={0} top={AXIS_Y - 0.016} />
      </group>
    </group>
  )
}

function Photodetector() {
  const fins = Array.from({ length: 6 }, (_, i) => 0.03 + i * 0.006)
  return (
    <group position={[DET_X, AXIS_Y, CELL_Z]}>
      <C p={[-0.004, 0, 0]} rad={0.007} h={0.008} axis="x" seg={20} m={M.anodised} />
      <C p={[-0.0082, 0, 0]} rad={0.0045} h={0.0006} axis="x" seg={20} m={M.glass} />
      <B p={[0.014, 0, 0]} s={[0.028, 0.046, 0.046]} m={M.detectorBlue} />
      {fins.map((x) => (
        <B key={x} p={[x, 0, 0]} s={[0.003, 0.05, 0.05]} m={M.copperFin} />
      ))}
      <B p={[0.014, 0.024, 0]} s={[0.02, 0.003, 0.03]} m={M.copperFin} />
      <group position={[0.01, -AXIS_Y, 0]}>
        <PostStack x={0} z={0} top={AXIS_Y - 0.023} />
      </group>
    </group>
  )
}

function GasHandling() {
  return (
    <group>
      {/* 3-way selector valve */}
      <group position={[0.2, 0, 0.11]}>
        <B p={[0, 0.006, 0]} s={[0.06, 0.012, 0.06]} m={M.anodised} />
        <B p={[0, 0.03, 0]} s={[0.036, 0.036, 0.036]} m={M.stainless} />
        <C p={[0, 0.06, 0]} rad={0.013} h={0.024} seg={16} m={M.black} />
        <B p={[0, 0.076, 0]} s={[0.04, 0.008, 0.008]} m={M.emergencyRed} />
        {[
          [0.026, 0, 0],
          [0, 0, 0.026],
          [-0.026, 0, 0],
        ].map(([x, , z], i) => (
          <C key={i} p={[x, 0.03, z]} rad={0.004} h={0.018} axis={x !== 0 ? 'x' : 'z'} seg={10} m={M.tubeSteel} />
        ))}
      </group>
      {/* sample pump */}
      <group position={[0.21, 0, -0.1]}>
        <B p={[0, 0.004, 0]} s={[0.08, 0.008, 0.05]} m={M.anodised} />
        <C p={[-0.012, 0.03, 0]} rad={0.02} h={0.05} axis="x" seg={20} m={M.black} />
        <B p={[0.026, 0.03, 0]} s={[0.026, 0.044, 0.044]} m={M.stainless} />
        <C p={[0.026, 0.056, 0]} rad={0.006} h={0.01} seg={10} m={M.tubeSteel} />
      </group>
      {/* sample lines: P0 / P1 / P2 in from the back, valve -> cell inlet, cell exit -> pump -> vent */}
      {[0.11, 0.13, 0.15].map((z, i) => (
        <Tube
          key={i}
          pts={[
            [0.33, 0.012 + i * 0.006, -0.25],
            [0.3, 0.012 + i * 0.006, -0.05 + i * 0.02],
            [0.26, 0.03, z],
            [0.226, 0.03, 0.11 + (i - 1) * 0.002],
          ]}
          rad={0.0022}
          m={M.tubeSteel}
        />
      ))}
      <Tube
        pts={[
          [0.174, 0.03, 0.11],
          [0.1, 0.012, 0.08],
          [-0.014, 0.012, 0.0],
          [-0.014, 0.012, CELL_Z],
          [-0.014, AXIS_Y - 0.03, CELL_Z],
        ]}
        rad={0.0022}
        m={M.tubeSteel}
      />
      <Tube
        pts={[
          [0.014, AXIS_Y - 0.03, CELL_Z],
          [0.016, 0.012, CELL_Z - 0.01],
          [0.06, 0.01, -0.1],
          [0.17, 0.03, -0.1],
          [0.18, 0.03, -0.1],
        ]}
        rad={0.0022}
        m={M.tubeSteel}
      />
      <Tube
        pts={[
          [0.236, 0.062, -0.1],
          [0.25, 0.08, -0.12],
          [0.28, 0.06, -0.17],
          [0.32, 0.03, -0.25],
        ]}
        rad={0.003}
        m={M.cable}
      />
    </group>
  )
}

/* ------------------------------------------------ off-axis bounce pattern --- */

const HITS = 22 // 11 spots on each mirror
const PHI = (2 * Math.PI * 5) / 11

function hitPoint(i: number): Vector3 {
  const ang = Math.PI / 2 + i * PHI
  const x = i % 2 === 0 ? -CELL_HALF : CELL_HALF
  return new Vector3(x, AXIS_Y + RING * Math.sin(ang), CELL_Z + RING * Math.cos(ang))
}

function OffAxisBounces() {
  const group = useRef<Group>(null)
  const segs = useRef<(Mesh | null)[]>([])
  const spots = useRef<(Mesh | null)[]>([])
  const data = useMemo(() => {
    const pts = Array.from({ length: HITS }, (_, i) => hitPoint(i))
    const up = new Vector3(0, 1, 0)
    const segments = pts.slice(0, -1).map((a, i) => {
      const b = pts[i + 1]
      const d = b.clone().sub(a)
      return { a, len: d.length(), q: new Quaternion().setFromUnitVectors(up, d.normalize()) }
    })
    const geo = new CylinderGeometry(0.00028, 0.00028, 1, 6)
    geo.translate(0, 0.5, 0)
    const spotGeo = new SphereGeometry(0.0005, 12, 8)
    const beamMat = new MeshBasicMaterial({ color: glow(COLORS.ir, 3.2), toneMapped: false, transparent: true, opacity: 0.9 })
    const spotMat = new MeshBasicMaterial({ color: glow('#ffb46b', 2.6), toneMapped: false })
    return { pts, segments, geo, spotGeo, beamMat, spotMat }
  }, [])

  useFrame(() => {
    const { step } = store.get()
    const on = step === S.cavity
    if (group.current) group.current.visible = on
    if (!on) return
    const p = cavityProgress(stepTime())
    const f = p * (HITS - 1)
    data.segments.forEach((s, i) => {
      const m = segs.current[i]
      if (!m) return
      const frac = Math.min(1, Math.max(0, f - i))
      m.visible = frac > 0
      m.scale.set(1, Math.max(1e-4, s.len * frac), 1)
    })
    spots.current.forEach((m, i) => {
      if (m) m.visible = f >= i - 0.001 && p > 0
    })
  })

  return (
    <group ref={group} visible={false} name="offaxis-bounces">
      {data.segments.map((s, i) => (
        <mesh
          key={i}
          ref={(m) => {
            segs.current[i] = m
          }}
          geometry={data.geo}
          material={data.beamMat}
          position={s.a}
          quaternion={s.q}
        />
      ))}
      {data.pts.map((pt, i) => (
        <mesh
          key={i}
          ref={(m) => {
            spots.current[i] = m
          }}
          geometry={data.spotGeo}
          material={data.spotMat}
          position={pt}
        />
      ))}
    </group>
  )
}

/* ----------------------------------------------------------- breadboard --- */

function Breadboard() {
  const quality = useStore((s) => s.quality)
  const k = quality === 'high' ? 4.5 : 1.6
  const boardMat = useMemo(
    () => new MeshStandardMaterial({ map: breadboardTexture(), metalness: 0.35, roughness: 0.55 }),
    [],
  )
  const tubeMat = useMemo(() => {
    const m = M.stainless.clone()
    m.transparent = true
    return m
  }, [])
  const insideBeams = useRef<Group>(null)
  useFrame((_, dt) => {
    const cav = store.get().step === S.cavity
    const target = cav ? 0 : 1
    tubeMat.opacity += (target - tubeMat.opacity) * Math.min(1, dt * 3)
    tubeMat.depthWrite = tubeMat.opacity > 0.95
    tubeMat.visible = tubeMat.opacity > 0.01
    if (insideBeams.current) insideBeams.current.visible = !cav
  })

  // beam path
  const icl: V3 = [-0.195, H, 0.12]
  const pm: V3 = [-0.15, H, 0.12]
  const fm: V3 = [-0.15, H, CELL_Z]
  const entry: V3 = [-CELL_HALF, H, CELL_Z]
  const exitB: V3 = [CELL_HALF + 0.004, AXIS_Y, CELL_Z]
  const lens: V3 = [LENS_X, AXIS_Y, CELL_Z]
  const det: V3 = [DET_X - 0.008, AXIS_Y, CELL_Z]
  const red0: V3 = [-0.225, H, CELL_Z]
  const redOff = 0.0016

  return (
    <group>
      <mesh position={[0, -0.03, 0]} material={boardMat} castShadow receiveShadow>
        <boxGeometry args={[0.6, 0.06, 0.4]} />
      </mesh>
      <InterbandCascadeLaser />
      <MirrorMount p={[pm[0], H, pm[2]]} rotY={-Math.PI / 4} />
      <MirrorMount p={[fm[0], H, fm[2]]} rotY={(3 * Math.PI) / 4} flip />
      <AlignmentLaser />
      <OpticalCell tubeMat={tubeMat} />
      <Lens />
      <Photodetector />
      <GasHandling />

      {/* infrared beam (drawn orange) */}
      <Beam a={icl} b={pm} color={COLORS.ir} k={k} />
      <Beam a={pm} b={fm} color={COLORS.ir} k={k} />
      <Beam a={fm} b={entry} color={COLORS.ir} k={k} />
      {/* 670 nm alignment beam (red), co-aligned after the flip mirror */}
      <Beam a={red0} b={[fm[0], H, CELL_Z]} color={COLORS.red670} rad={0.001} k={k * 1.3} />
      <Beam a={[fm[0], H + redOff, CELL_Z]} b={[entry[0], H + redOff, CELL_Z]} color={COLORS.red670} rad={0.0008} k={k * 1.3} />
      <group ref={insideBeams}>
        <Beam a={[-CELL_HALF, AXIS_Y, CELL_Z]} b={[CELL_HALF, AXIS_Y, CELL_Z]} color={COLORS.ir} rad={0.0016} k={k * 0.6} />
      </group>
      <Beam a={exitB} b={lens} color={COLORS.ir} rad={0.0016} k={k * 0.8} />
      <Beam a={lens} b={det} color={COLORS.ir} rad={0.0008} k={k} />
      <OffAxisBounces />

      {/* labels */}
      <Label id="s-icl" position={[-0.235, H + 0.02, 0.12]} steps={OVERVIEW} text={'Interband cascade laser · 3.29 µm'} prefer={[-60, 70]} priority={5} />
      <Label id="s-pm" position={[pm[0], H + 0.013, pm[2]]} steps={OVERVIEW} text="Plane mirror" prefer={[40, 80]} />
      <Label id="s-align" position={[-0.262, H + 0.012, CELL_Z]} steps={OVERVIEW} text={'Alignment laser · 670 nm'} prefer={[-60, -70]} priority={4} />
      <Label id="s-fm" position={[fm[0], H + 0.014, fm[2]]} steps={OVERVIEW} text="Flip mirror" prefer={[-10, -90]} priority={3} />
      <Label id="s-cell" position={[0, AXIS_Y + 0.017, CELL_Z]} steps={OVERVIEW} text={'Optical cell · 5 cm'} prefer={[0, -110]} priority={6} />
      <Label id="s-mirrors" position={[CELL_HALF + 0.01, AXIS_Y + 0.025, CELL_Z]} steps={OVERVIEW} text={'Cavity mirrors (ZnSe, ×2)'} prefer={[50, -90]} priority={5} />
      <Label id="s-lens" position={[LENS_X, AXIS_Y + 0.016, CELL_Z]} steps={OVERVIEW} text={'Focusing lens · f = 40 mm'} prefer={[30, 90]} priority={2} />
      <Label id="s-det" position={[DET_X + 0.02, AXIS_Y + 0.026, CELL_Z]} steps={OVERVIEW} text="Photodetector" prefer={[60, -60]} priority={4} />

      <Label id="c-cell" position={[0, AXIS_Y + 0.017, CELL_Z]} steps={[S.cavity]} text={'Optical cell · physical length 5 cm'} prefer={[-40, -120]} priority={4} />
      <Hotspot id="hs-mirrors" index={0} position={[CELL_HALF, AXIS_Y - 0.009, CELL_Z + 0.006]} steps={[S.cavity]} />
    </group>
  )
}

/* ------------------------------------------------------------- cabinet --- */

function RackUnit({ y, title, readout }: { y: number; title: string; readout: string }) {
  const mat = useMemo(() => new MeshBasicMaterial({ map: rackTexture(title, readout), toneMapped: true }), [title, readout])
  return (
    <group position={[0, y, 0.27]}>
      <B s={[0.72, 0.085, 0.12]} m={M.cabinetDark} />
      <mesh position={[0, 0, 0.061]} material={mat}>
        <planeGeometry args={[0.6, 0.075]} />
      </mesh>
      {[-0.34, 0.34].map((x) => (
        <B key={x} p={[x, 0, 0.07]} s={[0.012, 0.06, 0.02]} m={M.post} />
      ))}
    </group>
  )
}

function Cabinet() {
  const door = useRef<Group>(null)
  const drawer = useRef<Group>(null)
  const open = useRef(OPEN_STEPS.includes(store.get().step) ? 1 : 0)
  const badge = useMemo(
    () =>
      new MeshStandardMaterial({
        map: textPlate(
          'sensor-badge',
          1400,
          190,
          [
            { text: 'Illustrative model of a published research setup', size: 60, weight: 600 },
            { text: '— not the actual device', size: 52, weight: 500, color: '#4F8A6B' },
          ],
          { bg: '#FAF8F2', border: '#0E2A3B', radius: 14 },
        ),
        color: '#cfccc4',
        roughness: 0.85,
      }),
    [],
  )
  const doorPlate = useMemo(
    () =>
      new MeshStandardMaterial({
        map: textPlate('btex-door', 600, 120, [{ text: 'BTEX LASER ANALYSER', size: 52, weight: 700, color: '#ffffff' }], { bg: '#0E2A3B', radius: 10 }),
      }),
    [],
  )

  useFrame((_, dt) => {
    const target = OPEN_STEPS.includes(store.get().step) ? 1 : 0
    open.current += Math.sign(target - open.current) * Math.min(Math.abs(target - open.current), dt / 1.8)
    const o = open.current
    if (door.current) door.current.rotation.y = -1.95 * smooth(0, 0.6, o)
    if (drawer.current) drawer.current.position.z = 0.5 * smooth(0.3, 1, o)
  })

  const W = 0.8
  const Hc = 1.3
  const D = 0.7
  return (
    <group>
      {/* carcass */}
      <B p={[0, 0.04, 0]} s={[W, 0.08, D]} m={M.black} />
      <B p={[-W / 2 + 0.01, Hc / 2, 0]} s={[0.02, Hc, D]} m={M.cabinetGrey} />
      <B p={[W / 2 - 0.01, Hc / 2, 0]} s={[0.02, Hc, D]} m={M.cabinetGrey} />
      <B p={[0, Hc - 0.01, 0]} s={[W, 0.02, D]} m={M.cabinetGrey} />
      <B p={[0, Hc / 2, -D / 2 + 0.01]} s={[W, Hc, 0.02]} m={M.cabinetDark} />
      {/* front header with the device badge */}
      <B p={[0, Hc - 0.065, D / 2 - 0.01]} s={[W, 0.13, 0.02]} m={M.cabinetGrey} />
      <mesh position={[0, Hc - 0.065, D / 2 + 0.002]} material={badge}>
        <planeGeometry args={[0.74, 0.1]} />
      </mesh>
      {/* 19-inch rails */}
      {[-0.36, 0.36].map((x) => (
        <B key={x} p={[x, Hc / 2, D / 2 - 0.05]} s={[0.025, Hc - 0.1, 0.02]} m={M.post} />
      ))}
      <RackUnit y={1.06} title="ICL driver" readout="TEC OK" />
      <RackUnit y={0.52} title="Gas control" readout="P0 P1 P2" />
      <RackUnit y={0.4} title="Pump" readout="RUN" />
      <RackUnit y={0.22} title="Power" readout="24 V" />
      {/* door, hinged on the left front edge */}
      <group ref={door} position={[-W / 2, 0, D / 2 + 0.012]}>
        <B p={[W / 2, 0.62, 0]} s={[W, 1.08, 0.022]} m={M.cabinetGrey} />
        <B p={[W - 0.06, 0.66, 0.025]} s={[0.025, 0.24, 0.03]} m={M.black} />
        <mesh position={[W / 2, 0.98, 0.0115]} material={doorPlate}>
          <planeGeometry args={[0.36, 0.072]} />
        </mesh>
        {[0.28, 0.32, 0.36, 0.4].map((y) => (
          <B key={y} p={[W / 2, y, 0.012]} s={[0.5, 0.016, 0.004]} m={M.cabinetDark} cast={false} />
        ))}
        {[0.25, 0.95].map((y) => (
          <C key={y} p={[0, y, 0]} rad={0.012} h={0.08} seg={10} m={M.post} />
        ))}
      </group>
      {/* pull-out drawer with the optical breadboard */}
      <group ref={drawer}>
        <B p={[0, 0.81, 0]} s={[0.72, 0.02, 0.62]} m={M.cabinetDark} />
        {[-0.37, 0.37].map((x) => (
          <B key={x} p={[x, 0.8, -0.05]} s={[0.02, 0.04, 0.7]} m={M.post} />
        ))}
        <B p={[0, 0.84, 0.31]} s={[0.72, 0.06, 0.02]} m={M.cabinetGrey} />
        <group position={[0, 0.88, 0]}>
          <Breadboard />
        </group>
      </group>
    </group>
  )
}

/* ------------------------------------------------- PicoScope + computer --- */

function Bench() {
  const scope = useMemo(() => new MeshBasicMaterial({ map: scopeTexture(), toneMapped: false }), [])
  const mon = useMemo(() => new MeshBasicMaterial({ map: monitorTexture(), toneMapped: false }), [])
  const pico = useMemo(
    () =>
      new MeshStandardMaterial({
        map: textPlate('pico', 512, 80, [{ text: 'PicoScope', size: 44, weight: 700, color: '#ffffff' }], { bg: '#1f5fa8', radius: 4 }),
      }),
    [],
  )
  return (
    <group>
      {/* bench */}
      <group position={[1.1, 0, 0.1]}>
        <B p={[0, 0.83, 0]} s={[0.9, 0.04, 0.6]} m={M.benchTop} />
        {[
          [-0.42, -0.27],
          [0.42, -0.27],
          [-0.42, 0.27],
          [0.42, 0.27],
        ].map(([x, z], i) => (
          <B key={i} p={[x, 0.405, z]} s={[0.04, 0.81, 0.04]} m={M.cabinetDark} />
        ))}
        <B p={[0, 0.18, 0]} s={[0.84, 0.02, 0.54]} m={M.cabinetDark} />
      </group>
      {/* PicoScope */}
      <group position={[0.85, 0.85, 0.25]}>
        <B p={[0, 0.06, 0]} s={[0.2, 0.12, 0.16]} m={M.picoBlue} />
        <B p={[0, 0.066, 0.081]} s={[0.15, 0.085, 0.004]} m={M.black} />
        <mesh position={[0, 0.068, 0.084]} material={scope}>
          <planeGeometry args={[0.135, 0.075]} />
        </mesh>
        <mesh position={[0, 0.02, 0.0812]} material={pico}>
          <planeGeometry args={[0.1, 0.016]} />
        </mesh>
        {[-0.07, -0.04].map((x) => (
          <C key={x} p={[x, 0.02, 0.085]} rad={0.006} h={0.01} axis="z" seg={12} m={M.post} />
        ))}
      </group>
      {/* computer */}
      <group position={[1.24, 0.85, 0.02]}>
        <B p={[0, 0.005, 0]} s={[0.2, 0.01, 0.14]} m={M.black} />
        <B p={[0, 0.08, -0.02]} s={[0.04, 0.15, 0.02]} m={M.black} />
        <group position={[0, 0.27, 0]} rotation={[-0.06, -0.25, 0]}>
          <B s={[0.56, 0.34, 0.025]} m={M.black} />
          <mesh position={[0, 0.005, 0.0131]} material={mon}>
            <planeGeometry args={[0.53, 0.3]} />
          </mesh>
          <Anchor id="monitor-screen" kind="anchor" position={[0, 0, 0.02]} steps={[S.spectrum, S.dnn]} />
        </group>
        <B p={[-0.02, 0.012, 0.2]} s={[0.36, 0.014, 0.12]} m={M.cabinetDark} />
        <B p={[0.25, 0.012, 0.21]} s={[0.05, 0.016, 0.08]} m={M.cabinetDark} />
      </group>
    </group>
  )
}

/** Signal cable detector -> PicoScope -> computer, drawn dash-dot red as in the paper. */
function SignalCable() {
  const a: V3[] = [
    [DET_X + 0.06, 0.88 + AXIS_Y, 0.5 + CELL_Z],
    [0.33, 0.97, 0.43],
    [0.55, 0.95, 0.36],
    [0.75, 0.92, 0.3],
  ]
  const b: V3[] = [
    [0.95, 0.94, 0.2],
    [1.08, 0.93, 0.1],
    [1.2, 0.9, 0.02],
  ]
  const drawer = useRef<Group>(null)
  const open = useRef(0)
  useFrame((_, dt) => {
    const target = OPEN_STEPS.includes(store.get().step) ? 1 : 0
    open.current += (target - open.current) * Math.min(1, dt * 2)
    if (drawer.current) drawer.current.visible = open.current > 0.92
  })
  const col = '#d82a2a'
  return (
    <group ref={drawer}>
      {[a, b].map((pts, i) => (
        <group key={i}>
          <Line points={pts} color={col} lineWidth={2.4} dashed dashSize={0.03} gapSize={0.02} dashOffset={0} />
          <Line points={pts} color={col} lineWidth={2.4} dashed dashSize={0.006} gapSize={0.044} dashOffset={-0.037} />
        </group>
      ))}
    </group>
  )
}

export function LaserSensor() {
  return (
    <group>
      <Cabinet />
      <Bench />
      <SignalCable />
      <Label id="s-pico" position={[0.85, 0.99, 0.3]} steps={OVERVIEW} text="PicoScope (data acquisition)" prefer={[30, 90]} priority={3} />
      <Label id="s-pc" position={[1.24, 1.3, 0.04]} steps={OVERVIEW} text={'Computer · neural network'} prefer={[40, -70]} priority={3} />
    </group>
  )
}
