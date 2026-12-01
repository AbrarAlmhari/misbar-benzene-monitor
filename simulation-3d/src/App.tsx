import { useEffect, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { CAPTURE, captureClock } from './capture'
import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { NeutralToneMapping } from 'three'
import { World } from './scene/World'
import { OverlayProjector } from './scene/Labels'
import { CameraRig } from './camera/CameraRig'
import { cameraViews } from './camera/cameraViews'
import { STEPS } from './data/steps'
import { store, stepTime, useStore } from './state/store'
import { S, STEP_ANIM_SECONDS } from './scene/anim'
import { AUTOPLAY_MS, URL_AUTOPLAY } from './config'
import { TopBar } from './ui/TopBar'
import { CaptionPanel } from './ui/CaptionPanel'
import { NavButtons } from './ui/NavButtons'
import { ReadingsPanel } from './ui/ReadingsPanel'
import { HotspotCard, OverlayLayer } from './ui/Hotspot'
import { SideNotes } from './ui/SideNotes'
import { IntroCard } from './ui/IntroCard'
import { SensorPanels } from './ui/SensorPanels'
import { DashboardOverlay } from './ui/DashboardOverlay'
import { ComparePanel } from './ui/ScenarioPanels'

function Effects() {
  return (
    <EffectComposer multisampling={4}>
      <Bloom mipmapBlur luminanceThreshold={1.0} luminanceSmoothing={0.2} intensity={1.1} radius={0.7} />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
    </EffectComposer>
  )
}

/** Measures frame rate; logs it in dev and drops to Low quality if High stays under 30 fps for 3 s. */
function FpsMonitor() {
  const acc = useRef({ frames: 0, time: 0, slowFor: 0, logT: 0 })
  useFrame((_, dt) => {
    const a = acc.current
    a.frames++
    a.time += dt
    if (a.time < 0.5) return
    const fps = a.frames / a.time
    const s = store.get()
    if (s.quality === 'high' && !s.qualityLocked && fps < 30) {
      a.slowFor += a.time
      if (a.slowFor >= 3) {
        store.set({ quality: 'low' })
        console.info('[misbar] frame rate stayed below 30 fps for 3 s; switched to Low quality')
      }
    } else a.slowFor = 0
    a.logT += a.time
    if (import.meta.env.DEV && a.logT > 5) {
      console.info(`[misbar] ${fps.toFixed(0)} fps (${s.quality})`)
      a.logT = 0
    }
    ;(window.__misbar ??= {}).fps = fps
    a.frames = 0
    a.time = 0
  })
  return null
}

function useKeyboard() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return
      switch (e.key) {
        case 'ArrowRight':
        case 'PageDown':
        case ' ':
          e.preventDefault()
          if (!e.repeat) store.next()
          break
        case 'ArrowLeft':
        case 'PageUp':
          e.preventDefault()
          if (!e.repeat) store.back()
          break
        case 'Home':
          e.preventDefault()
          store.goto(0)
          break
        case 'Escape':
          store.set({ hotspot: null })
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

/** "Play journey": advances on its own, giving animated steps the time they need. */
function useAutoplay() {
  const step = useStore((s) => s.step)
  const on = useStore((s) => s.autoplay)
  useEffect(() => {
    if (!on) return
    if (step >= STEPS.length - 1) {
      if (!URL_AUTOPLAY) store.set({ autoplay: false })
      else {
        const id = window.setTimeout(() => store.goto(0), AUTOPLAY_MS)
        return () => window.clearTimeout(id)
      }
      return
    }
    const ms = Math.max(AUTOPLAY_MS, ((STEP_ANIM_SECONDS[step] ?? 0) + 3) * 1000, step === S.dashboard || step === S.compare ? 14000 : 0)
    const id = window.setTimeout(() => store.next(), ms)
    return () => window.clearTimeout(id)
  }, [step, on])
}

/** In capture mode: window.__misbar.frame(ms) moves the clock and renders exactly one frame. */
function CaptureDriver() {
  const advance = useThree((s) => s.advance)
  useEffect(() => {
    if (!CAPTURE) return
    const t0 = captureClock.now
    window.__misbar = {
      ...(window.__misbar ?? {}),
      frame: (ms: number) => {
        captureClock.now += ms
        advance((captureClock.now - t0) / 1000 + 0.001)
      },
    }
  }, [advance])
  return null
}

/** Test hooks for the screenshot script. */
function useTestHooks() {
  useEffect(() => {
    window.__misbar = {
      ...(window.__misbar ?? {}),
      ready: true,
      step: () => store.get().step,
      goto: (n: number) => store.goto(n),
      settled: () => {
        const s = store.get()
        return !s.cameraMoving && stepTime() > (STEP_ANIM_SECONDS[s.step] ?? 1.8)
      },
    }
  }, [])
}

export default function App() {
  const quality = useStore((s) => s.quality)
  useKeyboard()
  useAutoplay()
  useTestHooks()
  const v0 = cameraViews[STEPS[store.get().step].id]
  return (
    <div className="app">
      <div className="stage">
        <Canvas
          shadows="percentage"
          frameloop={CAPTURE ? 'never' : 'always'}
          dpr={[1, 2]}
          camera={{ fov: 42, near: 0.05, far: 4000, position: v0.pos }}
          gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: NeutralToneMapping, toneMappingExposure: 1 }}
          onPointerMissed={() => store.set({ hotspot: null })}
        >
          <World />
          <CameraRig />
          <OverlayProjector />
          <FpsMonitor />
          <CaptureDriver />
          {quality === 'high' && <Effects />}
        </Canvas>
      </div>
      <OverlayLayer />
      <IntroCard />
      <SensorPanels />
      <DashboardOverlay />
      <ComparePanel />
      <SideNotes />
      <ReadingsPanel />
      <TopBar />
      <CaptionPanel />
      <NavButtons />
      <HotspotCard />
    </div>
  )
}
