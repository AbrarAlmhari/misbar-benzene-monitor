import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, Mesh, MeshBasicMaterial, MeshStandardMaterial, PointLight, type Texture } from 'three'
import { B, C, S as Sph } from './prims'
import { M } from './materials'
import { laptopScreenTexture, openButtonTexture, textPlate, wallChartTexture } from './textures'
import { Anchor, Label } from './Labels'
import { S } from './anim'
import { store } from '../state/store'

export const ETMA_POS: [number, number, number] = [320, 0, 110]
/** Laptop screen centre in building-local coordinates. */
export const LAPTOP_LOCAL: [number, number, number] = [0, 1.08, -0.02]

const W = 16
const D = 10
const FLOOR_H = 3.6
const facade = new MeshStandardMaterial({ color: '#f1ece2', roughness: 0.85 })
const facadeDark = new MeshStandardMaterial({ color: '#c9bfae', roughness: 0.85 })
const glass = new MeshStandardMaterial({ color: '#7fa4b6', metalness: 0.3, roughness: 0.1, emissive: '#22404d', emissiveIntensity: 0.25 })
const officeFloor = new MeshStandardMaterial({ color: '#cfc6b6', roughness: 0.7 })
const deskMat = new MeshStandardMaterial({ color: '#c9a77c', roughness: 0.6 })
const chairMat = new MeshStandardMaterial({ color: '#2c3a3f', roughness: 0.7 })
const figureMat = new MeshStandardMaterial({ color: '#e9e6df', roughness: 0.7 })
const potMat = new MeshStandardMaterial({ color: '#b5653f', roughness: 0.8 })
const leafMat = new MeshStandardMaterial({ color: '#4f8a4a', roughness: 0.7, flatShading: true })
const cutMat = new MeshStandardMaterial({ color: '#d39b78', roughness: 0.8 })

function useLogo() {
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  useEffect(() => {
    const i = new Image()
    i.onload = () => setImg(i)
    i.src = './logo/misbar_logo_navy.png'
  }, [])
  return img
}

/** Stylised standing figure (architectural-model style). */
function Figure() {
  return (
    <group position={[0.85, 0, -0.35]} rotation={[0, -2.3, 0]}>
      {[-0.1, 0.1].map((x) => (
        <C key={x} p={[x, 0.45, 0]} rad={0.07} rad2={0.08} h={0.9} seg={10} m={chairMat} />
      ))}
      <C p={[0, 1.22, 0]} rad={0.2} rad2={0.17} h={0.68} seg={14} m={figureMat} />
      <Sph p={[0, 1.56, 0]} rad={0.17} m={figureMat} seg={14} />
      <Sph p={[0, 1.72, 0]} rad={0.11} m={figureMat} seg={12} />
      <C p={[0, 1.62, 0]} rad={0.07} h={0.12} seg={10} m={figureMat} />
      <mesh position={[0, 1.79, 0]} material={figureMat} castShadow>
        <sphereGeometry args={[0.115, 16, 12]} />
      </mesh>
      {/* arms: one pointing at the laptop */}
      <mesh position={[-0.24, 1.25, 0]} rotation={[0, 0, 0.12]} material={figureMat} castShadow>
        <capsuleGeometry args={[0.055, 0.5, 4, 8]} />
      </mesh>
      <mesh position={[0.2, 1.36, 0.2]} rotation={[1.1, 0, -0.2]} material={figureMat} castShadow>
        <capsuleGeometry args={[0.055, 0.5, 4, 8]} />
      </mesh>
    </group>
  )
}

function OfficeChair({ p, r = 0 }: { p: [number, number, number]; r?: number }) {
  return (
    <group position={p} rotation={[0, r, 0]}>
      {[0, 1, 2, 3, 4].map((k) => (
        <B key={k} p={[Math.cos((k * 2 * Math.PI) / 5) * 0.2, 0.05, Math.sin((k * 2 * Math.PI) / 5) * 0.2]} r={[0, -(k * 2 * Math.PI) / 5, 0]} s={[0.4, 0.04, 0.05]} m={M.black} />
      ))}
      <C p={[0, 0.27, 0]} rad={0.03} h={0.42} seg={8} m={M.post} />
      <B p={[0, 0.5, 0]} s={[0.48, 0.08, 0.46]} m={chairMat} />
      <B p={[0, 0.85, 0.22]} s={[0.46, 0.6, 0.07]} m={chairMat} />
    </group>
  )
}

