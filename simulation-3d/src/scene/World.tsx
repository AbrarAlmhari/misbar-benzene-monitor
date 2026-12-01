import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { BackSide, Color, DirectionalLight, Group, Mesh, MeshBasicMaterial, Object3D, ShaderMaterial, Shape, Vector3 } from 'three'
import { DuctRun } from './Duct'
import { AnalyserShelter } from './AnalyserShelter'
import { Factory } from './Factory'
import { Stack, WIND } from './Stack'
import { CarbonStage } from './CarbonStage'
import { Workers } from './Workers'
import { SamplingSystem, WIN } from './SamplingSystem'
import { Ground } from './Ground'
import { Village } from './Village'
import { CommunityStation } from './CommunityStation'
import { EtmaOffice } from './EtmaOffice'
import { ScenarioScene } from './Scenario'
import { Label } from './Labels'
import { cameraViews } from '../camera/cameraViews'
import { STEPS } from '../data/steps'
import { M } from './materials'
import { B } from './prims'
import { S } from './anim'
import { useStore } from '../state/store'

function SkyDome() {
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          top: { value: new Color('#8fb4cf') },
          mid: { value: new Color('#d9e2e2') },
          bottom: { value: new Color('#f3e2c4') },
        },
        vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying vec3 vP;
          void main(){ float h = vP.y; vec3 c = h > 0.12 ? mix(mid, top, smoothstep(0.12, 0.7, h)) : mix(bottom, mid, smoothstep(-0.05, 0.12, h));
          gl_FragColor = vec4(c, 1.0); }`,
      }),
    [],
  )
  return (
    <mesh material={mat} renderOrder={-1}>
      <sphereGeometry args={[2400, 32, 16]} />
    </mesh>
  )
}

const SUN_DIR = new Vector3(-60, 48, 42).normalize()

/** Sun with its shadow box centred on whatever the current step looks at. */
function Sun() {
  const quality = useStore((s) => s.quality)
  const step = useStore((s) => s.step)
  const light = useRef<DirectionalLight>(null)
  const target = useMemo(() => new Object3D(), [])
  useEffect(() => {
    const l = light.current
    if (!l) return
    const v = cameraViews[STEPS[step].id]
    const t = new Vector3(...v.target)
    const dist = t.distanceTo(new Vector3(...v.pos))
    const half = Math.min(170, Math.max(10, dist * 0.6))
    target.position.copy(t)
    target.updateMatrixWorld()
    l.position.copy(t).addScaledVector(SUN_DIR, half * 2 + 60)
    const cam = l.shadow.camera
    cam.left = -half
    cam.right = half
    cam.top = half
    cam.bottom = -half
    cam.near = 1
    cam.far = half * 4 + 160
    cam.updateProjectionMatrix()
  }, [step, target])
  useFrame(() => {
    if (light.current) light.current.castShadow = quality === 'high'
  })
  return (
    <>
      <primitive object={target} />
      <directionalLight
        ref={light}
        intensity={2.6}
        color="#ffd9ab"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0012}
        shadow-normalBias={0.03}
        shadow-radius={3}
        target={target}
      />
    </>
  )
}

/** Animated ground arrow showing the wind direction (toward the village). */
function WindArrow() {
  const step = useStore((s) => s.step)
  const chevrons = useRef<Group>(null)
  const mat = useMemo(() => new MeshBasicMaterial({ color: '#0E2A3B', transparent: true, opacity: 0.75, depthWrite: false }), [])
  const shape = useMemo(() => {
    const sh = new Shape()
    sh.moveTo(-4, -2.2)
    sh.lineTo(0, 2.2)
    sh.lineTo(4, -2.2)
    sh.lineTo(2.4, -2.2)
    sh.lineTo(0, 0.2)
    sh.lineTo(-2.4, -2.2)
    sh.closePath()
    return sh
  }, [])
  useFrame(() => {
    const g = chevrons.current
    if (!g) return
    const t = (performance.now() / 1000) * 0.5
    g.children.forEach((c, i) => {
      const u = (t + i / 4) % 1
      c.position.y = -18 + u * 36
      ;(c as Mesh).scale.setScalar(Math.sin(u * Math.PI) * 1.4 + 0.2)
    })
  })
  const show = step === S.overview || step === S.village
  const ang = Math.atan2(WIND.x, WIND.z)
  return (
    <group visible={show} position={[110, 0.25, 72]} rotation={[-Math.PI / 2, 0, ang]} scale={3}>
      <group ref={chevrons} rotation={[0, 0, Math.PI]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} material={mat}>
            <shapeGeometry args={[shape]} />
          </mesh>
        ))}
      </group>
      <Label id="wind" position={[0, 0, 2]} steps={[S.overview, S.village]} text="Wind" sub="اتجاه الرياح" prefer={[-50, -40]} priority={2} />
    </group>
  )
}

export function World() {
  return (
    <>
      <SkyDome />
      <fog attach="fog" args={['#e6d8be', 220, 1500]} />
      <hemisphereLight args={['#dfe9f0', '#b89d72', 0.6]} />
      <Sun />
      <Environment resolution={128} frames={1} environmentIntensity={0.5}>
        <color attach="background" args={['#d8d4cc']} />
        <Lightformer intensity={2.2} color="#fff1dc" position={[0, 6, -8]} scale={[16, 6, 1]} />
        <Lightformer intensity={1.2} color="#dfe9f2" position={[-9, 4, 6]} rotation-y={Math.PI / 2} scale={[12, 5, 1]} />
        <Lightformer intensity={0.8} color="#f3dcb8" position={[9, 2, 6]} rotation-y={-Math.PI / 2} scale={[12, 3, 1]} />
        <Lightformer intensity={1.6} color="#ffffff" position={[0, 10, 0]} rotation-x={Math.PI / 2} scale={[14, 14, 1]} />
      </Environment>

      <Ground />
      <WindArrow />
      <Factory />
      <Workers />

      {/* main exhaust duct: plant roof -> down to (-12, 2, 0) -> along +x */}
      <DuctRun a={[-25, 9, 0]} b={[-12, 2, 0]} />
      <B p={[-12, 2, 0]} s={[1.0, 1.0, 1.0]} m={M.galvanised} />
      {/* duct to the carbon filter, with see-through windows at the sampling points */}
      <DuctRun a={[-12, 2, 0]} b={[8 - WIN, 2, 0]} />
      <DuctRun a={[8 + WIN, 2, 0]} b={[11.9, 2, 0]} />
      {[-11, -6, -1, 4, 11].map((x) => (
        <B key={x} p={[x, 0.78, 0]} s={[0.2, 1.55, 0.6]} m={M.skid} />
      ))}
      <CarbonStage />
      <DuctRun a={[17.6, 2, 0]} b={[20 - WIN, 2, 0]} />
      <DuctRun a={[20 + WIN, 2, 0]} b={[22.3, 2, 0]} />
      <B p={[21.6, 0.78, 0]} s={[0.2, 1.55, 0.6]} m={M.skid} />
      <Stack />
      <SamplingSystem />

      <AnalyserShelter />
      <Village />
      <CommunityStation />
      <EtmaOffice />
      <ScenarioScene />

      {/* place labels for the site overview */}
      <Label id="o-plant" position={[-47, 13, 0]} steps={[S.overview]} text="Paint plant" sub="مصنع الدهانات" prefer={[0, -60]} priority={5} />
      <Label id="o-line" position={[14.5, 7.4, 0]} steps={[S.overview]} text="Activated-carbon filter" sub="فلتر الكربون النشط" prefer={[-20, -90]} priority={5} />
      <Label id="s-plant" position={[-25, 9.6, 0]} steps={[S.system]} text="Factory exhaust" sub="عادم المصنع" prefer={[-30, -70]} priority={5} />
      <Label id="s-ac" position={[14.5, 7, 0]} steps={[S.system]} text="Activated carbon filter" sub="فلتر الكربون النشط" prefer={[30, -80]} priority={6} />
      <Label id="s-p0" position={[8, 1.7, 1.35]} steps={[S.system]} text="P0 · before filter" sub="قبل الفلتر" prefer={[-40, 60]} priority={5} />
      <Label id="s-p1" position={[20, 1.7, 1.35]} steps={[S.system]} text="P1 · after filter" sub="بعد الفلتر" prefer={[40, 60]} priority={5} />
      <Label id="s-shelter" position={[14, 3.0, -14]} steps={[S.system]} text="Laser sensor → gateway → MISBAR" sub="حساس الليزر ← البوابة ← مِسبار" prefer={[40, -70]} priority={7} />
      <Label id="o-shelter" position={[14, 3.2, -14]} steps={[S.overview]} text="Analyser shelter" sub="غرفة المحلل" prefer={[40, 60]} priority={4} />
    </>
  )
}