function Plant({ p }: { p: [number, number, number] }) {
  return (
    <group position={p}>
      <C p={[0, 0.25, 0]} rad={0.2} rad2={0.24} h={0.5} seg={16} m={potMat} />
      {[0, 1, 2, 3, 4, 5, 6].map((k) => (
        <mesh key={k} position={[Math.cos(k) * 0.12, 0.75 + (k % 3) * 0.15, Math.sin(k) * 0.12]} rotation={[Math.cos(k) * 0.5, 0, Math.sin(k) * 0.5]} material={leafMat} castShadow>
          <coneGeometry args={[0.1, 0.7, 5]} />
        </mesh>
      ))}
    </group>
  )
}

export function Laptop() {
  const logo = useLogo()
  const [screen, setScreen] = useState<Texture | null>(null)
  useEffect(() => {
    if (logo) setScreen(laptopScreenTexture(logo))
  }, [logo])
  const screenMat = useMemo(() => new MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), [])
  useEffect(() => {
    screenMat.map = screen
    screenMat.needsUpdate = true
  }, [screen, screenMat])
  const btnMat = useMemo(() => new MeshBasicMaterial({ map: openButtonTexture(), transparent: true, toneMapped: false }), [])
  const btn = useRef<Mesh>(null)
  const base = useMemo(() => new Color('#ffffff'), [])
  useFrame(() => {
    const t = performance.now() / 1000
    const k = 0.5 + 0.5 * Math.sin(t * 3.4)
    if (btn.current) btn.current.scale.setScalar(1 + 0.06 * k)
    btnMat.color.copy(base).multiplyScalar(1 + 0.6 * k)
  })
  return (
    <group position={[0, 0.76, -0.12]}>
      {/* base */}
      <B p={[0, 0.01, -0.02]} s={[0.36, 0.02, 0.25]} m={M.cabinetDark} />
      <B p={[0, 0.021, 0.0]} s={[0.3, 0.003, 0.12]} m={M.black} cast={false} />
      {/* lid tilted back, screen facing -z (toward the cameras) */}
      <group position={[0, 0.02, 0.115]} rotation={[0.18, Math.PI, 0]}>
        <B p={[0, 0.12, 0]} s={[0.36, 0.24, 0.012]} m={M.cabinetDark} />
        <mesh position={[0, 0.12, 0.0065]} material={screenMat}>
          <planeGeometry args={[0.34, 0.2125]} />
        </mesh>
        <mesh ref={btn} position={[-0.07, 0.035, 0.0075]} material={btnMat}>
          <planeGeometry args={[0.15, 0.0273]} />
        </mesh>
      </group>
    </group>
  )
}

export function EtmaOffice() {
  const sign = useMemo(
    () =>
      new MeshStandardMaterial({
        map: textPlate('etma-sign', 1024, 260, [
          { text: 'ETMA', size: 150, weight: 700, color: '#ffffff' },
          { text: 'Environmental Technology & Management Association', size: 40, weight: 500, color: '#dff0e6' },
        ], { bg: '#0E2A3B', radius: 12 }),
      }),
    [],
  )
  const screen = useMemo(() => new MeshBasicMaterial({ map: wallChartTexture(), toneMapped: false }), [])
  const light = useRef<PointLight>(null)
  useFrame(() => {
    const s = store.get().step
    if (light.current) light.current.intensity = s >= S.etma ? 9 : 0
  })
  const fz = -D / 2 // front face (toward the road)
  return (
    <group position={ETMA_POS}>
      <B p={[0, 0.08, 0]} s={[W + 4, 0.16, D + 6]} m={M.placeholderLight} cast={false} />
      <B p={[0, 0.17, 0]} s={[W - 0.3, 0.02, D - 0.3]} m={officeFloor} cast={false} />
      {/* ground floor: back and side walls, open front (cut-away) */}
      <B p={[0, FLOOR_H / 2, D / 2]} s={[W, FLOOR_H, 0.3]} m={facade} />
      <B p={[-W / 2, FLOOR_H / 2, 0]} s={[0.3, FLOOR_H, D]} m={facade} />
      <B p={[W / 2, FLOOR_H / 2, 0]} s={[0.3, FLOOR_H, D]} m={facade} />
      {/* interior partition behind the desk area */}
      <B p={[-3.2, FLOOR_H / 2, 1.2]} s={[0.15, FLOOR_H, 7.4]} m={facade} />
      <B p={[3.2, FLOOR_H / 2, 1.2]} s={[0.15, FLOOR_H, 7.4]} m={facade} />
      {[-3.2, 3.2].map((x) => (
        <B key={x} p={[x, FLOOR_H / 2, fz + 0.2]} s={[0.17, FLOOR_H, 0.04]} m={cutMat} cast={false} />
      ))}
      {[-W / 2, -W / 4, W / 4, W / 2].map((x) => (
        <B key={x} p={[x, FLOOR_H / 2, fz]} s={[0.4, FLOOR_H, 0.4]} m={facadeDark} />
      ))}
      {/* first floor slab + upper storey with glazing */}
      <B p={[0, FLOOR_H + 0.15, 0]} s={[W + 0.4, 0.3, D + 0.4]} m={facadeDark} />
      <B p={[0, FLOOR_H + 0.15, fz - 0.21]} s={[W + 0.4, 0.3, 0.02]} m={cutMat} cast={false} />
      <B p={[0, FLOOR_H * 1.5 + 0.3, D / 2]} s={[W, FLOOR_H, 0.3]} m={facade} />
      <B p={[-W / 2, FLOOR_H * 1.5 + 0.3, 0]} s={[0.3, FLOOR_H, D]} m={facade} />
      <B p={[W / 2, FLOOR_H * 1.5 + 0.3, 0]} s={[0.3, FLOOR_H, D]} m={facade} />
      <B p={[0, FLOOR_H * 1.5 + 0.3, fz]} s={[W, FLOOR_H, 0.2]} m={glass} />
      {[-6, -2, 2, 6].map((x) => (
        <B key={x} p={[x, FLOOR_H * 1.5 + 0.3, fz - 0.08]} s={[0.18, FLOOR_H, 0.12]} m={facadeDark} cast={false} />
      ))}
      <B p={[0, FLOOR_H * 2 + 0.45, 0]} s={[W + 0.4, 0.3, D + 0.4]} m={facadeDark} />
      <B p={[0, FLOOR_H * 2 + 0.9, fz - 0.05]} s={[W + 0.4, 0.6, 0.15]} m={facade} />
      {/* sign */}
      <mesh position={[0, FLOOR_H * 2 + 1.75, fz - 0.15]} rotation={[0, Math.PI, 0]} material={sign}>
        <planeGeometry args={[6.4, 1.62]} />
      </mesh>
      <B p={[0, FLOOR_H * 2 + 1.75, fz - 0.05]} s={[6.6, 1.8, 0.1]} m={facadeDark} />
      {/* office: desk with laptop, chair, figure, plant, wall screen */}
      <group position={[0, 0.18, 0]}>
        <B p={[0, 0.73, 0]} s={[1.6, 0.05, 0.8]} m={deskMat} />
        {[-0.75, 0.75].map((x) => (
          <B key={x} p={[x, 0.36, 0]} s={[0.05, 0.72, 0.75]} m={M.cabinetDark} />
        ))}
        <B p={[0.45, 0.4, 0.05]} s={[0.45, 0.6, 0.6]} m={M.cabinetGrey} />
        <Laptop />
        <B p={[-0.5, 0.79, -0.15]} s={[0.22, 0.03, 0.3]} m={M.white} />
        <C p={[-0.25, 0.81, 0.15]} rad={0.04} h={0.1} seg={12} m={M.white} />
        <OfficeChair p={[-1.15, 0, -0.75]} r={0.6} />
        <Figure />
        <Plant p={[-2.4, 0, 2.6]} />
        <Plant p={[2.5, 0, -1.2]} />
        {/* wall screen on the back wall */}
        <B p={[0, 2.0, D / 2 - 0.18]} s={[2.0, 1.15, 0.06]} m={M.black} />
        <mesh position={[0, 2.0, D / 2 - 0.215]} rotation={[0, Math.PI, 0]} material={screen}>
          <planeGeometry args={[1.9, 1.07]} />
        </mesh>
        {/* shelf + filing cabinet */}
        <B p={[-2.4, 0.65, 4.6]} s={[1.2, 1.3, 0.5]} m={M.cabinetGrey} />
        <B p={[2.4, 1.0, 4.65]} s={[1.4, 2.0, 0.4]} m={deskMat} />
      </group>
      <pointLight ref={light} position={[0, 3.2, -1.5]} color="#fff4e2" intensity={0} distance={14} decay={1.4} />
      <Anchor id="laptop-screen" kind="anchor" position={LAPTOP_LOCAL} steps={[S.etma, S.laptop]} />
      <Label id="etma" position={[0, FLOOR_H * 2 + 2.8, fz]} steps={[S.overview]} text="ETMA office" sub="مكتب ETMA" prefer={[0, -60]} priority={5} />
    </group>
  )
}
